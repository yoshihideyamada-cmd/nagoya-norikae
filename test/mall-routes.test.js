import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import mall from '../data/underground.json' with {type:'json'}
import {places,suggest} from '../js/places.js'
import {underground,passable} from '../js/underground.js'
import {subwayGuide} from '../js/guide.js'
import {exitPlans} from '../js/exit-plans.js'

const graph=underground(mall,guide),groups=places({...data,underground:mall})
const day='2026-12-28'
function plan(code,dir,q,elevator=false,date=day,time=720){
 const ride={to:data.stops.find(s=>s.code===code),dir,symbol:code[0]}
 const target=suggest(groups,q)[0]
 const info=subwayGuide(guide,graph,ride,null,target,time,elevator,null,date)
 const maps=exitPlans(ride,info,elevator,null,guide,null)
 return {info,maps}
}
test('伏見の4ホームと階段・EVから地下街中央とA〜Eまで、指定した目的地を取り違えない',()=>{
 for(const [code,dir,door] of [['H09','down',1],['H09','up',5],['T07','up',1],['T07','down',24]])
  for(const lift of [false,true])for(const ref of ['','A','B','C','D','E']){
   const {info,maps}=plan(code,dir,'伏見地下街'+ref,lift)
   assert.equal(info.way.gate,'東改札口')
   assert.equal(info.board.door,door)
   assert.equal(maps.at(-2).end,'東改札口')
   assert.equal(maps.at(-1).start,'東改札口')
   assert.equal(maps.at(-1).end,ref?'伏見地下街 '+ref+'出口':'伏見地下街中央')
   assert(maps.every(p=>p.points.length>=2))
   if(ref){
    assert.equal(info.way.exit.ref,ref)
    assert.equal(info.origin,mall.nodes[info.mallExit])
    assert(info.way.steps.at(-1).includes(ref+'出口'))
   }else{
    assert(info.way.center)
    assert(!info.origin)
    assert(!info.way.steps.join().includes('外へ'))
   }
  }
})
test('東改札の利用時間・曜日・祝休日と年末年始。日付変更で経路のキャッシュを流用しない',()=>{
 const area=mall.areas.伏見地下街
 for(const [date,time,open] of [[day,449,false],[day,450,true],[day,1379,true],[day,1380,false],
  ['2026-12-26',720,true],['2026-12-27',720,false],['2026-12-30',720,false],['2027-01-02',720,false],
  ['2027-01-04',720,true],['2027-01-11',720,false],['2027-03-22',720,false],[day,720,true]]){
  assert.equal(passable(area,time,date),open)
  for(const q of ['伏見地下街','伏見地下街E']){
   const {info}=plan('H09','down',q,false,date,time)
   assert.equal(info.way.gate==='東改札口',open)
   if(!open){
    assert(info.number&&info.origin)
    assert(!info.exits.some(x=>x.origin.mall==='伏見地下街'))
   }
  }
 }
})
test('国際センター駅・久屋大通駅からも地下街の通路に接続する',()=>{
 for(const [code,q,gate,passage] of [['S03','ユニモール','改札口','上りスロープ'],
  ['S05','セントラルパーク','南改札口','名城線2番'],['M06','センパ','南改札口','すぐ左']]){
  for(const dir of ['up','down']){
   const {info}=plan(code,dir,q)
   assert(info.way.center&&info.way.path.length)
   assert.equal(info.way.gate,gate)
   assert(info.way.steps.join().includes(passage))
   assert(info.board.door)
  }
 }
})

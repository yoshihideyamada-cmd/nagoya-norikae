import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import mall from '../data/underground.json' with {type:'json'}
import routes from '../data/transfers.json' with {type:'json'}
import {places,suggest} from '../js/places.js'
import {matchesTransfer,terminalWay,subwayGuide} from '../js/guide.js'
import {underground} from '../js/underground.js'
const {transfers,terminals}=routes
const groups=places({...data,underground:mall,terminals})
const graph=underground(mall,guide)

test('同じ駅の地下鉄2路線を両方向で組み合わせた96通りに道順が1つずつある',()=>{
 let count=0
 for(const a of data.stops)for(const b of data.stops){
  if(a.name!==b.name||a.code===b.code)continue
  for(const dir of ['up','down'])for(const out of ['up','down']){
   const ride={to:a,symbol:a.code[0],dir}
   const next={from:{...b,up:out==='up'},symbol:b.code[0],dir:out}
   const hits=transfers.filter(t=>matchesTransfer(t,ride,next))
   assert.equal(hits.length,1,[a.code,dir,b.code,out].join('/'))
   assert(hits[0].steps.length)
   if(a.name==='栄'&&ride.symbol==='H'){
    for(const lift of [false,true]){
     const {board}=subwayGuide(guide,graph,ride,next,null,720,lift,hits[0])
     assert.equal(board.door,out==='up'?(lift?(dir==='up'?9:11):10):(dir==='up'?18:1))
    }
   }
   count++
  }
 }
 assert.equal(count,96)
})
test('名港線直通は名城線の同じ向き。別駅や未収録の乗り換えには当てはめない',()=>{
 const ride={to:{name:'栄'},symbol:'H',dir:'down'}
 const find=(name,symbol)=>transfers.find(t=>matchesTransfer(t,ride,{from:{name},symbol,dir:'up'}))
 assert.equal(find('栄','E'),find('栄','M'))
 assert(!find('金山','M'))
 assert(!find('栄','T'))
 assert(!terminalWay(terminals[0],ride))
})
test('バス乗り場は読みでも検索でき、桜通線の連絡通路は地下街の候補に含めない',()=>{
 for(const t of terminals)assert.equal(suggest(groups,t.kana)[0].name,t.name)
 assert(!groups.some(g=>g.name==='桜通線の連絡通路'))
 const ride={to:{name:'名古屋',code:'S02'},symbol:'S',dir:'down'}
 const {way,board}=subwayGuide(guide,graph,ride,null,groups.find(g=>g.name==='エスカ'),720,false)
 assert.equal(way.gate,'西改札口')
 assert.match(way.steps.join(),/エスカ/)
 assert.equal(board.door,20) // 19番前の階段は西中改札口へ上がる（交通局4207）
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import mall from '../data/underground.json' with {type:'json'}
import {places,suggest} from '../js/places.js'
import {underground} from '../js/underground.js'
import {subwayGuide} from '../js/guide.js'
import {exitPlans} from '../js/exit-plans.js'
import {mallPlans} from '../js/mall-routes.js'
import {moriPlan} from '../js/mori-plan.js'
import {oasis} from '../js/station-links.js'

const groups=places({...data,underground:mall}),graph=underground(mall,guide)
const svg=readFileSync(new URL('../data/plans/sakae-east-b1.svg',import.meta.url),'utf8')
const north=[48,104],east=[214,374],stairs=[288,340.4],ev=[252,355]
function arrival(code,dir,target,lift){
 const ride={to:data.stops.find(p=>p.code===code),dir,symbol:code[0],op:'地下鉄'}
 const info=subwayGuide(guide,graph,ride,null,target,720,lift,null,'2026-12-28')
 const cards=exitPlans(ride,info,lift,null,guide)
 return {info,cards}
}
function checkMap(p,gate,origin,goal){
 assert.equal(p.file,'sakae-east-b1.svg')
 assert.equal(p.floor,'B1')
 assert.equal(p.start,gate)
 assert.deepEqual(p.points[0],origin)
 assert.deepEqual(p.points.at(-1),goal)
 const [left,top,w,h]=p.focus
 assert.ok(left>=0&&top>=0&&left+w<=340&&top+h<=464)
 for(const [x,y] of [...p.points,...p.marks,...p.labels]){
  assert.ok(x>left&&x<left+w&&y>top&&y<top+h,gate+'→'+p.end+' '+[x,y])
 }
 for(let i=1;i<p.points.length;i++){
  const [x,y]=p.points[i-1],[a,b]=p.points[i]
  assert.notEqual(x===a,y===b,'通路の角を斜めに横切らず、同一点を繰り返さない')
 }
 const labels=p.labels.map(row=>row[2])
 assert.ok(labels.includes(gate)&&labels.includes('↑ 北'))
}
test('栄の地下1階図は通路、階段、EVを同じ座標系で描く',()=>{
 assert.match(svg,/viewBox="0 0 340 464"/)
 assert.match(svg,/M173 308H190V328H173Z/)
 assert.match(svg,/M277 328H299V358H277Z/)
 assert.match(svg,/x="243" y="347" width="19" height="17"/)
})

for(const code of ['M05','H10'])for(const q of ['オアシス21','北二番街','南二番街']){
 const fromNorth=code==='M05',gate=fromNorth?'北改札口':'東改札口'
 test(gate+'→'+q+'は両方向のホームから接続し、階段とスロープ・EVを使い分ける',()=>{
  const target=suggest(groups,q)[0]
  for(const dir of ['up','down'])for(const lift of [false,true]){
   const {info,cards}=arrival(code,dir,target,lift)
   assert.equal(cards.at(-1).end,gate)
   assert.equal(info.way.gate,gate)
   if(lift&&fromNorth)assert.match(cards[0].hint,/階段を使う/)
   if(lift&&!fromNorth)assert.match(cards[0].end,/EV/)
   const plans=mallPlans(mall,info.way,lift)
   assert.equal(plans.length,1)
   const p=plans[0],kita=q==='北二番街'
   const goal=kita?[140,244]:q==='南二番街'?[190,421]:lift?ev:stairs
   checkMap(p,gate,fromNorth?north:east,goal)
   assert.equal(p.end,target.name)
   const labels=p.labels.map(row=>row[2])
   if(fromNorth||kita){
    assert.ok(labels.includes('ユキオ')&&labels.includes('チカシン'))
    if(fromNorth)assert.deepEqual(p.points.slice(0,4),[north,[48,90],[140,90],[140,244]])
   }
   if(fromNorth!==kita){
    const y=lift?335:318
    const leg=[[140,y],[228,y]]
    assert.deepEqual(p.points.slice(fromNorth?4:2,fromNorth?6:4),fromNorth?leg:leg.reverse())
    assert.ok(labels.includes(lift?'スロープ':fromNorth?'上り階段':'下り階段'))
   }
   if(q==='オアシス21'){
    assert.match(p.hint,lift?/EV/:/階段/)
    assert.match(p.hint,/銀河の広場/)
    assert.ok(p.marks.some(([x,y,type])=>x===goal[0]&&y===goal[1]&&type===(lift?'lift':'stairs')))
    assert.ok(!info.way.steps.join('').includes('外へ'))
   }
  }
 })
}

test('東改札口から4番・4A番・5番。4Aだけ階下へつなぎ、EV優先でも駅出口の階段を明示する',()=>{
 for(const dir of ['up','down'])for(const lift of [false,true]){
  for(const [number,goal] of [['4',[228,302]],['4A',stairs],['5',[228,450]]]){
   const target={...guide.exits.栄[number],name:number+'番出口'}
   const {info,cards}=arrival('H10',dir,target,lift)
   assert.equal(info.number,number)
   const i=cards.findIndex(p=>p.file==='sakae-east-b1.svg')
   assert.ok(i>0)
   assert.equal(cards[i-1].end,'東改札口')
   checkMap(cards[i],'東改札口',east,goal)
   assert.equal(cards.at(-1).end,target.name)
   if(lift)assert.match(cards[i].hint,/段差を避ける場合/)
   if(number==='4A'){
    assert.equal(cards[i].end,'下り階段')
    assert.doesNotMatch(cards[i].hint,/銀河の広場/)
    assert.equal(cards[i+1].floor,'地下街')
    assert.equal(cards[i+1].start,'階段の下')
   }else assert.equal(i,cards.length-1)
  }
 }
})
test('オアシス21バスのりばは広場の階段またはEVで同じ地図から地下2階へ接続する',()=>{
 for(const lift of [false,true]){
  const [first,plaza,bus]=oasis({line:'東山線',stand:'2'},lift)
  checkMap(first,'東改札口',east,lift?ev:stairs)
  assert.equal(first.end,plaza.start)
  assert.equal(plaza.floor,'B2')
  assert.equal(plaza.end,bus.start)
  assert.equal(bus.end,'2番のりば')
 }
})
test('経由する改札や通路が異なる場合に専用図を使い回さない',()=>{
 const {info}=arrival('M05','up',suggest(groups,'オアシス21')[0],false)
 assert.equal(moriPlan({...info.way,path:info.way.path.slice(-1)}),undefined)
 assert.equal(moriPlan({...info.way,start:'栄西'}),undefined)
})

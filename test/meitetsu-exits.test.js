import test from 'node:test'
import assert from 'node:assert/strict'
import {meitetsuPlans} from '../js/meitetsu-exits.js'
import {floorChange} from '../js/concourse.js'
import {railGuide} from '../js/positions.js'
import data from '../data/stations.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}

function plan(name,previous,goal,lift=false,arrivalPlatform){
 const ride={op:'名鉄',to:{name},previous,arrivalPlatform}
 const station=rail.stations.find(v=>v.name===name&&v.operator==='名鉄')
 const target=[...station.gates,...station.exits].find(p=>p.name.startsWith(goal))
 assert(target)
 const info=railGuide(data.positions,rail,ride,lift,undefined,target,undefined,720)
 return meitetsuPlans(ride,info,lift)
}

test('名鉄名古屋の降車ホームと北・中央の出口専用改札。乗車側の階段へ誘導しない',()=>{
 for(const from of ['山王','栄生']){
  const north=plan('名鉄名古屋',from,'北改札')
  assert.deepEqual(north.map(x=>x.floor),['B2','B1'])
  assert.match(north[0].title,/岐阜・犬山/)
  assert.equal(north[1].end,'北改札')
  assert.equal(plan('名鉄名古屋',from,'北改札',true),undefined)
  const central=plan('名鉄名古屋',from,'中央改札')
  assert.match(central[1].title,/出口専用/)
  assert.notDeepEqual(north[0].points,central[0].points)
  const ev=plan('名鉄名古屋',from,'中央改札',true)
  assert.equal(floorChange(...ev),'EVでB1へ上がる')
 }
})
test('太田川で降車方向から到着階を選び、北・南で改札階の経路が変わる',()=>{
 for(const [from,track,level] of [['新日鉄前','1・2番ホーム','2F'],['尾張横須賀','3・4番ホーム','2F'],['高横須賀','5・6番ホーム','3F']]){
  for(const lift of [true,false]){
   const n=plan('太田川',from,'北改札',lift,track)
   const s=plan('太田川',from,'南改札',lift)
   assert.deepEqual(n.map(x=>x.floor),[level,'1F'])
   assert.equal(n[0].start,track)
   assert.equal(s[0].start,track)
   assert.equal(n[1].end,'北改札口')
   assert.equal(s[1].end,'南改札口')
   assert.notDeepEqual(n[1].points,s[1].points)
   assert(!JSON.stringify(n).includes('南改札口'))
   assert(!JSON.stringify(s).includes('北改札口'))
   if(!lift&&from==='新日鉄前'){
    assert(n[0].points[0][0]<n[0].points[1][0],'後ろ寄りで降りて前へ')
    assert(s[0].points[0][0]>s[0].points[1][0],'前寄りで降りて後ろへ')
   }
   assert.equal(floorChange(...n),(lift||level==='3F'?'EV':'階段')+'で1Fへ下りる')
  }
 }
})
test('聚楽園は1番側から直接、3・4番側からは跨線橋へ。介助専用の通路には誘導しない',()=>{
 const direct=plan('聚楽園','名和','駅の出入口')
 assert.deepEqual(direct.map(p=>p.floor),['1F'])
 assert.match(direct[0].title,/スロープ/)
 const bridge=plan('聚楽園','新日鉄前','駅の出入口',false,'3・4番ホーム')
 assert.deepEqual(bridge.map(p=>p.floor),['1F','橋上','1F'])
 assert.equal(floorChange(...bridge),'階段で橋上へ上がる')
 assert.equal(floorChange(...bridge.slice(1)),'階段で1Fへ下りる')
 assert.equal(plan('聚楽園','新日鉄前','駅の出入口',true),undefined)
})
test('未特定の経路・到着番線と方面の矛盾には専用図を出さない',()=>{
 assert.equal(plan('太田川','高横須賀','南改札',false,'1・2番ホーム'),undefined)
 assert.equal(plan('名鉄名古屋','栄生','北改札',false,'1番ホーム'),undefined)
 assert.equal(plan('聚楽園','名和','駅の出入口',false,'3番線'),undefined)
 assert.equal(meitetsuPlans({op:'JR',to:{name:'太田川'},previous:'新日鉄前'},{label:'北改札口'}),undefined)
 assert.equal(meitetsuPlans({op:'名鉄',to:{name:'太田川'}},{label:'南改札口'}),undefined)
})

test('各フロアで矢印が通路からはみ出さず、文字や設備の印が重ならない',()=>{
 const stops=[['名鉄名古屋',['山王','栄生'],['北改札','中央改札']],
  ['太田川',['新日鉄前','高横須賀','尾張横須賀'],['北改札','南改札']],
  ['聚楽園',['名和','新日鉄前'],['駅の出入口']]]
 for(const [station,froms,gates] of stops)for(const from of froms)for(const gate of gates)for(const lift of [true,false]){
  const plans=plan(station,from,gate,lift)
  if(!plans)continue
  for(const [i,p] of plans.entries()){
   const message=[station,from,gate,lift,p.start,p.end].join('/')
   if(i)assert.equal(plans[i-1].end,p.start,message)
   const texts=p.labels.map(([x,y,s,z=13])=>[x,y,[...s].reduce((w,c)=>w+z*(c.charCodeAt(0)<128 ? .55 : 1),0)/2,z/2,s])
   const all=[...texts,...p.marks.map(([x,y,k])=>[x,y,11,11,k])]
   for(const [j,[x,y,w,h,s]] of all.entries()){
    assert(x-w>=0&&x+w<=340&&y-h>=0&&y+h<=p.h,message+' '+s)
    for(const [u,v,a,b,t] of all.slice(j+1))
     assert(Math.abs(x-u)>=a+w||Math.abs(y-v)>=b+h,message+' '+s+' '+t)
   }
   for(let j=1;j<p.points.length;j++){
    const [x,y]=p.points[j-1],[a,b]=p.points[j]
    for(let k=0;k<=40;k++){
     const u=x+(a-x)*k/40,v=y+(b-y)*k/40
     assert(p.areas.some(([l,t,w,h,s])=>s!=='room'&&u>=l&&u<=l+w&&v>=t&&v<=t+h),message+' 通路外')
     for(const [cx,cy,dx,dy,s] of texts)assert(Math.abs(u-cx)>=dx+4||Math.abs(v-cy)>=dy+4,message+' '+s)
    }
   }
  }
 }
})

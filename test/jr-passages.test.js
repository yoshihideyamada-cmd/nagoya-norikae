import test from 'node:test'
import assert from 'node:assert/strict'
import rail from '../data/rail-exits.json' with {type:'json'}
import {jrPassages} from '../js/jr-passages.js'
import {jrPlans} from '../js/plan-jr.js'

const route=(name,label,arrivalPlatform,lift=false)=>jrPassages(
 {op:'JR',to:{name},arrivalPlatform},{origin:{name:label}},lift,undefined,rail)
test('JRの追加14駅は全出入口でフロアごとの矢印があり、既存専用図と重複しない',()=>{
 const names='乙川 永和 弥富 関 加太 島ヶ原 小坂井 牛久保 三河一宮 小泉 長森 滝原 船町 源道寺'.split(' ')
 const stations=rail.stations.filter(s=>s.operator==='JR'&&names.includes(s.name))
 assert.equal(stations.length,14)
 let checked=0
 for(const s of stations)for(const exit of s.exits){
  assert.equal(jrPlans({op:'JR',to:s},{origin:exit},false,undefined,rail),undefined)
  const cards=route(s.name,exit.name)
  assert.ok(cards?.length,s.name)
  assert.equal(cards.at(-1).end,exit.name)
  for(const card of cards){
   assert.ok(!card.sequence&&card.areas?.length&&card.marks?.length,s.name)
   assert.ok(card.points.length>=2)
   for(const [x,y] of [...card.points,...card.marks,...card.labels]){
    assert.ok(x>=0&&x<=340&&y>=0&&y<=card.h,s.name)
   }
   for(let i=1;i<card.points.length;i++){
    const [x,y]=card.points[i], [px,py]=card.points[i-1]
    assert.ok(Math.hypot(x-px,y-py)>=23,s.name)
   }
  }
  checked++
 }
 assert.equal(checked,18)
})
test('長森は降車番線と選んだ南北の出口に合わせて橋を渡る方向を切り替える',()=>{
 for(const [label,near,far] of [['北口',2,1],['駅の南側',1,2]]){
  const direct=route('長森',label,near)
  assert.deepEqual(direct.map(c=>c.floor),['地上'])
  const crossing=route('長森',label,far)
  assert.deepEqual(crossing.map(c=>c.floor),['地上','橋上','地上'])
  assert.equal(crossing[1].start,far+'番ホーム')
  assert.equal(crossing[1].end,near+'番ホーム')
  assert.equal(crossing[2].end,label)
  const [a,b]=crossing[0].points,[c,d]=crossing[1].points
  assert.equal(Math.sign(b[0]-a[0]),Math.sign(d[0]-c[0]))
 }
})
test('船町の階段下と源道寺のホーム端を区別し、未確認の分岐や昇降機には補完しない',()=>{
 assert.deepEqual(route('船町','高架下').map(c=>c.floor),['築堤上','地上'])
 assert.equal(route('源道寺','1番ホーム東端','２番'),undefined)
 assert.equal(route('源道寺','1番ホーム東端','１番')[0].start,'1番ホーム')
 assert.equal(route('乙川','駅の北側',2,true),undefined)
 assert.equal(route('長森','南改札',1),undefined)
 assert.equal(route('乙川','駅の北側',3),undefined)
})

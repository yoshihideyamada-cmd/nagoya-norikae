import test from 'node:test'
import assert from 'node:assert/strict'
import {kintetsuPlans} from '../js/kintetsu-exits.js'
const plans=(name,label,previous,arrivalPlatform,lift=false)=>{
 const maps=kintetsuPlans({
  op:'近鉄',to:{name},previous,arrivalPlatform},{label},lift)
 for(const map of maps||[])checkPath(map)
 return maps
}

test('近鉄名古屋では同じ地下1階の出口と中間階に上がる正面改札を区別',()=>{
 assert.deepEqual(plans('近鉄名古屋','地下改札口・JRや地下鉄','米野').map(m=>m.floor),['B1'])
 assert.deepEqual(plans('近鉄名古屋','正面改札口','米野').map(m=>m.floor),['B1','M1F','1F'])
 assert.equal(plans('近鉄名古屋','正面改札口','米野',null,true),undefined)
 assert.equal(plans('近鉄名古屋','名鉄連絡改札口','米野'),undefined)
})
test('桑名の東西両出口、近鉄四日市の両改札と上下線を切り替える',()=>{
 for(const lift of [true,false]){
  for(const exit of ['西口','東口']){
   const six=plans('桑名',exit,'近鉄長島',undefined,lift)
   const seven=plans('桑名',exit,'近鉄長島','７・８番ホーム',lift)
   assert.deepEqual(six.map(p=>p.floor),['1F','2F','1F'])
   assert.equal(six.at(-1).end,exit)
   assert.notDeepEqual(six[1].points,seven[1].points)
   assert.equal(six[0].marks[0][2],lift?'lift':'stairs')
  }
  for(const gate of ['北改札口','南改札口']){
   for(const previous of ['川原町','新正','中川原']){
    const maps=plans('近鉄四日市',gate,previous,undefined,lift)
    assert.deepEqual(maps.map(p=>p.floor),['3F','2F'])
    assert.equal(maps.at(-1).end,gate)
   }
  }
 }
 assert.equal(plans('桑名','西口','益生','4番'),undefined)
 assert.equal(plans('近鉄四日市','北改札口','中川原','9番'),undefined)
 assert.equal(kintetsuPlans({op:'JR',to:{name:'桑名'}},{label:'東口'}),undefined)
})
function checkPath(map){
 for(let i=1;i<map.points.length;i++){
  const [a,b]=map.points[i-1],[x,y]=map.points[i]
  assert(x!==a||y!==b)
  for(let j=0;j<=40;j++){
   const u=a+(x-a)*j/40,v=b+(y-b)*j/40
   assert(map.areas.some(([l,t,w,h,type])=>type!=='room'&&l<=u&&u<=l+w&&t<=v&&v<=t+h))
  }
 }
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {underground} from '../js/underground.js'
import data from '../data-src/underground.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}

const graph=underground(data,guide)
const jr={name:'名古屋',operator:'JR'}
const sakura={name:'名古屋',code:'S02'}
const higashi={name:'名古屋',code:'H08'}
const kokusai={name:'国際センター',code:'S03'}
const exits=(stop,mall,time=720)=>graph.outdoor(stop,{},time,'2026-12-24').filter(x=>x.origin.mall===mall)

test('ユニモールの地上階段27地点に両駅から到達し、東西の階段を区別する',()=>{
 for(const stop of [jr,sakura,higashi,kokusai]){
  const all=exits(stop,'ユニモール')
  assert.equal(new Set(all.map(e=>e.label)).size,27)
  assert.equal(new Set(all.map(e=>[e.origin.lon,e.origin.lat].join())).size,27)
  for(let i=1;i<=15;i++){
   const same=all.filter(e=>e.origin.ref==='U'+i).sort((a,b)=>a.origin.lon-b.origin.lon)
   assert.equal(same.length,[1,8,9].includes(i)?1:2)
   if(same.length===2){
    assert.match(same[0].label,/西側/)
    assert.match(same[1].label,/東側/)
   }
   for(const e of same){
    const ids=e.way.path.map(p=>p.id)
    assert.equal(ids.at(-1),e.mallExit)
    assert.equal(new Set(ids).size,ids.length)
    assert(ids.includes('UM'+i+'階段'),e.label)
    if(i>1)assert(ids.some(k=>k.startsWith('UM')&&k.endsWith(i%2?'南':'北')),e.label)
   }
  }
  assert.equal(exits(stop,'ユニモール',1320).length,0)
 }
})

test('エスカは地上11出口のみを案内し、E3・E6は各横通路、E4・E5は広場を通る',()=>{
 const all=exits(sakura,'エスカ')
 assert.equal(all.length,11)
 for(let i=1;i<=11;i++){
  const e=all.find(e=>e.origin.ref==='E'+i)
  assert(e,'E'+i)
  const ids=e.way.path.map(p=>p.id)
  assert.equal(new Set(ids).size,ids.length)
  assert.equal(ids.at(-1),e.mallExit)
  if(i===3||i===6)assert(ids.includes('エスカ'+i+'通路'))
  if(i===4||i===5)assert(ids.includes('エスカ光'))
 }
 assert.equal(exits(sakura,'エスカ',1350).length,0)
 const viaJR=exits(higashi,'エスカ')
 assert.equal(viaJR.length,10)
 for(const e of viaJR){
  assert.notEqual(e.origin.ref,'E9')
  assert.deepEqual(e.way.path.slice(0,8).map(p=>p.id),['GW北','名駅9階段','高島屋前','桜通改札前','時計分岐','中央改札前','銀の時計','エスカ東'])
 }
})

test('JR改札の外から地下街へ接続し、入った階段をすぐ上がる経路を除外する',()=>{
 for(const id of ['JR中央','JR広小路','JR太閤南','JR桜通']){
  assert(data.edges.some(e=>e.jrOnly&&(e.a===id||e.b===id)),id)
 }
 assert.equal(exits(jr,'エスカ').length,10)
 assert(!graph.outdoor(jr,{},720).some(e=>['G8','E9'].includes(e.origin.ref)))
 for(const id of ['出口エスカE9','出口ゲートウォークG8']){
  const r=graph.lookup(jr,{...data.nodes[id],mallExit:id,name:data.nodes[id].ref},720)
  assert(r?.connection,id)
  assert(!r.path.some(p=>p.id===id))
 }
})

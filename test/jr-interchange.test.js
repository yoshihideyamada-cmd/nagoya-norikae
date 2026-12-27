import test from 'node:test'
import assert from 'node:assert/strict'
import {jrInterchange} from '../js/plan-jr.js'
import rail from '../data/rail-exits.json' with {type:'json'}

function transfer(name,arrivalPlatform,boardingPlatform,lift=false,extra={}){
 return jrInterchange({op:'JR',to:{name},arrivalPlatform},
  {op:'JR',from:{name},boardingPlatform,...extra},lift)
}
test('大府の1番から3番へは2階の改札内通路を通り、逆方向では同じ経路を逆に進む',()=>{
 const forward=transfer('大府','１番ホーム','3番のりば')
 const reverse=transfer('大府','3番線','1番')
 assert.deepEqual(forward.map(p=>p.floor),['1F','2F','1F'])
 assert.deepEqual(forward[1].points,[[186,68],[186,132]])
 assert.deepEqual(reverse[1].points,[...forward[1].points].reverse())
 assert.equal(forward[2].end,'3番ホーム')
 assert.equal(forward[2].orientation,true)
 assert.deepEqual(forward[0].marks,[[118,76,'stairs']])
 assert.deepEqual(forward[2].marks,[[123,155,'stairs','down']])
 for(const p of [...forward,...reverse]){
  assert.ok(p.marks.every(m=>m[2]==='stairs'))
  assert.ok(p.areas.every(a=>a[4]==='paid'||a[4]==='platform'))
 }
})
test('番線が未定なら階段と各番線の配置のみ。候補が同じ島にある場合は階段を使わない',()=>{
 for(const [a,b] of [[undefined,undefined],[1,undefined],[undefined,4],['1・2番',4]]){
  const cards=transfer('大府',a,b)
  assert.equal(cards.length,1)
  const [p]=cards
  assert.ok(p.orientation&&!p.branches)
  assert.equal(p.marks.length,3)
  assert.deepEqual(p.labels.slice(0,3).map(l=>l[2]),['1番ホーム','2・3番ホーム','4番ホーム'])
  assert.match(p.hint,/番線/)
 }
 for(const a of [2,'２・３番ホーム']){
  const [same]=transfer('大府',a,3)
  assert.equal(same.floor,'1F')
  assert.match(same.title,/同じホーム/)
  assert.ok(same.orientation&&!same.marks.length)
 }
})
test('名古屋の10・11番を1番と区別し、橋上駅、高架駅の階段の向きも保つ',()=>{
 for(const [name,a,b,floors,step] of [
  ['名古屋',11,1,['高架','1F','高架'],'down'],
  ['岐阜',3,6,['3F','2F','3F'],'down'],
  ['熱田',4,2,['1F','2F','1F'],'up'],
  ['多治見',1,5,['1F','橋上','1F'],'up'],
  ['美濃太田',2,3,['1F','2F','1F'],'up']
 ]){
  const cards=transfer(name,a,b)
  assert.deepEqual(cards.map(c=>c.floor),floors)
  assert.equal(cards[0].step,step)
  assert.equal(cards.at(-1).end,b+'番ホーム')
  for(const c of cards)for(const [x,y] of [...c.points,...c.labels,...c.marks]){
   assert.ok(x>0&&x<340&&y>0&&y<c.h,name)
  }
 }
 assert.deepEqual(transfer('名古屋','10・11番線',1)[1].points,[[235,231],[235,47]])
})
test('他社、駅違い、新幹線、未確認番線、昇降機指定を改札内の階段に誘導しない',()=>{
 for(const next of [{op:'名鉄'},{from:{name:'金山'}},{line:'東海道新幹線'}]){
  assert.equal(transfer('名古屋',1,3,false,next),undefined)
 }
 assert.equal(transfer('名古屋',9,3),undefined)
 assert.equal(transfer('大府',1,12),undefined)
 assert.equal(transfer('大府',1,'３番ドア'),undefined)
 assert.equal(transfer('大府',1,2,true),undefined)
 assert.equal(transfer('三河安城',4,3,false,{name:'新幹線'}),undefined)
 assert.equal(transfer('豊橋',5,6,false,{line:'飯田線'}),undefined)
})
test('収録駅の改札内乗換を両方向で検査し、階段と経路の端点を照合する',t=>{
 let stations=0,total=0
 for(const {name,operator} of rail.stations){
  if(operator!=='JR')continue
  const overview=transfer(name)
  if(!overview)continue
  stations++
  const nos=overview[0].labels.flatMap(l=>l[2].match(/\d+/g)||[])
  for(const a of nos)for(const b of nos){
   const cards=transfer(name,a,b)
   assert.ok(cards?.length,name)
   for(const p of cards)for(const [x,y] of [...p.points,...p.marks,...p.labels]){
    assert.ok(x>0&&x<340&&y>0&&y<p.h,name)
   }
   if(cards.length===1)continue
   total++
   const [first,hall,last]=cards
   assert.equal(first.floor,last.floor)
   assert.ok(hall.areas.every(a=>a[4]==='paid'))
   assert.deepEqual(hall.points,[...transfer(name,b,a)[1].points].reverse())
   for(const [x,y] of hall.points){
    assert.ok(hall.marks.some(m=>m[0]===x&&m[1]===y&&m[2]==='stairs'),name)
   }
  }
 }
 assert.ok(stations>=57&&total>=450)
 t.diagnostic(stations+'駅、異なるホーム間の乗り換え'+total+'通り')
})

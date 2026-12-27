import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import {railGuide} from '../js/positions.js'
import {jrLiftPlans} from '../js/jr-lift-plans.js'

function get(name,label,arrivalPlatform,lift=true){
 return jrLiftPlans({op:'JR',to:{name},arrivalPlatform},{label},lift,null,rail)
}
test('大府は3組のEVから2階の改札へ。東口と西口で地上EVを分ける',()=>{
 const [platform,all]=get('大府','駅の東側')
 assert.equal(platform.marks.length,3)
 assert.equal(all.branches.length,2)
 assert.equal(all.floor,'2F')
 assert.equal(all.end,'東口の地上行きEV')
 const [one,west]=get('大府','西口','３番ホーム')
 assert.equal(one.start,'2・3番ホーム')
 assert.equal(one.marks.length,1)
 assert.deepEqual(west.points[0],all.branches[0][0])
 assert.ok(west.points.at(-1)[1]>all.points.at(-1)[1])
 assert.match(west.title,/左/)
 assert.match(all.title,/右/)
})
test('改札内外兼用のEV、改札階と地上が同じ駅、跨線橋を区別する',()=>{
 for(const name of ['西岡崎','西焼津','豊田町','六合','片浜']){
  assert.match(get(name,'北口')[1].hint,/改札外の扉/)
 }
 assert.equal(get('千種','改札口')[1].floor,'地上')
 assert.equal(get('大曽根','北改札・地下鉄')[1].end,'北改札')
 assert.equal(get('春田','南口')[1].marks.at(-1)[2],'exit')
 assert.deepEqual(get('瑞浪','駅の南側',3).map(c=>c.floor),['地上','橋上','地上'])
 const local=get('瑞浪','駅の南側',1)
 assert.equal(local.length,1)
 assert.ok(!local[0].marks.some(m=>m[2]==='lift'))
})
test('通常案内、他の改札、未確認の番線、地下街の直結経路にはEV図を出さない',()=>{
 assert.equal(get('大府','東口',2,false),undefined)
 assert.equal(get('大府','東口',8),undefined)
 assert.equal(get('大曽根','南改札'),undefined)
 assert.equal(get('千種','地下改札口・地下鉄'),undefined)
 assert.match(get('笠寺','駅の西側')[1].hint,/スロープ/)
 assert.equal(get('勝川','駅の南側')[1].floor,'中2階')
 assert.equal(get('勝川','駅の北側')[1].end,'地上行きEV')
 assert.deepEqual(get('金谷','駅の西側',3).map(p=>p.floor),['地上','地下','地上'])
 assert.equal(get('新居町','北口改札口'),undefined)
 assert.equal(jrLiftPlans({op:'名鉄',to:{name:'刈谷'}},{label:'北口'},true),undefined)
 assert.equal(jrLiftPlans({op:'JR',to:{name:'岡崎'}},{label:'西口',way:{path:[{}]}},true),undefined)
})

test('一部ホームだけ確認した駅のEVは番線を限定し、松阪の跨線橋では出口を区別する',()=>{
 for(const [station,exit] of [['袋井','秋葉口'],['藤枝','北口'],['富士宮','南口']]){
  assert.equal(get(station,exit,1),undefined)
  assert.match(get(station,exit)[0].hint,/1番/)
  assert.equal(get(station,exit,2)[0].marks.length,1)
 }
 assert.equal(get('安城','北口',4),undefined)
 assert.equal(get('松阪','JR側（南口）',1).length,1)
 assert.equal(get('松阪','近鉄側（北口）',1).length,3)
})
test('跨線橋から改札までの分岐、自由通路の乗り直し、改札外の未確認区間を区別',()=>{
 for(const n of [1,2,3,4,5,6]){
  const [,north,gate]=get('沼津','北口',n)
  const [,south]=get('沼津','南口',n)
  assert.notDeepEqual(north.points.at(-1),south.points.at(-1))
  assert.equal(gate.end,'北口')
 }
 const west=get('可児','東西自由通路の西側',2)
 assert.deepEqual(west.map(p=>p.floor),['地上','橋上','地上','橋上'])
 assert.match(west[2].title,/乗り直す/)
 assert.equal(get('可児','東西自由通路の西側',1).length,2)
 assert.equal(get('伊勢市','近鉄側（北口）',2)[1].end,'近鉄4・5番側のEV')
 assert.equal(get('由比','駅の西側',4),undefined)
 assert.equal(get('由比','駅の西側',1).length,1)
 assert.equal(get('由比','駅の西側',3).length,3)
 assert.equal(get('大垣','北口',5),undefined)
 for(const [station,exit] of [['笠寺','西口'],['富士宮','北口'],['大垣','北口'],['大垣','南口']]){
  const [first,last]=get(station,exit)
  assert.ok(first.marks.some(m=>m[2]==='lift'))
  assert.match(last.end,/方面の通路/)
  assert.ok(!last.marks.some(([x,y])=>x===last.points.at(-1)[0]&&y===last.points.at(-1)[1]))
 }
 const fuji=get('富士','北口')[1]
 assert.match(fuji.hint,/撤去済み/)
 assert.equal(fuji.end,'北口方面の通路')
})
test('駅別案内とEV優先の乗車位置を照合し、図内のラベル・矢印・設備を検査',t=>{
 let stations=0,exits=0
 for(const s of rail.stations){
  if(s.operator!=='JR')continue
  const prev=data.positions.stations.filter(p=>p.operator==='JR'&&p.name===s.name&&p.elevators?.length)
  let seen=false
  for(const origin of s.exits.length?s.exits:s.gates){
   const ride={op:'JR',to:s,previous:prev[0]?.from}
   const cards=jrLiftPlans(ride,{origin},true,null,rail)
   if(!cards)continue
   const id=s.name+' '+origin.name
   assert.ok(prev.length,id)
   const fromLift=prev.some(({from})=>{
    const train={...ride,previous:from}
    const info=railGuide(data.positions,rail,train,true,null,origin,null,720)
    return info.board?.liftNote&&jrLiftPlans(train,info,true,null,rail)
   })
   assert.ok(fromLift,id)
   assert.ok(cards.some(p=>p.marks.some(m=>m[2]==='lift')),id)
   for(const p of cards){
    assert.ok(p.title&&p.floor&&p.start&&p.end,id)
    assert.ok(!p.marks.some(m=>m[2]==='stairs'),id)
    for(const [x,y] of [...p.points,...p.marks,...p.labels]){
     assert.ok(x>0&&x<340&&y>0&&y<p.h,id)
    }
    for(const [x,y,text,size=13] of p.labels){
     const w=[...text].reduce((m,c)=>m+(c.charCodeAt(0)<128?.62:1),0)*size/2
     assert.ok(x>=w&&x+w<=340,id+' '+text)
     for(const [a,b] of p.marks)assert.ok(Math.abs(x-a)>=w+12||Math.abs(y-b)>=18,id+' '+text)
     if(p.orientation)continue
     for(const path of [p.points,...p.branches||[]])for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],[u,v]=path[i]
      assert.ok((a===u)!==(b===v),id)
      assert.ok(x+w+3<=Math.min(a,u)||x-w-3>=Math.max(a,u)||
       y+10<=Math.min(b,v)||y-10>=Math.max(b,v),id+' '+text)
     }
    }
   }
   seen=true
   exits++
  }
  if(seen)stations++
 }
 t.diagnostic(stations+'駅、'+exits+'出入口')
 assert.ok(stations>=93&&exits>=154)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {toyohashiPlans} from '../js/toyohashi-plans.js'

function plan(op,name,arrivalPlatform,label='東口',lift=false){
 return toyohashiPlans({to:{name:'豊橋'},op,name,arrivalPlatform},{label},lift)
}

test('豊橋の飯田線と名鉄線は番線で絞り、他線の図に介入しない',()=>{
 const all=plan('JR','飯田線')[0]
 assert.deepEqual([all.points,...all.branches].map(path=>path[0][1]),[52,133,216])
 assert.equal(plan('JR','飯田線','４番のりば')[0].start,'4番ホーム')
 assert.equal(plan('名鉄','名古屋本線')[0].start,'3番ホーム')
 assert.equal(plan('JR','飯田線',2)[0].points[0][1],plan('名鉄','名古屋本線',3)[0].points[0][1])
 for(const args of [['名鉄','名古屋本線',2],['JR','飯田線',3],['JR','飯田線','1・3'],['JR','東海道線',4],['JR','東海道新幹線',11],['JR','飯田線',1,'南口']])
  assert.equal(plan(...args),undefined)
})

test('豊橋の東口は自由通路からデッキ、西口は新幹線改札の前から地上へ',()=>{
 for(const [op,line,n] of [['JR','飯田線'],['JR','飯田線',4],['名鉄','名古屋本線',3]]){
  for(const lift of [true,false])for(const label of ['東口','西口']){
   const cards=plan(op,line,n,label,lift),east=label==='東口'
   assert.deepEqual(cards.map(c=>c.floor),east?['1F','2F']:['1F','2F','1F'])
   assert.equal(cards.at(-1).end,label)
   assert.match(cards[1].title,east?/右へ/:/左へ/)
   for(const c of cards){
    for(const [x,y,t,size=13] of c.labels){
     const half=t.length*size/2
     assert.ok(x>=half&&x+half<=340&&y>=size/2&&y+size/2<=c.h,t)
     for(const [a,b] of c.marks)assert.ok(Math.abs(a-x)>half+13||Math.abs(b-y)>size/2+13,t)
    }
    for(const path of [c.points,...c.branches||[]])for(const [x,y] of path)
     assert.ok(x>0&&x<340&&y>0&&y<c.h)
    assert.ok(!c.marks.some(m=>m[2]===(lift?'stairs':'lift')))
   }
  }
 }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import rail from '../data/rail-exits.json' with {type:'json'}
import {jrExpressPlans} from '../js/jr-express-plans.js'

const plan=(name,label,arrivalPlatform,lift=false,line='東海道新幹線')=>
 jrExpressPlans({op:'JR',line,to:{name},arrivalPlatform},{label},lift)

test('名古屋の北口改札を出て桜通口は左、太閤通口は右。北乗換口には入らない',()=>{
 for(const lift of [false,true]){
  const [platform,east]=plan('名古屋','桜通口','１４番ホーム',lift)
  const [,west]=plan('名古屋','太閤通口','16・17番線',lift)
  assert.equal(platform.marks[0][2],lift?'lift':'stairs')
  assert.equal(east.branches.length,0)
  assert.notEqual(east.points[0][1],west.points[0][1])
  assert.match(east.title,/新幹線北口.*左.*金の時計/)
  assert.match(west.title,/新幹線北口.*右.*銀の時計/)
  assert.deepEqual(east.points.at(-1),[241,34])
  assert.deepEqual(west.points.at(-1),[241,346])
  assert.equal(plan('名古屋','桜通口',null,lift)[1].branches.length,1)
 }
})
test('豊橋は2Fへ上がり、三島と掛川は反対側の出口にだけ乗換口・地下道を使う',()=>{
 const [platform,hall]=plan('豊橋','東口',13,true)
 assert.match(platform.link,/2Fへ上がる/)
 assert.match(hall.title,/右/)
 assert.match(plan('豊橋','西口',11)[1].title,/左/)
 for(const [name,near,far] of [['三島','北口','南口'],['掛川','南口','北口']]){
  assert.deepEqual(plan(name,near).map(p=>p.floor),['高架','地上'])
  const cards=plan(name,far)
  assert.deepEqual(cards.map(p=>p.floor),['高架','地上','地下','地上'])
  assert.match(cards[1].title,/乗換口/)
  assert.equal(cards.at(-1).end,far)
 }
})
test('未確認のEV、番線、駅、在来線、直結経路には適用しない',()=>{
 assert.equal(plan('三島','南口',5,true),undefined)
 assert.equal(plan('名古屋','桜通口',1),undefined)
 assert.equal(plan('名古屋','桜通口',undefined,false,'中央本線'),undefined)
 assert.equal(plan('三河安城','北口（在来線）',3),undefined)
 assert.equal(jrExpressPlans({op:'JR',name:'東海道新幹線',to:{name:'名古屋'}},
  {label:'桜通口',way:{path:[{}]}},false),undefined)
})
test('実際の出口名と全番線、通常・EVの組合せで地図内の表示位置を検査',()=>{
 const tracks={名古屋:[14,15,16,17],豊橋:[11,12,13],三島:[5,6],掛川:[4,5],熱海:[6,7],三河安城:[1,2]}
 for(const [name,nos] of Object.entries(tracks)){
  const {exits}=rail.stations.find(s=>s.operator==='JR'&&s.name===name)
  for(const {name:exit} of exits)for(const n of [undefined,...nos])for(const lift of [false,true]){
   if(name==='三島'&&exit==='南口'&&lift)continue
   const cards=plan(name,exit,n,lift)
   assert.ok(cards.length>=2)
   if(name==='三河安城'){
    assert.equal(cards.at(-1).end,'新幹線北口')
    assert.ok(cards.at(-1).hint.includes(exit))
   }else assert.ok(cards.at(-1).end.startsWith(exit))
   for(const p of cards){
    for(const [x,y] of [...p.points,...p.marks,...p.labels]){
     assert.ok(x>0&&x<340&&y>0&&y<p.h,name)
    }
    if(p.orientation)continue
    for(const [x,y,label,size=13] of p.labels){
     const w=[...label].reduce((sum,c)=>sum+(c.charCodeAt(0)<128?.62:1),0)*size/2
     assert.ok(x>w&&x+w<340,name+label)
     for(const path of [p.points,...p.branches||[]])for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],[c,d]=path[i]
      assert.ok((a===c)!==(b===d),name)
      assert.ok(x+w+3<=Math.min(a,c)||x-w-3>=Math.max(a,c)||
       y+10<=Math.min(b,d)||y-10>=Math.max(b,d),name+label)
     }
    }
   }
  }
 }
})

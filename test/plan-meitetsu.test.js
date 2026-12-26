import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import {meitetsuFloors as plan} from '../js/plan-meitetsu.js'

function check(plans,station){
 for(const [i,p] of plans.entries()){
  const msg=station+' '+p.floor+' '+p.start
  if(i)assert.equal(plans[i-1].end,p.start,msg)
  const texts=p.labels.map(([x,y,s,z=13])=>[x,y,[...s].reduce((w,c)=>w+z*(c.charCodeAt(0)<128?.55:1),0)/2,z/2,s])
  const all=[...texts,...p.marks.map(([x,y,k])=>[x,y,11,11,k])]
  for(const [j,[x,y,w,h,s]] of all.entries()){
   assert(x-w>=0&&x+w<=340&&y-h>=0&&y+h<=p.h,msg+' 枠外 '+s)
   for(const [u,v,a,b,t] of all.slice(j+1))
    assert(Math.abs(x-u)>=a+w||Math.abs(y-v)>=b+h,msg+' 重複 '+s+' '+t)
  }
  for(const pts of [p.points,...(p.branches||[])]){
   for(let j=1;j<pts.length;j++){
    const [x,y]=pts[j-1],[a,b]=pts[j]
    for(let k=0;k<=40;k++){
     const u=x+(a-x)*k/40,v=y+(b-y)*k/40
     assert(p.areas.some(([l,t,w,h,s])=>s!=='room'&&u>=l&&u<=l+w&&v>=t&&v<=t+h),msg+' 通路外')
     for(const [cx,cy,dx,dy,s] of texts)assert(Math.abs(u-cx)>=dx+4||Math.abs(v-cy)>=dy+4,msg+' 線重複 '+s)
    }
   }
  }
 }
}

test('名鉄の平面図を進入方向・改札・出口ごとに検査',()=>{
 const op='名鉄',covered=new Set()
 for(const [line,order] of Object.entries(data.positions.lines[op])){
  for(const [j,name] of order.entries()){
   const to=rail.stations.find(v=>v.name===name&&v.operator===op)
   for(const previous of [order[j-1],order[j+1]].filter(Boolean)){
    const options=(to.exits.length?to.exits:to.gates).filter(e=>!e.from||e.from.includes(previous))
    for(const origin of options){
     const label=origin.name,way={gate:origin.gate||(!to.exits.length?label:undefined)}
     for(const arrivalPlatform of [undefined,...Array.from({length:6},(_,i)=>i+1+'番ホーム')]){
      for(const lift of [false,true]){
       const p=plan({op,to,previous,line,arrivalPlatform},{origin,label,way},lift)
       if(!p)continue
       check(p,name)
       covered.add(name)
      }
     }
    }
   }
  }
 }
 assert(covered.size>=120)
})

const seek=(name,previous,label,arrivalPlatform,lift)=>plan({op:'名鉄',to:{name},previous,arrivalPlatform},{label},lift)
test('改札の側が異なるときだけ跨線橋または構内踏切を案内',()=>{
 assert.deepEqual(seek('左京山','有松','南側の出入口').map(p=>p.floor),['1F'])
 assert.deepEqual(seek('左京山','有松','北側の出入口').map(p=>p.floor),['1F','橋上','1F'])
 assert.match(seek('七宝','甚目寺','駅の出入口')[0].title,/構内踏切/)
 assert.doesNotMatch(seek('七宝','木田','駅の出入口')[0].title,/構内踏切/)
 assert.doesNotMatch(seek('東名古屋港','大江','駅の出入口')[0].end,/改札/)
})
test('到着番線と改札・出口によって異なるフロアを接続',()=>{
 assert.deepEqual(seek('東岡崎','男川','東改札口').map(p=>p.floor),['1F','3F'])
 assert.deepEqual(seek('東岡崎','男川','中央改札口').map(p=>p.floor),['1F','B1'])
 assert.equal(seek('東岡崎','男川','東改札口','4番ホーム'),undefined)
 assert.match(seek('犬山','犬山口','駅西側の広場')[1].title,/左.*西口/)
 assert.match(seek('犬山','犬山口','駅東側の広場')[1].title,/右.*東口/)
 assert.match(seek('中部国際空港','りんくう常滑','アクセスプラザ','2番ホーム')[0].start,/1・2番/)
 assert.equal(seek('知立','牛田','駅前の道'),undefined)
 assert.equal(seek('知立','牛田','駅前の道','7番ホーム').at(-1).end,'北改札口')
 assert.equal(seek('知立','牛田','駅前の道','4・5番ホーム').at(-1).end,'南改札口')
 assert.equal(seek('七宝','甚目寺','駅の出入口',null,true),undefined)
})

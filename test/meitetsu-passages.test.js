import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import {meitetsuPassages as plan} from '../js/meitetsu-passages.js'

function check(plans,station){
 for(const [i,p] of plans.entries()){
  const msg=station+' '+p.floor+' '+p.start
  if(i&&!p.alternative)assert.equal(plans[i-1].end,p.start,msg)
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

const get=(name,previous,exit,platform,lift=false)=>{
 const st=rail.stations.find(v=>v.operator==='名鉄'&&v.name===name)
 const origin=[...st.exits,...st.gates].find(e=>e.name===exit)
 assert(origin,name+' '+exit)
 return plan({op:'名鉄',to:st,previous,arrivalPlatform:platform},{origin},lift)
}

test('追加の名鉄平面図を実際の前駅・出口・到着番線で検査',()=>{
 const covered=new Set()
 for(const order of Object.values(data.positions.lines.名鉄)){
  for(const [j,name] of order.entries()){
   const to=rail.stations.find(v=>v.operator==='名鉄'&&v.name===name)
   for(const previous of [order[j-1],order[j+1]].filter(Boolean)){
    for(const origin of to.exits.length?to.exits:to.gates){
     for(const arrivalPlatform of [undefined,'1番ホーム','2番線','3番のりば','1・2番ホーム','2・3番線']){
      const plans=plan({op:'名鉄',to,previous,arrivalPlatform},{origin})
      if(!plans)continue
      covered.add(name)
      check(plans,name)
     }
    }
   }
  }
 }
 assert(covered.size>=21,[...covered].join('、'))
})

test('反対の改札、番線の矛盾、未確定の踏切や段差には地上直通図を使わない',()=>{
 assert.equal(get('新舞子','日長','西口'),undefined)
 assert.equal(get('御油','国府','駅西側の道','２番線'),undefined)
 assert.equal(get('富貴','河和口','改札口','1番線'),undefined)
 const choices=get('富貴',undefined,'改札口')
 assert.equal(choices.length,2)
 assert(choices.every(p=>p.alternative))
 check(choices,'富貴')
 assert.match(get('富貴','河和口','改札口')[0].title,/構内踏切/)
 assert.match(get('西枇杷島','二ツ杁','北側の出入口')[0].title,/構内踏切/)
 assert.doesNotMatch(get('南桜井','米津','駅前広場')[0].title,/駅前広場/)
 assert.equal(get('今伊勢','名鉄一宮','駅の出入口',undefined,true),undefined)
 assert.match(get('可児川','日本ライン今渡','駅前の道')[0].title,/構内踏切/)
 assert.doesNotMatch(get('可児川','西可児','駅前の道')[0].title,/構内踏切/)
})

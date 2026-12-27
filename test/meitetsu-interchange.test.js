import test from 'node:test'
import assert from 'node:assert/strict'
import {meitetsuInterchange as plan} from '../js/plan-meitetsu.js'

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


const get=(name,arrivalPlatform,boardingPlatform,lift=false,previous)=>
 plan({op:'名鉄',to:{name},arrivalPlatform,previous},{op:'名鉄',from:{name},boardingPlatform},lift)

test('名鉄の乗換を双方向で照合。連絡通路の線が改札を通らず、階段・EVに接続する',()=>{
 const byStation={新安城:[1,3,5],神宮前:[1,3],知多半田:[1,3],西春:[1,3],犬山:[1,3,5],
  名鉄一宮:[1,3],知立:[2,4],豊田市:[1,3],東岡崎:[1,3],新鵜沼:[1,2,4]}
 for(const [name,seeds] of Object.entries(byStation)){
  for(const lift of [false,true]){
   if(lift&&!['犬山','名鉄一宮','知立'].includes(name))continue
   for(const a of [undefined,...seeds]){
    for(const b of [undefined,...seeds]){
     const plans=get(name,a&&a+'番線',b&&b+'番のりば',lift)
     if(a&&a===b||name==='知立'&&(!a||!b)){
      assert.equal(plans,undefined)
      continue
     }
     assert(plans?.length,name)
     check(plans,name)
     const via=plans.at(-1)
     if(a&&b)assert.equal(plans.length,2)
     for(const path of [via.points,...via.branches]){
      for(const [x,y] of [path[0],path.at(-1)]){
       assert(via.marks.some(([u,v,d])=>u===x&&v===y&&d===(lift?'lift':'stairs')))
      }
      for(const [u,v,k] of via.marks)if(k==='gate'){
       for(let j=1;j<path.length;j++){
        const [x,y]=path[j-1],[tx,ty]=path[j]
        assert(u<Math.min(x,tx)||u>Math.max(x,tx)||v<Math.min(y,ty)||v>Math.max(y,ty),name)
       }
      }
     }
    }
   }
  }
 }
})
test('改札外、工事中の未確認経路、矛盾する番線では経路を作らない',()=>{
 assert.equal(get('知立','7番ホーム','4番線'),undefined)
 assert.equal(get('神宮前','1番線','3番線',false,'金山'),undefined)
 assert.equal(get('東岡崎','1番線','3番線',true),undefined)
 assert.equal(get('犬山','1・3番線','6番線'),undefined)
 assert.equal(get('名鉄岐阜','1番線','5番線'),undefined)
 const r={op:'名鉄',to:{name:'犬山'},arrivalPlatform:'1番線'}
 assert.equal(plan(r,{op:'名鉄',from:{name:'犬山口'}}),undefined)
 assert.equal(plan(r,{op:'JR',from:{name:'犬山'}}),undefined)
 assert.match(get('新安城',undefined,'１番のりば',false,'牛田')[0].start,/5・6/)
})

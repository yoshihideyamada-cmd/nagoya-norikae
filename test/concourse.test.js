import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/transfers.json' with {type:'json'}
import {transferPlans,floorChange} from '../js/concourse.js'
import {floorMap} from '../js/floor-map.js'
import {transferFloors} from '../js/subway-layouts.js'
import {terminalStand} from '../js/guide.js'

function check(p){
 const svg=floorMap(p,'./releases/test/')
 const summary=svg['aria-label']
 assert.equal(svg.role,'img')
 assert(summary.includes(p.start)&&summary.includes(p.end))
 assert.doesNotMatch(JSON.stringify(svg),/NaN|undefined|Infinity|null/)
 const path=svg.children.find(n=>n['data-route']==='walk')
 assert(path,summary)
 assert.equal(path.points,p.points.map(pair=>pair.join(',')).join(' '))
 assert(p.points.length>=2)
 assert(svg.children.some(n=>n.tag==='path'&&n.transform?.includes('rotate')),summary)
 if(p.file)assert.equal(svg.children.find(n=>n.tag==='image').href,'./releases/test/data/plans/'+p.file)
 const [left,top,w,h]=svg.viewBox.split(' ').map(Number)
 const labelBoxes=(p.labels||[]).map(([x,y,s,z=13])=>[x,y,
  z*[...s].reduce((n,c)=>n+(c.charCodeAt(0)<128?0.55:1),0)/2,z/2,s])
 const boxes=[...labelBoxes,...(p.marks||[]).map(([x,y,t])=>[x,y,11,11,t]),
  ...(p.stands||[]).map(([x,y,t])=>[x,y,15,11,t])]
 for(const [i,[x,y,width,height,name]] of boxes.entries()){
  assert(x-width>=left&&x+width<=left+w&&y-height>=top&&y+height<=top+h,summary+name)
  for(const [a,b,c,d,t] of boxes.slice(i+1))
   assert(Math.abs(a-x)>=c+width-1||Math.abs(b-y)>=d+height-1,summary+' '+name+' '+t)
 }
 for(const [i,[x,y]] of p.points.entries()){
  assert(x>=left&&x<=left+w&&y>=top&&y<=top+h,summary+' '+x+','+y)
  if(!i)continue
  const [a,b]=p.points[i-1]
  assert(x!==a||y!==b,summary)
  if(!p.areas)continue
  for(let j=0;j<=50;j++){
   const u=x+(a-x)*j/50,v=y+(b-y)*j/50
   assert(p.areas.some(([l,t,w,h,k])=>!['bus','room','road'].includes(k)&&
    u>=l-2&&u<=l+w+2&&v>=t-2&&v<=t+h+2),summary+' 通路外 '+u+','+v)
   for(const [l,t,hw,hh,s] of labelBoxes)
    assert(Math.abs(u-l)>=hw+3||Math.abs(v-t)>=hh+3,summary+' 文字と経路 '+s)
  }
 }
}
test('全乗換・各ターミナルの階ごとの経路線、のりば、通路と文字位置を照合',t=>{
 const before=globalThis.document
 t.after(()=>{globalThis.document=before})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
 const distinct=new Set()
 let count=0
 function verify(r,lift){
  const plans=transferPlans(r,lift)
  assert(plans.length,JSON.stringify(r))
  for(const [i,p] of plans.entries()){
   if(i){
    const prev=plans[i-1]
    assert.doesNotMatch(floorChange(prev,p),/undefined|NaN/)
    if(prev.floor===p.floor)assert.equal(prev.end,p.start)
   }
   const key=JSON.stringify(p)
   if(!distinct.has(key))check(p)
   distinct.add(key)
  }
  count++
  return plans
 }
 assert(data.transfers.length>=54)
 for(const r of data.transfers)for(const lift of [false,true]){
  const dirs=key=>key.endsWith('down')?['down']:key.endsWith('up')?['up']:['down','up']
  for(const arrivalDir of dirs(r.from))for(const nextDir of dirs(r.to)){
   for(const platform of r.station==='金山'&&r.to==='M'?['1番のりば','2番のりば','3番のりば','4番のりば',undefined]:[undefined]){
    const plans=verify({...r,arrivalDir,nextDir,platform},lift)
    if(r.gate===false&&!lift){
     const floors=plans.map(p=>p.floor).filter(f=>f!=='踊り場')
     assert.deepEqual(floors,transferFloors(r),r.station+' '+r.from+' → '+r.to)
    }
    if(platform){
     const end=plans.at(-1)
     assert.equal(end.end,platform)
     if(lift)assert.equal(end.points.length,/^[23]/.test(platform)?2:4)
    }
    if(r.station==='丸の内'&&!lift){
     const i=plans.findIndex(p=>p.floor==='踊り場')
     const word=r.from[0]==='T'?'下りる':'上がる'
     assert(floorChange(plans[i-1],plans[i]).endsWith(word))
     assert(floorChange(plans[i],plans[i+1]).endsWith(word))
    }
   }
  }
 }
 for(const t of data.terminals)for(const r of t.ways)for(const lift of [false,true])for(const arrivalDir of ['up','down']){
  const city=t.name==='名古屋駅 市バスターミナル'
  const nums=city?[1,2,3,4,5,6,7,8,9,10,11,12]:t.name.includes('オアシス')?[1,2,3,4,5,6,7,8,9,10]:[1,2,3,4,5,6,7,8,21,22,23,24]
  for(const num of [undefined,...nums]){
   const stand=terminalStand(t,{busFrom:t.name,platform:num?num+'番のりば':undefined})
   const plans=verify({...r,arrivalDir,terminal:t.name,stand},lift)
   const last=plans.at(-1)
   if(!num){
    assert.doesNotMatch(last.end,/番のりば/)
    continue
   }
   assert.equal(last.end,num+'番のりば')
   const active=last.stands.filter(s=>s[3])
   assert.equal(active.length,1)
   assert(String(active[0][2]).split('/').includes(stand))
   const [x,y]=last.points.at(-1)
   assert(Math.hypot(x-active[0][0],y-active[0][1])<=30)
   if(city){
    const east=r.line==='H'&&!lift&&num<=6
    assert.equal(last.start,east?'東側レーン南寄り入口':'南側レーン中央入口')
    if(!lift&&r.operator==='名鉄')assert.deepEqual(plans.map(p=>p.floor),['B1','1F','1F','1F'])
   }
  }
 }
 t.diagnostic(count+'経路条件、異なる平面図'+distinct.size+'枚')
})
test('のりば番号が不明な場合は推定せず、系統と行き先が一致する市バスのみ補完',()=>{
 const t=data.terminals.find(t=>t.name==='名古屋駅 市バスターミナル')
 assert.equal(terminalStand(t,{busFrom:'名古屋駅',bus:{code:'基幹２',bound:'猪高車庫行'}}),'10')
 assert.equal(terminalStand(t,{busFrom:'名古屋駅',platform:'13番のりば'}),undefined)
 assert.equal(terminalStand(t,{busFrom:'名古屋駅',platform:'１番のりば'}),'1')
})

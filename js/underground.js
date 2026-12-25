import {distance} from './places.js'
import {isOpen} from './guide.js'

const minute=s=>s.split(':').reduce((h,m)=>60*h+Number(m))
export function passable({open,close},time){
 const start=open?minute(open):0
 if(!close)return time%1440>=start
 let end=minute(close)
 if(end<=start)end+=1440
 return ((time-start)%1440+1440)%1440<end-start-15
}

// 複数の改札を始点にして、各節までの最短経路と案内板の順を保存する。
export function underground({nodes,edges,areas},guide){
 const adj=new Map(),gates=new Map(),trees=new Map()
 for(const [id,node] of Object.entries(nodes)){
  adj.set(id,[])
  if(node.type==='gate'){
   if(!gates.has(node.station))gates.set(node.station,[])
   gates.get(node.station).push(id)
  }
 }
 for(const {a,b,area} of edges){
  const m=distance(nodes[a],nodes[b])
  adj.get(a).push({to:b,area,m})
  adj.get(b).push({to:a,area,m})
 }
 function paths(station,line,time){
  const open=Object.keys(areas).filter(k=>time==null||passable(areas[k],time))
  const key=[station,line,...open].join('/')
  if(trees.has(key))return trees.get(key)
  const found=new Map(),pending=new Set()
  for(const id of gates.get(station)){
   if(nodes[id].line!==line)continue
   found.set(id,{gate:nodes[id].gate,m:0,path:[]})
   pending.add(id)
  }
  while(pending.size){
   let id
   for(const k of pending)if(!id||found.get(k).m<found.get(id).m)id=k
   pending.delete(id)
   const p=found.get(id)
   for(const {to,area,m} of adj.get(id)){
    if(!open.includes(area)||found.has(to)&&found.get(to).m<=p.m+m)continue
    const step={area:areas[area].name||area,label:nodes[to].label}
    found.set(to,{gate:p.gate,m:p.m+m,path:[...p.path,step]})
    pending.add(to)
   }
  }
  trees.set(key,found)
  return found
 }
 function choose(station,target,time,slow=false,inbound=false,code){
  if(!gates.has(station))return
  const exits=guide.exits[station],line=code[0]
  const local=guide.platforms[code]?.gates||[]
  const speed=slow?50:70
  // 出発時は地上で最寄りの入口を優先。同じ入口なら短い通路を選ぶ。
  const better=(old,ground,cost)=>!old||(inbound&&ground!==old.ground?ground<old.ground:cost<old.cost)
  let normal,traditional
  for(const [number,p] of Object.entries(exits)){
   if(!isOpen(p,time)||!Number.isFinite(p.lat)||!Number.isFinite(p.lon))continue
   for(const id of gates.get(station)){
    const g=nodes[id]
    if(g.line!==line||!local.some(l=>l.name===g.gate&&l.exits.includes(number)))continue
    const m=distance(g,p),ground=distance(p,target),cost=m+1.3*ground
    const option={gate:g.gate,number,m,ground,cost,path:[]}
    if(!traditional||ground<traditional.ground||ground===traditional.ground&&m<traditional.m)traditional=option
    if(better(normal,ground,cost))normal=option
   }
  }
  function best(tree){
   let winner=normal
   for(const [id,p] of tree){
    const node=nodes[id]
    if(node.type!=='exit')continue
    const ground=distance(node,target),cost=p.m+1.3*ground
    if(better(winner,ground,cost))winner={...p,exit:node,ground,cost}
   }
   return winner
  }
  const tree=paths(station,line,time)
  const direct=target.enter?.filter(e=>tree.has(e.node)&&isOpen(e,time))
   .map(e=>tree.get(e.node)).sort((a,b)=>a.m-b.m)[0]
  const center=target.center&&tree.get(target.center)
  let result
  if(direct||center)result={...(direct||center),direct:!!direct,center:!!center,ground:0}
  else{
   result=best(tree)
   if(!result)return
   if(result.number){
    const all=paths(station,line,null)
    const closed=!!(best(all)?.exit||target.center&&all.has(target.center)||
     target.enter?.some(e=>all.has(e.node)&&!tree.has(e.node)))
    if(closed)result=traditional
    result={...result,closed}
   }
  }
  const minutes=result.m==null?null:Math.ceil(result.m/speed)
  return {...result,minutes,extra:Math.max(0,minutes-3),fallback:traditional?.number,
   steps:instructions(result,target,inbound)}
 }
 // 判定が変わる時刻だけで区切り、便の走査中は同じ案内を再利用する。
 const boundaries=new Set([0,240])
 function addHours(p,margin=0){
  if(p.open)boundaries.add(minute(p.open)%1440)
  if(p.close)boundaries.add((minute(p.close)+1440-margin)%1440)
 }
 for(const a of Object.values(areas))addHours(a,15)
 for(const name of gates.keys())for(const p of Object.values(guide.exits[name]))addHours(p)
 const times=[...boundaries].sort((a,b)=>a-b)
 const memo=new WeakMap()
 function lookup(stop,target,time,slow,inbound){
  if(!gates.has(stop.name)||target.code||target.rail&&target.name===stop.name)return
  const t=(time%1440+1440)%1440
  const period=times.findLast(x=>x<=t)
  const key=[stop.code,period,slow,inbound,target.enter?.map(e=>isOpen(e,t)).join()].join('/')
  if(!memo.has(target))memo.set(target,new Map())
  const cache=memo.get(target)
  if(!cache.has(key))cache.set(key,choose(stop.name,target,t,slow,inbound,stop.code))
  return cache.get(key)
 }
 return {lookup,has:name=>gates.has(name)}
}

function instructions(r,target,inbound){
 if(r.center)return [inbound?'「'+r.gate+'」の案内板のほうへ進み、改札に入る':r.gate+'を出て「'+target.name+'」の案内板のほうへ']
 const steps=[],e=r.exit
 const name=e?e.mall+'の'+e.ref+'出口'+(e.toward?'（'+e.toward+'方面）':''):'駅の'+r.number+'番出口'
 if(inbound)steps.push(r.direct?target.name+'から地下通路へ':name+'から地下へ入る')
 else if(r.gate)steps.push(r.gate+'を出る')
 const path=inbound?[...r.path].reverse():r.path
 for(const [i,p] of path.entries()){
  if(inbound&&p.label)steps.push(p.label+'を通る')
  if(p.area!==path[i-1]?.area){
   const next=path.slice(i+1).find(x=>x.area!==p.area)
   if(next)steps.push(p.area+'を通って「'+next.area+'」の案内板のほうへ')
   else if(!i)steps.push('「'+p.area+'」の案内板のほうへ')
  }
  if(!inbound&&p.label)steps.push(p.label+'を通る')
 }
 if(inbound)steps.push(r.gate?r.gate+'から入る':'地下鉄の改札へ進む')
 else steps.push(r.direct?target.name+'へは外に出ずに地下から入れます':name+'から外へ出る')
 return steps
}

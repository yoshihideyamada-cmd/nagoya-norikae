import {distance} from './places.js'
import {isOpen} from './guide.js'

// 名古屋市交通局の駅構内ストリートビュー。地下座標だけで撮影地点を検索しない。
const panoramas={
 '大須観音/T':['goKo86NoJraTOTjLj4mOhg',29.56],
 '大曽根/M':['8wA758jqoiKPEeIQgWj1Eg',316.28],
 '金山/M':['zXpQE-3Z5OJuIHGk4GsCGg',221.47,'ホーム'],
 '上社/H':['UrbHBXRPHXaAlytkFfuNGQ',53.71],
 '栄/H':['AJfz3flzn6QX-URsUQGKYA',82],
 '栄/M':['HvvvxrDy0imyrmeK9ISFNQ',344.24,'ホーム'],
 '新栄町/H':['bJNrJvs81JV5DgZT1hs3Yg',273.47],
 '千種/H':['MYSFboLhmXcC91lvXy60Eg',124.3],
 '鶴舞/T':['U1IjNOAacoH3XOaz3G1bRg',68.39],
 '名古屋/H':['Q0YQGpo4HZ6fT83UpZkflw',147.33],
 '名古屋/S':['Jsra8M2DPR7NZQfIKv1eZA',247.66],
 '伏見/H':['j8G75haF8tAx_6hOsF7pBg',327.05],
 '伏見/T':['0XZINEsC72PcjZd9KBfUog',205.82],
 '藤が丘/H':['xNgbzs5iqvFzq-rvH-XCJQ',203.28],
 '矢場町/M':['jlRNQ0DqhlX9QpOUz8-taw',10.83]
}
export function indoorView(station,line){
 const view=panoramas[station+'/'+(line==='E'?'M':line)]
 if(view)return {pano:view[0],heading:view[1],area:view[2]||'構内'}
}

const minute=s=>s.split(':').reduce((h,m)=>60*h+Number(m))
export function passable({open,close},time){
 const start=open?minute(open):0
 if(!close)return time%1440>=start
 let end=minute(close)
 if(end<=start)end+=1440
 return ((time-start)%1440+1440)%1440<end-start-15
}

// 複数の改札を始点にして、各節までの最短経路と案内板の順を保存する。
export function underground({nodes,edges,areas,cues={}},guide){
 const adj=new Map(),gates=new Map(),trees=new Map()
 const sides=new Map(),first=new Map()
 for(const [id,node] of Object.entries(nodes)){
  adj.set(id,[])
  if(node.type==='exit'){
   const key=node.mall+'/'+node.ref,other=first.get(key)
   if(other){
    const [west,east]=[node,other].sort((a,b)=>a.lon-b.lon)
    sides.set(west,'（西側）')
    sides.set(east,'（東側）')
   }else first.set(key,node)
  }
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
   if((nodes[id].line||nodes[id].operator)!==line)continue
   found.set(id,{gate:nodes[id].gate,start:id,m:0,path:[]})
   pending.add(id)
  }
  while(pending.size){
   let id
   for(const k of pending)if(!id||found.get(k).m<found.get(id).m)id=k
   pending.delete(id)
   const p=found.get(id)
   for(const {to,area,m} of adj.get(id)){
    if(!open.includes(area)||found.has(to)&&found.get(to).m<=p.m+m)continue
    const step={id:to,area:areas[area].name||area,label:nodes[to].label}
    found.set(to,{gate:p.gate,start:p.start,m:p.m+m,path:[...p.path,step]})
    pending.add(to)
   }
  }
  trees.set(key,found)
  return found
 }
 function choose(station,target,time,code){
  if(!gates.has(station))return
  const line=code==='JR'?'JR':code[0]
  const exits=line==='JR'?{}:guide.exits[station]
  const local=guide.platforms[code]?.gates||[]
  const better=(old,ground,cost)=>!old||cost<old.cost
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
  return {...result,...instructions(result,target,cues)}
 }
 const service=stop=>stop.operator==='JR'?'JR':stop.code
 function lookup(stop,target,time){
  if(gates.has(stop.name))return choose(stop.name,target,time,service(stop))
 }
 function outdoor(stop,target,time){
  const options=[]
  if(!gates.has(stop.name))return options
  const code=service(stop)
  for(const [id,path] of paths(stop.name,code==='JR'?code:code[0],time)){
   const exit=nodes[id]
   if(exit.type!=='exit'||!isOpen(exit,time))continue
   const side=sides.get(exit)||''
   const way={...path,exit,side}
   options.push({origin:exit,way:{...way,...instructions(way,target,cues)},label:exit.mall+' '+exit.ref+'出口'+side})
  }
  return options
 }
 return {lookup,outdoor,has:name=>gates.has(name)}
}

export function instructions(r,target,cues){
 const turns={}
 if(r.center)return {steps:[r.gate+'を出て「'+target.name+'」の案内板のほうへ']}
 const steps=[],e=r.exit
 const name=e?e.mall+'の'+e.ref+'出口'+(r.side||'')+(e.toward?'（'+e.toward+'方面）':''):'駅の'+r.number+'番出口'
 if(r.gate)steps.push(r.gate+'を出る')
 const path=r.path
 for(const [i,p] of path.entries()){
  const from=i?path[i-1].id:r.start,to=path[i+1]?.id
  const cue=to&&cues[p.id]?.find(c=>c.from===from&&c.to===to)
  if(cue){
   turns[steps.length]=cue
   steps.push(cue.text)
   continue
  }
  if(p.area!==path[i-1]?.area){
   const next=path.slice(i+1).find(x=>x.area!==p.area)
   if(next)steps.push(p.area+'を通って「'+next.area+'」の案内板のほうへ')
   else if(!i)steps.push('「'+p.area+'」の案内板のほうへ')
  }
  if(p.label)steps.push(p.label+'を通る')
 }
 steps.push(r.direct?target.name+'へは外に出ずに地下から入れます':name+'から外へ出る')
 return {steps,turns}
}

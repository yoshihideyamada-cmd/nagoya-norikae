import {distance} from './places.js'

export function approach(lines,start,end){
 if(start===end)return
 const graph=new Map()
 for(const [line,names] of Object.entries(lines)){
  const a=names.indexOf(start),b=names.indexOf(end)
  if(a>=0&&b>=0)return {from:names[b+Math.sign(a-b)],line,changes:0}
  names.forEach((name,i)=>{
   if(!graph.has(name))graph.set(name,[])
   for(const next of [names[i-1],names[i+1]])if(next)graph.get(name).push({name:next,line})
  })
 }
 // 深さごとに、同じ駅・同じ到着路線なら乗りかえの少ない経路を残す。
 let layer=[{name:start,changes:0}]
 const seen=new Set()
 while(layer.length){
  const next=new Map()
  for(const node of layer)for(const {name,line} of graph.get(node.name)||[]){
   const key=line+':'+name
   if(seen.has(key))continue
   const changes=node.changes+Number(!!node.line&&node.line!==line)
   if(!next.has(key)||next.get(key).changes>changes)next.set(key,{name,line,changes,from:node.name})
  }
  for(const key of next.keys())seen.add(key)
  layer=[...next.values()].sort((a,b)=>a.changes-b.changes)
  const result=layer.find(x=>x.name===end)
  if(result)return result
 }
}
export const position=p=>p<.18?'いちばん前のほう':p<.40?'前より':p<=.60?'まん中あたり':p<=.82?'後ろより':'いちばん後ろのほう'
export const car=(p,n)=>Math.max(1,Math.ceil(p*n))
export const unknown='この駅の乗る位置はまだ分かりません。まん中に乗ると、どちらの階段にも遠すぎません'
const short={JR:['飯田線','名松線','参宮線','太多線','身延線','御殿場線','高山線','紀勢線','美濃赤坂線'],名鉄:['築港線','蒲郡線','尾西線']}
export const shortNotice='短い列車が多い路線です。どこに乗っても大きな差はありません'
const badges={JR:'jr',名鉄:'meitetsu',近鉄:'kintetsu'}
function stationGraph(lines,groups,op){
 // 同じ会社に離れた同名駅がある場合だけ、路線の所属で節を分ける。
 const names=new Map()
 for(const g of groups)if(g.trains?.includes(op)){
  if(!names.has(g.name))names.set(g.name,[])
  names.get(g.name).push(g)
 }
 const key=(name,line,point)=>{
  const list=names.get(name)
  if(!list||list.length===1)return name
  const match=point?list.findIndex(g=>distance(g,point)<=500):
   list.findIndex(g=>g.railLines[op].some(l=>l.replace('本線','線')===line.replace('本線','線')))
  return name+'#'+(match<0?line:match)
 }
 const graph=Object.fromEntries(Object.entries(lines).map(([l,a])=>[l,a.map(n=>key(n,l))]))
 return {graph,id:g=>key(g.name,'',g)}
}
function stationRoute(lines,groups,start,end,op){
 const {graph,id}=stationGraph(lines,groups,op)
 const result=approach(graph,id(start),id(end))
 if(result)result.from=result.from.split('#')[0]
 return result
}
// 目的駅側から路線別に探索。費用は駅の比較専用で、時刻には使わない。
export function railPaths(lines,groups,endpoint,op,reverse){
 const {graph,id}=stationGraph(lines,groups,op),edges=new Map()
 for(const [line,names] of Object.entries(graph)){
  names.forEach((name,i)=>{
   if(!edges.has(name))edges.set(name,[])
   for(const next of [names[i-1],names[i+1]])if(next)edges.get(name).push({name:next,line})
  })
 }
 const queue=[{name:id(endpoint),cost:0,segments:[]}],seen=new Set(),paths=new Map()
 const plain=name=>name.split('#')[0]
 while(queue.length){
  queue.sort((a,b)=>b.cost-a.cost)
  const node=queue.pop(),key=node.line+':'+node.name
  if(seen.has(key))continue
  seen.add(key)
  if(!paths.has(node.name))paths.set(node.name,node)
  for(const {name,line} of edges.get(node.name)||[]){
   if(seen.has(line+':'+name))continue
   const same=node.line===line,segments=node.segments.slice()
   const segment={line,toward:plain(reverse?name:node.name)}
   if(reverse){
    if(same)segments.pop()
    segments.push(segment)
   }else if(!same)segments.unshift(segment)
   queue.push({name,line,segments,cost:node.cost+2.5+(node.line&&!same?8:0),
    from:reverse?plain(node.name):node.from||plain(name)})
  }
 }
 return g=>paths.get(id(g))
}
export function recommendation(data,groups,from,to,operator,lift,path){
 const badge=badges[operator]
 if(!badge||!data.lines[operator])return
 const direct=from[badge]&&(!from.trains||from.trains.includes(operator))
 const start=direct?from:groups.reduce((near,g)=>g[badge]&&g.trains?.includes(operator)&&
  (!near||distance(g,from)<distance(near,from))?g:near,null)
 if(!start)return
 const route=path||stationRoute(data.lines[operator],groups,start,to,operator)
 const entry=route&&data.stations.find(s=>s.operator===operator&&s.name===to.name&&s.from===route.from)
 if(!entry){
  const lines=route?[route.line]:Object.keys(data.lines[operator]).filter(l=>data.lines[operator][l].includes(to.name))
  if(lines.length&&lines.every(l=>short[operator]?.includes(l)))return {message:shortNotice}
  return
 }
 const elevator=lift&&entry.elevators.length>0
 const pos=elevator?entry.elevators[0]:entry.spots[0]?.pos
 if(pos==null)return
 const sizes=operator==='近鉄'?[2,3,4,6]:operator==='名鉄'?[4,6,8]:
  ({東海道線:[4,6,8],中央線:[8],関西線:[2,4]})[route.line]||[2,3,4]
 return {...route,entry,pos,elevator,start:direct?'':start.name,
  cars:sizes.map((n,i)=>n+'両なら'+(i?'':'前から')+car(pos,n)+'両目あたり').join('・')}
}

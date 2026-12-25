import source from '../data-src/newyear-bus.json' with {type:'json'}

const key=(name,id)=>name+id.replace('E','7').replace('W','8').padStart(3,'0')
const pair=(a,b)=>a+','+b
export const acceptable=({used,total,bad})=>total>0&&used/total>=.99&&bad===0

function assemble({lines,departures},stops,polesById,normal){
 const samples=new Map()
 for(const {points} of normal)for(let i=1;i<points.length;i++){
  const [,a,t]=points[i-1],[,b,u]=points[i],k=pair(a,b)+(i===points.length-1?':end':'')
  if(!samples.has(k))samples.set(k,[])
  samples.get(k).push(u-t)
 }
 const median=new Map([...samples].map(([k,v])=>[k,v.sort((a,b)=>a-b)[v.length>>1]]))
 const paths=lines.flatMap(l=>Object.entries(l.stations).map(([dir,names])=>names.map((name,i)=>{
  const platform=l.poles[dir][i].replace('番','')
  const match=s=>!s.code&&s.name===name
  const k=key(name,l.poleIds[dir][i])
  let id=polesById.get(k)??stops.findIndex(s=>match(s)&&s.platform===platform)
  if(id<0)id=stops.findIndex(match)
  return {name,id,key:k}
 })))
 const events=[],queues=new Map()
 for(const [name,poles] of Object.entries(departures))for(const {poleId,times,note} of poles){
  const k=key(name,poleId)
  for(const [t,mark] of times){
   // 分岐後に記号が省略されるので、各のりばの凡例で行先に戻す。
   const head=note.find(n=>(n.match(/^[〇●△]/)?.[0]||'')===mark)?.slice(mark.length).split('(')[0]
   const event={k,t,head}
   events.push(event)
   const q=pair(k,head)
   if(!queues.has(q))queues.set(q,[])
   queues.get(q).push(event)
  }
 }
 for(const q of queues.values())q.sort((a,b)=>a.t-b.t)
 for(const e of events.sort((a,b)=>a.t-b.t)){
  const {k,t,head}=e
  const path=paths.find(p=>p.at(-1).name===head&&p.some(x=>x.key===k))||
   paths.find(p=>p.some(x=>x.key===k)&&p.slice(p.findIndex(x=>x.key===k)+1).some(x=>x.name===head))
  if(!path)continue
  const i=path.findIndex(x=>x.key===k),a=path[i]
  e.id=a.id
  for(let j=i+1;j<path.length;j++){
   const b=path[j],detour=j>i+1
   // 終点の待機を途中の時分に混ぜない。臨時の終点は通常の途中区間を使う。
   const edge=pair(a.id,b.id)
   const dt=(b.name===head?median.get(edge+':end'):undefined)??median.get(edge)
   // 熱田伝馬町から迂回する便は、神宮東門始発の別便にはつながない。
   if(detour&&a.name==='熱田伝馬町'&&b.name!=='熱田駅')continue
   if(b.name===head&&!detour){
    if(dt!=null)e.next={id:b.id,t:t+dt,terminal:true}
    break
   }
   const q=queues.get(pair(b.key,head))
   // 神宮東門始発は熱田駅まで2分。迂回便（6〜10分）とは別の列で照合する。
   const min=detour?(a.name==='神宮東門'?1:6):0
   const next=q?.find(x=>!x.prev&&x.t>=t+min)
   if(next&&next.t-t<=(detour?10:8)){
    e.next=next;next.prev=true
    e.bad=detour?next.t-t<1:dt==null||Math.abs(next.t-t-dt)>3
    break
   }
   // 規制中は熱田駅〜熱田伝馬町の間に発車しないのりばがある。
   if(t<550||t>940||!['熱田区役所','神宮東門','熱田伝馬町'].includes(b.name))break
  }
 }
 const trips=[]
 let used=0,bad=0
 for(const start of events.filter(e=>!e.prev)){
  const nodes=[]
  for(let e=start;e;e=e.next)nodes.push(e)
  if(!nodes.at(-1).terminal||nodes.some(x=>!(x.id>=0)))continue
  if(nodes.some(x=>x.bad))bad++
  used+=nodes.length-1
  trips.push({head:start.head,ids:nodes.map(x=>x.id),times:nodes.map(x=>x.t)})
 }
 const total=events.length
 return {trips,stats:{used,total,bad,accepted:acceptable({used,total,bad})}}
}
export function newYearBus(buses,stops,ids,add){
 const polesById=new Map()
 for(const [id,i] of ids)if(!stops[i].code)polesById.set(key(stops[i].name,id.slice(-3)),i)
 const reports={}
 for(const [line,route] of Object.entries(source.routes)){
  const {trips,stats}=assemble(route,stops,polesById,[...buses.values()].filter(b=>b.line.normalize('NFKC')===line))
  reports[line]=stats
  console.log(line,stats.used+'/'+stats.total,(100*stats.used/stats.total).toFixed(2)+'%', '所要異常',stats.bad,stats.accepted?'採用':'見送り')
  if(stats.accepted)for(const {head,ids,times} of trips)
   add('newyearBus',{line,head,ids,newYear:true,flags:ids.map((_,i)=>i===0?2:i===ids.length-1?1:0)},times)
 }
 return {dates:source.dates,reports}
}

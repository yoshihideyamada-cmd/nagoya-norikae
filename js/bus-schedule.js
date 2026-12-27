import {busKey,distance} from './places.js'
import {japanNow} from './search.js'

// 名古屋市交通局 市バスGTFS-JP。運行日は日本時間。24時以降も運行日を保つ。
const indices=new WeakMap()
function index(data){
 if(indices.has(data))return indices.get(data)
 const points=data.stops.map(([name,lat,lon,platform])=>({
  name,lat,lon,platform,bus:true,operators:['名古屋市営']
 }))
 const starts=new Map(),ends=new Map()
 const add=(map,name,p)=>{
  if(!map.has(name))map.set(name,new Set())
  map.get(name).add(p)
 }
 for(const [line,headsign,codes,runs] of data.patterns){
  const stops=codes.map(n=>points[Math.abs(n)-1])
  const p={line,headsign,codes,stops,runs}
  stops.forEach((s,i)=>{
   if(codes[i]>0&&i<stops.length-1)add(starts,s.name,p)
   if(i)add(ends,s.name,p)
  })
 }
 const names=new Map()
 for(const stop of points){
  if(!names.has(stop.name))names.set(stop.name,{name:stop.name,key:busKey(stop.name),points:[]})
  names.get(stop.name).points.push(stop)
 }
 const value={starts,ends,names:[...names.values()]}
 indices.set(data,value)
 return value
}

function stopName(names,point){
 if(!point?.name||!Number.isFinite(point.lat)||!Number.isFinite(point.lon))return
 const key=busKey(point.name),base=key.replace(/^(名鉄|近鉄)名古屋$/,'名古屋')
 const keys=new Set([key])
 if(!point.bus)for(const n of [base,base+'駅','地下鉄'+base,base+'駅前'])keys.add(n)
 // 名古屋城駅の近くの市バス停は「市役所」。同名の観光バス停とは座標で区別。
 if(key==='名古屋城')keys.add('市役所')
 let named,near
 for(const group of names){
  const match=keys.has(group.key)
  if(!match&&point.bus)continue
  for(const s of group.points){
   const meters=distance(point,s)
   if(match&&meters<550&&meters<(named?.meters??Infinity))named={name:s.name,meters}
   if(!point.bus&&meters<300&&meters<(near?.meters??Infinity))near={name:s.name,meters}
  }
 }
 return (named||near)?.name
}

// 市バスの反対端で実際に乗降できる停留所をたどり、乗継駅の候補を絞る。
export function interchangePoints(data,stop,busFirst){
 const {starts,ends,names}=index(data)
 const key=stopName(names,stop),points=new Set()
 for(const p of (busFirst?starts:ends).get(key)||[]){
  let seen=false
  for(let j=0;j<p.stops.length;j++){
   const i=busFirst?j:p.stops.length-1-j
   if(p.stops[i].name===key){
    if(!busFirst||p.codes[i]>0)seen=true
   }else if(seen&&(busFirst||p.codes[i]>0))points.add(p.stops[i])
  }
 }
 return [...points]
}

const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
function searchDay(data,options,now){
 const mode=options.mode||'now'
 const {date,time}=mode==='now'||mode==='nowArrival'?japanNow(Number(now)):options
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
  new Date(date).toISOString().slice(0,10)!==date||date<data.start||date>data.end)return
 const day=(Date.parse(date)-Date.parse(data.start))/86400000
 const reverse=mode==='arrival'||mode==='nowArrival'||mode==='last'
 const edge=mode==='first'||mode==='last'
 if(!edge&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return
 const target=edge?(reverse?Infinity:0):Number(time.slice(0,2))*60+Number(time.slice(3))
 const days=[[data.days[day],0]]
 // 0時台など、前の運行日の深夜便も調べる。翌日の始発は混ぜない。
 if(!edge&&day>0&&target<360)days.push([data.days[day-1],-1440])
 return {days,reverse,target}
}

// 索引に含まれる系統だけ展開。乗車不可（負の符号）の降車専用停留所は発地にしない。
function runs(p,query,visit){
 for(const [mask,offset] of query.days)for(const [service,start,minutes] of p.runs){
  if(!(mask&service))continue
  const time=start+offset
  if(query.reverse&&time>query.target||offset<0&&time< -360)continue
  const times=[time]
  for(let i=0;i<minutes.length;i++)times.push(times[i]+parseInt(minutes[i],36))
  if(times.at(-1)<0||!query.reverse&&times.at(-1)<query.target)continue
  visit(times)
 }
}
function leg(p,times,i,j){
 return {p,i,j,from:p.stops[i],to:p.stops[j],dep:times[i],arr:times[j]}
}
function display({from,to,p,dep,arr,i,j}){
 return {from,to,platform:from.platform,line:p.line,headsign:p.headsign,
  departure:hhmm(dep),arrival:hhmm(arr),stops:j-i}
}

function connect(first,last,speed,add){
 for(const next of last.values())next.sort((a,b)=>a.dep-b.dep)
 for(const a of first){
  const next=last.get(a.to.name)
  if(!next)continue
  let lo=0,hi=next.length
  while(lo<hi){
   const m=(lo+hi)>>1
   if(next[m].dep<a.arr+3)lo=m+1
   else hi=m
  }
  let best
  for(let k=lo;k<next.length;k++){
   const b=next[k]
   if(b.dep>a.arr+60||best&&b.dep>=best.arr)break
   if(a.p.line===b.p.line||best&&b.arr>=best.arr)continue
   const meters=distance(a.to,b.from)
   if(meters>500||a.arr+3+Math.ceil(meters*1.3/67*speed/100)>b.dep)continue
   // 乗換前の停留所へ戻ってしまう経路は案内しない。
   const seen=new Set(a.p.stops.slice(a.i,a.j).map(s=>s.name))
   if(b.p.stops.slice(b.i+1,b.j+1).some(s=>seen.has(s.name)))continue
   best=b
  }
  if(best)add(a,best)
 }
}

export function busJourneys(data,from,to,options={},now=new Date()){
 const fail=error=>({routes:[],error})
 if(options.off?.includes('mtrplbus'))return fail('disabled')
 const query=searchDay(data,options,now)
 if(!query)return fail('date')
 const {names,starts,ends}=index(data)
 const source=stopName(names,from),goal=stopName(names,to)
 if(!starts.has(source)||!ends.has(goal)||source===goal)return fail('stops')
 const {reverse,target}=query
 const found=[],first=[],last=new Map()
 function add(a,b){
  const dep=a.dep,arr=(b||a).arr
  if(dep<0||(reverse?arr>target:dep<target))return
  found.push({a,b,dep,arr})
 }
 // 始発地まで戻ったり、目的地を過ぎてから乗り換えたりしない。
 for(const p of starts.get(source)){
  if(options.directOnly&&!ends.get(goal).has(p))continue
  runs(p,query,times=>{
   let start=-1
   p.stops.forEach((s,i)=>{
    if(s.name===source){
     if(p.codes[i]>0)start=i
    }else if(start>=0){
     if(s.name===goal){add(leg(p,times,start,i));start=-1}
     else if(!options.directOnly&&times[start]>=0&&(reverse?times[i]<target:times[start]>=target))
      first.push(leg(p,times,start,i))
    }
   })
  })
 }
 if(first.length){
  const via=new Set(first.map(a=>a.to.name))
  for(const p of ends.get(goal))runs(p,query,times=>{
   let end=-1
   for(let i=p.stops.length-1;i>=0;i--){
    const name=p.stops[i].name
    if(name===goal)end=i
    else if(name===source)end=-1
    else if(end>=0&&p.codes[i]>0&&via.has(name)&&(reverse?times[end]<=target:times[i]>=target)){
     if(!last.has(name))last.set(name,[])
     last.get(name).push(leg(p,times,i,end))
    }
   }
  })
  const speed=Number(options.speed)
  connect(first,last,[66,83,100,125,156].includes(speed)?speed:100,add)
 }
 if(!found.length)return fail('none')
 const fewer=(x,y)=>Number(!!x.b)-Number(!!y.b)
 const duration=(x,y)=>(x.arr-x.dep)-(y.arr-y.dep)
 found.sort((x,y)=>(options.order==='2'?fewer(x,y):0)||
  (reverse?y.dep-x.dep:x.arr-y.arr)||fewer(x,y)||duration(x,y))
 const choices=[],used=new Set()
 for(const candidate of found){
  const {a,b,dep,arr}=candidate
  if(used.has(dep)||b&&choices.some(x=>!x.b&&x.dep>=dep&&x.arr<=arr))continue
  choices.push(candidate)
  used.add(dep)
  if(choices.length===4)break
 }
 if(options.order==='0'&&!['first','last'].includes(options.mode))choices.sort(duration)
 return {routes:choices.map(({a,b})=>b?[display(a),display(b)]:[display(a)])}
}

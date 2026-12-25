import {underground} from './underground.js'
import {distance,places} from './places.js'
import {railPaths} from './positions.js'
import {schedule,shift,tokyo,compact,uncertainHoliday} from './date.js'
const lines={H:'東山線',S:'桜通線',K:'上飯田線',T:'鶴舞線',M:'名城線',E:'名港線'}
const destinations={豊:'豊田市',犬:'犬山',岩:'岩倉',扶:'扶桑',小:'小牧',港:'名古屋港',大:'大曽根',ド:'ナゴヤドーム前矢田',金:'金山',名:'名古屋大学',瑞:'瑞穂運動場東',新:'新瑞橋'}
const speed=walk=>walk==='slow'||walk==='ゆっくり'?50:70
export const metres=(a,b)=>distance(a,b)*1.3
export function transfer(a,b,walk){
 if(a===b)return 2
 if(a.code&&b.code&&a.name===b.name)return 5
 const d=metres(a,b)
 if(d>400)return Infinity
 return Math.ceil(d/speed(walk))+(a.code||b.code?(a.code?3:0)+(b.code?3:0):2)
}
// 同時刻の区間は元の便内順序を維持する。逆方向は到着順を反転。
const masks={bus:1,subway:2,train:4,ship:8}
function network(data,services){
 const trips=[],byDep=[],byArr=[]
 for(const [service,p,t,starts] of data.runs){
  if(!services.has(service))continue
  const pattern=data.patterns[p],times=data.profiles[t]
  if(services.has('newyearBus')&&pattern.feed==null&&pattern.line&&!pattern.newYear&&
   data.meta.busSpecial.reports[pattern.line.normalize('NFKC')]?.accepted)continue
  if(times.length<2)continue
  for(const start of starts){
   const id=trips.length
   if(id>=65536||times.length>65536)throw RangeError('便番号または停車順の上限を超えました')
   const arrivals=pattern.dwell?times.map((v,i)=>v-pattern.dwell[i]):times
   trips.push({...pattern,start,times,arrivals,kind:pattern.kind||(pattern.notes?'subway':'bus')})
   for(let i=0;i<times.length-1;i++){
    const key=id*65536+i
    ;(byDep[start+times[i]]??=[]).push(key)
    ;(byArr[start+arrivals[i+1]]??=[]).push(key)
   }
  }
 }
 function pack(buckets,reverse=false){
  const offsets=new Int32Array(buckets.length+1)
  for(let i=0;i<buckets.length;i++)offsets[i+1]=offsets[i]+(buckets[i]?.length||0)
  const keys=new Uint32Array(offsets.at(-1))
  buckets.forEach((a,i)=>keys.set(a,offsets[i]))
  // 走査の内側で便オブジェクトを毎回たどらず、時刻順に連続して読む。
  const n=keys.length,a=new Uint32Array(n),b=new Uint32Array(n)
  const at=new Int16Array(n),arrival=new Int16Array(n),flags=new Uint8Array(n),mode=new Uint8Array(n)
  for(let h=0;h<n;h++){
   const key=keys[h],t=trips[key>>>16],i=key&65535
   const x=t.start+t.times[i],y=t.start+t.arrivals[i+1]
   a[h]=t.ids[reverse?i+1:i];b[h]=t.ids[reverse?i:i+1]
   at[h]=reverse?-y:x;arrival[h]=reverse?-x:y
   const f=(t.flags?.[i]&1)|(t.flags?.[i+1]&2)
   flags[h]=reverse?((f&1)<<1)|(f>>1):f
   mode[h]=masks[t.kind]
  }
  return {keys,offsets,a,b,at,arrival,flags,mode}
 }
 return {trips,forward:pack(byDep),backward:pack(byArr,true)}
}
export function createRouter(data){
 const {stops,meta}=data,groups=places(data),cache=new Map(),near=[]
 const mall=data.underground&&underground(data.underground,data.guide)
 const covered=stops.map(s=>!!(s.code&&mall?.has(s.name)))
 const coveredIds=covered.flatMap((yes,i)=>yes?[i]:[])
 const names=new Map()
 for(const g of groups)if(!names.has(g.name))names.set(g.name,g)
 const grid=new Map()
 const cell=s=>Math.floor(s.lat*200)*100000+Math.floor(s.lon*200)
 stops.forEach((s,i)=>{
  const k=cell(s)
  if(!grid.has(k))grid.set(k,[])
  grid.get(k).push(i)
 })
 function nearby(s,radius,visit){
  const k=cell(s),n=Math.ceil(radius/400)
  for(let x=-n;x<=n;x++)for(let y=-n;y<=n;y++){
   const bucket=grid.get(k+x*100000+y)
   if(bucket)for(const j of bucket)if(metres(s,stops[j])<=radius)visit(stops[j],j)
  }
 }
 const resolve=x=>typeof x==='string'?names.get(x):x
 function active(date){
  const services=schedule(date,meta).services,key=JSON.stringify([...services])
  if(!cache.has(key)){
   if(cache.size>=2)cache.delete(cache.keys().next().value)
   cache.set(key,network(data,services))
  }
  return cache.get(key)
 }
 function neighbours(i){
  if(!near[i]){
   const a=stops[i],list=[]
   nearby(a,400,(b,j)=>list.push([j,transfer(a,b),transfer(a,b,'slow'),covered[i]&&!b.code||covered[j]&&!a.code]))
   list.sort((x,y)=>x[0]-y[0])
   near[i]=list
  }
  return near[i]
 }
 function access(place,walk){
  const costs=new Float64Array(stops.length).fill(Infinity)
  if(place.ids)for(const i of place.ids)costs[i]=stops[i].code?3:0
  else nearby(place,1200,(s,i)=>{
   const d=metres(place,s)
   if(d<=1200)costs[i]=Math.ceil(d/speed(walk))+(s.code?3:0)
  })
  return costs
 }
 function expiryNotice(o){
  const date=compact(o.serviceDate||tokyo().serviceDate)
  for(const p of [resolve(o.from),resolve(o.to)]){
   if(!p?.bus||p.rail||p.trains?.length)continue
   let end=''
   for(const i of p.ids){
    const s=stops[i],feed=meta?.feeds?.[s.feed]
    const until=feed?compact(feed.to):meta?.range?.[1]
    if(s.code||s.train||s.ship||!until||date<=until){end='';break}
    if(until>end)end=until
   }
   if(end)return 'このバスの時刻表は'+Number(end.slice(4,6))+'月'+Number(end.slice(6))+'日で終わっています'
  }
  return ''
 }
 function context(o){
  const from=resolve(o.from),to=resolve(o.to),date=o.serviceDate||tokyo().serviceDate
  if(!from||!to)throw Error('出発地と目的地を選んでください')
  const start=access(from,o.walk),end=access(to,o.walk)
  // 改札の時刻で所要時間が変わる端点だけ、乗降する便の時刻で評価する。
  function variable(place,costs){
   if(!mall||o.lift||place.ids)return
   const ids=coveredIds.filter(i=>Number.isFinite(costs[i]))
   if(ids.length)return new Set(ids)
  }
  return {from,to,date,net:active(date),start,end,startIds:variable(from,start),endIds:variable(to,end),lift:o.lift,slow:speed(o.walk)===50,modes:o.modes,avoidEast:o.avoidEast,skipKamiida:o.skipKamiida}
 }
 function endpoint(ctx,i,time,inbound){
  const target=inbound?ctx.from:ctx.to
  const way=mall.lookup(stops[i],target,time-(inbound?3:0),ctx.slow,inbound)
  const base=target.landmark&&way?3+Math.ceil(way.ground*1.3/(ctx.slow?50:70)):(inbound?ctx.start:ctx.end)[i]
  return base+(way?.extra||0)
 }
 function passage(a,b,start,base,slow){
  if(a.code)return mall.lookup(a,b,start,slow,false)
  return mall.lookup(b,a,start+base-3,slow,true)
 }
 function connectionTime(a,b,at,base,slow,reverse){
  if(!reverse)return base+(passage(a,b,at,base,slow)?.extra||0)
  // 境界をまたぐ場合も、順方向で間に合う最後の出発を選ぶ。
  let duration=base
  while(duration<base+(passage(b,a,-at-duration,base,slow)?.extra||0))duration++
  return duration
 }
 // 各ラウンドは直前までの乗車で到達できる時刻を固定して読む。
 // 時刻を符号付きにすると、逆探索も同じ最小化・枝刈りで扱える。
 function scan(ctx,time,reverse=false,limit=5,bound=Infinity){
  const {net,slow,modes}=ctx,{trips}=net
  const sign=reverse?-1:1,origin=reverse?ctx.end:ctx.start,target=reverse?ctx.start:ctx.end
  if(!origin.some(Number.isFinite)||!target.some(Number.isFinite))return []
  const edges=reverse?net.backward:net.forward,{keys,offsets}=edges
  const allowed=modes?modes.reduce((m,k)=>m|masks[k],0):15
  const n=stops.length,board=new Int32Array(trips.length)
  let ready=origin.map(x=>sign*time+x),parents=Array(n),best=bound
  const entry=reverse?ctx.endIds:ctx.startIds,exit=reverse?ctx.startIds:ctx.endIds
  const direct=new Set()
  if(entry)for(const i of entry)ready[i]=Infinity
  const results=[],start=reverse?(offsets[time+1]??keys.length)-1:offsets[time]??keys.length
  for(let k=1;k<=limit;k++){
   board.fill(-1);direct.clear()
   const reached=new Float64Array(n).fill(Infinity),paths=Array(n),changed=[]
   let winner
   for(let h=start;h>=0&&h<keys.length;h+=sign){
    const at=edges.at[h]
    if(at>=best)break
    if(!(edges.mode[h]&allowed))continue
    const key=keys[h],id=key>>>16,a=edges.a[h]
    if(board[id]<0){
     if(edges.flags[h]&1)continue
     if(ready[a]>at||ctx.exact&&k===1&&ready[a]!==at){
      if(!entry?.has(a)||ctx.exact&&k>1)continue
      const leave=sign*time+endpoint(ctx,a,sign*at,!reverse)
      if(leave>at||ctx.exact&&leave!==at)continue
      direct.add(id)
     }
     if(ctx.skipKamiida&&stops[trips[id].ids[0]].code?.startsWith('K'))continue
     if(ctx.avoidEast&&stops[trips[id].ids[0]].code?.startsWith('H'))continue
     board[id]=(key&65535)+(reverse?1:0)
    }
    if(edges.flags[h]&2)continue
    const arrival=edges.arrival[h],b=edges.b[h]
    const cost=exit?.has(b)?endpoint(ctx,b,sign*arrival,reverse):target[b]
    if(ctx.first){
     const leave=-arrival-cost
     if(leave>=240&&leave<ctx.first.time)ctx.first.time=leave
    }
    const wins=!ctx.first&&arrival+cost<best
    if(arrival>=reached[b]&&!wins)continue
    const pos=board[id],t=trips[id],j=(key&65535)+(reverse?0:1)
    const path={id,i:reverse?j:pos,j:reverse?pos:j,parent:entry&&direct.has(id)?undefined:parents[t.ids[pos]]}
    if(wins){best=arrival+cost;winner=path}
    if(arrival>=reached[b])continue
    if(!paths[b])changed.push(b)
    reached[b]=arrival;paths[b]=path
   }
   if(winner)results.push({time:best*sign,path:winner,k})
   if(k===limit)break
   const next=ready.slice(),links=parents.slice()
   if(ctx.exact&&k===1)next.fill(Infinity)
   let improved=false
   for(const b of changed){
    if(reached[b]+2>=best)continue
    for(const edge of neighbours(b)){
     const a=edge[0],base=edge[slow?2:1]
     const v=reached[b]+(edge[3]&&!ctx.lift?connectionTime(stops[b],stops[a],reached[b],base,slow,reverse):base)
     if(v<next[a]){next[a]=v;links[a]=paths[b];improved=true}
    }
   }
   if(!improved)break
   ready=next;parents=links
  }
  return results
 }
 function itinerary(ctx,result,reverse){
  if(!result)return null
  const rides=[]
  for(let p=result.path;p;p=p.parent){
   const {id,i,j}=p,t=ctx.net.trips[id],a=t.ids[i],b=t.ids[j],from=stops[a],to=stops[b]
   let symbol=from.code?.[0]
   if(symbol==='M'&&stops[t.ids[i+1]].code[0]==='E')symbol='E'
   const note=t.notes?.[i]?.replace('*','')
   const circle=symbol==='M'||symbol==='E'&&from.up&&!note?(from.up?'右回り':'左回り'):''
   const head=t.head||(symbol==='H'?null:destinations[note])||(circle||t.cut?'':stops[t.ids.at(-1)].name)
   const through=symbol==='M'&&to.code[0]==='E'?'E':symbol==='E'&&to.code[0]==='M'&&to.code!=='M01'?'M':''
   const feed=meta?.feeds?.[t.feed]
   const ride={operator:feed?.org||(t.notes?'地下鉄':'市バス'),feed:t.feed,
    nickname:feed&&feed.feed!==feed.org&&/バス|号|船/.test(feed.feed)?feed.feed:'',
    reserve:!!(t.reserve||from.reserve||to.reserve||t.flags?.[i]&4||t.flags?.[j]&8),
    holidayWarning:feed&&uncertainHoliday(feed,ctx.date),through,kind:t.kind,id,i,j,a,b,from,to,line:t.line||lines[symbol],symbol,head,circle,platform:from.platform,
    depart:t.start+t.times[i],arrive:t.start+t.arrivals[j],count:j-i,intermediate:t.ids.slice(i+1,j).map(x=>stops[x].name),
    newYear:t.newYear,estimatedArrival:!!(t.notes||t.newYear)&&!t.cut&&j===t.ids.length-1}
   rides.push(ride)
  }
  if(!reverse)rides.reverse()
  const first=rides[0],last=rides.at(-1)
  const start=ctx.startIds?.has(first.a)?endpoint(ctx,first.a,first.depart,true):ctx.start[first.a]
  const end=ctx.endIds?.has(last.b)?endpoint(ctx,last.b,last.arrive,false):ctx.end[last.b]
  const depart=first.depart-start,arrive=last.arrive+end
  const legs=[]
  let walking=0
  function foot(from,to,start,duration,way){
   if(!duration)return
   walking+=duration
   const leg={kind:'walk',from,to,depart:start,arrive:start+duration,duration}
   if(way)leg[from.code?'outbound':'inbound']=way
   legs.push(leg)
  }
  const graph=!ctx.lift&&mall
  foot(ctx.from,first.from,depart,start,graph&&first.from.code&&graph.lookup(first.from,ctx.from,first.depart-3,ctx.slow,true))
  rides.forEach((r,i)=>{
   if(i){
    const prev=rides[i-1],base=transfer(prev.to,r.from,ctx.slow?'slow':'')
    const way=graph&&(prev.to.code||r.from.code)&&passage(prev.to,r.from,prev.arrive,base,ctx.slow)
    foot(prev.to,r.from,prev.arrive,base+(way?.extra||0),way)
   }
   legs.push(r)
  })
  foot(last.to,ctx.to,last.arrive,end,graph&&last.to.code&&graph.lookup(last.to,ctx.to,last.arrive,ctx.slow,false))
  return {serviceDate:ctx.date,depart,arrive,legs,walking,changes:rides.length-1,estimatedArrival:last.estimatedArrival}
 }
 function forward(ctx,at){
  return scan(ctx,at).map(r=>itinerary(ctx,scan(ctx,r.time,true,r.k,-at+1).at(-1),true)).reverse()
 }
 function lastDeparture(o){return arriveBy({...o,arriveAt:1800})}
 function firstDeparture(o){
  // 全ての乗車候補を逆にたどり、最初の便に限定して到着を最適化。
  const c=context(o),first={time:Infinity}
  scan({...c,first},1800,true)
  if(!Number.isFinite(first.time))return null
  const route=itinerary(c,scan({...c,exact:true},first.time).at(-1),false)
  // 逆方向に出て出発駅に戻る案は除く。
  if(route&&route.legs.filter(x=>x.kind!=='walk').slice(1).some(x=>x.intermediate.includes(c.from.name)||x.from.name===c.from.name))
   return forward(c,240)[0]||null
  return route
 }
 function arriveBy(o){
  const c=context(o),r=scan(c,o.arriveAt??o.arriveBy,true).at(-1)
  return r?itinerary(c,scan(c,r.time,false,r.k).at(-1),false):null
 }
 function plan(o){
  const c=context(o),at=o.departAt??tokyo().departAt
  const pareto=forward(c,at),options=[...pareto]
  if(pareto.length){
   const next=forward(c,pareto[0].depart+1)
   options.push(...next)
   if(next.length&&options.length<3)options.push(...forward(c,next[0].depart+1))
   if(!o.modes&&pareto[0].walking>0)for(const mode of ['bus','subway']){
    const alt=forward({...c,modes:[mode]},at)[0]
    if(alt&&alt.walking<pareto[0].walking&&alt.arrive<=pareto[0].arrive+30)options.push(alt)
   }
  }
  const d=metres(c.from,c.to)
  if(d<=1200&&(!o.modes||o.modes.includes('walk'))){
   let duration=Math.ceil(d/speed(o.walk)),outbound,inbound
   if(mall&&!o.lift){
    const station=p=>p.rail&&stops[p.ids?.find(i=>covered[i])]
    const a=station(c.from),b=station(c.to)
    if(a&&!c.to.rail)outbound=mall.lookup(a,c.to,at,c.slow,false)
    if(b&&!c.from.rail)inbound=mall.lookup(b,c.from,at+duration,c.slow,true)
    const way=outbound||inbound
    if(way&&way.minutes!=null)duration=Math.max(1,way.minutes+Math.ceil(way.ground*1.3/speed(o.walk)))
   }
   options.push({serviceDate:c.date,depart:at,arrive:at+duration,walking:duration,changes:0,
    legs:[{kind:'walk',from:c.from,to:c.to,depart:at,arrive:at+duration,duration,outbound,inbound}]})
  }
  const routes=options.filter((r,i)=>!options.some((s,j)=>s.depart>=r.depart&&s.arrive<=r.arrive&&s.changes<=r.changes&&
   (s.changes<r.changes||s.walking<=r.walking&&(s.depart>r.depart||s.arrive<r.arrive||s.walking<r.walking||j<i))))
   .sort((a,b)=>a.arrive-b.arrive||a.changes-b.changes||b.depart-a.depart)
  const reason=expiryNotice(o)||(pareto.length?'':lastDeparture(o)?'本日の運行は終了しました':'収録した時刻表では経路が見つかりません。Googleマップで確認してください。')
  const fewest=field=>routes.reduce((best,r)=>r[field]<best[field]?r:best,routes[0])
  const choices=[routes[0],fewest('changes'),fewest('walking'),routes.find(x=>x.depart>routes[0].depart),...routes]
  const selected=[...new Set(choices.filter(Boolean))].slice(0,4)
  return {routes:selected,pareto,reason,nextMorning:reason?firstDeparture({...o,serviceDate:shift(c.date,1)}):null}
 }
 function railConnections(o){
  const from=resolve(o.from),to=resolve(o.to)
  // 近鉄名古屋・近鉄八田は地下鉄ホームまで既存の時刻検索で到達できる。
  const untimed=g=>g.trains?.length&&!g.rail&&!g.timedRail&&!g.ids?.some(i=>stops[i].code)
  const reverse=!untimed(to)&&to.rail&&untimed(from)
  if(!reverse&&!untimed(to))return []
  const endpoint=reverse?from:to,other=reverse?to:from
  const ops=['JR','名鉄','近鉄'].filter(op=>endpoint.trains.includes(op)&&data.positions?.lines[op])
  if(ops.some(op=>other.operators?.includes(op)))return []
  if(o.kind==='last'||o.kind==='arrive')return ops.map(op=>({op,reverse}))
  return ops.flatMap(op=>{
   const pathFor=railPaths(data.positions.lines[op],groups,endpoint,op,reverse)
   const costs=new Float64Array(stops.length).fill(Infinity),choices=[]
   for(const station of groups){
    if(!station.trains.includes(op))continue
    const path=pathFor(station)
    if(!path?.cost)continue
    function add(s,i,walk){
     const duration=walk+(s.code?3:0)
     if(duration+path.cost>=costs[i])return
     costs[i]=duration+path.cost
     choices[i]={station,path,duration}
    }
    for(const i of station.ids||[])add(stops[i],i,0)
    nearby(station,400,(s,i)=>add(s,i,Math.ceil(metres(s,station)/speed(o.walk))))
   }
   // 一度の走査で全候補を比較し、経路復元前に鉄道分の重みを取り除く。
   const ctx=context(o),side=reverse?'start':'end'
   ctx[side]=costs;ctx[side+'Ids']=undefined
   const at=o.kind==='first'?240:o.departAt??tokyo().departAt
   // 帰りは接続時刻が不明。着時刻をずらして比較し、待ち時間の偏りを抑える。
   let result
   if(reverse){
    let best=Infinity
    const base=Math.max(360,at)
    for(const modes of o.modes?[o.modes]:[['subway'],undefined]){
     for(let end=base;end<=base+5;end++){
      const candidate=scan({...ctx,modes},end,true).at(-1)
      if(candidate&&end-candidate.time<best){
       result=candidate
       best=end-candidate.time
      }
     }
     if(result)break
    }
   }else result=scan(ctx,at).at(-1)
   if(!result)return []
   const {id,i,j}=result.path,index=ctx.net.trips[id].ids[reverse?i:j]
   const {station,path,duration}=choices[index],stop=stops[index]
   costs[index]=duration
   const point=stop.code&&station.ids?.includes(index)?resolve(stop.name):station
   ctx[reverse?'from':'to']=point
   const route=itinerary(ctx,result,reverse)
   const info={op,reverse,station,point,segments:path.segments,position:{line:path.segments.at(-1).line,from:path.from,changes:path.segments.length-1}}
   if(!reverse)return [{...info,route}]
   const directions=route.legs.filter(r=>r.kind!=='walk').map(r=>
    [r.from.name!==point.name&&r.from.name+'から',r.operator,r.line,r.circle].filter(Boolean).join(' ')+'（'+r.to.name+'方面）')
   return [{...info,directions}]
  })
 }
 return {groups,railConnections,expiryNotice,active,earliest:o=>forward(context(o),o.departAt)[0],plan,arriveBy,firstDeparture,lastDeparture}
}

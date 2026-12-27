import {clock} from './route-cards.js'
import {exitLabel} from './exits.js'
import {japanNow} from './search.js'

// 配列の順番が変わっても別の駅に化けないよう、表示名と識別情報から短い番号を作る。
// 末尾の検査値もリンクの欠落検出用。受信時には各項目を別途検証する。
function key(s){
 let h=2166136261
 for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)
 return h>>>0
}
function placeKey(g){
 if(g.bus)return key(['bus',g.name,g.lat,g.lon].join('/'))
 if(g.stationKeys)return key(['rail',g.name,g.area,g.area?g.operators:undefined].join('/'))
 return key(['place',g.name,g.mallExit,g.center].join('/'))
}
function pack(...fields){
 while(fields.length&&fields.at(-1)==null)fields.pop()
 return fields
}
function check(ok){
 if(!ok)throw new Error('共有経路を読み取れません')
}
function text(s,max=100){
 check(typeof s==='string'&&s.length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s))
 return s
}
function optional(s,max){
 if(s!=null)return text(s,max)
}
function time(s){
 if(s==null)return
 check(clock(s))
 return s
}
function point(name,y,x){
 check(Number.isInteger(y)&&Number.isInteger(x)&&Math.abs(y)<=90000000&&Math.abs(x)<=180000000)
 return {name:text(name,200),lat:y/1e6,lon:x/1e6}
}
function encodePayload(payload){
 const bytes=new TextEncoder().encode(JSON.stringify(payload))
 const body=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 return '#r=1.'+body+'.'+key(body).toString(36)
}
function payloadOf(hash){
 check(typeof hash==='string'&&hash.length<=32000)
 const match=/^#r=1\.([A-Za-z0-9_-]+)\.([a-z0-9]+)$/.exec(hash)
 check(match&&key(match[1]).toString(36)===match[2])
 const binary=atob(match[1].replaceAll('-','+').replaceAll('_','/'))
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0))))
 check(Array.isArray(data)&&data.length<=5)
 return data
}

export function routeLinks(net,groups,guide){
 const points=new Map()
 for(const g of [...groups,...net.stations,...net.busStops]){
  const id=placeKey(g)
  if(!points.has(id)||points.get(id)===g)points.set(id,g)
  else points.set(id,null)
 }
 function ref(g){
  if(!g)return
  if(g.gps)return ['gps',Math.round(g.lat*1e6),Math.round(g.lon*1e6)]
  if(g.placeId)return [g.bus?'gb':'g',g.placeId,g.name]
  if(g.exitStation&&g.exitNumber)return ['exit',g.exitStation,g.exitNumber]
  const id=placeKey(g),known=points.get(id)
  if(known&&known.name===g.name)return g.facility?['f',id,g.facility]:id
  if(!Number.isFinite(g.lat)||!Number.isFinite(g.lon))return ['name',g.name]
  return [g.bus?'bus':'point',g.name,Math.round(g.lat*1e6),Math.round(g.lon*1e6)]
 }
 function readRef(value){
  if(value==null)return
  if(typeof value==='number'){
   check(points.get(value))
   return points.get(value)
  }
  check(Array.isArray(value)&&value.length<=4)
  const [tag,a,b,c]=value
  if(tag==='f'){
   const station=points.get(a)
   check(station?.stationKeys)
   return {...station,facility:text(b)}
  }
  if(tag==='exit'){
   check(Object.hasOwn(guide.exits,text(a))&&Object.hasOwn(guide.exits[a],text(b,12)))
   const {lat,lon}=guide.exits[a][b]
   return {name:a+'駅 '+exitLabel(b),exitStation:a,exitNumber:b,lat,lon}
  }
  if(tag==='g'||tag==='gb'){
   check(/^[a-zA-Z0-9_-]+$/.test(text(a,512)))
   return {name:text(b,200),input:b,placeId:a,bus:tag==='gb'}
  }
  if(tag==='gps')return {...point('共有された出発地点',a,b),gps:true}
  if(tag==='name')return {name:text(a),bus:true}
  check(tag==='bus'||tag==='point')
  return {...point(a,b,c),bus:tag==='bus'}
 }
 function encode(route,includePrivate=false){
  const {nodes,rides,goal,slot,exit,lift,conditions={},stamp=japanNow(),onward}=route
  const foot=!!nodes[0].onFoot
  if(!includePrivate&&(nodes[0].station?.gps||foot&&slot))return
  const privateGoal=slot&&!includePrivate
  const rows=nodes.map((n,i)=>{
   if(foot&&i)return []
   const mode=foot?undefined:rides[i]?key(rides[i].id):n.busFrom?'b':
    n.raw?.includes('徒歩')?'w':n.raw?'?':undefined
   // 貼り付けの到着番線は未記載だと false、市バスの乗り場は空文字のことがある。
   const extra={k:n.kind,l:n.local,p:n.platform,a:n.arrivalPlatform,d:n.door,
    e:n.exit,i:n.indoorExit,s:n.service,h:rides[i]&&n.bound,t:n.terminal?.name,
    n:n.station||n.busFrom===n.name?undefined:n.name||n.label,
    b:n.busFrom?pack(n.busFrom,n.bus?.code||undefined,n.bus?.bound||undefined,n.bus?.boarding||undefined,
     ref(n.boardingStop),n.local?n.bus?.reference:undefined):undefined}
   for(const name of Object.keys(extra))if(!extra[name])delete extra[name]
   return pack(ref(n.station),mode,n.time||undefined,n.arrival||undefined,Object.keys(extra).length?extra:undefined)
  })
  const options=pack(conditions.mode||'now',conditions.date,conditions.time)
  const goalRef=privateGoal?undefined:ref(goal)
  const flags=Number(foot)+2*Number(!!lift)
  const info=pack(stamp.date,stamp.time,options[0]==='now'?undefined:options,
   !privateGoal&&onward&&onward!=='徒歩'?onward:undefined,includePrivate&&slot||undefined)
  const hash=encodePayload(pack(rows,flags,info,goalRef,privateGoal?undefined:exit))
  // 取り違える可能性がある場合は不完全なリンクを送らない。
  check(decode(hash))
  return hash
 }
 function decode(hash){
  try{
   const [rows,flags,info,g,x]=payloadOf(hash)
   check(Array.isArray(rows)&&rows.length>=2&&rows.length<=120&&Number.isInteger(flags)&&flags>=0&&flags<=3)
   check(Array.isArray(info)&&info.length<=5)
   const [date,at,opts,onward,slot]=info
   const day=d=>/^\d{4}-\d\d-\d\d$/.test(text(d,10))&&new Date(d).toISOString().slice(0,10)===d
   check(day(date)&&time(at)&&(!slot||['自宅','職場'].includes(slot)))
   check(onward==null||['自転車','車・送迎','バス'].includes(onward))
   check(opts==null||Array.isArray(opts))
   const [mode,d,t]=opts||['now']
   check(['arrival','departure','now','nowArrival','last','first'].includes(mode))
   if(['arrival','departure','last','first'].includes(mode))check(day(d))
   if(['arrival','departure'].includes(mode))check(time(t))
   const foot=!!(flags&1),goal=readRef(g)
   check(!goal?.gps&&(!foot||rows.length===2&&goal))
   const nodes=rows.map((row,i)=>{
    check(Array.isArray(row)&&row.length<=5)
    const [id,kind,when,arrival,m={}]=row
    check(m&&typeof m==='object'&&!Array.isArray(m))
    const station=readRef(id)
    check(!station?.gps||foot&&i===0)
    check(!station||station.stationKeys||station.bus||station.gps)
    check(m.k==null||m.k==='発'||m.k==='着')
    check(m.d==null||m.d==='左'||m.d==='右')
    const node={station,time:time(when),arrival:time(arrival),kind:m.k,local:m.l===true,
     platform:optional(m.p,48),arrivalPlatform:optional(m.a,48),door:m.d,
     exit:optional(m.e,12),indoorExit:optional(m.i),service:optional(m.s,32),bound:optional(m.h),
     name:optional(m.n),label:m.n}
    if(m.t){
     node.terminal=net.terminals.find(v=>v.name===m.t)
     check(node.terminal)
    }
    if(i===rows.length-1||foot)check(kind==null)
    else if(kind==='b'){
     check(Array.isArray(m.b))
     const [name,code,bound,boarding,boardingStop,reference]=m.b
     node.raw='バス'
     node.busFrom=text(name)
     node.name??=node.busFrom
     node.bus={code:optional(code,40),bound:optional(bound),boarding:optional(boarding)}
     if(reference!=null){
      check(Array.isArray(reference)&&reference.length<=32&&reference.every(t=>clock(t)))
      node.bus.reference=reference
     }
     node.boardingStop=readRef(boardingStop)
     check(!node.boardingStop||node.boardingStop.bus)
    }else if(kind==='w')node.raw='徒歩'
    else if(kind==='?')node.raw='この区間の詳細は元の経路でご確認ください'
    else check(Number.isInteger(kind))
    return node
   })
   if(foot){
    check(nodes[0].station)
    nodes[0].onFoot=true
   }else for(const [i,n] of nodes.slice(0,-1).entries()){
    if(n.raw)continue
    const a=n.station,b=nodes[i+1].station
    check(a?.stationKeys&&b?.stationKeys)
    const found=net.direct(a,b).filter(r=>key(r.id)===rows[i][1])
    check(found.length===1)
    n.lineId=found[0].id
   }
   return {nodes,goal,exit:optional(x),lift:!!(flags&2),stamp:{date,time:at},
    conditions:{mode,date:d,time:t},onward,slot}
  }catch{return null}
 }
 return {encode,decode}
}

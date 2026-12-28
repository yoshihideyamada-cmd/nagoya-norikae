import {busKey,distance,norm} from './places.js'
import {choices} from './lines.js'
import {parseItinerary,webStationLabel} from './itinerary.js'
import {navitimeURL} from './search.js'
import {clock,shortName} from './route-cards.js'
import {alightTime} from './route-share.js'

// 「名古屋駅（太閤通口）」と「名古屋駅（名古屋市営バスターミナル）」は別の乗り場。
function busPoint(node,net,boarding,near){
 const name=boarding?node.busFrom:node.label||node.name||node.station?.name
 if(!name)return
 const explicit=boarding?node.boardingStop:node.station
 const key=busKey(name)
 const exact=norm(name).replace(/[ヶけ]/g,'が')
 const matches=net.busStops.filter(s=>busKey(s.name)===key)
 const full=matches.filter(s=>norm(s.name).replace(/[ヶけ]/g,'が')===exact)
 if(full.length===1)return full[0]
 if(explicit?.bus&&Number.isFinite(explicit.lat)&&busKey(explicit.name)===key)return explicit
 const rows=full.length?full:matches
 if(rows.length===1)return rows[0]
 const ref=boarding&&node.terminal||near
 if(ref?.lat){
  const local=rows.filter(s=>distance(s,ref)<250)
  if(local.length===1)return local[0]
 }
}
function describe(nodes,rides,net){
 const legs=[]
 for(const [i,n] of nodes.slice(0,-1).entries()){
  const end=nodes[i+1],ride=rides[i]
  if(n.busFrom){
   const from=busPoint(n,net,true,nodes[i-1]?.station)
   const to=busPoint(end,net,false,nodes[i+2]?.station)
   const line=shortName(n.bus?.code),bound=shortName(n.bus?.bound)
   legs.push({i,from,to,bus:true,line,bound,label:line||bound||'バス',
    start:shortName(n.busFrom)||'乗車バス停',end:shortName(end.label||end.name)||'降車バス停'})
  }else if(ride){
   const dir=ride.ring?(ride.dir==='up'?' 右回り':' 左回り'):''
   const prefix=ride.symbol||ride.line.startsWith(ride.op)?'':ride.op+' '
   legs.push({i,from:ride.from,to:ride.to,id:ride.id,label:prefix+ride.line+dir})
  }else if(!n.raw?.includes('徒歩'))return []
 }
 return legs
}

// 全行程と各乗車区間を別々に検索する。徒歩連絡は全行程の接続時刻に含める。
export function lastPlan({nodes,rides,net,conditions,date,code}){
 if(nodes[0]?.onFoot)return []
 const legs=describe(nodes,rides,net)
 if(!legs.length)return []
 function task(parts){
  const from=parts[0].from,to=parts.at(-1).to
  if(!from||!to)return {legs:parts}
  const off=new Set(conditions?.off)
  if(parts.some(l=>l.bus))off.delete('mtrplbus')
  else{off.add('mtrplbus');off.add('intercitybus')}
  // 乗換回数を優先し、直通の終バスが鉄道＋長い徒歩に埋もれるのを避ける。
  const opts={mode:'last',date,order:'2',speed:conditions?.speed||'100',off:[...off]}
  const a=code(from),b=code(to)
  const buses=[from,to].map((s,i)=>!(i?b:a)&&s.bus&&s.operators&&Number.isFinite(s.lat)&&Number.isFinite(s.lon)
   ?{name:s.name,lat:s.lat,lon:s.lon,operators:s.operators}:undefined)
  const url=new URL(navitimeURL(a,b,from.name+(from.area||''),to.name+(to.area||''),opts))
  // 徒歩乗換は降車駅と乗車停留所の両方を渡す。経由地が3件を
  // 超えるときは各乗換の乗車側を優先し、結果は全区間で再照合する。
  const via=[]
  for(let i=1;i<parts.length;i++){
   const out=parts[i-1].to,enter=parts[i].from
   if(out&&(!enter||code(out)!==code(enter)))via.push({id:code(out),extra:!!enter&&!!code(enter)})
   if(enter)via.push({id:code(enter)})
  }
  const stops=via.filter(v=>v.id&&v.id!==a&&v.id!==b)
  while(stops.length>3){
   const remove=stops.findIndex(v=>v.extra)
   stops.splice(remove<0?1:remove,1)
  }
  stops.forEach((v,i)=>url.searchParams.set('thrStationCode'+(i+1),v.id))
  return {legs:parts,url:url.href,buses,ready:!!((a||buses[0])&&(b||buses[1]))}
 }
 return legs.length>1?[task(legs),...legs.map(l=>task([l]))]:[task(legs)]
}

const samePoint=(a,b)=>a&&b&&a.name===b.name&&a.lat===b.lat&&a.lon===b.lon
function sameLeg(a,b){
 if(!samePoint(a.from,b.from)||!samePoint(a.to,b.to)||a.bus!==b.bus)return false
 if(!a.bus)return a.id===b.id
 if(a.line)return a.line===b.line
 return !!a.bound&&a.bound===b.bound
}
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(-2))
// 同じ運行日の深夜便では 00:xx と 24:xx のどちらも使われる。
export function serviceMinutes(t){
 const n=minutes(t)
 return n<4*60?n+1440:n
}
export function serviceClock(t){
 const h=Number(t.slice(0,2))
 return (h>=24||h<4?'翌':'')+String(h%24).padStart(2,'0')+t.slice(-3)
}
function timing(nodes,legs){
 let prev=-1
 const rows=[]
 for(const [i,n] of nodes.entries()){
  const arrive=i?clock(alightTime(n)):''
  const depart=i<nodes.length-1&&n.kind!=='着'?clock(n.time):''
  if(i&&!arrive||i<nodes.length-1&&!depart)return
  for(const t of [arrive,depart]){
   if(!t)continue
   const m=serviceMinutes(t)
   if(m<prev)return
   prev=m
  }
  rows.push({depart,arrive})
 }
 const times=legs.map(l=>({departure:rows[l.i].depart,arrival:rows[l.i+1].arrive}))
 return {departure:times[0].departure,arrival:times.at(-1).arrival,legs:times}
}

// 終電検索が別路線・別系統を返すことがある。同一の乗車順を検証し、
// 区間別の時刻をつなぎ合わせて乗り継げると判断しない。
export function latestService(task,items,net){
 if(!Array.isArray(items))return
 let best,latest=-1
 for(const item of items){
  if(typeof item?.text!=='string'||item.text.length>20000||!Array.isArray(item.places))continue
  const {nodes,errors}=parseItinerary(item.text,net)
  if(!nodes||errors?.length||nodes.length<2||nodes.length!==item.places.length||
     !nodes.every((n,i)=>typeof item.places[i]==='string'&&n.label?.normalize('NFKC')===webStationLabel(item.places[i]).normalize('NFKC')))continue
  const rides=nodes.slice(0,-1).map((n,i)=>{
   if(n.raw)return
   const found=choices(net,n.station,nodes[i+1].station,n.hint)
   if(found.length===1)return found[0]
  })
  const legs=describe(nodes,rides,net)
  if(legs.length!==task.legs.length||!legs.every((l,i)=>sameLeg(task.legs[i],l)))continue
  const trip=timing(nodes,legs)
  if(!trip)continue
  const at=serviceMinutes(trip.departure)
  if(at>latest){latest=at;best=trip}
 }
 return best
}

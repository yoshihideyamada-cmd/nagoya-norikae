// 時刻表を使わない路線の接続検索。所要時間・運賃・実際の直通運転は推定しない。
import {distance} from './places.js'

const indices=new WeakMap()
function index(net){
 if(indices.has(net))return indices.get(net)
 // 名鉄名古屋→地下鉄名古屋のような乗換は、双方の路線を検索できる代表点へ。
 // 同名というだけでは接続しない。乗車位置・乗換案内と同じ地点を用いる。
 const hub=new Map(net.stations.map(s=>[s,s]))
 for(const s of net.stations)for(const a of net.sameHub(s))if(a!==s)hub.set(a,s)
 const lines=new Map(),facets=new Map()
 for(const r of net.routes)for(const s of r.stops){
  const h=hub.get(s)
  if(!lines.has(h)){
   lines.set(h,new Set())
   facets.set(h,new Set())
  }
  lines.get(h).add(r.stops)
  if(!r.through)facets.get(h).add(r.op+'/'+r.name)
 }
 const changes=[...facets].filter(([,set])=>set.size>1).map(([s])=>s)
 const point=s=>s&&!s.bus&&(hub.has(s)?s:net.stations.find(g=>
  g.name===s.name&&g.lat===s.lat&&g.lon===s.lon))
 const entry={hub,lines,changes,point}
 indices.set(net,entry)
 return entry
}
export function transferStation(net,ride){
 const {hub,point}=index(net)
 return hub.get(point(ride?.to))
}

// 途中の停車駅・通過駅も含めて、同じ地点を2度通る経路を除外。
function leg(r,hub){
 const i=r.stops.findIndex(g=>g.name===r.from.name&&g.lat===r.from.lat&&g.lon===r.from.lon)
 const stops=[]
 let meters=0
 for(let j=0;j<=r.steps;j++){
  const g=r.stops[(i+j)%r.stops.length]
  if(j)meters+=distance(stops.at(-1),g)||0
  stops.push(g)
 }
 return {ride:r,path:stops.map(g=>hub.get(g)),meters}
}

export function localRoutes(net,from,to,options={}){
 const {hub,lines,changes,point}=index(net)
 const a=point(from),b=point(to)
 if(!a||!b||hub.get(a)===hub.get(b))return []
 const ids=new Map(),found=[]
 function links(x,y){
  const start=lines.get(hub.get(x)),end=lines.get(hub.get(y))
  if(!start||!end||![...start].some(line=>end.has(line)))return []
  // 名鉄の重複区間などで、同じ会社・同じ駅順の複数の路線名は一つにする。
  const seen=new Set(),out=[]
  for(const r of net.direct(x,y)){
   if(r.name==='東海道新幹線'&&options.off?.includes('sprexprs'))continue
   if(r.ring&&r.steps>r.stops.length/2+2)continue
   const l=leg(r,hub)
   const key=r.op+'/'+l.path.map(s=>{
    if(!ids.has(s))ids.set(s,ids.size)
    return ids.get(s)
   }).join('.')
   if(seen.has(key))continue
   seen.add(key)
   out.push(l)
  }
  return out
 }
 function add(...legs){
  const seen=new Set([hub.get(a)])
  let hops=0,meters=0,changes=0
  for(const [i,l] of legs.entries()){
   const r=l.ride,last=legs[i-1]?.ride
   if(i){
    if(legs.slice(0,i).some(x=>x.ride.op===r.op&&x.ride.name===r.name))return
    changes+=(r.op===last.op?4:6)+(last.to.name===r.from.name?0:2)
   }
   for(let j=1;j<l.path.length;j++){
    const h=l.path[j]
    if(seen.has(h))return
    seen.add(h)
   }
   hops+=r.steps
   meters+=l.meters
  }
  // 乗換の負担・路線上の駅間数・駅間距離を合算した相対値。分や円ではない。
  // 1駅だけ乗るために前後で乗り換える案は、同程度の候補より後にする。
  if(legs.length===3&&legs[1].ride.steps===1)changes+=4
  found.push({rides:legs.map(l=>l.ride),meters,hops,score:hops*.5+meters/1000+changes})
 }
 const direct=links(a,b)
 for(const x of direct)add(x)
 const first=[],last=[]
 if(!direct.length||direct[0].ride.steps>2){
  for(const h of changes){
   if(h===hub.get(a)||h===hub.get(b))continue
   const before=links(a,h),after=links(h,b)
   if(before.length)first.push([h,before])
   if(after.length)last.push([h,after])
   for(const x of before)for(const y of after)add(x,y)
  }
 }
 if(!direct.length||direct[0].ride.steps>8){
  for(const [h,before] of first)for(const [k,after] of last){
   if(h===k)continue
   for(const y of links(h,k))for(const x of before)for(const z of after)add(x,y,z)
  }
 }
 if(!found.length)return []
 const best=Math.min(...found.map(f=>f.score))
 const shortest=Math.min(...found.map(f=>f.meters))
 // 直通で行けるのに途中で同一区間を乗り直す候補などを除く。
 const ranked=found.filter(f=>f.score===best||f.score<=best*1.35+2&&f.meters<=shortest*1.45+2000&&
  !found.some(g=>g.rides.length<f.rides.length&&g.hops<=f.hops+1&&g.meters<=f.meters*1.12+500))
 ranked.sort((x,y)=>(String(options.order)==='2'&&x.rides.length-y.rides.length)||
  x.score-y.score||x.rides.length-y.rides.length)
 return ranked.slice(0,4).map(f=>f.rides)
}

import {distance} from './places.js'

export function navitimeName(name,names={}){
 return Object.hasOwn(names,name)?names[name]:name
}

export function navitimeURL(from,to,names={}){
 const encode=name=>encodeURIComponent(navitimeName(name,names))
 return 'https://www.navitime.co.jp/transfer/searchlist?orvStationName='+encode(from)+'&dnvStationName='+encode(to)
}

export function nearby(net,point,limit=4,radius=3000){
 if(!point)return []
 if(point.stationKeys&&!point.facility){
  const station=net.stations.find(g=>g.name===point.name&&g.lat===point.lat&&g.lon===point.lon)
  return station?[{station,meters:0,operators:station.operators}]:[]
 }
 const rows=[],seen=new Set()
 for(const station of net.stations){
  if(seen.has(station))continue
  const hub=net.sameHub(station)
  for(const member of hub)seen.add(member)
  const meters=distance(station,point)
  if(!Number.isFinite(meters)||meters>radius)continue
  rows.push({station,meters,operators:[...new Set(hub.flatMap(s=>s.operators))]})
 }
 return rows.sort((a,b)=>a.meters-b.meters).slice(0,limit)
}

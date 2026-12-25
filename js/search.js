import {distance} from './places.js'

export function navitimeURL(from,to,fromName,toName){
 const valid=code=>typeof code==='string'&&/^\d{8}$/.test(code)
 const direct=valid(from)&&valid(to)
 const url=new URL('https://www.navitime.co.jp/transfer/'+(direct?'searchlist':''))
 if(valid(from))url.searchParams.set('orvStationCode',from)
 if(valid(to))url.searchParams.set('dnvStationCode',to)
 if(!direct&&valid(from)&&fromName)url.searchParams.set('orvStationName',fromName)
 if(!direct&&valid(to)&&toName)url.searchParams.set('dnvStationName',toName)
 return url.href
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

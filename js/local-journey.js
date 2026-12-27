import {busJourneys,interchangePoints} from './bus-schedule.js'
import {localRoutes,transferStation} from './local-routes.js'
import {distance} from './places.js'

// 鉄道の発着時刻との接続を保証しない。混合候補の時刻は市バス区間の参考として分ける。
export function busOptions(net,data,from,to,options,now){
 const result=busJourneys(data,from,to,options,now)
 const connections=[]
 if(!!from.bus===!!to.bus||['date','disabled'].includes(result.error))return {...result,connections}
 const first=!!from.bus,rail=first?to:from,stop=first?from:to
 const direct={...options,directOnly:true}
 const candidates=[],points=interchangePoints(data,stop,first)
 const grouped=new Set()
 for(const hub of net.stations){
  if(!Number.isFinite(hub.lat)||grouped.has(hub)||distance(hub,rail)<550||distance(hub,stop)<350)continue
  if(!points.some(p=>Math.abs(p.lat-hub.lat)<.005&&distance(p,hub)<=500))continue
  for(const member of net.sameHub(hub))grouped.add(member)
  const {routes}=busJourneys(data,first?from:hub,first?hub:to,direct,now)
  if(!routes.length)continue
  const bus=routes[0][0]
  const boarding=first?bus.to:bus.from
  if(distance(boarding,hub)>500||result.routes.some(r=>r[0].from.name===bus.from.name&&r.at(-1).to.name===bus.to.name))continue
  const rides=localRoutes(net,first?hub:from,first?to:hub,options)[0]
  if(!rides)continue
  const score=rides.reduce((n,r)=>n+r.steps,0)+7*(rides.length-1)+bus.stops*.8+distance(boarding,hub)/100
  const times=routes.map(([leg])=>leg).filter(l=>l.line===bus.line&&l.headsign===bus.headsign&&l.platform===bus.platform).map(l=>l.departure)
  candidates.push({hub,first,rides,bus,times,score})
 }
 for(const c of candidates.sort((a,b)=>a.score-b.score)){
  if(connections.some(x=>x.bus.from.name===c.bus.from.name&&x.bus.to.name===c.bus.to.name))continue
  connections.push(c)
  if(connections.length===3)break
 }
 return {...result,connections}
}

export const cityBusPlatform=l=>l.platform?l.platform+'番のりば':''

export function journeyNodes(net,from,to,{rides=[],legs=[],hub,first=false,times}){
 const rail=rides.map((r,i)=>({station:i?transferStation(net,rides[i-1]):first?hub:from,lineId:r.id,local:true}))
 if(rides.length)rail.push({station:hub&&!first?hub:to})
 const bus=legs.map((l,i)=>{
  const terminal=l.from.name==='名古屋駅'&&+l.platform>=1&&+l.platform<=12?
   net.terminals.find(t=>t.name==='名古屋駅 市バスターミナル'):undefined
  return {station:l.from,name:l.from.name,local:true,raw:'バス',busFrom:l.from.name,terminal,
   arrival:legs[i-1]?.arrival,time:hub?undefined:l.departure,kind:'発',platform:cityBusPlatform(l),
   bus:{code:l.line,bound:l.headsign+'行',service:'名古屋市バス・'+l.stops+'停留所',reference:times}}
 })
 if(bus.length){
  const last=legs.at(-1)
  const station=last.to
  bus.push({station,name:station.name,local:true,time:hub?undefined:last.arrival,arrival:hub?undefined:last.arrival,kind:'着'})
 }
 if(!hub)return rail.length?rail:bus
 const [before,after]=first?[bus,rail]:[rail,bus]
 before.at(-1).raw='徒歩'
 return before.concat(after)
}

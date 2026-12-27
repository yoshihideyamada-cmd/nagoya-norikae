import {localRoutes} from './local-routes.js'
import {busJourneys} from './bus-schedule.js'
import {subwayArrival} from './map-times.js'
import {distance} from './places.js'
import {japanNow} from './search.js'

export const awards=['near','fast','few']
export const awardNames={near:'直線最短',fast:'最速目安',few:'乗換最少'}

// 空欄と比較対象が1件しかない場合は順位を付けない。同値なら全てに印を出す。
export function awardStops(rows){
 for(const row of rows)row.awards=[]
 for(const key of awards){
  const values=rows.map(row=>row[key]).filter(Number.isFinite)
  const min=values.length>=2?Math.min(...values):Infinity
  for(const row of rows){
   if(Number.isFinite(min)&&row[key]===min)row.awards.push(key)
  }
 }
 return rows
}

const minute=time=>Number(time.slice(0,2))*60+Number(time.slice(3))
const walking=(meters,speed)=>Math.ceil(meters*1.3/67*Number(speed||100)/100)

export function compareStop(net,from,goal,row,conditions,now,subway,bus){
 const {station:to,meters}=row
 const options={...conditions,order:'2'}
 const timed=['now','first','departure'].includes(options.mode)&&!goal.facility
 const walk=walking(meters,options.speed)
 const changes=[],arrival=[]
 if(!from)return {}
 if(from===to){
  const start=options.mode==='now'?japanNow(now.getTime()).time:options.mode==='departure'?options.time:null
  return {few:0,fast:timed&&start?minute(start)+walk:undefined}
 }
 if(!from.bus&&!to.bus){
  for(const rides of localRoutes(net,from,to,options)){
   changes.push(rides.length-1)
   if(!timed||!subway)continue
   const at=subwayArrival(subway,rides,options,now)
   if(Number.isFinite(at))arrival.push(at+walk)
  }
 }else if(bus&&!options.off?.includes('mtrplbus')){
  // 駅から市バスへ歩く場合、乗り場に間に合わない便を比較に含めない。
  const time=options.mode==='now'?japanNow(now.getTime()).time:options.time
  const start=options.mode==='first'?0:time?minute(time):0
  const {routes}=busJourneys(bus,from,to,{...options,order:'4'},now)
  for(const legs of routes){
   const first=legs[0],last=legs.at(-1)
   const lead=from.bus?0:walking(distance(from,first.from),options.speed)
   const dep=minute(first.departure)
   if(timed&&dep<start+lead)continue
   changes.push(legs.length-1)
   if(!timed)continue
   const at=minute(last.arrival)
   arrival.push((at<dep?at+1440:at)+walking(distance(last.to,goal),options.speed))
  }
 }
 return {fast:arrival.length?Math.min(...arrival):undefined,few:changes.length?Math.min(...changes):undefined}
}

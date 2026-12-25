import {createRouter} from './router.js'
import {schedule,shift,tokyo} from './date.js'
import {specialDay,annotate,prioritize,usesEast,annual,overnightNotice} from './special.js'
async function read(name){
 const r=await fetch(new URL('../data/'+name+'.json',import.meta.url))
 if(!r.ok)throw Error()
 return r.json()
}
try{
 const [meta,stations,trips,guide,rules,underground]=await Promise.all(['meta','stations','trips','station-guide','special-days','underground'].map(read))
 const router=createRouter({...stations,...trips,meta,guide,underground})
 router.active(tokyo().serviceDate)
 postMessage({groups:router.groups,guide:{...guide,positions:stations.positions,links:stations.links}})
 self.onmessage=({data:o})=>{
  try{
   const {special,expired}=schedule(o.serviceDate,meta)
   const day=specialDay(o.serviceDate,rules)
   const notice=router.expiryNotice(o)
   const connections=notice?[]:router.railConnections(o)
   if(connections.length){
    for(const c of connections)annotate(c.route,day)
    const alternatives=o.kind==='plan'&&router.lastDeparture(o)?router.plan(o).routes:[]
    for(const route of alternatives)annotate(route,day)
    postMessage({o,connections,alternatives,routes:[],day,special,expired})
    return
   }
   const last=router.lastDeparture(o)
   let routes,reason='',nextMorning
   if(o.kind==='plan')({routes,reason,nextMorning}=router.plan(o))
   else{
    const route=o.kind==='last'?last:o.kind==='first'?router.firstDeparture(o):router.arriveBy(o)
    routes=route?[route]:[]
    if(!route)reason=last?'指定した時刻には間に合いません。到着時刻を遅くしてください。':'収録した時刻表では経路が見つかりません。Googleマップで確認してください。'
   }
   if(notice)reason=notice
   if(!nextMorning)nextMorning=router.firstDeparture({...o,serviceDate:shift(o.serviceDate,1)})
   if(day.east&&!day.timetable&&o.kind==='plan'&&routes.length&&usesEast(routes[0]))
    routes=prioritize(routes,router.earliest({...o,avoidEast:true}))
   for(const route of [...routes,last])annotate(route,day)
   if(nextMorning)annotate(nextMorning,specialDay(nextMorning.serviceDate,rules))
   const overnightLine=x=>x.kind==='subway'&&x.symbol!=='K'
   const onlyNight=r=>r?.legs.some(overnightLine)&&r.legs.every(x=>x.kind==='walk'||overnightLine(x))
   const night=day.overnight&&!!(onlyNight(last)||last&&!o.modes&&
    onlyNight(router.lastDeparture({...o,modes:['subway'],skipKamiida:true})))
   const previous=specialDay(shift(o.serviceDate,-1),rules)
   const dawn=previous.overnight&&['plan','arrive'].includes(o.kind)&&o.departAt<360&&
    !!last?.legs.some(overnightLine)
   if(night&&o.kind==='last')routes=[]
   if(night&&(o.kind==='last'||reason==='本日の運行は終了しました'))
    reason=day.timetable?overnightNotice:annual
   postMessage({o,night,dawn,day,last,routes,reason,nextMorning,special,expired})
  }catch{postMessage({error:true})}
 }
}catch{postMessage({loadError:true})}

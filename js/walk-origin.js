import {distance} from './places.js'
import {isOpen,exitLabel} from './exits.js'
import {subwayExitWay} from './guide.js'
import {railGuide} from './positions.js'

// 駅から歩き始める場合は到着ホーム・進行方向を仮定しない。改札・出口以降だけを使う。
export function walkOrigin(data,guide,railExits,graph,station,target,lift,time,date){
 if(station.gps||station.bus)return {origin:station,label:station.name+(station.bus?'（バス停）':'')}
 const exits=[],stops=(station.ids||[]).map(i=>data.stops[i])
 const add=x=>{
  if(!Number.isFinite(distance(x.origin,target)))return
  if(exits.some(e=>e.label===x.label&&distance(e.origin,x.origin)<15))return
  exits.push({...x,m:distance(x.origin,target)})
 }
 for(const stop of stops){
  const way=graph.lookup(stop,target,time,date)
  if(way?.direct||way?.center)return {way}
  for(const x of graph.outdoor(stop,target,time,date))add(x)
 }
 for(const [number,origin] of Object.entries(guide.exits[station.name]||{})){
  if(!stops.length||!isOpen(origin,time,undefined,date))continue
  const gate=stops.flatMap(s=>guide.platforms[s.code]?.gates||[]).find(g=>g.exits.includes(number))
  add({number,origin,label:exitLabel(number),lift:origin.elevator,way:subwayExitWay(gate?.name,origin,number,lift)})
 }
 for(const op of station.trains||[]){
  const rail=railGuide(data.positions,railExits,{op,to:station,walkingStart:true},lift,null,target,graph,time,null,date)
  if(rail.way?.direct||rail.way?.center)return {way:rail.way}
  for(const x of rail.exits||[])add({...rail.select(x),op})
 }
 exits.sort((a,b)=>(lift&&Number(!!b.lift)-Number(!!a.lift))||a.m-b.m)
 const requested=exits.find(x=>target.mallExit&&x.mallExit===target.mallExit||
  target.exitStation===station.name&&target.exitNumber&&x.number===target.exitNumber)
 const candidates=requested?[requested]:exits.filter(x=>!lift||!exits[0].lift||x.lift).slice(0,5)
 if(!candidates.length)return {origin:station,label:station.name+'駅付近',estimated:true}
 return {exits,candidates,select:x=>x}
}

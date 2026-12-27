import {distance} from './places.js'
import {isOpen} from './exits.js'

export const position=p=>p<.18?'いちばん前のほう':p<.40?'前より':p<=.60?'まん中あたり':p<=.82?'後ろより':'いちばん後ろのほう'
export function trainBand(text){
 const range=text.includes('まん中')?'middle':text.includes('後ろ')?'back':'front'
 return range+(text.includes('いちばん')?' edge':'')
}

const gateName=name=>name?.split('・')[0]
const closest=(values,point=.5)=>values.filter(Number.isFinite)
 .sort((a,b)=>Math.abs(a-point)-Math.abs(b-point))[0]

export function railGuide(data,coordinates,ride,lift,next,target,graph,time,boardingGate,date){
 const matches=s=>s.operator===ride.op&&s.name===ride.to.name
 const station=coordinates.stations.find(matches)
 const entry=data.stations.find(s=>matches(s)&&s.from===ride.previous&&!('hidden' in s))
 const spots=entry?.spots||[]
 const gates=station?.gates||[]
 const exits=station?.exits||[]
 const names=new Set(gates.map(g=>gateName(g.name)))
 if(!names.size){
  for(const x of [...exits,...spots])if(x.gate)names.add(gateName(x.gate))
 }
 const single=names.size===1?[...names][0]:undefined
 function select(x){
  const expressExit=ride.op==='JR'&&ride.to.name==='名古屋'&&/新幹線/.test(ride.name||ride.line)&&
   !x?.way&&['太閤通口','桜通口'].includes(x?.label)
  const gate=expressExit?'新幹線北口':gateName(x?.way?.gate||x?.gate)
  const steps=gate?[gate+'を出る']:[]
  const approach=lift&&x?.origin?.liftApproach||x?.origin?.approach
  if(x?.outside&&approach)steps.push(approach)
  if(x?.outside)steps.push(x.origin.approximate?x.label+'へ進む':x.label+'から外へ')
  const way=x?.way||{gate,steps}
  const boardingGate=gate||single
  const result={mallExit:undefined,...x,way,board:undefined}
  if(!entry)return result
  const unnamed=!next&&spots.every(s=>!s.gate)&&spots.some(s=>s.out)
  const stairs=spots.filter(s=>boardingGate?
   gateName(s.gate)===boardingGate||(!s.gate&&(single===boardingGate||unnamed)):!s.gate)
  // 上りはエスカレーターを優先。下りは上り専用のことがあるため、階段もある所を優先する。
  const ease=s=>!next&&s.by?.includes(s.step==='up'?'es':'st')
  const spot=stairs.filter(s=>Number.isFinite(s.pos))
   .sort((a,b)=>!!ease(b)-!!ease(a)||Math.abs(a.pos-.5)-Math.abs(b.pos-.5))[0]
  const pos=spot?.pos
  const guided=spot?.out&&(spot.step||spot.out==='level')
  if(!boardingGate&&!next&&!guided)return result
  // 駅のEVが別の改札にしか通じない場合は、選択した改札側の設備を優先。
  const otherGate={
   'JR:千種':'地下改札口','JR:大曽根':'南改札','JR:裾野':'東口',
   '名鉄:名鉄名古屋':'北改札','名鉄:上小田井':'北改札口','名鉄:東岡崎':'中央改札口'
  }[ride.op+':'+ride.to.name]
  const ev=lift&&!(otherGate&&otherGate===boardingGate)&&!['名鉄名古屋北','金山名鉄'].includes(way.start)?
   closest(entry.elevators||[],pos):undefined
  if((ev??pos)==null)return result
  const prefix=['osm','figure'].includes(entry.src)?'おおよそ・':''
  const board={text:prefix+position(ev??pos),liftNote:ev!=null?'エレベーターの近く':''}
  if(ev!=null)board.landing=ev
  if(!next&&guided&&ev==null)Object.assign(board,{spot,doorSide:entry.doorSide})
  return {...result,board}
 }
 if(boardingGate)return select({gate:boardingGate})
 if(next){
  // 同じ事業者の同じ駅で列車を乗り継ぐとき、唯一の改札でも出場とは限らない。
  if(next.op===ride.op&&next.from?.name===ride.to.name)return {way:{steps:[]}}
  const match=spots.find(s=>s.gate?.split('・').slice(1).some(t=>t.includes(next.op)||next.line&&t.includes(next.line)))
  return select({gate:gateName(match?.gate)||single})
 }
 if(!target){
  if(single)return select({gate:single})
  const fallback=select()
  return fallback?.board?fallback:{needsGoal:!!entry}
 }
 const options=(points,outside)=>points.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&isOpen(p,time)&&
  (!p.from||ride.walkingStart||p.from.includes(ride.previous)))
  .map(origin=>({origin,label:outside?origin.name:gateName(origin.name),
   gate:outside?gateName(lift&&origin.liftGate||origin.gate):origin.name,outside,lift:origin.elevator,m:distance(origin,target)}))
  .sort((a,b)=>a.m-b.m)
 let choices=options(exits,true)
 if(!choices.length)choices=options(gates,false)
 if(graph?.has(ride.to.name)){
  const stop={name:ride.to.name,operator:ride.op}
  const way=graph.lookup(stop,target,time,date)
  if(way?.direct||way?.center)return select({way})
  for(const x of graph.outdoor(stop,target,time,date)){
   const same=choices.findIndex(p=>p.label.replaceAll(' ','')===x.label.replaceAll(' ',''))
   if(same>=0)choices.splice(same,1)
   choices.push({...x,m:distance(x.origin,target)})
  }
  choices.sort((a,b)=>a.m-b.m)
 }
 // EV優先の既定値は地上まで行ける南口。北口を明示した場合も徒歩の起点を勝手に変えない。
 if(lift&&ride.op==='JR'&&ride.to.name==='富士'){
  for(const x of choices)if(x.label==='南口')x.lift=true
 }
 const accessible=lift&&choices.some(x=>x.lift===true)
 const specific=target.mallExit&&choices.find(x=>x.mallExit===target.mallExit)
 const candidates=specific?[specific]:choices.filter(x=>!accessible||x.lift===true).slice(0,5)
 return {...select(candidates[0]||{gate:single}),exits:choices,candidates,select}
}

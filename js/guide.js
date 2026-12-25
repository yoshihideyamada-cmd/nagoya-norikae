import {distance} from './places.js'

const family=line=>line==='E'?'M':line
const direction=stop=>stop.up?'up':'down'
const minutes=s=>s.split(':').reduce((h,m)=>60*Number(h)+Number(m))
export function isOpen({open,close},arrival){
 // 片側しか記載がない場合は運行日の端までとする。
 const start=open?minutes(open):240
 let end=close?minutes(close):1680
 if(end<=start)end+=1440
 if(!open&&!close)return true
 const t=arrival%1440
 return [t,t+1440].some(x=>x>=start&&x<end)
}
export function nearestExit(exits,gates,target,arrival){
 const sorted=Object.entries(exits||{}).filter(([,p])=>Number.isFinite(p.lat)&&Number.isFinite(p.lon))
  .map(([number,p])=>({number,...p,m:distance(p,target)})).sort((a,b)=>a.m-b.m)
 const first=sorted[0],best=sorted.find(p=>isOpen(p,arrival))
 const closed=first&&first!==best?first:null
 const partial=!gates.length||gates.some(g=>g.exits.some(n=>!sorted.some(p=>p.number===n)))
 return {best,closed,partial}
}

export function boarding(platform,dir,{transfer,exit,elevator,gateName}={}){
 if(!platform)return
 const {doorsPerCar,doorsPerTrain,gates,transfers}=platform
 const by=(n,type)=>platform[dir].some(x=>x.door===n&&x.by.includes(type))
 let doors,reason
 if(transfer){
  const match=transfers.find(t=>t.dir===dir&&family(t.toLine)===family(transfer.symbol)&&
   (t.toDir==='*'||t.toDir===direction(transfer.from)))
  if(match){doors=match.doors;reason=transfer.line+'への乗りかえが近い'}
 }else if(gateName){
  doors=gates.find(g=>g.name===gateName)?.[dir]
  if(!doors?.length)return
  reason=(exit?'駅の'+exit+'番出口に通じる':'')+gateName+'が近い'
 }else if(exit){
  const gate=gates.find(g=>g.exits.includes(exit))
  if(gate){doors=gate[dir];reason='駅の'+exit+'番出口に通じる'+gate.name+'が近い'}
 }
 if(!doors&&!gates.length){
  doors=(elevator?['ev','es','st']:['es','st']).flatMap(type=>platform[dir].filter(x=>x.by.includes(type)).map(x=>x.door))
 }
 if(!doors)return
 const candidates=[...new Set(doors)].filter(n=>Number.isInteger(n)&&n>0&&n<=doorsPerTrain)
 if(elevator)candidates.sort((a,b)=>Number(by(b,'ev'))-Number(by(a,'ev')))
 const [door,second]=candidates
 if(!door)return
 const lift=elevator&&by(door,'ev')
 if(!reason)reason=lift?'エレベーターの近く':'階段・エスカレーターの近く'
 else if(lift)reason+='（エレベーターの近く）'
 return {door,second,car:Math.ceil(door/doorsPerCar),doorsPerCar,doorsPerTrain,reason}
}

// 出口の網羅性は駅全体で判定する。乗り口は降りるホームの情報だけを使う。
export function stationGates(platforms,stops){
 const gatesByName={}
 for(const {code,name,up} of stops)if(code&&up)
  (gatesByName[name]??=[]).push(...(platforms[code]?.gates||[]))
 return gatesByName
}

export function railOptions(links,legs){
 const ride=legs.findLast(x=>x.kind!=='walk'),target=legs.at(-1)?.to
 if(ride?.kind!=='subway'||!target.rail||ride.to.name!==target.name)return []
 const code=ride.to.code==='E01'?'M01':ride.to.code
 return links.filter(l=>l.platform===code).flatMap(l=>l.operators)
}
function railBoard(platform,link,up,elevator){
 const ev=up?link.evUp:link.evDown
 const [door,second]=elevator&&ev.length?ev:up?link.up:link.down
 const {doorsPerTrain,doorsPerCar}=platform
 const reason=link.operators.join('・')+'への乗りかえが近い（'+link.gate+'）'
 return {door,second,doorsPerTrain,doorsPerCar,car:Math.ceil(door/doorsPerCar),reason,
  exit:link.exit,liftNote:elevator?(ev.length?'エレベーターの近く':'エレベーターは駅の案内で確認'):''}
}
export function guidance({platforms,exits,links=[]},legs,i,elevator,operator){
 const {to,arrive}=legs[i],platform=platforms[to.code==='E01'?'M01':to.code]
 const way=!elevator&&legs[i+1]?.outbound
 if(way)return {board:way.gate?boarding(platform,direction(to),{gateName:way.gate,exit:way.number}):undefined}
 const next=legs.slice(i+1).find(x=>x.kind!=='walk')
 const transfer=next?.kind==='subway'&&next.from.name===to.name?next:null
 const target=next?.from||legs.at(-1).to
 const station=!next&&target.rail&&target.name===to.name
 const op=target.rail?(station&&operator):target.jr?'JR':target.meitetsu?'名鉄':target.kintetsu?'近鉄':null
 const code=to.code==='E01'?'M01':to.code
 const link=!next&&op&&links.find(l=>l.platform===code&&l.operators.includes(op))
 if(link&&platform)return {board:railBoard(platform,link,to.up,elevator)}
 let exit
 if(!transfer&&!station&&target!==to){
  const gates=platform?.gates||[]
  const local=Object.fromEntries(Object.entries(exits[to.name]||{}).filter(([n])=>gates.some(g=>g.exits.includes(n))))
  exit=nearestExit(local,gates,target,arrive)
  exit.destination=next?.kind==='bus'?target.name+'のバス停':'目的地'
 }
 const board=boarding(platform,direction(to),{transfer,exit:exit?.best?.number,elevator})
 return {exit,board}
}

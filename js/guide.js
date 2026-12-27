import {distance} from './places.js'
import {position} from './positions.js'
import {exitLabel,isOpen} from './exits.js'
export {exitLabel,isOpen}

const family=line=>line==='E'?'M':line
const direction=stop=>stop.up?'up':'down'
export function nearestExit(exits,gates,target,arrival,date){
 const sorted=Object.entries(exits||{}).filter(([,p])=>Number.isFinite(p.lat)&&Number.isFinite(p.lon))
  .map(([number,p])=>({number,...p,m:distance(p,target)})).sort((a,b)=>a.m-b.m)
 const first=sorted[0],best=sorted.find(p=>isOpen(p,arrival,undefined,date))
 const closed=first&&first!==best?first:null
 const partial=!gates.length||gates.some(g=>!g.exits.length||g.exits.some(n=>!sorted.some(p=>p.number===n)))
 return {best,closed,partial}
}

const centerFirst=count=>(a,b)=>Math.abs(2*a-count-1)-Math.abs(2*b-count-1)
// 同じドアのそばに別の改札や乗換用のEVもある。改札別の記録があればそちらを優先する。
function liftDoors(platform,dir,gate){
 if(!gate)return []
 if(gate?.liftDoors)return gate.liftDoors[dir]||[]
 // 改札が一つなら、改札別の階段の表から漏れたホームのEVも候補にできる。
 return platform[dir].filter(x=>x.by.includes('ev')&&
  (platform.gates.length===1||gate[dir].includes(x.door))).map(x=>x.door)
}
export function exitGate(platform,dir,number,elevator=false){
 const matches=platform?.gates.filter(g=>g.exits.includes(number))||[]
 return matches.find(g=>elevator&&liftDoors(platform,dir,g).length)
  ||matches.find(g=>g[dir].length)||matches[0]
}

export function subwayExitWay(gate,origin,number,elevator){
 const steps=gate?[gate+'を出る']:[]
 const approach=elevator&&origin?.liftApproach||origin?.approach
 if(approach)steps.push(approach)
 steps.push('駅の'+exitLabel(number)+'から外へ出る')
 return {gate,steps}
}

// 位置の記録が無い出口を地図上の駅中心と混同しない。
export function walkingStart(info,station){
 if(info.origin||info.way?.direct||info.way?.center||
    !Number.isFinite(station?.lat)||!Number.isFinite(station.lon))return info
 return {...info,origin:station,label:station.name+'駅付近',estimated:true}
}

export function gateApproach(platform,dir,gateName,board,reportedSide){
 if(board?.spot){
  const {out,step,by=['st']}=board.spot
  return approach(out,step,reportedSide,board.doorSide,by)
 }
 if(!board?.door||board.approximate)return
 const gate=platform?.gates.find(g=>g.name===gateName)
 const out=gate?.out?.[dir]?.[board.door]
 if(!out)return
 const by=platform[dir].find(x=>x.door===board.door)?.by
 const step=gate?.move||platform.move
 return approach(out,step,reportedSide,platform.doorSide,by,gate.via?.[dir]?.[board.door],gate.walk?.[dir])
}
function approach(out,step,reportedSide,doorSide,by,via,walk){
 if(!out)return
 const side=({'左':'left','右':'right'})[reportedSide]||doorSide
 if(out==='level')return {side,out,title:'すぐ横に改札',detail:'階段は使いません'}
 const equipment=[by?.includes('es')&&'エスカレーター',by?.includes('st')&&'階段'].filter(Boolean)
 if(!via&&(!equipment.length||!step))return
 const move=step==='up'?'上がる':'下りる'
 const stairs=via||(step==='flat'?'階段は使いません':equipment.join('か')+'を'+move)
 // 線路の下をくぐる経路では、改札階へ上がる前にいったん下りる。
 const firstStep=via?.startsWith('階段を下り')?'down':step
 if(out==='across'){
  const target=via||step==='flat'?'通路':by.includes('st')?'階段':'エスカレーター'
  return {side,out,step:firstStep,by,via,title:'正面の'+target+'へ',detail:stairs}
 }
 const toward='電車の'+(out==='front'?'前':'後ろ')+'のほう'
 const right=(side==='left')===(out==='front')
 const title=side?'降りたら'+(right?'右':'左')+'へ':toward+'へ'
 const detail=!via&&!walk&&step!=='flat'
  ?'すぐ近くの'+equipment.join('か')+'を'+(side?'、'+toward+'へ':'')+move
  :(side?toward+(walk?'へ、':'。'):'')+(walk?'ホームの端まで歩く。':'')+stairs
 return {side,out,step:firstStep,by,via,walk,title,detail}
}
function platformWalk(platform,dir,gate,door){
 if(!gate?.walk?.[dir])return {}
 const offset=door-(platform.doorsPerTrain+1)/2
 const toward=Math.abs(offset)<=platform.doorsPerCar?'「'+gate.name+'」の案内のほう':
  '、電車の'+(offset>0?'後ろ':'前')+'の方向'
 return {walk:'ホームを'+toward+'へ進む'}
}
export function boarding(platform,dir,{transfer,exit,elevator,gateName,target,exits,liftRoute}={}){
 if(!platform)return
 const {doorsPerCar,doorsPerTrain,gates,transfers}=platform
 const by=(n,type)=>platform[dir].some(x=>x.door===n&&x.by.includes(type))
 let doors,reason,gate,approximate
 if(transfer){
  const match=transfers.find(t=>t.dir===dir&&family(t.toLine)===family(transfer.symbol)&&
   (t.toDir==='*'||t.toDir===direction(transfer.from)))
  if(!match)return
  doors=match.doors
  if(liftRoute&&!doors.some(n=>by(n,'ev'))){
   // 連絡階段と離れたエレベーターも、同じホームの記録から選ぶ。
   const lifts=platform[dir].filter(x=>x.by.includes('ev')).map(x=>x.door)
   const gap=n=>Math.min(...doors.map(d=>Math.abs(n-d)))
   doors=lifts.sort((a,b)=>gap(a)-gap(b))
  }
  reason=transfer.line+'への乗りかえが近い'
 }else if(gateName){
  gate=gates.find(g=>g.name===gateName)
  if(!gate)return
  doors=gate?.[dir]
  reason=(exit?'駅の'+exitLabel(exit)+'に通じる':'')+gateName+'が近い'
 }else if(exit){
  gate=exitGate(platform,dir,exit,elevator)
  if(!gate)return
  doors=gate[dir]
  reason='駅の'+exitLabel(exit)+'に通じる'+gate.name+'が近い'
 }
 if(gate?.liftDoors){
  const lifts=liftDoors(platform,dir,gate)
  // 距離が近くても別の改札にしか通じない階段を案内しない。
  if(elevator&&lifts.length)doors=lifts
  else doors=doors.filter(n=>!lifts.includes(n)||gate.out?.[dir]?.[n])
 }else if(elevator&&gateName&&gate&&gates.length===1){
  const lifts=liftDoors(platform,dir,gate)
  if(lifts.length)doors=lifts
 }
 if(!doors?.length&&(gateName||gate||target)){
  const stairs=platform[dir].filter(x=>x.by.includes('st')||x.by.includes('es')).map(x=>x.door)
  const near=g=>Math.min(...g.exits.map(n=>exits?.[n]&&target?distance(exits[n],target):Infinity).filter(Number.isFinite))
  const alternative=gates.filter(g=>Number.isFinite(near(g))&&g[dir].some(n=>stairs.includes(n)))
   .sort((a,b)=>near(a)-near(b))[0]
  doors=(alternative?alternative[dir].filter(n=>stairs.includes(n)):stairs).sort(centerFirst(doorsPerTrain))
  gate=alternative
  approximate=true
  reason='階段・エスカレーターの近く'
 }
 if(!doors&&!gates.length){
  doors=(elevator?['ev','es','st']:['es','st']).flatMap(type=>platform[dir].filter(x=>x.by.includes(type)).map(x=>x.door))
 }
 if(!doors)return
 const candidates=[...new Set(doors)].filter(n=>Number.isInteger(n)&&n>0&&n<=doorsPerTrain)
 if(gate&&!approximate){
  const stairs=n=>by(n,'st')||by(n,'es')
  const hasOut=n=>Boolean(gate.out?.[dir]?.[n])
  const center=centerFirst(doorsPerTrain)
  candidates.sort((a,b)=>stairs(b)-stairs(a)||by(b,'es')-by(a,'es')||hasOut(b)-hasOut(a)||center(a,b))
 }
 if(elevator&&!approximate)candidates.sort((a,b)=>Number(by(b,'ev'))-Number(by(a,'ev')))
 const [door,second]=candidates
 if(!door)return
 const lift=elevator&&(gate?.liftDoors?liftDoors(platform,dir,gate).includes(door):by(door,'ev'))
 if(!reason)reason=lift?'エレベーターの近く':'階段・エスカレーターの近く'
 else if(lift)reason+='（エレベーターの近く）'
 const approach=lift&&gateName?{liftNote:gate?.liftNote||(gateName==='東改札口'&&gate?.exits.length===0?'東山線1番ホームまでエレベーターを利用':'ホームのエレベーターで'+gateName+'へ')}:platformWalk(platform,dir,gate,door)
 return {...approach,...(approximate?{approximate}:{}),door,second,car:Math.ceil(door/doorsPerCar),doorsPerCar,doorsPerTrain,reason}
}

// 出口の網羅性は駅全体で判定する。乗り口は降りるホームの情報だけを使う。
export function stationGates(platforms,stops){
 const gatesByName={}
 for(const {code,name,up} of stops)if(code&&up!==false)
  (gatesByName[name]??=[]).push(...(platforms[code]?.gates||[]))
 return gatesByName
}

export function railBoard(platform,link,up,elevator){
 const ev=up?link.evUp:link.evDown
 const {doorsPerTrain,doorsPerCar}=platform
 const doors=elevator&&ev.length?ev:up?link.up:link.down
 const [door,second]=doors.toSorted(centerFirst(doorsPerTrain))
 const reason=link.operators.join('・')+'への乗りかえが近い（'+link.gate+'）'
 const gate=platform.gates.find(g=>g.name===link.gate)
 return {...platformWalk(platform,up?'up':'down',gate,door),door,second,doorsPerTrain,doorsPerCar,car:Math.ceil(door/doorsPerCar),reason,
  exit:link.exit,liftNote:elevator?(ev.length?'エレベーターの近く':'エレベーターは駅の案内で確認'):''}
}

const routeCode=r=>family(r.symbol)||r.op
export function matchesTransfer(t,ride,next){
 if(t.station!==ride.to.name)return false
 const from=routeCode(ride),to=routeCode(next)
 if(t.gate!==false)return t.from===from&&t.to===to&&
  (next.from.name===t.station||distance(ride.to,next.from)<800)
 const matches=(key,line,dir)=>key===line+dir||key===line+'*'
 return next.from.name===t.station&&matches(t.from,from,ride.dir)&&matches(t.to,to,next.dir)
}
export function terminalWay(terminal,ride){
 return terminal?.ways?.find(w=>w.station===ride.to.name&&(w.line||w.operator)===routeCode(ride))
}

export function terminalStand(terminal,node){
 if(!terminal||!node?.busFrom)return
 const platform=node.platform?.normalize('NFKC').match(/^(\d{1,2})\s*番/)?.[1]
 if(terminal.name==='名鉄バスセンター'){
  if(platform)return +platform>=1&&+platform<=8||+platform>=21&&+platform<=24?String(+platform):undefined
  return
 }
 if(terminal.name.startsWith('栄バスターミナル')){
  const stand=platform||String(node.busFrom).normalize('NFKC').match(/(\d+)番/)?.[1]
  return +stand>=1&&+stand<=10?String(+stand):undefined
 }
 if(terminal.name!=='名古屋駅 市バスターミナル')return
 if(platform)return +platform>=1&&+platform<=12?String(+platform):undefined
 if(node.bus?.code?.normalize('NFKC')==='基幹2'&&node.bus.bound?.startsWith('猪高車庫'))return '10'
}
export function transferReason(board,route,next,lift){
 if(board.approximate||route.gate==null)return board.reason
 if(route.gate)return (lift&&route.liftGate||route.board||route.gate)+'の近く'
 const kind=lift&&route.lift?'エレベーター':route.steps[0].match(/エスカレーター|階段|連絡通路/)?.[0]||'乗り換え口'
 const where=position((board.door-.5)/board.doorsPerTrain).replace('まん中あたり','中央').replace('のほう','')
 return next.name+'への'+kind+'の近く。電車の'+where+'で降りる'
}

export function subwayGuide(guide,graph,ride,next,target,time,elevator,route,date){
 const {to,dir}=ride
 const platform=guide.platforms[to.code]
 const link=next&&distance(to,next.from)<800&&guide.links?.find(l=>l.platform===to.code&&l.operators.includes(next.op))
 if(route&&route.gate!==false&&(!link||link.gate!==route.gate)){
  return {board:boarding(platform,dir,{gateName:route.board||route.gate,elevator})}
 }
 if(link&&platform)return {board:railBoard(platform,link,dir==='up',elevator),way:{steps:[link.gate+'を出る']}}
 const transfer=next?.symbol&&next.from.name===to.name?next:null
 const gates=platform?.gates||[]
 const boardFor=options=>boarding(platform,dir,{target,exits:guide.exits[to.name],elevator,...options})
 const single=gates.length===1?gates[0].name:undefined
 function soleGate(){
  return {board:boardFor({gateName:single}),way:{gate:single,steps:[single+'を出る']}}
 }
 if(next){
  const board=transfer&&boardFor({transfer,elevator:route?elevator&&!!route.lift:elevator,liftRoute:elevator&&route?.lift})
  if(route&&elevator&&route.lift&&!board)return {}
  if(board)return {board,way:{steps:['改札は出ません']}}
  if(single&&!next.symbol)return soleGate()
  return {board:boardFor({target:next.from})}
 }
 if(!target)return single?soleGate():{needsGoal:true}
 const numbered=gates.some(g=>g.exits.length)
 const local=Object.fromEntries(Object.entries(guide.exits[to.name]||{}).filter(([n])=>
  !numbered||gates.some(g=>g.exits.includes(n))))
 const near=nearestExit(local,gates,target,time,date)
 const way=graph.lookup(to,target,time,date)
 if(way?.direct||way?.center)return {way,board:boardFor({gateName:way.gate})}
 const exits=graph.outdoor(to,target,time,date)
 for(const [number,origin] of Object.entries(local)){
  if(!isOpen(origin,time,undefined,date)||!Number.isFinite(distance(origin,target)))continue
  const gate=exitGate(platform,dir,number,elevator)
  // 久屋大通と地下街で共用している階段は1候補。北改札から直接行ける場合は地下街を迂回しない。
  const shared=exits.findIndex(x=>x.origin.station===to.name&&x.origin.ref===number)
  if(shared>=0&&!(to.code==='M06'&&/^[12][AB]$/.test(number)))continue
  const choice={number,origin,label:exitLabel(number),way:subwayExitWay(gate?.name,origin,number,elevator)}
  if(shared>=0)choice.mallExit=exits.splice(shared,1)[0].mallExit
  else if(graph.shared?.(to.name,number))choice.mallExit=graph.shared(to.name,number)
  exits.push(choice)
 }
 for(const x of exits){
  x.lift=x.origin.elevator??!!liftDoors(platform,dir,gates.find(g=>g.name===x.way.gate)).length
  x.m=distance(x.origin,target)
 }
 exits.sort((a,b)=>(elevator&&Number(b.lift)-Number(a.lift))||a.m-b.m)
 const specific=target.mallExit&&exits.find(x=>x.mallExit===target.mallExit)
 const candidates=specific?[specific]:exits.filter(x=>!elevator||!exits[0].lift||x.lift).slice(0,5)
 if(!candidates.length)return single?soleGate():{board:boardFor({}),closed:way?.closed||near.closed}
 function select(x){
  const board=boardFor({gateName:x?.way.gate,exit:x?.number})
  // 出口変更後に呼び出し側が元の案内と合わせても、変更前の出口番号を残さない。
  return {number:undefined,mallExit:undefined,...x,board,closed:way?.closed||near.closed}
 }
 return {...select(candidates[0]),exits,candidates,select}
}

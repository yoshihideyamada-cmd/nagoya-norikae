import {position} from './positions.js'

// 「降りて電車を背にしたとき」の向きに統一する。北を上にした構内図ではない。
// 進行方向左のドアから降りた人には、電車の先頭は右手に見える。
const trainLeft=78,trainWidth=184
function train(board,platform,frontAtRight){
 const areas=[],labels=[]
 const px=fraction=>trainLeft+trainWidth*(frontAtRight?1-fraction:fraction)
 const {door,spot}=board
 if(spot){
  if(!Number.isFinite(spot.pos)||spot.pos<0||spot.pos>1)return
  const x=px(spot.pos)
  // 号車が分からない編成では、位置の目安だけを帯で示す。
  const left=Math.max(trainLeft,Math.min(trainLeft+trainWidth-36,x-18))
  areas.push([trainLeft,125,trainWidth,33,'#a6b9cd'],[left,125,36,33,'#ffcf29'])
  return {x,areas,labels,name:position(spot.pos)}
 }
 const total=platform?.doorsPerTrain,perCar=platform?.doorsPerCar
 if(!Number.isInteger(door)||!Number.isInteger(total)||!Number.isInteger(perCar)||
    perCar<1||total%perCar||door<1||door>total||total>40||
    board.doorsPerTrain&&board.doorsPerTrain!==total||board.doorsPerCar&&board.doorsPerCar!==perCar)return
 const car=Math.ceil(door/perCar),count=total/perCar
 if(board.car&&car!==board.car)return
 const width=trainWidth/count
 for(let i=1;i<=count;i++){
  const cx=px((i-.5)/count)
  areas.push([cx-width/2+1,125,width-2,33,i===car?'#ffcf29':'#c4d2e0'])
  labels.push([cx,143,''+i,13])
 }
 return {x:px((door-.5)/total),areas,labels,name:door+'番ドア'}
}

function equipment(approach,by){
 const {out,step,via}=approach
 if(out==='level')return {end:'改札',marks:['gate'],action:'すぐ横の改札へ'}
 if(step==='flat')return out==='across'?{end:'通路',marks:[],action:'正面の通路へ'}:
  {end:'改札',marks:['gate'],action:'階段を使わず改札へ'}
 if(!['up','down'].includes(step)||!Array.isArray(by))return
 // 「階段で反対ホームへ渡り、その後エスカレーター」のような経路は最初の設備だけ。
 const stairs=by.includes('st')
 const escalator=by.includes('es')&&!via
 if(via&&(!via.startsWith('階段')||!stairs)||!stairs&&!escalator)return
 const marks=[...(escalator?['escalator']:[]),...(stairs?['stairs']:[])]
 const end=stairs&&escalator?'階段・エスカレーター':stairs?'階段':'エスカレーター'
 const action=(step==='up'?'上がる':'下りる')
 return {end,marks,action}
}

export function platformExit(ride,info,platform,approach){
 const board=info?.board
 if(!board||board.approximate||board.liftNote||!approach)return
 const {out,side,step,walk}=approach
 if(!['front','rear','across','level'].includes(out)||!['left','right'].includes(side))return
 const spot=board.spot
 if(spot){
  if(spot.out!==out||out!=='level'&&spot.step!==step)return
 }else{
  const dir=ride?.dir
  if(!['up','down'].includes(dir))return
  const gate=platform?.gates?.find(g=>g.name===info.way?.gate)
  if(gate?.out?.[dir]?.[board.door]!==out)return
 }
 const by=spot?spot.by:platform?.[ride.dir]?.find(row=>row.door===board.door)?.by
 const device=equipment(approach,by)
 const frontAtRight=side==='left'
 const car=train(board,platform,frontAtRight)
 if(!device||!car)return
 const straight=out==='across'||out==='level'
 const right=frontAtRight===(out==='front')
 const {x}=car
 const goal=straight?x:right?Math.min(314,x+(walk?340:100)):Math.max(26,x-(walk?340:100))
 const points=straight?[[x,119],[x,66]]:[[x,119],[x,66],[goal,66]]
 const equipmentX=Math.max(94,Math.min(246,goal))
 const toward=straight?'正面':right?'右':'左'
 const title=step==='flat'||out==='level'?(straight?'':toward+'へ。')+device.action:
  (straight?'正面':toward)+(walk?'へ。ホームの端の':'の')+device.end.replace('・','か')+'を'+device.action
 const label=device.end+(step==='down'?'で下へ':step==='up'?'で上へ':'')
 return {
  floor:'ホーム',start:car.name,end:device.end,title:'電車を背に、'+title,h:190,step,
  areas:[[6,6,328,117,'platform'],...car.areas],
  points,marks:device.marks.map((type,i)=>[goal,66-i*26,type]),
  labels:[[equipmentX,17,label,13],[x,174,car.name,14],
   [40,142,frontAtRight?'後ろ':'← 前'],[300,142,frontAtRight?'前 →':'後ろ'],...car.labels]
 }
}

import {distance} from './places.js'

function heading(start,end){
 if(!start||!end||distance(start,end)<2)return
 const dx=(end.lon-start.lon)*Math.cos(start.lat*Math.PI/180)
 return (Math.round(Math.atan2(dx,end.lat-start.lat)*180/Math.PI)+360)%360
}
const gap=(a,b)=>a==null||b==null?Infinity:Math.abs((a-b+540)%360-180)
const connected=(a,b)=>a.end&&b.start&&distance(a.end,b.start)<=8

function kanayamaSouth(steps,origin){
 if(origin?.walkHint!=='kanayamaSouth'||steps[0]?.maneuver!=='DEPART')return steps
 const index=steps.findIndex(step=>step.maneuver==='TURN_RIGHT'&&step.text.includes('新尾頭金山線'))
 if(index<2||index>4)return steps
 const before=steps.slice(0,index),turn=steps[index],first=before[0]
 const length=before.reduce((sum,step)=>sum+step.m,0)
 if(length<35||length>120||before.slice(1).some(step=>!step.text.includes('金山町第7号線'))||
  !before.every((step,i)=>connected(step,steps[i+1]))||
  gap(heading(first.start,turn.start),180)>35||gap(heading(turn.start,turn.end),270)>45)return steps
 return [
  {...first,end:turn.start,m:length,action:'南口を出て南へ',text:'新尾頭金山線まで',icon:'STRAIGHT',photoEnd:first.end},
  {...turn,action:'国道19号方面へ直進',before:'新尾頭金山線で右折したら',text:'',icon:'STRAIGHT',afterTurn:true},
  ...steps.slice(index+1)
 ]
}

export function walkingSections(steps,origin){
 const sections=[]
 const route=kanayamaSouth(steps,origin)
 for(const [i,step] of route.entries()){
  const previous=sections.at(-1)
  const cue=/横断|渡|信号|交差点|階段|連絡|エレベーター|地下|橋|スロープ|(?:国道|県道|府道|都道|道道)\s*[0-9０-９]/
  const priorHeading=previous&&heading(previous.tailStart||previous.start,previous.end)
  const nextHeading=heading(step.start,step.end)
  const sameDirection=gap(priorHeading,nextHeading)<=32
  const noDecision=['','STRAIGHT','NAME_CHANGE'].includes(step.maneuver)
  const shortConnector=!step.maneuver&&!step.text&&step.m<=15&&connected(step,route[i+1]||{})
  if(previous&&noDecision&&!cue.test(step.text)&&connected(previous,step)&&(sameDirection||shortConnector)){
   sections[sections.length-1]={...previous,end:step.end,m:previous.m+step.m,
    photoEnd:previous.photoEnd||previous.end,tailStart:step.start,tailPath:step.path}
  }else sections.push(step)
 }
 return sections
}

// 出口や地下街に近く、座標だけでは別の階に吸着しやすい地点は、向きも照合した写真を優先。
const groundViews=[
 {point:{lat:35.1687204,lon:136.905942},maneuver:'DEPART',direction:265,
  pano:'oyfkAQ-YLVLzr_1OE3-UAw',heading:270,caption:'S8出口付近の地上。広小路通を西へ'},
 {point:{lat:35.1687098,lon:136.9057884},maneuver:'TURN_LEFT',direction:176,
  pano:'dy6SxJFfF2Vk7VQV1UAKVQ',heading:180,caption:'左折して伊勢町通に入った直後',
  afterTurn:'伊勢町通をまっすぐ進む',before:'広小路伊勢町交差点で左折したら'},
 {point:{lat:35.1676758,lon:136.9058796},maneuver:'TURN_RIGHT',direction:262,
  pano:'yGHrV2oMPOgyPOyqzgf5iQ',heading:270,caption:'入江町通へ右折した直後',
  afterTurn:'入江町通を進む',before:'角のコンビニに沿って右折したら'},
 {point:{lat:35.1425173,lon:136.9009433},maneuver:'DEPART',direction:183,
  pano:'cN4qi0lZxkVtJM9lmkYHbA',heading:180,caption:'金山南口の広場から南を向いたところ'},
 {point:{lat:35.1419952,lon:136.9009412},maneuver:'TURN_RIGHT',direction:293,
  pano:'XerOBz803HsyiYMxF8JRBQ',heading:288,caption:'右折して新尾頭金山線に入った直後',
  afterTurn:'国道19号方面へ直進',before:'新尾頭金山線に右折したら'}
]
// 道なりに進んだ距離で撮影位置を決める。始点と終点を直線で結ぶと角や建物の中に入る。
function streetSample(step,end,used,approach=false){
 const path=step.path
 const points=path?.length>=2&&distance(path[0],step.start)<3&&distance(path.at(-1),end)<3?
  path:[step.start,end]
 const meters=[0]
 for(let i=1;i<points.length;i++)meters.push(meters[i-1]+distance(points[i-1],points[i]))
 const length=meters.at(-1)
 if(!Number.isFinite(length)||length<(approach?40:8))return
 function at(m){
  const i=meters.findIndex(x=>x>=m)
  if(i<=0)return points[0]
  const a=points[i-1],b=points[i],t=(m-meters[i-1])/(meters[i]-meters[i-1])
  return {lat:a.lat+(b.lat-a.lat)*t,lon:a.lon+(b.lon-a.lon)*t}
 }
 // 分岐の先を向く。短い連続区間では前の検索範囲を避け、同じ景色の再表示を抑える。
 const offsets=approach?[length-18]:[Math.min(18,length*.5),Math.min(30,length*.7)]
 for(const offset of offsets){
  const location=at(offset)
  const direction=heading(at(Math.max(0,offset-5)),at(Math.min(length,offset+8)))
  if(!Number.isFinite(direction))continue
  let radius=Math.min(15,Math.ceil(length*.75))
  for(const v of used)radius=Math.min(radius,distance(location,v.location||v.point)-(v.radius||8)-1)
  if(radius>=4)return {location,heading:direction,radius:Math.floor(radius)}
 }
}
function indoors(step){
 return /地下(?:道|街|通路|連絡|階)|構内|改札|屋内|階段|エスカレーター|エレベーター|歩道橋|建物内/.test(step.text)
}
export function walkingPhoto(step,used,previous){
 const end=step.photoEnd||step.end
 if(!step.start||!end)return
 const direction=heading(step.start,end)
 const fixed=groundViews.find(v=>v.maneuver===step.maneuver&&distance(step.start,v.point)<=9&&
  gap(v.direction,direction)<=25)
 if(fixed){
  if(used.has(fixed))return
  used.add(fixed)
  return fixed
 }
 // 構内や階段の写真を近くの車道の風景で代用しない。
 if(indoors(step))return
 const corner=/^(TURN|UTURN|FORK|KEEP|RAMP).*_(LEFT|RIGHT)$/.test(step.maneuver)
 // 曲がってすぐ次の角が来るときは、手前から分岐を見た写真にする。
 if(corner&&distance(step.start,end)<16&&previous&&connected(previous,step)&&!indoors(previous)){
  const leg=previous.tailStart?{start:previous.tailStart,path:previous.tailPath}:previous
  const approach=leg.start&&streetSample(leg,previous.end,used,true)
  if(approach){
   const view={...approach,caption:'曲がる手前の景色（付近）'}
   used.add(view)
   return view
  }
 }
 const sample=streetSample(step,end,used)
 if(!sample)return
 const view={...sample,caption:'進む方向の景色（付近）'}
 if(corner){
  view.caption='曲がった先の景色（付近）'
  const turn=step.text?.match(/^([^\n]*?)(右|左)折して *([^\n]+?) *に入る(?:\n|$)/)
  if(turn&&step.maneuver===(turn[2]==='右'?'TURN_RIGHT':'TURN_LEFT')){
   view.before=turn[1]+turn[2]+'折したら'
   view.afterTurn=turn[3]+'を進む'
  }else if(/^TURN_(RIGHT|LEFT)$/.test(step.maneuver)&&/^(?:[左右]折(?:する)?|[左右]に曲がる)?(?:\n|$)/.test(step.text)){
   view.before=(step.maneuver==='TURN_RIGHT'?'右':'左')+'折したら'
   view.afterTurn='道なりに進む'
  }
 }
 used.add(view)
 return view
}

import {along,turnProjection,streetPitch} from './street-arrow.js'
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
  {...first,end:turn.start,m:length,action:'南口を出て南へ',text:'新尾頭金山線まで',icon:'STRAIGHT',photoEnd:first.end,
   path:joinPaths(before)},
  {...turn,action:'ここを右折',text:'新尾頭金山線を国道19号方面へ'},
  ...steps.slice(index+1)
 ]
}

function pointsOf(step){
 if(!step.start||!step.end)return []
 const p=step.path
 return p?.length>=2&&distance(p[0],step.start)<3&&distance(p.at(-1),step.end)<3?
  p:[step.start,step.end]
}
function joinPaths(steps){
 const points=[]
 for(const step of steps)for(const point of pointsOf(step)){
  if(!points.length||distance(points.at(-1),point)>.5)points.push(point)
 }
 return points
}

// 交差点の歩道が「左・数mだけ右・左」と折れ、中央の短い折れだけに
// 右折指示が付く場合がある。前後の長い道と短い2辺が一致するときに限り、
// 最初の角を案内地点にして、写真・距離・地図・左右を一緒に直す。
function alignCorners(sections){
 for(let i=1;i<sections.length;i++){
  const prev=sections[i-1],step=sections[i]
  if(!/^TURN_(LEFT|RIGHT)$/.test(step.maneuver)||!connected(prev,step)||
   indoors(prev)||indoors(step)||/交差点|横断|信号|渡る/.test(prev.text+step.text))continue
  const a=pointsOf(prev),b=pointsOf(step)
  if(a.length<3||b.length<3||distance(a.at(-1),b[0])>2)continue
  const bend=a.at(-2),offset=distance(bend,a.at(-1)),jog=distance(b[0],b[1])
  if(offset<3||offset>12||jog<2||jog>6||distance(a.at(-3),bend)<12||
    distance(b[1],b[2])<15||prev.m<=offset)continue
  const incoming=heading(a.at(-3),bend),outgoing=heading(b[1],b[2])
  const delta=(outgoing-incoming+540)%360-180
  if(Math.abs(delta)<65||Math.abs(delta)>115||gap(heading(bend,a.at(-1)),outgoing)>20||
    gap(heading(b[0],b[1]),incoming)>20)continue
  const maneuver=delta<0?'TURN_LEFT':'TURN_RIGHT'
  if(step.maneuver===maneuver||!/^([左右])折して[^\n]+に入る/.test(step.text))continue
  const m=Math.round(offset)
  sections[i-1]={...prev,end:bend,path:a.slice(0,-1),m:prev.m-m}
  sections[i]={...step,start:bend,path:[bend,...b],m:step.m+m,maneuver,alignedCrossing:true,
   text:step.text.replace(/^[左右]折して/,delta<0?'左折して':'右折して')}
 }
 return sections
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
    photoEnd:previous.photoEnd||previous.end,tailStart:step.start,path:joinPaths([previous,step])}
  }else sections.push(step)
 }
 return alignCorners(sections)
}

// 出口の階段や店内に吸着しやすい場所。曲がる前の写真は進入方向と行き先の両方を照合。
// point は分岐の照合用。camera は写真の撮影位置で別の点。
const groundViews=[
 {point:{lat:35.1687204,lon:136.905942},maneuver:'DEPART',direction:265,
  pano:'oyfkAQ-YLVLzr_1OE3-UAw',heading:270,caption:'S8出口付近の地上。広小路通を西へ'},
 {point:{lat:35.1687098,lon:136.9057884},maneuver:'TURN_LEFT',from:265,direction:176,
  camera:{lat:35.1687565,lon:136.905845},
  pano:'-tqXMOY0WTvWjtrx56iVUQ',heading:228,pitch:-10,caption:'広小路伊勢町の交差点を左へ'},
 {point:{lat:35.1676758,lon:136.9058796},maneuver:'TURN_RIGHT',from:176,direction:262,
  camera:{lat:35.1678018,lon:136.905846},
  pano:'eVXJdVUX7fzvo7LypJuQmQ',heading:204,caption:'横断歩道の手前から入江町通へ'},
 {point:{lat:35.1425173,lon:136.9009433},maneuver:'DEPART',direction:183,
  pano:'cN4qi0lZxkVtJM9lmkYHbA',heading:180,caption:'金山南口の広場から南を向いたところ'},
 {point:{lat:35.1419952,lon:136.9009412},maneuver:'TURN_RIGHT',from:185,direction:293,
  camera:{lat:35.1420222,lon:136.9009999},
  pano:'gI8DMdt_0uEWlnXJ20NLmw',heading:247,pitch:-11,caption:'南口の先の交差点で右へ'},
 {point:{lat:35.1425821,lon:136.8982956},maneuver:'TURN_LEFT',from:270,direction:180,
  camera:{lat:35.1425235,lon:136.8983339},
  pano:'muLDuryeKo8v4LlHpio8PQ',heading:217,pitch:-11,caption:'横断歩道がある角を左へ'},
 {point:{lat:35.1416223,lon:136.8982583},maneuver:'TURN_RIGHT',from:180,direction:275,
  camera:{lat:35.1416703,lon:136.8982883},
  pano:'gLSrTizEOP2YJLnj7t9CDg',heading:238,pitch:-16,height:2.8,caption:'茶色いビルの手前を右へ'},
 {point:{lat:35.162888,lon:136.8984684},maneuver:'TURN_RIGHT',from:2,direction:95,
  camera:{lat:35.1626953,lon:136.8983355},
  pano:'nvlVKGqRqz5bDH-GCdt3DA',heading:36,caption:'伏見通から白川公園の入口へ'},
 // 白川公園の園路。車道側の写真や隣の園路を避ける。投稿写真は座標で指定。
 {point:{lat:35.16288,lon:136.89858},maneuver:'TURN_LEFT',from:95,direction:7,
  camera:{lat:35.1628861,lon:136.8984561},
  location:{lat:35.16288,lon:136.898498},radius:9,heading:134,height:1.65,caption:'花壇を右手に見て左へ'},
 {point:{lat:35.163057,lon:136.898608},maneuver:'TURN_RIGHT',from:7,direction:39,
  camera:{lat:35.1630956,lon:136.8987546},
  location:{lat:35.163008,lon:136.898637},radius:15,heading:46,height:1.65,caption:'園内の分かれ道を右へ'},
 {point:{lat:35.163285,lon:136.898831},maneuver:'TURN_LEFT',from:39,direction:11,
  camera:{lat:35.1632294,lon:136.8986982},
  location:{lat:35.163285,lon:136.89875},radius:13,heading:84,height:1.65,caption:'園内の広い通路を左へ'},
 {point:{lat:35.164476,lon:136.899105},maneuver:'TURN_RIGHT',from:12,direction:86,
  camera:{lat:35.164547,lon:136.8991256},
  pano:'3HOZG-KjIFtqsJH80W6vKg',heading:64,height:1.7,caption:'建物の角で広場の方へ右折'},
 {point:{lat:35.1645295,lon:136.9001859},maneuver:'TURN_LEFT',from:86,direction:349,
  camera:{lat:35.1645757,lon:136.8999985},
  pano:'wOwBCjm-zPIXRVT8JvXUPA',heading:95,caption:'広場から科学館の方へ左折'}
]
function indoors(step){
 return /地下(?:道|街|通路|連絡|階)|構内|改札|屋内|階段|エスカレーター|エレベーター|歩道橋|建物内/.test(step.text)
}

// 分岐から手前へ、実際に歩く折れ線を逆にたどる。写真の奥へ進む方角が基準。
function streetSample(step,used,approach){
 const path=pointsOf(step)
 const points=approach?path.slice().reverse():path
 const length=points.reduce((m,p,i)=>i?m+distance(points[i-1],p):0,0)
 if(!Number.isFinite(length)||length<4)return
 const at=m=>along(points,m)
 const offsets=approach?[Math.min(16,length*.65),Math.min(10,length*.4),Math.min(22,length*.8)]:
  [Math.min(16,length*.35),Math.min(28,length*.65)]
 for(const offset of offsets){
  const location=at(offset)
  const direction=approach?heading(location,points[0]):
   heading(at(Math.max(0,offset-5)),at(Math.min(length,offset+8)))
  if(!Number.isFinite(direction))continue
  // 近い角同士は検索円を広げすぎず、候補の中心が重なるときは別の位置を試す。
  let radius=approach?Math.min(15,distance(location,points[0])):Math.min(15,length*.55)
  for(const v of used){
   const separation=distance(location,v.camera||v.location||v.point)
   radius=Math.min(radius,separation*.65)
  }
  if(radius>=4)return {location,heading:direction,radius:Math.floor(radius)}
 }
}
function isCorner(step){
 return /^(TURN|UTURN|FORK|KEEP|RAMP).*_(LEFT|RIGHT)$/.test(step.maneuver)
}
export function walkingPhoto(step,used,previous){
 if(!step.start||!step.end||indoors(step)||[...used].some(v=>v.step===step))return
 const corner=isCorner(step)
 if(corner&&(!previous?.start||!connected(previous,step)||indoors(previous)))return
 const from=corner&&heading(previous.start,step.start)
 const direction=heading(step.start,step.photoEnd||step.end)
 const fixed=groundViews.find(v=>v.maneuver===step.maneuver&&distance(step.start,v.point)<=9&&
  gap(v.direction,direction)<=25&&(!corner||gap(v.from,from)<=25))
 if(fixed&&[...used].some(v=>v.point===fixed.point||fixed.pano&&v.pano===fixed.pano))return
 const sample=fixed||streetSample(corner?previous:step,used,corner)
 if(!sample)return
 const view={...sample}
 if(corner){
  view.turn=step.maneuver
  if(!fixed){
   // 角と、その先の道路を両方入れる。短い区間では次の角を越えて照準を取らない。
   const target=heading(sample.location,along(pointsOf(step),13.5))
   const span=(target-sample.heading+540)%360-180
   const side=step.maneuver.endsWith('_LEFT')?-1:1
   if(span*side>0)view.heading=(sample.heading+side*Math.min(30,Math.round(Math.abs(span)/2))+360)%360
   const meters=distance(sample.location,step.start)
   view.pitch=Math.min(streetPitch,Math.round(6-Math.atan2(2.5,meters)*180/Math.PI))
   view.caption='曲がる手前の景色（付近）'
  }
  // 地点指定でしか開けない登録済みの投稿写真は撮影方位を再現できない。
  if(!fixed||fixed.pano)view.arrow=turnProjection(view,pointsOf(previous),pointsOf(step),step.alignedCrossing)
 }else if(!fixed)view.caption='進む方向の景色（付近）'
 used.add({...view,step})
 return view
}

// 出発直後に角があるときも曲がり角の写真を優先し、出発写真との重複を避ける。
export function walkingPhotos(sections){
 const used=new Set(),views=[]
 for(const turn of [true,false])sections.forEach((step,i)=>{
  if(isCorner(step)===turn)views[i]=walkingPhoto(step,used,sections[i-1])
 })
 return views
}

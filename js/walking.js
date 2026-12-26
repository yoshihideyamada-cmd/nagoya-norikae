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
    photoEnd:previous.photoEnd||previous.end,tailStart:step.start}
  }else sections.push(step)
 }
 return sections
}

// 位置検索の候補は屋内や反対側の歩道にも吸着するため、確認済みの写真だけを使う。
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
export function walkingPhoto(step,used){
 if(!step.start)return
 const direction=heading(step.start,step.photoEnd||step.end)
 const view=groundViews.find(v=>v.maneuver===step.maneuver&&distance(step.start,v.point)<=9&&
  gap(v.direction,direction)<=25&&!used.has(v.pano))
 if(view)used.add(view.pano)
 return view
}

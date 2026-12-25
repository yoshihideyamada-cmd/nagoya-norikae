import {distance} from './places.js'

function heading(start,end){
 if(!start||!end||distance(start,end)<2)return
 const dx=(end.lon-start.lon)*Math.cos(start.lat*Math.PI/180)
 return (Math.round(Math.atan2(dx,end.lat-start.lat)*180/Math.PI)+360)%360
}
const gap=(a,b)=>a==null||b==null?Infinity:Math.abs((a-b+540)%360-180)
const connected=(a,b)=>a.end&&b.start&&distance(a.end,b.start)<=8
export const corner=maneuver=>/(?:LEFT|RIGHT)$|^ROUNDABOUT/.test(maneuver)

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

export function walkingPhoto(step,previous){
 if(corner(step.maneuver)&&!step.afterTurn){
  if(!previous||!connected(previous,step))return
  const start=previous.tailStart||previous.start,end=step.start
  if(!start||!end)return
  const length=distance(start,end)
  if(length<8)return
  const fraction=Math.min(1,14/length)
  const location={lat:end.lat+(start.lat-end.lat)*fraction,lon:end.lon+(start.lon-end.lon)*fraction}
  return {location,heading:heading(start,end),radius:Math.min(12,Math.floor(distance(location,end))-2),caption:'曲がる手前の向き'}
 }
 const end=step.photoEnd||step.end,direction=heading(step.start,end)
 if(direction==null)return
 return {location:step.start,heading:direction,caption:step.afterTurn?'右折後の進行方向':'進む方向の風景'}
}

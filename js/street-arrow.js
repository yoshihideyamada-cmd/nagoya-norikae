import {distance} from './places.js'

// 写真の中心が (150,122)。Embed と同じ水平画角・上下角で、歩道上の点を透視投影する。
export const streetFov=95
export const streetPitch=-6
const rad=Math.PI/180
const lens=150/Math.tan(streetFov*rad/2)
function projector({camera,location,heading,pitch=streetPitch,height=2.5}){
 const origin=camera||location
 if(!origin)return
 const h=heading*rad,p=pitch*rad
 return point=>{
  const e=(point.lon-origin.lon)*111195*Math.cos(origin.lat*rad)
  const n=(point.lat-origin.lat)*111195
  const right=e*Math.cos(h)-n*Math.sin(h),forward=n*Math.cos(h)+e*Math.sin(h)
  const depth=forward*Math.cos(p)-height*Math.sin(p)
  if(depth>1)return {x:150+lens*right/depth,y:122+lens*(height*Math.cos(p)+forward*Math.sin(p))/depth}
 }
}
export function along(points,m){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],length=distance(a,b)
  if(length>=m&&length>0)return {lat:a.lat+(b.lat-a.lat)*m/length,lon:a.lon+(b.lon-a.lon)*m/length}
  m-=length
 }
 return points.at(-1)
}
const inset=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const xy=p=>p.x.toFixed(1)+' '+p.y.toFixed(1)
const offset=(a,b,m)=>inset(a,b,m/length(a,b))

// 矢頭は写真上で見た出口側の道の接線に沿わせる。
function shape(tail,bend,tip,tangent){
 const span=length(bend,tip),size=Math.min(19,span*.48)
 const base=offset(tip,tangent,size)
 const wing=scale=>({x:base.x+(tip.y-base.y)*scale,y:base.y-(tip.x-base.x)*scale})
 const r=Math.min(19,length(tail,bend)*.62,(span-size)*.85)
 const start=offset(bend,tail,r),end=offset(bend,tip,r)
 return {tail,bend,tip,
  line:'M'+xy(tail)+' L'+xy(start)+' Q'+xy(bend)+' '+xy(end)+' L'+xy(base),
  head:'M'+xy(wing(.64))+' L'+xy(tip)+' L'+xy(wing(-.64))+' Z'}
}

export function turnProjection(view,incoming,outgoing,alignedCrossing=false){
 const project=projector(view)
 if(!project||incoming.length<2||outgoing.length<2||view.turn.startsWith('UTURN'))return
 const sign=view.turn.endsWith('_LEFT')?-1:1
 const prev=incoming.slice().reverse()
 const corner=outgoing[0]
 if(distance(prev[0],corner)>3)return
 // 逆方向やほぼ直進の折れ線に、指示名だけで右左折を描かない。
 const before=along(prev,8),after=along(outgoing,10)
 const cross=(corner.lat-before.lat)*(after.lon-corner.lon)-(corner.lon-before.lon)*(after.lat-corner.lat)
 if(!(sign*cross>0))return
 // カメラが横断歩道上にあり、歩道の折れが背後に来る場合は渡る先から描く。
 const crossing=alignedCrossing&&!project(corner)&&outgoing.length>=4
 const path=crossing?outgoing.slice(2):outgoing
 const skip=crossing?5:0
 const bend=project(along(path,skip))
 if(!bend||!(bend.x>=28&&bend.x<=229&&bend.y>=90&&bend.y<=158))return
 // 手前の道路を逆にたどり、画面下の操作部にかかる前に止める。
 let tail=crossing?project(outgoing[1]):bend
 if(!crossing)for(let m=.25;m<=16;m+=.25){
  const q=project(along(prev,m))
  if(!q||q.x<14||q.x>232||q.y>179||q.y<bend.y)break
  tail=q
 }
 if(!tail||tail.x<14||tail.x>232||tail.y>180||tail.y-bend.y<10)return
 // 車道から歩道を横向きに撮った場合も、矢印の根元が折り返して見えないようにする。
 const lean=(tail.y-bend.y)*.33
 tail={x:Math.max(bend.x-lean,Math.min(bend.x+lean,tail.x)),y:tail.y}
 // 次の角・操作ボタンを越えず、歩道が画面端にあるときは少し先まで見せる。
 const range=crossing?14:Math.min(18,Math.max(8,Math.abs(bend.x-150)*.24))
 let tip=bend,tangent=bend
 for(let m=.5;m<=range;m+=.5){
  const q=project(along(path,skip+m))
  if(!q||q.x<17||q.x>230||q.y<86||q.y>165||
   sign*(q.x-tip.x)<-.2||length(q,bend)>138)break
  if(length(tip,q)>1)tangent=tip
  tip=q
 }
 if(sign*(tip.x-bend.x)<17||length(tip,bend)<25)return
 // 終端付近が短すぎる場合や、向きが再び変わった場合は道の全体の向きを使う。
 const turn=(tip.x-bend.x)*(tip.x-tangent.x)+(tip.y-bend.y)*(tip.y-tangent.y)
 if(turn<.94*length(tip,bend)*length(tip,tangent)||length(tip,tangent)<1)tangent=bend
 return shape(tail,bend,tip,tangent)
}

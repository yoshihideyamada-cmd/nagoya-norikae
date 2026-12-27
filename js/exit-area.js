// 駅ごとの平面形状。経路が確認できない場所では、改札からの直線を歩ける道として描かない。
import {exitLabel} from './exits.js'

const located=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)
const size=340,height=246
function xy(origin,point){
 return [(point.lon-origin.lon)*91200,(origin.lat-point.lat)*111200]
}
function nameOf(label){return label?.replace(/駅の(?=出入口)/,'')}
// 駅名が同じでも、事業者が違えば駅舎や改札は別。
export function areaPlan(ride,info,areas,guide,railExits,next,lift){
 const {to}=ride
 const op=ride.symbol?'地下鉄':ride.op
 const area=areas?.stations?.[op+':'+to.name]
 const station=area||to
 if(!located(station)||!area)return
 const rail=ride.symbol?null:railExits.stations.find(s=>s.operator===op&&s.name===to.name)
 const gate=info.way?.gate
 const origin=!info.estimated&&located(info.origin)?info.origin:null
 const options=info.exits?.length?info.exits:ride.symbol?
  Object.entries(guide.exits[to.name]||{}).map(([number,origin])=>({origin,label:exitLabel(number)})):
  (rail?.exits?.length?rail.exits:rail?.gates||[]).map(origin=>({origin,label:origin.name?.split('・')[0]}))
 const landmarks=areas.landmarks?.[op+':'+to.name]||[]
 const pins=[]
 const path=!lift&&!next&&origin&&area?.routes?.[gate]?.[info.number]
 const route=[]
 if(path){
  for(let i=0;i<path.length;i+=2)route.push([path[i],path[i+1]])
  // 出口の座標が更新されて通路の終点と離れたら、位置だけを表示する。
  const [x,y]=xy(station,origin),[a,b]=route.at(-1)
  if(Math.hypot(x-a,y-b)>4)route.length=0
 }
 function pin(point,label,kind){
  if(!located(point)||!label)return
  const [x,y]=xy(station,point)
  if(pins.some(p=>p.label===label||Math.hypot(x-p.x,y-p.y)<3))return
  pins.push({x,y,label,kind})
 }
 const chosen=info.label||(info.number&&exitLabel(info.number))||origin?.name||gate||'出入口'
 const exact=origin&&!origin.approximate
 if(route.length){
  const [x,y]=route.at(-1)
  pins.push({x,y,label:chosen,kind:'target'},{x:route[0][0],y:route[0][1],label:gate,kind:'gate'})
 }else if(origin)pin(origin,nameOf(chosen),exact?'target':'area')
 if(gate)pin(rail?.gates?.find(g=>g.name.split('・')[0]===gate),gate,'gate')
 if(next?.from&&next.from.name!==to.name)pin(next.from,next.from.name+'駅','next')
 if(!route.length)for(const o of options)if(o.origin)pin(o.origin,nameOf(o.label),o.origin.approximate?'near':'other')
 if(!pins.length)pins.push({x:0,y:0,label:to.name+'駅',kind:'area'})
 if(route.length)return {floor:'地下通路',start:gate,end:chosen,area,pins,route,landmarks,
  title:gate+'から'+chosen+'へ',hint:'通路の目安です。階段や踊り場では現地の表示を確認してください。'}
 const nextName=next&&(next.op==='地下鉄'?next.line:next.op+'線')
 const caption=origin?(exact?chosen+'の位置':chosen+'の目安'):gate||nextName||'駅と出入口'
 const title=origin?(exact?(/側|駅舎|出入口/.test(chosen)?chosen+'から外へ':gate&&gate!==chosen?gate+'から「'+chosen+'」の表示へ':'「'+chosen+'」の表示へ'):
   '黄色の範囲が徒歩開始の目安です'):nextName?nextName+'の乗り換え表示へ':gate?gate+'の表示へ':'行き先に近い出入口を確認'
 return {floor:'位置図',start:to.name+'駅',end:caption,title,area,pins,landmarks,
  hint:origin&&!exact?'出入口の場所は駅の案内板で確認してください。':null}
}

function element(tag,attrs,content){
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v))
 if(content!=null)n.textContent=String(content)
 return n
}
export function areaMap(plan){
 const {area,pins,start,end,route}=plan
 const map=element('svg',{viewBox:'0 0 '+size+' '+height,class:'concourse',role:'img',
  'aria-label':start+'　'+end+'。'+plan.title,'data-map':route?'passage':'area'})
 const add=(...args)=>map.append(element(...args))
 const focus=pins.filter(p=>!['other','near'].includes(p.kind))
 const extent=focus.length?focus:pins
 const coords=route||[[0,0],...extent.map(p=>[p.x,p.y])]
 // 周囲に目印がある駅では、最寄りの数件と反対側の出口も可能な範囲で画面内に収める。
 // 地下通路上に地上の停留所を混ぜたり、遠い地物に合わせて通路を縮めたりしない。
 const landmarks=route?[]:plan.landmarks||[]
 const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1])
 if(landmarks.length){
  const [px,py]=coords.at(1)||[0,0]
  const nearby=[...landmarks].sort(([x,y],[a,b])=>Math.hypot(x-px,y-py)-Math.hypot(a-px,b-py))
  for(const [x,y] of [...pins.map(p=>[p.x,p.y]),...nearby.slice(0,4)]){
   if(Math.max(...xs,x)-Math.min(...xs,x)>245||Math.max(...ys,y)-Math.min(...ys,y)>177)continue
   xs.push(x)
   ys.push(y)
  }
 }
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
 const scale=Math.min(route?3.5:1.8,222/(right-left||1),134/(bottom-top||1))
 const project=(x,y)=>[Math.round(170+(x-(left+right)/2)*scale),Math.round(118+(y-(top+bottom)/2)*scale)]
 const draw=(kind,stroke,width,fill='none',extra={})=>{
  for(const coords of area[kind]||[]){
   if(coords.length<4)continue
   const points=[]
   for(let j=0;j<coords.length;j+=2)points.push(project(coords[j],coords[j+1]))
   if(points.every(p=>p[0]<-12)||points.every(p=>p[1]<-12)||points.every(p=>p[0]>352)||points.every(p=>p[1]>258))continue
   const closed=points[0].join()===points.at(-1).join()
   add('polyline',{points:points.map(p=>p.join(',')).join(' '),stroke,'stroke-width':width,
    'stroke-linecap':'round','stroke-linejoin':'round',fill:closed?fill:'none',...extra})
  }
 }
 const text=(x,y,value,fontSize=12,color='#1b3345',extra={})=>add('text',{x,y:y+fontSize*.35,
  'font-size':fontSize,'text-anchor':'middle','font-weight':700,fill:color,...extra},value)
 const rect=(x,y,w,h,fill,stroke='none',rx=0)=>add('rect',{x,y,width:w,height:h,fill,stroke,rx,'stroke-width':1})
 const circle=(cx,cy,r,fill,stroke='none',w=1)=>add('circle',{cx,cy,r,fill,stroke,'stroke-width':w})
 rect(0,0,size,height,'#e7edf0')
 draw('road','#c6d3db',10)
 draw('road','#fff',8)
 draw('building','#95aab9',1.5,'#c6d4dd')
 draw('rail','#8b9aa5',8,'none',{'stroke-dasharray':'1 5'})
 draw('rail','#8498a8',5)
 draw('rail','#ecf1f6',2)
 draw('platform','#7b93a5',2,'#fff9e0')
 draw('walk','#bac9d3',4)
 draw('walk','#fff',2.5)
 draw('stairs','#496478',6,'none',{'stroke-dasharray':'1 2'})
 const occupied=[[294,0,340,43],[0,207,108,246],[112,224,340,246]]
 if(route){
  const pts=coords.map(([x,y])=>project(x,y))
  for(const [stroke,width] of [['white',10],['#006bd7',6]])
   add('polyline',{points:pts.map(p=>p.join(',')).join(' '),fill:'none',stroke,'stroke-width':width,
    'stroke-linecap':'round','stroke-linejoin':'round','data-route':'walk'})
  for(let i=1;i<pts.length;i++){
   const [x,y]=pts[i-1],[a,b]=pts[i],len=Math.hypot(a-x,b-y)
   for(let j=0;j<=len;j+=5){
    const t=j/(len||1),u=x+(a-x)*t,v=y+(b-y)*t
    occupied.push([u-3,v-3,u+3,v+3])
   }
   if(len<19)continue
   const count=Math.max(1,Math.round(len/42))
   for(let j=0;j<count;j++){
    const t=(j+.5)/count
    add('path',{d:'M-3 -4 L1 0 -3 4',transform:'translate('+(x+t*(a-x))+' '+(y+t*(b-y))+') rotate('+Math.atan2(b-y,a-x)*180/Math.PI+')',
     fill:'none',stroke:'#fff','stroke-width':2.5})
   }
  }
 }
 const space=(x,y,w,h)=>x>=w/2+4&&x<=336-w/2&&y>=h/2+3&&y<=243-h/2&&
  !occupied.some(([a,b,c,d])=>x+w/2+3>a&&x-w/2-3<c&&y+h/2+3>b&&y-h/2-3<d)
 function reserve(x,y,w,h){occupied.push([x-w/2,y-h/2,x+w/2,y+h/2])}
 const visible=pins.map(p=>({...p,pt:project(p.x,p.y)})).filter(({pt:[x,y]})=>x>8&&y>9&&x<332&&y<213)
 const [sx,sy]=project(0,0)
 const labels=[]
 for(const {pt:[x,y],label,kind} of visible){
  const active=kind==='target'||kind==='area'
  const small=kind==='other'||kind==='near'
  if(small&&!space(x,y,10,10))continue
  const title=small?label.replace(/番出口$/,'')||label:label
  const font=active?15:small?11:12
  const width=Math.min(260,Math.ceil(Array.from(title).reduce((n,c)=>n+(c.charCodeAt(0)<128?0.65:1),0)*font)+16)
  const h=active?28:21
  const positions=[[x,y-27],[x,y+27],[x+width/2+14,y],[x-width/2-14,y],
   [Math.max(5+width/2,Math.min(335-width/2,x)),y+30],
   [Math.max(5+width/2,Math.min(335-width/2,x)),y-30]]
   .filter(([a,b])=>space(a,b,width,h))
  // 出口名の上下を選べる場合、周辺の施設が隠れない方を使う。
  let pos=positions.find(([a,b])=>!landmarks.slice(0,4).some(([dx,dy])=>{
   const [u,v]=project(dx,dy)
   return Math.abs(u-a)<width/2+6&&Math.abs(v-b)<h/2+6
  }))||positions[0]
  if(!pos&&small)continue
  if(!pos){
   const candidates=[]
   for(let b=19;b<215;b+=8)for(let a=6+width/2;a<=334-width/2;a+=8){
    if(space(a,b,width,h))candidates.push([a,b,Math.hypot(Math.max(0,Math.abs(a-x)-width/2),b-y)])
   }
   pos=candidates.sort((a,b)=>a[2]-b[2])[0]
  }
  if(kind==='near')circle(x,y,13,'#ffffffaa','#667e8f',1)
  if(kind==='area')circle(x,y,22,'#ffc40055','#c38d00',2)
  circle(x,y,active?7:4,active?'#ffc400':small?'#fff':'#006bd7',active?'#132c46':'#496478',2)
  reserve(x,y,14,14)
  if(!pos)continue
  const [a,b]=pos
  add('line',{x1:x,y1:y+(b===y?0:b<y?-7:7),x2:a,y2:b,stroke:active?'#132c46':'#607589','stroke-width':1.5})
  reserve(a,b,width,h)
  labels.push(()=>{rect(a-width/2,b-h/2,width,h,active?'#ffcf18':'#fff',active?'#122f43':'#9aafbf',6)
   text(a,b,title,font,active?'#102538':'#26465e')})
 }
 // 名称のある駅前の目印だけを表示。ピンや経路を避け、離れた位置へは移さない。
 const colors={bus:'#1765a4',shop:'#95511d',street:'#455968',parking:'#4b6287',facility:'#116458'}
 let count=0
 for(const [dx,dy,name,kind] of landmarks){
  const [x,y]=project(dx,dy)
  if(x<6||x>334||y<7||y>220||!space(x,y,6,6))continue
  const color=colors[kind]||'#445369'
  const caption=(kind==='bus'?'バス停 ':'')+name
  const width=Array.from(caption).reduce((n,c)=>n+(c.charCodeAt(0)<128?.65:1),0)*12+6
  if(width>179)continue
  const pos=[[x+width/2+5,y],[x-width/2-5,y],[x,y-14],[x,y+14]]
   .find(([a,b])=>space(a,b,width,15))
  if(!pos)continue
  reserve(...pos,width,15)
  reserve(x,y,6,6)
  circle(x,y,3.8,color,'white',1.5)
  text(...pos,caption,12,color,{'data-landmark':kind,stroke:'white','stroke-width':3.4,'paint-order':'stroke'})
  if(++count===5)break
 }
 const w=Math.min(238,start.length*13+10)
 if(!route&&!pins.some(p=>p.label===start))for(const dy of [0,-23,23,-45,45]){
  if(!space(sx,sy+dy,w,19))continue
  text(sx,sy+dy,start,13,'#113856',{stroke:'#fff','stroke-width':4,'paint-order':'stroke'})
  reserve(sx,sy+dy,w,19)
  break
 }
 for(const label of labels)label()
 rect(297,7,36,28,'#ffffffed','#cedae2',8)
 text(315,21,'↑北',13)
 const m=[10,20,30,50,100,200,500].find(n=>n*scale>=34)||500
 const len=Math.round(m*scale)
 rect(7,211,len+22,29,'#ffffffeb','none',5)
 text(18+len/2,220,m+' m',10)
 add('path',{d:'M18 227v4h'+len+'v-4',fill:'none',stroke:'#243e50','stroke-width':1.5})
 text(332,235,'© OpenStreetMap contributors',10,'#334e62',{'text-anchor':'end',stroke:'#fff','stroke-width':3,'paint-order':'stroke'})
 return map
}

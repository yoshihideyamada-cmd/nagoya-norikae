import {trainBand} from './positions.js'

function svg(tag,attrs,text){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v))
 if(text)node.textContent=text
 return node
}

export function walkingDiagram(steps,sections,startName,destination){
 const paths=steps.filter(step=>step.m>0).map(step=>step.path)
 if(!paths.length||paths.some(path=>!path))return
 if(paths.reduce((count,path)=>count+path.length,0)>10000)return
 const points=paths.flat(),end=points.at(-1),start=points[0]
 const lonScale=Math.cos(end.lat*Math.PI/180)
 const west=Math.min(...points.map(p=>p.lon)),east=Math.max(...points.map(p=>p.lon))
 const south=Math.min(...points.map(p=>p.lat)),north=Math.max(...points.map(p=>p.lat))
 const dx=(east-west)*lonScale,dy=north-south
 if(!dx&&!dy)return
 // 真東・真北などの一直線の道は、長さのある軸だけで縮尺を決める。
 const fitX=dx?250/dx:Infinity,fitY=dy?140/dy:Infinity
 const scale=Math.min(fitX,fitY)
 // 縦長の経路では、短い横移動も同じ道順のまま追えるよう横幅に余裕を持たせる。
 const horizontalScale=Math.min(fitX,scale*1.7)
 const project=p=>[168+((p.lon-west)*lonScale-dx/2)*horizontalScale,90+(north-p.lat-dy/2)*scale]
 const [x,y]=project(end)
 // 到着旗（右へ10、上へ15）と①を区別できない周回では地図と手順を優先する。
 const nearFlag=([cx,cy])=>Math.hypot(Math.max(x-cx,cx-x-10,0),Math.max(y-15-cy,cy-y,0))<10
 if(nearFlag(project(start)))return
 const map=svg('svg',{viewBox:'0 0 320 180',class:'walkingDiagram',role:'img',
  'aria-label':startName+'から'+destination+'までの概略図。矢印は進行方向、番号は案内の開始地点'})
 map.append(svg('text',{x:6,y:20,class:'walkingNorth'},'↑ 北'))
 for(const path of paths){
  const trail=path.map(project)
  map.append(svg('polyline',{class:'walkingTrace',points:trail.map(p=>p.join(',')).join(' ')}))
 }
 for(const path of paths){
  const trail=path.map(project)
  let length=10,arrow
  for(let i=1;i<trail.length;i++){
   const [x,y]=trail[i-1],[nx,ny]=trail[i]
   const span=Math.hypot(nx-x,ny-y)
   if(span<=length)continue
   length=span
   const angle=Math.atan2(ny-y,nx-x)*180/Math.PI
   arrow=svg('path',{class:'walkingArrow',d:'M-3 -4L2 0l-5 4',
    transform:'translate('+((x+nx)/2)+' '+((y+ny)/2)+') rotate('+angle+')'+(span<20?' scale(.65)':'')})
  }
  if(arrow)map.append(arrow)
 }
 const marks=[]
 for(const [i,step] of sections.entries()){
  if(!step.start)continue
  // 短い区間は番号を省き、別の位置に移して線で結ぶことはしない。
  const point=i===0?start:step.path?.[0]
  if(!point)continue
  const [cx,cy]=project(point)
  if(nearFlag([cx,cy])||marks.some(([x,y])=>Math.hypot(cx-x,cy-y)<17))continue
  marks.push([cx,cy])
  map.append(svg('circle',{class:'walkingPoint',cx,cy,r:7.5}),
   svg('text',{class:'walkingNumber',x:cx,y:cy+3.5},String(i+1)))
 }
 map.append(svg('path',{class:'walkingFinish',d:'M'+x+' '+y+'v-15l10 3-10 4'}))
 return map
}

// 右上がりを原形に、設備の傾きと矢印の向きを別々に反転する。
function facility(map,type,x,y,sign,dy){
 const mirror=sign*-dy
 const ink={stroke:'var(--on)','stroke-width':2.3}
 const icon=svg('g',{transform:'translate('+x+' '+y+') scale('+mirror+' 1)'})
 if(type==='st'){
  icon.append(svg('path',{...ink,d:'M-13 12h6V6h6V0h6v-6h6v-6h2'}))
 }else{
  icon.append(svg('path',{...ink,d:'M-13 7h5L6 -7h7v5H8L-6 12h-7Z M-5 3v-7l4 2h3'}),
   svg('path',{stroke:'var(--on)','stroke-width':1.3,d:'M-8 10h5V5h5V0h5v-4h5'}),
   svg('path',{fill:'var(--on)',d:'M-7.5 -8a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0'}))
 }
 const arrow=type==='st'?'M-13 0L-2 -11m-7 0h7v7':'M3 13L13 3m-6 0h6v6'
 icon.append(svg('path',{...ink,d:arrow,transform:dy<0?'':'rotate(180 '+(type==='st'?'-7.5 -5.5':'8 8')+')'}))
 map.append(svg('rect',{x:x-17,y:y-17,width:34,height:34,rx:6,fill:'var(--button)'}),icon)
}

export function gateDiagram(board,{side,out,title,detail,step,by,via,walk}){
 const {door,car,doorsPerTrain,doorsPerCar}=board
 const above=side==='right',straight=out==='level'||out==='across'
 const equipment=out!=='level'&&(step==='up'||step==='down')
 const height=equipment?124:84
 const trainY=above?height-18:18,platformY=above?21:63
 const destination=via?'改札へ':(step==='up'?'上':'下')+'の階の改札へ'
 const x=52+216*(door?(door-.5)/doorsPerTrain:board.spot.pos)
 const y=trainY+(above?-12:12)
 const gateX=straight?x:out==='front'?21:299
 const start=door?'前から'+car+'両目の'+door+'番ドア':board.text
 const map=svg('svg',{class:'gateDiagram',viewBox:'0 0 320 '+height,role:'img',
  'aria-label':'前が左の電車。'+start+'で降りる。'+title+'。'+detail+(equipment?'。'+destination:'')})
 const label=(x,y,text,fill='currentColor')=>svg('text',{x,y:y+5,fill},text)
 map.append(svg('rect',{x:0,y:equipment?(above?2:38):platformY-20,width:320,height:equipment?84:40,rx:8,fill:'var(--field)'}),
  label(21,trainY,'前'),label(299,trainY,'後ろ'))
 if(!door){
  const band=trainBand(board.text)
  const left={'front edge':0,front:.14,middle:.37,back:.60,'back edge':.82}[band]
  const width=band.includes('edge') ? .18 : .26
  map.append(svg('rect',{x:52,y:trainY-12,width:216,height:24,rx:9,fill:'var(--line)'}),
   svg('rect',{x:52+216*left,y:trainY-12,width:216*width,height:24,rx:5,fill:'var(--accent)'}))
 }
 const count=door?doorsPerTrain/doorsPerCar:0
 for(let i=0;i<count;i++){
  const width=216/count
  const left=52+i*width
  map.append(svg('path',{fill:i+1===car?'var(--accent)':'var(--line)',
   d:'M'+(left+1)+' '+(trainY+9)+'v-6q0 -15 '+(i?4:14)+' -15H'+(left+width-4)+'q3 0 3 3v18q0 3 -3 3H'+(left+4)+'q-3 0 -3 -3Z'}))
 }
 const sign=Math.sign(gateX-x)
 const dy=above?-1:1
 const dot=svg('circle',{cx:x,cy:y,r:5,fill:'var(--accent)',stroke:'#111418','stroke-width':2})
 if(equipment){
  const types=['es','st'].filter(type=>by.includes(type))
  const half=types.length===2?36:17
  const cx=walk?(sign<0?half+4:316-half):Math.max(half+4,Math.min(316-half,x+sign*(half+12)))
  const cy=y+dy*54
  // 端では絵を内側に寄せ、矢印は手前の絵の範囲で向きを保つ。
  const tip=straight?x:x+sign*Math.max(10,Math.abs(cx-x)-half+17)
  const route=straight?'v'+(32*dy):'v'+(16*dy)+'H'+tip+'v'+(16*dy)
  map.append(svg('path',{d:'M'+x+' '+y+route+'m-5 '+(-5*dy)+'l5 '+(5*dy)+'l5 '+(-5*dy),stroke:'currentColor','stroke-width':3}),dot)
  types.forEach((type,i)=>facility(map,type,cx-half+17+i*38,cy,sign||1,step==='up'?-1:1))
  const side=cx<=160?1:-1
  const edge=cx+side*(half+6)
  const caption=types.map(type=>type==='es'?'エスカレーター':'階段').join('・')
  const note=(offset,y,text)=>svg('text',{x:edge+side*offset,y,fill:'currentColor','font-size':11.5,'text-anchor':side>0?'start':'end'},text)
  map.append(note(0,cy-4,caption),
   svg('path',{stroke:'currentColor',d:'M'+edge+' '+(cy+2)+'q0 9 '+(side*9)+' 9h'+(side*8)+'m'+(-side*4)+' -4l'+(side*4)+' 4l'+(-side*4)+' 4'}),
   note(23,cy+16,destination))
  return map
 }
 const tip=gateX-sign*24
 const arrow=straight?'M'+x+' '+y+'v'+(16*dy)+'m-5 '+(-5*dy)+'l5 '+(5*dy)+'l5 '+(-5*dy):
  'M'+x+' '+y+'V'+platformY+'H'+tip+'m'+(-6*sign)+' -6l'+(6*sign)+' 6l'+(-6*sign)+' 6'
 map.append(svg('path',{d:arrow,stroke:'currentColor','stroke-width':3}),
  dot,
  svg('rect',{x:gateX-19,y:platformY-13,width:38,height:26,rx:5,fill:'var(--button)'}),
  label(gateX,platformY,out==='across'?'通路':'改札','var(--on)'))
 return map
}

export function diagram({nodes,edges,shops={}},way,large=false){
 const ids=[way.start,...way.path.map(p=>p.id)]
 const route=ids.map(id=>nodes[id])
 const cos=Math.cos(route[0].lat*Math.PI/180)
 const names=[...new Set(Object.values(way.turns||{}).flatMap(c=>c.shops))].filter(n=>shops[n])
 const bounds=route.concat(names.map(n=>shops[n]))
 const lons=bounds.map(p=>p.lon),lats=bounds.map(p=>p.lat)
 const west=Math.min(...lons),east=Math.max(...lons),north=Math.max(...lats),south=Math.min(...lats)
 const width=(east-west)*cos,height=north-south
 const scale=Math.min(184/width,126/height)
 if(!Number.isFinite(scale))return
 const point=p=>[126+((p.lon-west)*cos-width/2)*scale,98+((north-p.lat)-height/2)*scale]
 const points=route.map(point)
 const map=svg('svg',{class:'diagram',viewBox:'0 0 252 196',role:'img','aria-label':way.steps.join(' → ')})
 const line=(a,b)=>'M'+a+'L'+b
 const plazas=route.filter(p=>p.plaza)
 const radius=23,margin=radius+3
 const roads=[],branches=[]
 for(const {a,b} of edges){
  const p=point(nodes[a]),q=point(nodes[b])
  if(!p.every((v,i)=>Math.max(v,q[i])>=-5&&Math.min(v,q[i])<=[257,201][i]))continue
  if(plazas.length&&(nodes[a].type==='exit'||nodes[b].type==='exit'))branches.push(line(p,q))
  else roads.push(line(p,q))
 }
 const leaders=svg('g',{class:'leaders'})
 map.append(svg('path',{d:roads.join(''),class:'roads'}))
 if(branches.length)map.append(svg('path',{d:branches.join(''),class:'branches'}))
 map.append(leaders)
 for(const p of plazas){
  const [cx,cy]=point(p)
  map.append(svg('circle',{cx,cy,r:radius,class:'plaza'}))
 }
 map.append(svg('path',{d:'M'+points.join('L'),class:'routeLine'}))
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i-1],[u,v]=points[i]
  if(Math.hypot(u-x,v-y)<20)continue
  map.append(svg('path',{d:'M-4 -4L1 0L-4 4',class:'arrow',
   transform:'translate('+(x+u)/2+' '+(y+v)/2+') rotate('+Math.atan2(v-y,u-x)*180/Math.PI+')'}))
 }
 map.append(svg('path',{d:'M15 5L8 20L15 16L22 20Z',fill:'currentColor'}),svg('text',{x:15,y:35},'北'))
 const occupied=[[0,0,28,39]]
 // 線分上にも余白を確保し、曲がり角や矢印に別の出口番号を重ねない。
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i-1],[u,v]=points[i]
  const count=Math.ceil(Math.hypot(u-x,v-y)/6)
  for(let j=0;j<count;j++){
   const a=x+(u-x)*j/count,b=y+(v-y)*j/count
   occupied.push([a-4,b-4,a+4,b+4])
  }
 }
 const fits=([l,t,r,b])=>l>=2&&t>=2&&r<=250&&b<=194&&occupied.every(([a,c,d,e])=>r<a||l>d||b<c||t>e)
 const last=points.at(-1)
 if(way.exit){
  const [x,y]=last,ref=way.exit.ref,w=Math.max(32,ref.length*11+8)
  occupied.push([x-w/2-2,y-15,x+w/2+2,y+15])
  map.append(svg('rect',{x:x-w/2,y:y-13,width:w,height:26,rx:5,fill:'#FFC400'}),
   svg('text',{x,y:y+6,class:'mapNumber'},ref))
 }
 for(const p of plazas){
  const [x,y]=point(p)
  // 経路と出口札を避け、輪の上下に入らなければすぐ外に置く。
  for(const [dx,dy] of [[0,-11],[0,11],[39,0],[-39,0],[0,-34],[0,34]]){
   const cx=x+dx,cy=y+dy,rect=[cx-12,cy-6,cx+12,cy+6]
   if(!fits(rect))continue
   occupied.push(rect)
   map.append(svg('text',{x:cx,y:cy+4,class:'plazaLabel'},p.mapLabel??p.label))
   break
  }
  occupied.push([x-margin,y-margin,x+margin,y+margin])
 }
 function mark([x,y],label){
  map.append(svg('circle',{cx:x,cy:y,r:5,class:'mark'}))
  if(!label)return
  const lines=label.match(/.{1,13}/gu)
  const half=Math.max(...lines.map(s=>s.length))*7+2,h=lines.length*16
  const left=Math.max(half+3,Math.min(249-half,x))
  for(const dy of [-10-h,10,-14-h*2,14+h])for(const cx of [left,x-half-9,x+half+9]){
   const top=y+dy,rect=[cx-half,top,cx+half,top+h]
   if(!fits(rect))continue
   occupied.push(rect)
   lines.forEach((s,i)=>map.append(svg('text',{x:cx,y:top+13+i*16},s)))
   return
  }
  if(names.length||plazas.length)return
  const top=Math.max(3,Math.min(193-h,y-10-h))
  occupied.push([left-half,top,left+half,top+h])
  lines.forEach((s,i)=>map.append(svg('text',{x:left,y:top+13+i*16},s)))
 }
 if(!route[0].plaza)mark(points[0],way.gate)
 route.forEach((p,i)=>{if(i&&p.label&&!p.plaza)mark(points[i],large&&names.length?null:p.mapLabel??p.label)})
 // 店名の近い側に店の印を置き、引き出し線は経路の下に描く。
 for(const name of names.toSorted((a,b)=>b.length-a.length)){
  const [x,y]=point(shops[name])
  const lines=name.match(/.{1,8}/gu)
  const w=Math.max(...lines.map(s=>Array.from(s,c=>c.charCodeAt(0)<128?7:10).reduce((a,b)=>a+b,0)))+14
  const h=lines.length*5+2
  let best,score=large?Infinity:32
  for(let cy=h+2;cy<=194-h;cy+=2){
   if(Math.abs(cy-y)>=score)continue
   for(let left=2;left<=250-w;left+=2){
    const side=x<left+w/2?1:-1
    const cx=side===1?left+6:left+w-6
    const d=Math.hypot(cx-x,cy-y)
    if(d>=score)continue
    const rect=[left,cy-h,left+w,cy+h]
    if(!fits(rect))continue
    // 引き出し線が経路をまたぐ配置は避ける。
    const crosses=points.some(([a,b],i)=>{
     if(!i)return false
     const [u,v]=points[i-1]
     const sideOf=(x,y)=>(x-a)*(v-b)-(y-b)*(u-a)
     const sideOfLeader=(a,b)=>(a-x)*(cy-y)-(b-y)*(cx-x)
     return sideOf(x,y)*sideOf(cx,cy)<0&&sideOfLeader(a,b)*sideOfLeader(u,v)<0
    })
    const cost=d+(crosses?100:0)
    if(cost>=score)continue
    best={cx,cy,rect,side}
    score=cost
   }
  }
  if(!best)continue
  const {cx,cy,rect,side}=best
  occupied.push(rect)
  leaders.append(svg('path',{d:line([x,y],[cx,cy])}))
  map.append(svg('path',{class:'shopMark',transform:'translate('+cx+' '+cy+')',
   d:'M-4 -1L-3 -4H3L4 -1Z M-3 0V4H3V0H1V3H-1V0Z'}),
   ...lines.map((s,i)=>svg('text',{class:'shopName',x:cx+side*w/2,y:cy+3+(2*i+1-lines.length)*5},s)))
 }
 if(!way.exit&&!route.at(-1).label&&!route.at(-1).plaza)mark(last)
 for(const p of Object.values(nodes)){
  if(p.type!=='exit'||p===way.exit)continue
  const [x,y]=point(p),half=p.ref.length*5+3,rect=[x-half,y-9,x+half,y+9]
  if(!fits(rect)||points.some(([a,b])=>Math.abs(x-a)<half+6&&Math.abs(y-b)<14))continue
  occupied.push(rect)
  map.append(svg('text',{x,y:y+5,class:'otherExit'},p.ref))
 }
 return map
}

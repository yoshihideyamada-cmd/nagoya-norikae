function svg(tag,attrs,text){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v))
 if(text)node.textContent=text
 return node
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
 const roads=[]
 for(const {a,b} of edges){
  const p=point(nodes[a]),q=point(nodes[b])
  if(p.every((v,i)=>Math.max(v,q[i])>=-5&&Math.min(v,q[i])<=[257,201][i]))roads.push(line(p,q))
 }
 const leaders=svg('g',{class:'leaders'})
 map.append(svg('path',{d:roads.join(''),class:'roads'}),leaders,
  svg('path',{d:'M'+points.join('L'),class:'routeLine'}))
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
  if(names.length)return
  const top=Math.max(3,Math.min(193-h,y-10-h))
  occupied.push([left-half,top,left+half,top+h])
  lines.forEach((s,i)=>map.append(svg('text',{x:left,y:top+13+i*16},s)))
 }
 mark(points[0],way.gate)
 route.forEach((p,i)=>{if(i&&p.label)mark(points[i],large&&names.length?null:p.label)})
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
 if(!way.exit&&!route.at(-1).label)mark(last)
 for(const p of Object.values(nodes)){
  if(p.type!=='exit'||p===way.exit)continue
  const [x,y]=point(p),half=p.ref.length*5+3,rect=[x-half,y-9,x+half,y+9]
  if(!fits(rect)||points.some(([a,b])=>Math.abs(x-a)<half+6&&Math.abs(y-b)<14))continue
  occupied.push(rect)
  map.append(svg('text',{x,y:y+5,class:'otherExit'},p.ref))
 }
 return map
}

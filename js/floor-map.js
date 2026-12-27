import {areaMap} from './exit-area.js'
// 1フロアずつ、壁・通路・線路の上に徒歩経路を描く。向きや曲がり角を自動補間しない。
const palette={platform:'#ffffff',hall:'#fff5d8',room:'#d3dae2',paid:'#e2f1f9',outside:'#ecf6ed',road:'#bdc9d3',bus:'#d5e3ec'}
const blue='#006bd7',ink='#172b3d'
const pictograms={
 train:'M5 17V6Q5 3 12 3T19 6V17H5M5 11H19M8 14h1m6 0h1M8 18l-3 3m11-3 3 3',
 walk:'M15 4a1.5 1.5 0 1 1 0-.1M4 12 6 8l5-1 5 5h5M12 8l-3 6 5 2 2 6m-7-8-5 7',
 exit:'M13 4H4v16h9M9 12h12l-4-4m4 4-4 4',
 stairs:'M3 19h6v-5h5V9h5V4h3 M3 12l8-8H5m6 0v6',
 escalator:'M3 16h4L16 6h5v4h-3L9 20H3z M6 11V7m0-3v.2',
 lift:'M4 21V10h16v11z M12 11v10M8 8V2M5 5l3-3 3 3M16 2v6m-3-3 3 3 3-3',
 gate:'M3 20V4h5v16zM16 4h5v16h-5zM8 10h5',
 shop:'M4 11v9h16v-9M3 10l2-6h14l2 6H3M10 20v-6h4v6',
 info:'M12 6v.2M10 10h2v8M10 18h4',
 wc:'M7 4v.3M5 9h4l1 5H4l1-5m2 6v5 M17 4v.3M15 13V9h4v4m-2-3v10'
}
function svg(tag,attrs,text){
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v))
 if(text!=null)n.textContent=String(text)
 return n
}
export function floorMap(p,base='./'){
 if(p.area)return areaMap(p)
 const {points,h=210,w=340}=p
 const map=svg('svg',{viewBox:p.focus?.join(' ')||'0 0 '+w+' '+h,class:'concourse',role:'img','data-view':p.schematic?'schematic':p.order?'order':p.sequence?'sequence':p.orientation?'orientation':'plan',
  'aria-label':p.floor+'　'+p.start+'から'+p.end+'へ。'+p.title+(p.hint?'。'+p.hint:'')})
 const add=(...nodes)=>map.append(...nodes)
 const rect=(x,y,width,height,fill,rx=3,stroke='none')=>add(svg('rect',{x,y,width,height,rx,fill,stroke}))
 const line=(list,stroke,width,attrs={})=>add(svg('polyline',{points:list.map(a=>a.join(',')).join(' '),stroke,
  'stroke-width':width,'stroke-linejoin':'round','stroke-linecap':'round',fill:'none',...attrs}))
 function text(x,y,name,size=13,fill=ink,weight=700,outline='none'){
  add(svg('text',{x,y:y+size*.34,'text-anchor':'middle','font-size':size,'font-weight':weight,
   fill,stroke:outline,'paint-order':'stroke','stroke-width':2.5},name))
 }
 rect(0,0,w,h,'#e8edf1',0)
 if(p.file)add(svg('image',{href:base+'data/plans/'+p.file,width:w,height:h,x:0,y:0}))
 const u=(p.focus?.[2]||w)/340
 for(const [x,y,a,b,type] of p.areas||[])rect(x,y,a,b,palette[type]||type,3,'#c6d0d9')
 // 通路とホームの重なり部分には壁を残さない。
 for(const [x,y,a,b,type] of p.areas||[])if(type!=='room')rect(x,y,a,b,palette[type]||type,3)
 for(const row of p.corridors||[])line(row,'#c6d0d9',31)
 for(const row of p.corridors||[])line(row,palette.hall,28)
 for(const row of p.tracks||[]){
  line(row,'#94a6b4',9,{'stroke-dasharray':'1 5'})
  line(row,'#8294a0',6)
  line(row,'#ebeff2',3)
 }
 const marks=p.marks||[]
 const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<2*u
 function trace(points){
  line(points,'white',10*u)
  line(points,blue,6.5*u,{'data-route':p.order?'order':'walk'})
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[a,b]=points[i],dx=a-x,dy=b-y,len=Math.hypot(dx,dy)
   if(len<23*u)continue
   const count=Math.max(1,Math.round(len/(53*u)))
   for(let j=0;j<count;j++){
    const t=(j+.5)/count
    const cx=x+dx*t,cy=y+dy*t
    add(svg('path',{transform:'translate('+cx+' '+cy+') rotate('+Math.atan2(dy,dx)*180/Math.PI+') scale('+u+')',
     d:'M-3 -5 L2 0 -3 5',stroke:blue,'stroke-width':5,fill:'none'}))
    add(svg('path',{transform:'translate('+cx+' '+cy+') rotate('+Math.atan2(dy,dx)*180/Math.PI+') scale('+u+')',
     d:'M-3 -4 L1 0 -3 4',stroke:'#fff','stroke-width':2.4,fill:'none'}))
   }
  }
 }
 for(const branch of p.branches||[])trace(branch)
 if(p.order){
  for(const [i,[floor,name,,action]] of p.order.entries()){
   const [,y]=points[i],last=i===points.length-1
   rect(9,y-21,w-18,42,last?'#fff1b2':'#fff',8)
   rect(53,y-14,68,28,last?'#ffd535':'#deedfa',6)
   text(87,y,floor,Math.min(14,Math.floor(61/floor.length)))
   const width=[...name].reduce((s,c)=>s+(c.charCodeAt(0)<128?.62:1),0)
   text(224,y,name,Math.min(16,Math.floor(194/width)))
   if(action)text(87,y-31,action,12,'#005da9')
  }
  trace(points)
 }else if(p.orientation){
  // 位置の引き出し矢印は徒歩経路の青線と異なる見た目にする。始点や経路属性を付けない。
  const targets=p.equipmentPointers?marks:[points[1]]
  for(const [a,b] of targets){
   // 番線が未確定なら、案内対象の各ホーム上で設備の位置を指す。
   const dx=p.equipmentPointers?(a<72||a>=171&&a<268?-1:1):Math.sign(a-points[0][0])
   add(svg('path',{transform:'translate('+a+' '+b+') scale('+dx+' 1)',
    d:'M-14 0 -25 -9 -25 -4 -36 -4 -36 4 -25 4 -25 9 Z',
    stroke:'#fff','stroke-width':2,fill:'#24394c','data-pointer':'location'}))
  }
 }else trace(points)
 for(const pt of p.orientation?[]:[points[0],points.at(-1)]){
  if(marks.some(m=>same(m,pt)))continue
  const [cx,cy]=pt
  add(svg('circle',{cx,cy,r:7*u,fill:pt===points[0]?'#fff':'#ffcb00',stroke:blue,'stroke-width':3*u}))
 }
 for(const [x,y,type,step] of marks){
  const pt=[x,y],atStart=same(pt,points[0]),atEnd=p.equipmentPointers||same(pt,points.at(-1))
  rect(x-11,y-11,22,22,atEnd?'#ffd324':atStart?blue:'#3b5266',4,atEnd?blue:'#fff')
  add(svg('path',{d:pictograms[type],stroke:atEnd?ink:'white','stroke-width':1.95,fill:'none',
   transform:'translate('+(x-12)+' '+(y-12)+')'+((step||p.step)==='down'&&type==='stairs'?' rotate(180 12 12)':'')}))
 }
 for(const [x,y,name,size,fill] of p.labels||[])text(x,y,name,size,fill||ink,700,'#ffffffc9')
 for(const [x,y,num,active] of p.stands||[]){
  const width=String(num).length>2?44:30
  rect(x-width/2,y-11,width,22,active?'#ffd324':'#fff',5,active?ink:'#bccad4')
  text(x,y,num,active?16:13,active?'#0c1926':'#455b6a',800)
 }
 return map
}

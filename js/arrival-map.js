import {awardStops,awards,awardNames} from './stop-comparison.js'
import {distance,busKey} from './places.js'

const located=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)
const same=(a,b)=>a&&b&&!!a.bus===!!b.bus&&a.name===b.name&&a.lat===b.lat&&a.lon===b.lon
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))

// 降車地を自動決定する条件と、地図で選べる近隣の候補は分ける。
// 同じ駅が複数路線に出ても一度だけ。駅と同名のバス停は別の選択肢。
export function arrivalRows(goal,stations,stops,extra,selected){
 if(!located(goal))return []
 const nearby=list=>list.filter(located).map(station=>({station,meters:distance(goal,station)}))
  .filter(r=>r.meters<=3000).sort((a,b)=>a.meters-b.meters)
 const rail=nearby(stations),bus=nearby(stops)
 for(const row of nearby(extra)){
  if(!bus.some(b=>busKey(b.station.name)===busKey(row.station.name)&&distance(b.station,row.station)<=300))bus.push(row)
 }
 bus.sort((a,b)=>a.meters-b.meters)
 const closest=Math.min(rail[0]?.meters??Infinity,bus[0]?.meters??Infinity)
 const rows=[]
 for(const list of [rail,bus]){
  if(!list.length)continue
  const limit=Math.max(closest+400,list[0].meters+200,list===rail?1100:700)
  const seen=new Set()
  for(const r of list){
   if(r.meters>limit||seen.size===3)break
   const key=r.station.bus?busKey(r.station.name):r.station.name
   if(seen.has(key))continue
   seen.add(key)
   rows.push(r)
  }
 }
 if(located(selected)&&distance(goal,selected)<=3000&&!rows.some(r=>same(r.station,selected))){
  const group=rows.filter(r=>!!r.station.bus===!!selected.bus)
  if(group.length===3)rows.splice(rows.indexOf(group.at(-1)),1)
  rows.push({station:selected,meters:distance(goal,selected)})
 }
 return rows.sort((a,b)=>a.meters-b.meters).map(r=>({...r,active:!!same(r.station,selected)}))
}

// Google Maps の北向き表示と同じワールド座標。ピンの中心は動かさず、ラベルだけを逃がす。
function world({lat,lon}){
 return {x:128+lon*256/360,y:128-128/Math.PI*Math.asinh(Math.tan(lat*Math.PI/180))}
}
export function mapView(goal,rows,width,height){
 const points=[goal,...rows.map(r=>r.station)].map(world)
 const limits=key=>[Math.min(...points.map(p=>p[key])),Math.max(...points.map(p=>p[key]))]
 const [x1,x2]=limits('x'),[y1,y2]=limits('y')
 const x=(x1+x2)/2,y=(y1+y2)/2
 const zoom=clamp(Math.floor(Math.log2(Math.min((width-74)/(x2-x1),(height-156)/(y2-y1)))),10,17)
 const scale=2**zoom
 return {zoom,center:{lon:(x-128)*360/256,lat:Math.atan(Math.sinh((128-y)*Math.PI/128))*180/Math.PI},
  points:points.map(p=>({x:Math.round(width/2+(p.x-x)*scale),y:Math.round(height/2+(p.y-y)*scale)}))}
}

const intersects=(a,b,gap=5)=>a.x+a.w+gap>b.x&&b.x+b.w+gap>a.x&&a.y+a.h+gap>b.y&&b.y+b.h+gap>a.y
const covers=(a,p)=>p.x>=a.x-6&&p.x<=a.x+a.w+6&&p.y>=a.y-6&&p.y<=a.y+a.h+6
// 画面端の地図操作・帰属表示も避ける。同じ座標でも別々のタップ領域を確保する。
export function pinWidths(rows){
 return [60,...rows.map(({station})=>Math.min(122,Math.max(94,36+14*[...station.name].length)))]
}
export function mapLabels(points,width,height,widths){
 const labels=[],available=[]
 // 大きいラベルや画面端のものから配置する。実際の地点と地図の操作部は避ける。
 const order=points.map((p,i)=>({p,i,priority:i?widths[i]+.3*Math.hypot(p.x-width/2,p.y-height/2):Infinity}))
 order.sort((a,b)=>b.priority-a.priority)
 for(const {i,p} of order){
  const w=widths[i],h=i?44:26
  const choices=[]
  for(let y=6;y<=height-65-h;y+=5)for(let x=6;x<=width-w-6;x+=5){
   if(x<130&&y<46)continue
   const a={x,y,w,h}
   if(points.some(q=>covers(a,q)))continue
   const dx=x+w/2-p.x,dy=y+h/2-p.y
   const cost=i?dx*dx+dy*dy:dx*dx+2*(dy+26)**2
   choices.push({...a,cost})
  }
  available[i]=choices.sort((a,b)=>a.cost-b.cost)
 }
 // 密集時は先に置いたラベルの位置も変える。端末上での探索量には上限を設ける。
 let attempts=0
 function place(n){
  if(n===order.length)return true
  const i=order[n].i
  let last
  for(const a of available[i]){
   if(attempts>=160)return false
   if(last&&Math.abs(a.x-last.x)<22&&Math.abs(a.y-last.y)<22)continue
   if(labels.some(b=>intersects(a,b)))continue
   last=a
   attempts++
   labels[i]=a
   if(place(n+1))return true
   delete labels[i]
  }
  return false
 }
 if(place(0))return labels
 // 駅前広場などで中央に候補が集まった場合は外側から内側へ埋める。
 order.push(order.shift())
 attempts=0
 if(place(0))return labels
 order.sort((a,b)=>a.p.y-b.p.y)
 attempts=0
 if(place(0))return labels
 if(Math.max(...widths)>84)return mapLabels(points,width,height,widths.map(w=>Math.min(84,w)))
 // 予備の二列表示でも各ボタンのタップ領域と地図の下端は空ける。
 const byY=points.map((p,i)=>({...p,i})).sort((a,b)=>a.y-b.y)
 for(let j=0;j<byY.length;j+=2){
  const pair=byY.slice(j,j+2).sort((a,b)=>a.x-b.x)
  for(const [k,q] of pair.entries()){
   const w=widths[q.i]
   labels[q.i]={x:k?width-6-w:6,y:50+j*25,w,h:q.i?44:26}
  }
 }
 return labels
}

function node(tag,cls,text){
 const n=document.createElement(tag)
 if(cls)n.className=cls
 if(text)n.textContent=text
 return n
}
function svg(tag,attrs){
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value)
 return n
}
const nameOf=s=>s.name+(s.bus?'（バス停）':s.name.endsWith('駅')?'':'駅')
const meters=m=>m<10?'すぐそば':'約'+Math.round(m)+'m'

const symbols={
 near:'M3 4h18v16H3zM7 4v7m5-7v4m5-4v7',
 fast:'M14 2 4 14h7l-1 8 10-13h-7z',
 few:'M3 7h17l-4-4m5 14H4l4 4'
}
function symbol(key){
 const mark=node('span','stopMark '+key)
 const icon=svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true'})
 icon.append(svg('path',{d:symbols[key]}))
 mark.append(icon)
 return mark
}
export function arrivalMap(panel,client,select,preview,compare,routeURL){
 const board=node('div','stopBoard'),layer=node('div','stopLayer')
 const frame=node('iframe')
 frame.title='目的地周辺の地図'
 frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin')
 frame.setAttribute('tabindex','-1')
 const header=node('div','row'),caption=node('small'),bottom=node('div','row stopSelection')
 header.append(node('strong',null,'降りる場所を選ぶ'),caption)
 bottom.setAttribute('aria-live','polite')
 board.append(layer)
 const legend=node('div','stopLegend'),note=node('small','comparisonNote')
 panel.replaceChildren(header,board,legend,bottom,note)
 let current,url
 function paint(){
  if(!current||panel.hidden)return
  const snapshot=current,{goal,rows,manual,from}=snapshot
  const width=board.clientWidth,height=board.clientHeight
  if(!width||!height)return
  const {zoom,center,points}=mapView(goal,rows,width,height)
  function action(station,cls,label){
   const walk=same(from,station)
   let href
   if(from&&!walk){
    try{href=routeURL(from,station,snapshot.options)}
    catch(error){if(!(error instanceof RangeError))throw error}
   }
   const link=node(href?'a':'button',cls)
   if(href){
    link.href=href
    link.rel='noreferrer'
   }
   link.setAttribute('aria-label',label+'　'+(href?'NAVITIMEで検索':walk?'徒歩で案内':'降りる場所に選択'))
   link.onclick=event=>{
    if(current!==snapshot||event.defaultPrevented||!event.isTrusted||event.button>0||
       event.metaKey||event.ctrlKey||event.altKey||event.shiftKey){
     event.preventDefault()
     return
    }
    const search=select(station)
    if(!search||!href){
     event.preventDefault()
     return
    }
    // Safari連携は実際に押されたリンクだけを受け取る。再描画前のリンクに
    // このタップの検索条件を渡す。選択済みの再タップでも文書内のIDは一つに保つ。
    if(link.isConnected)paint()
    link.href=search.href
    for(const key of ['navitimeBusStops','navitimeRules','navitimeChoices','navitimeBackground']){
     if(search.dataset?.[key]!==undefined)link.dataset[key]=search.dataset[key]
    }
    if(!link.isConnected)link.setAttribute('id','navitime')
   }
   return link
  }
  const next=navigator.onLine===false?undefined:client.area(center,zoom)
  if(next!==url){
   url=next
   if(url){
    frame.src=url
    board.replaceChildren(frame,layer)
   }else board.replaceChildren(layer)
  }
  header.firstChild.textContent=from?from.name+' → '+(goal.facility||goal.name):'降りる場所を選ぶ'
  caption.textContent=url?goal.facility?'駅からの直線距離':'直線距離':'直線距離・北が上'
  const labels=mapLabels(points,width,height,pinWidths(rows))
  const links=svg('svg',{'aria-hidden':'true',viewBox:'0 0 '+width+' '+height})
  const pins=[]
  for(const [i,r] of [null,...rows].entries()){
   const p=points[i],a=labels[i]
   const tone=!r?'goal':r.active?'active':r.station.bus?'bus':'rail'
   const x=clamp(p.x,a.x+6,a.x+a.w-6),y=clamp(p.y,a.y+6,a.y+a.h-6)
   const group=svg('g',{class:tone})
   for(const [stroke,w] of [['white',4],['currentColor',2]])group.append(svg('line',{x1:p.x,y1:p.y,x2:x,y2:y,stroke,'stroke-width':w}))
   group.append(svg('circle',{cx:p.x,cy:p.y,r:i?4:6,fill:'currentColor',stroke:'white','stroke-width':2}))
   links.prepend(group)
   const pin=r?action(r.station,'stopPin '+tone,[nameOf(r.station),'直線'+meters(r.meters),
    ...r.awards.map(k=>awardNames[k])].join('　')):node('span','stopPin goal')
   pin.style.left=a.x+'px'
   pin.style.top=a.y+'px'
   pin.style.width=a.w+'px'
   if(r){
    const s=r.station
    pin.setAttribute('aria-current',String(r.active))
    const name=node('span','stopName')
    name.append(node('span','stopType',s.bus?'バス':'駅'),node('b',null,s.name))
    const info=node('span','stopFacts')
    info.append(node('span',null,meters(r.meters)),...r.awards.map(symbol))
    pin.append(name,info)
   }else pin.textContent=goal.facility?'駅付近':'目的地'
   pins.push(pin)
  }
  layer.replaceChildren(links,...pins)
  const active=rows.find(r=>r.active)
  legend.replaceChildren()
  for(const key of awards){
   if(!rows.some(r=>r.awards.includes(key)))continue
   const item=node('span')
   item.append(symbol(key),node('b',null,awardNames[key]))
   legend.append(item)
  }
  const timed=rows.filter(r=>Number.isFinite(r.fast)).length
  note.textContent=!from?'':timed>1?'最速は徒歩込みで比較できた'+timed+'件の目安':
   !active?'':same(from,active.station)?'出発地と同じ場所からは徒歩で案内します':'駅・バス停をタップしてNAVITIMEで検索'
  bottom.replaceChildren()
  if(active){
   const s=active.station
   const msg=action(s,'selectedStop',nameOf(s))
   msg.append(node('small',null,manual?'選択中':'仮選択'),node('strong',null,nameOf(s)))
   if(Number.isFinite(active.few))msg.append(node('span','changeCount',active.few?'乗換'+active.few+'回':'乗換なし'))
   bottom.append(msg)
   if(active.meters>=10&&client.enabled()&&!goal.facility&&navigator.onLine!==false){
    const route=node('button',null,'徒歩ルート')
    route.onclick=()=>preview(s,goal)
    bottom.append(route)
   }
  }else bottom.append(node('small',null,from?'駅かバス停をタップして検索':'駅かバス停をタップして選択'))
 }
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(paint).observe(board)
 window.addEventListener('online',paint)
 window.addEventListener('offline',paint)
 client.ready.then(paint)
 return (goal,stations,stops,extra,selected,manual,from,options)=>{
  const query=JSON.stringify(options)
  const sameTrip=current&&goal===current.goal&&current.extra===extra&&from===current.from&&current.query===query
  if(sameTrip&&current.selected===selected&&current.manual===manual)return
  const rows=arrivalRows(goal,stations,stops,extra,selected)
  panel.hidden=!rows.length
  const previous=sameTrip&&current.rows
  current=rows.length?{goal,rows,extra,selected,manual,from,query,options}:null
  if(current){
   for(const r of rows)r.near=Math.round(r.meters)
   if(previous?.length===rows.length&&rows.every((r,i)=>same(r.station,previous[i].station)&&previous[i].done)){
    rows.forEach((r,i)=>Object.assign(r,{fast:previous[i].fast,few:previous[i].few,done:true}))
   }else if(from){
    const request=current
    compare(from,goal,rows,options).then(results=>{
     if(request!==current)return
     rows.forEach((r,i)=>Object.assign(r,results[i],{done:true}))
     awardStops(rows)
     paint()
    })
   }
   awardStops(rows)
   paint()
  }
  else if(layer.firstChild){
   layer.replaceChildren()
   board.replaceChildren(layer)
   bottom.replaceChildren()
   url=undefined
  }
 }
}

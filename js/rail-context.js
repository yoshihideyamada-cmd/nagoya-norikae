// 経由設備と階は確認済みでも、同じ階をどう曲がるか未確認の区間。
// 線路は北を上にした実際の位置。矢印は地点への引き出し線か、設備名を指す短い矢印に限る。
// ホーム中央から改札へ歩ける線を引いたり、近くの階段を勝手に選んだりしない。
const located=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const short=s=>s?.split('・')[0]
const coords=(s,p)=>[(p.lon-s.lon)*91200,(s.lat-p.lat)*111200]
const units=s=>[...s].reduce((n,c)=>n+(c.charCodeAt(0)<128?.57:1),0)
const size=(s,width,base=14)=>Math.min(base,Math.floor(width/units(s)))
const box=[9,34,331,164]
const inside=([x,y])=>x>=box[0]&&x<=box[2]&&y>=box[1]&&y<=box[3]

// 枠の外で折れた線路を、枠の辺に沿って描かないように区間ごとに切る。
function segment([x,y],[a,b]){
 let low=0,high=1
 const dx=a-x,dy=b-y
 for(const [d,limit,far]of [[dx,box[0]-x,box[2]-x],[dy,box[1]-y,box[3]-y]]){
  if(!d){
   if(limit>0||far<0)return
   continue
  }
  low=Math.max(low,(d>0?limit:far)/d)
  high=Math.min(high,(d>0?far:limit)/d)
 }
 if(low>=high)return
 return [low,high].map(t=>[Math.round(x+dx*t),Math.round(y+dy*t)])
}
function geometry(area,focus,platform){
 const [dx,dy]=focus||[0,0]
 const scale=Math.min(2.2,224/(Math.abs(dx)||1),90/(Math.abs(dy)||1))
 const project=([x,y])=>[Math.round(170+(x-dx/2)*scale),Math.round(99+(y-dy/2)*scale)]
 const areas=[],tracks=[]
 const vertices=path=>{
  const out=[]
  for(let i=0;i+1<path.length;i+=2)out.push(project([path[i],path[i+1]]))
  return out
 }
 for(const path of area?.rail||[]){
  const pts=vertices(path)
  let line
  for(let i=1;i<pts.length;i++){
   const edge=segment(pts[i-1],pts[i])
   if(!edge)continue
   if(line&&inside(pts[i-1]))line.push(edge[1])
   else tracks.push(line=edge)
  }
 }
 // 細長い道路と線で記録されたホームを引く。通路や階段は構内外の区別が
 // 不明なものが多いため、同じ位置にあるという理由では描かない。
 function strip(pts,color,width){
  for(let i=1;i<pts.length;i++){
   const edge=segment(pts[i-1],pts[i])
   if(!edge)continue
   const [[x,y],[a,b]]=edge
   const n=Math.max(1,Math.ceil(Math.min(Math.abs(a-x),Math.abs(b-y))/2.5))
   const dx=(a-x)/n,dy=(b-y)/n
   for(let j=0;j<n;j++)areas.push([x+j*dx+Math.min(0,dx)-width/2,
    y+j*dy+Math.min(0,dy)-width/2,Math.abs(dx)+width,Math.abs(dy)+width,color])
  }
 }
 for(const path of area?.road||[])strip(vertices(path),'#fafbfc',8)
 // 実際の建物・ホーム外形を細い帯で塗る。通路とは区別し、開いた線は面にしない。
 for(const kind of ['building','platform']){
  const fill=kind==='building'?'#c9d5df':platform?'#ffdf71':'#fff'
  for(const path of area?.[kind]||[]){
   const pts=vertices(path)
   if(pts.length<4||pts[0][0]!==pts.at(-1)[0]||pts[0][1]!==pts.at(-1)[1]){
    if(kind==='platform')strip(pts,fill,9)
    continue
   }
   for(let y=36;y<164;y+=4){
    const xs=[]
    for(let i=1;i<pts.length;i++){
     const [x1,y1]=pts[i-1],[x2,y2]=pts[i]
     if((y1<y)===(y2<y))continue
     xs.push(clamp(Math.round(x1+(x2-x1)*(y-y1)/(y2-y1)),8,332))
    }
    xs.sort((a,b)=>a-b)
    for(let i=0;i+1<xs.length;i+=2){
     const w=xs[i+1]-xs[i]
     if(w>0)areas.push([xs[i],y-2,w,4,fill])
    }
   }
  }
 }
 return {tracks,areas,project}
}

function destination(area,station,info,core,last){
 if(!located(area))return
 const name=info.label||info.origin?.name||info.way?.gate
 const gate=(station?.gates||[]).find(g=>located(g)&&core.includes(short(g.name)))
 // 乗換改札など、通過する改札が複数ある場合は同名のものだけを指す。
 if(!last&&gate)return {point:coords(area,gate),label:short(gate.name),type:'gate',active:true}
 const exit=!info.estimated&&(located(info.origin)?info.origin:
  [...(station?.exits||[]),...(station?.gates||[])].find(e=>located(e)&&e.name===name))
 if(!exit)return
 const label=name||core.at(-1)
 return {point:coords(area,exit),label,type:/改札/.test(label)?'gate':'exit',active:last}
}
function makeCard(p,ride,info,area,station){
 const names=p.labels.map(row=>row[2])
 const entered=names[0].endsWith('から')
 const core=names.slice(entered?1:0,p.link?-1:undefined)
 if(!core.length)core.push(p.end)
 const platform=!entered&&/ホーム/.test(core[0])
 const arrival=String(ride.arrivalPlatform||'').normalize('NFKC').match(/^\d+(?:・\d+)*番(?:ホーム|線|のりば)$/)?.[0]
 if(platform&&arrival&&core[0]==='ホーム')core[0]=arrival
 const dest=destination(area,station,info,core,!p.link)
 const {tracks,areas,project}=geometry(area,dest?.point,platform)
 const stationName=ride.to.name+'駅　'+p.floor
 const previous=platform&&ride.previous?'（'+ride.previous+'から）':''
 const floor=units(stationName+previous)>14?stationName:stationName+previous
 const labels=[[85,16,floor,size(floor,160,14)],[241,16,'配置の目安',12],[314,16,'↑北',12],
  [248,234,'© OpenStreetMap contributors',10,'#354963']]
 const marks=[]
 let points
 if(dest){
  const [x,y]=project(dest.point)
  const label=(dest.active?'':'目標　')+dest.label
  const font=size(label,180,14)
  const span=units(label)*font/2+6
  const at=clamp(x,span,340-span)
  const ty=y<99?y+25:y-25
  labels.push([at,ty,label,font,dest.active?'#004da2':'#455c70'])
  marks.push([x,y,dest.type])
  if(dest.active){
   // 地点を指す短い矢印。始点をホームや乗換設備に置かない。
   const from=x+(x>170?44:-44)
   points=[[from,y],[x,y]]
   areas.push([Math.min(x,from)-8,y-10,60,20,'#cbe9ff'])
  }
 }
 // 階段・踏切などの実際の位置が分からない場合は平面図の外の設備名を指す。
 areas.push([5,175,330,46,'#fff'])
 if(!points){
  const from=core.length>1?core[0]:entered?names[0]:core[0]
  const focus=core.length>1?core.slice(1):[entered?core[0]:p.link||p.end]
  const index=core.length>1?Number(entered)+1:1
  const sign=/通路/.test(focus[0])?'walk':p.marks[index]?.[2]||'walk'
  const tx=118,ty=198
  points=[[tx,ty],[tx+38,ty]]
  marks.push([tx+38,ty,sign])
  labels.push([58,ty,from,size(from,96,14)])
  const parts=focus.length>1&&units(focus.join(' → '))>11?
   [focus[0],focus.slice(1).join(' → ')]:[focus.join(' → ')]
  parts.forEach((s,i)=>labels.push([249,ty+(parts.length===2?i*20-10:0),s,size(s,151,15),'#004da2']))
 }else{
  const words=entered?[names[0],...core]:core
  const text=words.join(' → ')
  const mid=Math.ceil(words.length/2)
  const parts=units(text)>22?[words.slice(0,mid).join(' → '),words.slice(mid).join(' → ')]:[text]
  parts.forEach((s,i)=>labels.push([170,198+(parts.length===2?i*20-10:0),s,size(s,310,15)]))
 }
 labels.push([79,234,points[0][1]===198?'矢印は次の目印':'矢印は場所の目安',11,'#354963'])
 const {sequence,...rest}=p
 return {...rest,orientation:true,locationOnly:true,h:246,areas,marks,tracks,labels,points}
}

export function railContext(cards,ride,info,lift,areas,railExits){
 if(!['JR','名鉄','近鉄'].includes(ride.op)||!cards.some(p=>p.sequence))return cards
 const area=areas?.stations?.[ride.op+':'+ride.to.name]
 const station=railExits?.stations?.find(s=>s.operator===ride.op&&s.name===ride.to.name)
 return cards.map(p=>p.sequence?makeCard(p,ride,info,area,station):p)
}

// 通路の正確な形が未収録でも、確認した配線・階・改札の内外・線路の渡り方を
// フロア単位で示す。道順の矢印は設備間の接続のみ。出口座標を階段や改札の位置に流用しない。
import {profiles} from './rail-profiles.js'
import {level} from './indoor.js'

const ink='#25445d',blue='#005bab',green='#126453'
const track=y=>[[8,y],[332,y]]
const font=(s,w=126)=>Math.min(14,Math.floor(w/[...s].reduce((n,c)=>n+(c.charCodeAt(0)<128?.6:1),0)))
const gate=s=>/改札/.test(s)
const bridge=s=>/跨線橋|地下道|地下通路|線路下の通路|連絡橋/.test(s)
const crossing=s=>/構内踏切/.test(s)
const rail=(label)=>/ホーム|番線側/.test(label)
function change(a,b){
 const delta=level(b)-level(a)
 return delta>0?'上がる':delta<0?'下りる':'進む'
}
function marker(s){
 if(gate(s))return 'gate'
 if(/EV|エレベーター/.test(s))return 'lift'
 if(/階段/.test(s))return 'stairs'
 if(rail(s))return 'train'
 if(/口|広場|駅の.+側|駅前/.test(s))return 'exit'
 return 'walk'
}
function nameOf(ride,original,alternative){
 const platform=String(ride.arrivalPlatform||'').normalize('NFKC')
 if(original!=='ホーム')return original
 if(/^\d+(?:・\d+)*番(?:ホーム|線|のりば)$/.test(platform))return platform
 if(/^\d+(?:・\d+)*番ホーム$/.test(alternative))return alternative
 if(/反対側/.test(alternative))return '反対側ホーム'
 if(/出口のある側/.test(alternative))return '出口側ホーム'
 return original
}
// 図の下側を選んだ出口側にそろえる。向きを決められない所では方角を表示しない。
function axisLabels(ride,info,area,axis){
 const pin=info.origin
 if(!area||!pin||axis==null)return []
 const a=axis*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 const xy=p=>[(p.lon-area.lon)*91200,(area.lat-p.lat)*111200]
 const [x,y]=xy(pin),side=y*c-x*s
 if(!Number.isFinite(side)||Math.abs(side)<7)return []
 const index=ride.stops?.findIndex(p=>p.name===ride.to.name)
 if(!(index>=0))return []
 const labels=[]
 for(const k of [index-1,index+1]){
  const stop=ride.stops[k]
  if(!stop)continue
  const [dx,dy]=xy(stop),dot=(dx*c+dy*s)*Math.sign(side)
  if(!Number.isFinite(dot)||Math.abs(dot)<Math.hypot(dx,dy)*.55)continue
  const t=stop.name+'側'
  labels.push([dot<0?79:261,14,(dot<0?'← ':'')+t+(dot>0?' →':''),font(t,115),ink])
 }
 return labels.length===2&&labels[0][0]===labels[1][0]?[]:labels
}

// 進入方向で通常の番線を絞れる区間のみ。実際の到着番線を最優先する。
// 駅名 → 直前駅ごとの通常の番線。工事中・折り返し・行先で異なる駅は省く。
const regular={
 三好ヶ丘:{黒笹:1,浄水:2},三河八橋:{三河知立:1,若林:2},三河高浜:{高浜港:1,吉浜:2},
 上豊田:{浄水:1,梅坪:2},上野間:{富貴:1,美浜緑苑:1},上飯田:{味鋺:1},
 中京競馬場前:{前後:1,有松:2},今伊勢:{名鉄一宮:1,石刀:2},八幡:{国府:1,諏訪町:2},
 刈谷市:{小垣江:1,刈谷:2},南安城:{碧海古井:1,北安城:2},印場:{'大森・金城学院前':1,旭前:2},
 名和:{柴田:1,聚楽園:2},味鋺:{味美:1,上飯田:2},呼続:{桜:1,堀田:2},
 堀田:{呼続:1,神宮前:4},多屋:{榎戸:1,常滑:2},守山自衛隊前:{矢田:1,瓢箪山:2},
 寺本:{尾張横須賀:1,朝倉:2},小幡:{瓢箪山:1,喜多山:2},小牧口:{間内:1,小牧:2},
 岡崎公園前:{東岡崎:1,矢作橋:2},新舞子:{日長:1,大野町:2},日進:{赤池:1,米野木:2},
 旭前:{印場:1,尾張旭:2},春日井:{味美:1,牛山:2},有松:{中京競馬場前:1,左京山:2},
 本星崎:{鳴海:1,本笠寺:2},榎戸:{蒲池:1,多屋:2},水野:{三郷:1,新瀬戸:2},
 江南:{布袋:1,柏森:2},浄水:{三好ヶ丘:1,上豊田:2},犬山遊園:{犬山:1,新鵜沼:2},
 甚目寺:{須ヶ口:1,七宝:2},知多奥田:{美浜緑苑:1,野間:2},石刀:{今伊勢:1,新木曽川:2},
 米野木:{日進:1,黒笹:2},細畑:{田神:1,切通:2},藤浪:{勝幡:1,津島:2},
 越戸:{梅坪:1,平戸橋:2},野間:{知多奥田:1,内海:1},青山:{成岩:1,上ゲ:2},黒笹:{米野木:1,三好ヶ丘:2}
}
function context(ride,info,areas,via,lift,alternative){
 const key=ride.op+':'+ride.to.name
 const [spec,axis,hasEV]=profiles[key]||[]
 const terminal=info.label||info.origin?.name||info.way?.gate
 const heading=axisLabels(ride,info,areas?.stations?.[key],axis)
 const changeFloor=via.some(([f])=>f!==via[0][0])
 const confirmedEV=!!(info.board?.liftNote||via.some(([,t])=>/エレベーター|EV/.test(t)))
 const access=lift&&changeFloor&&(!confirmedEV||via.length>2)
 const usual=ride.op==='名鉄'&&!ride.arrivalPlatform&&!alternative&&regular[ride.to.name]?.[ride.previous]
 const warning=access?(confirmedEV||hasEV?'EVの利用範囲は駅の表示で確認してください。':'一般経路です。段差を避ける経路は駅で確認してください。'):''
 return {ride,terminal,heading,alternative,usual,pos:info.board?.landing,warning,confirmedEV,lift,spec,
  summary:spec?spec[0]+'面'+spec[1]+'線':'',name:ride.to.name}
}
function base(floor,start,end){
 return {floor,start,end,h:200,schematic:true,areas:[],marks:[],labels:[],points:[],tracks:[]}
}
function dot(p,x,y,name,kind=marker(name),step){
 p.points.push([x,y])
 p.marks.push([x,y,kind,step])
}
function pathLabel(p,x,y,text,width=128,color=ink){
 p.labels.push([x,y,text,font(text,width),color])
}
function hall(p,x,y,w,h,zone='paid'){p.areas.push([x,y,w,h,zone])}
function transition(floor,other,ctx,onPlatform){
 const action=floor==='ホーム階'&&other==='上階'?'上がる':change(floor,other)
 const useLift=onPlatform&&ctx.lift&&ctx.confirmedEV
 const device=useLift?'EV':!ctx.lift&&action!=='進む'?'階段':''
 const label=other+'へ'+(device?'（'+device+'）':'')
 return {label,action,kind:useLift?'lift':device?'stairs':'walk',step:action==='下りる'?'down':'up',
  link:(device?device+'で':'')+other+'へ'+action}
}

// ホーム上の動線と上下設備。特定のドアの前に階段があるとは断定しない。
function platformPlan(ctx,floor,start,device){
 const p=base(floor,start,device.label)
 p.labels.push(...ctx.heading)
 const island=ctx.spec==='12'||ctx.spec==='24'||ctx.spec==='36'
 const pair=ctx.spec==='22'
 const end=device.label
 const y=pair?106:87
 const finish=y+52
 if(pair){
  hall(p,10,29,320,22,'platform')
  p.tracks.push(track(62),track(77))
  hall(p,10,89,320,93,'platform')
 }else{
  p.tracks.push(track(37))
  hall(p,10,48,320,118,'platform')
  if(island)p.tracks.push(track(178))
 }
 if(!ctx.heading.length)pathLabel(p,170,15,ctx.name+'駅',286)
 if(ctx.summary)pathLabel(p,170,pair?40:62,pair?'反対側ホーム':ctx.summary,192)
 const pos=ctx.pos
 const x=Number.isFinite(pos)&&ctx.heading.length&&ctx.heading.some(l=>l[2].includes(ctx.ride.previous+'側'))?
  170+(ctx.heading.find(l=>l[2].includes(ctx.ride.previous+'側'))[0]<170?-1:1)*(pos-.5)*184:170
 // 確認できる乗車位置がある場合だけ、隣駅に対するEVの位置を反映。
 const side=x>170?-1:1
 const labelX=x+side*82
 dot(p,x,y,start,'train')
 dot(p,x,finish,end,device.kind,device.step)
 pathLabel(p,labelX,y,ctx.usual&&start==='ホーム'?'通常は'+ctx.usual+'番線':start)
 pathLabel(p,labelX,finish,end,128,blue)
 p.title=ctx.ride.previous?ctx.ride.previous+'方面から到着':device.link
 p.link=device.link
 return p
}

// 跨線橋・線路下通路は同じ階に線路を描かない。両端の昇降方向を区別する。
function crossingPlan(ctx,floor,prev,next,names,enter,leave){
 const route=names.find(bridge)||names[0]
 const from=prev.stops[0],to=next.stops[0]
 const a=rail(from)?from:'ホーム側',b=rail(to)||to==='出口側'?to:gate(to)?to:'駅舎側'
 const p=base(floor,a,b)
 p.h=202
 hall(p,38,10,264,48)
 hall(p,142,52,56,94)
 hall(p,38,144,264,48)
 const x=170
 dot(p,x,34,enter.label,enter.kind,enter.step)
 dot(p,x,168,leave.label,leave.kind,leave.step)
 pathLabel(p,99,34,a,110)
 pathLabel(p,241,168,b,110)
 pathLabel(p,82,100,route,142,blue)
 pathLabel(p,244,34,prev.floor+'から',104)
 pathLabel(p,98,168,leave.action,98)
 p.link=leave.link
 p.title=route+'を渡り、'+b+'へ'
 return p
}

// 構内踏切が資料で明記された経路に限って、同一平面で線路を横断する。
function levelCrossing(ctx,floor,names){
 const last=names.at(-1)
 const p=base(floor,names[0],last)
 const stops=names.slice(names.findIndex(crossing)+1)
 p.h=175+stops.length*44
 p.tracks=[track(82),track(105)]
 hall(p,9,13,322,49,'platform')
 hall(p,9,125,322,41,'platform')
 hall(p,142,60,56,68,'hall')
 hall(p,102,163,136,p.h-172,'hall')
 dot(p,170,36,names[0],'train')
 pathLabel(p,83,36,names[0])
 pathLabel(p,80,94,'構内踏切',120,blue)
 dot(p,170,145,'踏切の先','walk')
 for(const [i,t] of stops.entries()){
  const y=187+i*44
  dot(p,170,y,t)
  pathLabel(p,i%2?87:253,y,t,128,i===stops.length-1?green:ink)
 }
 p.title='構内踏切を渡って'+last+'へ'
 p.hint='警報機・遮断機と係員の指示に従ってください。'
 return p
}

// 改札は有料エリアと自由通路の境界。地上では出口付近を緑色に分ける。
// 施設をつなぐ線の上に、資料にない分岐や交差点を置かない。
function hallPlan(ctx,floor,names,first,last,enter,leave){
 const nodes=names.map(text=>({text,icon:marker(text)}))
 if(!first)nodes.unshift({text:enter.label,icon:enter.kind,step:enter.step})
 if(!last)nodes.push({text:leave.label,icon:leave.kind,step:leave.step})
 const end=nodes.at(-1)
 if(last&&ctx.terminal&&/^(?:地上)?(?:出口|出入口)$/.test(end.text)&&!gate(ctx.terminal))end.text=ctx.terminal
 if(last&&!gate(end.text)&&!bridge(end.text)&&end.icon==='walk')end.icon='exit'
 const p=base(floor,nodes[0].text,end.text)
 if(!first&&nodes.length>2)p.start=names[0]
 if(leave&&ctx.terminal&&/^(?:地上|1F)へ/.test(leave.label)&&!bridge(names[0]))p.end=ctx.terminal+'方面'
 const train=first&&rail(p.start)
 const d=nodes.length===2?85:59
 const y0=train?78:40,y1=y0+d*(nodes.length-1)
 p.h=y1+42
 const gx=nodes.findIndex(n=>gate(n.text))
 const gy=gx<0?null:y0+d*gx
 if(train){
  p.labels.push(...ctx.heading)
  p.tracks.push(track(35))
  hall(p,8,46,324,58,'platform')
  if(!ctx.heading.length)pathLabel(p,170,16,ctx.name+'駅',270)
 }
 const baseY=train?101:10
 const bottom=last&&!gate(end.text)?y1-25:y1+30
 const before=gy==null?bottom:gy
 const paid=gx===0?'hall':'paid'
 if(before>baseY)hall(p,123,baseY,94,before-baseY,paid)
 if(!train)hall(p,13,10,314,55,paid)
 if(gy!==null){
  hall(p,47,gy-20,246,20,'paid')
  hall(p,47,gy,246,21,'hall')
  if(gy<bottom)hall(p,123,gy,94,bottom-gy,'hall')
  if(gy===y1)hall(p,14,gy+18,312,18,'hall')
 }else if(!train&&nodes.length>2){
  hall(p,36,y0+d-18,268,36,names[0].includes('自由')?'hall':'paid')
 }
 if(last&&!gate(end.text))hall(p,10,bottom,320,p.h-bottom-9,'outside')
 if(!last)hall(p,24,y1-23,292,50,gy==null?'paid':'hall')
 for(const [i,{text,icon,step}] of nodes.entries()){
  dot(p,170,y0+i*d,text,icon,step)
  const x=i%2?86:254
  pathLabel(p,x,y0+i*d,text,132,i===nodes.length-1?last?green:blue:ink)
  if(gate(text))for(const offset of [-34,34])hall(p,170+offset-3,gy-8,6,16,'#8aa0b2')
 }
 if(train&&ctx.summary)pathLabel(p,77,y0,ctx.usual?'通常は'+ctx.usual+'番線':ctx.summary,114)
 if(leave)p.link=leave.link
 p.title=names.join(' → ')
 if(!first&&names.length===1&&!leave)p.title=enter.label+end.text+'へ'
 return p
}

function build(ctx,rows){
 const result=[]
 for(const [i,p] of rows.entries()){
  if(!p.sequence){result.push(p);continue}
  const prev=rows[i-1],next=rows[i+1]
  const names=[...p.stops]
  const floor=p.floor
  if(!prev)names[0]=nameOf(ctx.ride,names[0],ctx.alternative)
  const leave=next&&transition(floor,next.floor,ctx,!prev)
  const from=prev&&transition(prev.floor,floor,ctx,i===1)
  const enter=prev&&{...from,label:prev.floor+'から'}
  let map
  if(!prev&&next&&names.length===1&&rail(names[0])){
   map=platformPlan(ctx,floor,names[0],leave)
  }else if(!prev&&names.some(crossing)&&!next){
   map=levelCrossing(ctx,floor,names)
  }else if(prev?.stops&&next?.stops&&names.length===1&&bridge(names[0])){
   map=crossingPlan(ctx,floor,prev,next,names,enter,leave)
  }else{
   map=hallPlan(ctx,floor,names,!prev,!next,enter,leave)
  }
  map.hint=[p.hint,map.hint].filter(Boolean).join(' ')
  map.alternative=p.alternative
  result.push(map)
 }
 const first=result.find(p=>p.schematic)
 if(first){
  first.caution=ctx.warning
  first.hint=[first.hint,'矢印は通る順番です。曲がる位置は現地の表示を確認。'].filter(Boolean).join(' ')
 }
 return result
}

export function railFloorPlans(cards,ride,info,lift,areas){
 const result=[]
 for(let i=0;i<cards.length;){
  const first=cards[i++],rows=[first]
  while(i<cards.length&&!cards[i].alternative)rows.push(cards[i++])
  const via=rows.flatMap(p=>(p.stops||[p.start,p.end]).map(t=>[p.floor,t]))
  const ctx=context(ride,info,areas,via,lift,first.alternative)
  result.push(...build(ctx,rows))
 }
 return result
}

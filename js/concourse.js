import {layouts,transferFloors} from './subway-layouts.js'

const lineName={H:'東山線',M:'名城線',E:'名港線',S:'桜通線',T:'鶴舞線',K:'上飯田線'}
const color={H:'#f4ae00',M:'#9654bb',E:'#9654bb',T:'#199bda',S:'#e44c51',K:'#e782aa',名鉄:'#df3651',JR:'#eb812c',近鉄:'#337bc7'}
const area='var(--card)',ink='var(--ink)',muted='var(--muted)',lane='var(--hall)',path='var(--trail)'
function svg(tag,attrs,text){
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value))
 if(text)n.textContent=text
 return n
}
function plan(height,description){
 const map=svg('svg',{viewBox:'0 0 320 '+height,class:'concourse',role:'img','aria-label':description})
 const add=(...nodes)=>map.append(...nodes)
 const box=(x,y,width,height,fill=area,rx=6)=>add(svg('rect',{x,y,width,height,rx,fill}))
 const label=(x,y,text,size=13,fill=ink,anchor='start',weight=700)=>{
  if(!text)return
  add(svg('text',{x,y:y+size*.35,'font-size':size,'font-weight':weight,fill,'text-anchor':anchor},text))
 }
 const line=(points,stroke,width)=>add(svg('polyline',{points:points.map(p=>p.join(',')).join(' '),
  stroke,'stroke-width':width,'stroke-linejoin':'round','stroke-linecap':'round',fill:'none'}))
 const dot=([cx,cy],last=false)=>add(svg('circle',{cx,cy,r:last?7:5.5,fill:last?'#ffc400':'#fff',stroke:path,'stroke-width':3}))
 function trail(points){
  line(points,path,7)
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[u,v]=points[i]
   const length=Math.hypot(u-x,v-y)
   if(length<27)continue
   for(const t of length>=95?[.28,.72]:[.5]){
    const angle=Math.atan2(v-y,u-x)*180/Math.PI
    add(svg('path',{transform:'translate('+(x+t*(u-x))+' '+(y+t*(v-y))+') rotate('+angle+')',
     d:'M-2.5 -3 L1 0 -2.5 3',fill:'none',stroke:'white','stroke-width':2.5}))
   }
  }
  dot(points[0]);dot(points.at(-1),true)
 }
 return {map,box,label,line,dot,trail}
}

// 市交通局の誘導経路。南側レーン中央から西へ57m、右折して北へ。
// 1〜6は東側の入口を利用。のりばが不明なら入口で線を止める。
export function cityBusSteps(stand){
 if(!stand)return []
 const n=Number(stand)
 if(n>=7&&n<=12){
  const pass=n===12?'最初の':n===11?'12番を通り過ぎ、':(n+1)+'番を通り過ぎ、'
  const m=[36,55,72,86,102,119][12-n]
  return ['南側レーン中央入口の自動ドアを入る。正面のT字を左へ約57m進み、突き当たりで右へ',
   '約'+m+'m進む。'+pass+'右手の「'+n+'」が目印']
 }
 if(n>=1&&n<=6){
  const spot=n===1?'2番を通り過ぎて約14m先、右手の1番へ':n===2?'すぐ右手の2番へ':
   n===6?'5番を過ぎて約32m先で左折。約7m先の左手が6番':'約'+[16,31,48][n-3]+'m先、左手の「'+n+'」の表示へ'
  return ['東側レーンの南寄りの入口を入り、約8m先のT字を'+(n<=2?'左':'右')+'へ',spot]
 }
 return []
}
function cityBusMap(route,gate,stand,lift){
 const n=/^(?:[1-9]|1[012])$/.test(stand)?Number(stand):0
 const east=n>=1&&n<=6
 const source=route.operator||route.line
 const from=(lineName[source]||source)+' '+gate
 const stop=n?n+'番のりば':'市バスターミナル'
 const kitte=source==='H'&&east&&!lift
 const via=source==='H'?lift?'地上行きEV':kitte?'KITTE連絡口':'9番出口':
  source==='S'?'11番出口':source==='名鉄'&&lift?'広小路口 → 桜通口':'JR桜通口'
 const entry=east?'東側レーン南寄り入口':'南側レーン中央入口'
 const {map,box,label,line,trail}=plan(384,from+'から'+via+'、'+entry+'を通り'+stop+'へ。北が上の構内略図')
 const west=41,right=203,top=30,bottom=211,center=160
 const y=i=>i>6?54+24*(i-7):77+26*(5-i)
 const walk=[[west,bottom],[west,top],[right,top],[right,bottom],[west,bottom]]
 box(12,9,214,223)
 box(63,45,118,151,'var(--field)',10)
 const courtY=n&&n!==6&&y(n)>119?88:137
 label(122,courtY-9,'バス専用',12,muted,'middle')
 label(122,courtY+9,'車路',12,muted,'middle')
 label(274,25,'↑ 北',13,muted,'middle')
 label(274,49,'1階',15,ink,'middle')
 line(walk,lane,19)
 line([[center,bottom],[center,335]],lane,21)
 line([[right,142],[274,142],[274,259],[center,259]],lane,18)
 box(25,334,270,43,area)
 // 改札と各フロアの通路の接続だけを示す。構内の曲がり角はのりばの行き先で変える。
 const sx=source==='名鉄'&&!lift?233:source==='JR'?105:center
 const start=[sx,345]
 const routePoints=[start,[sx,317]]
 if(sx!==center)routePoints.push([center,317])
 routePoints.push([center,259])
 if(east){
  routePoints.push([274,259],[274,142],[right,142])
  if(n===6)routePoints.push([right,top],[150,top],[150,38])
  else routePoints.push([right,y(n)],[right-13,y(n)])
 }else{
  routePoints.push([center,bottom])
  if(n)routePoints.push([west,bottom],[west,y(n)],[west+13,y(n)])
 }
 trail(routePoints)
 for(let i=1;i<=12;i++){
  const x=i===6?150:i>6?79:165
  const cy=i===6?55:y(i)
  const active=i===n
  if(active){
   const left=i===6?102:i>6?65:100
   box(left,cy-11,80,22,'#ffc400',6)
   label(left+14,cy,String(i),16,'#15181d','middle',800)
   label(left+52,cy,'番のりば',12,'#15181d','middle')
  }else{
   box(x-14,cy-10,28,20,area,5)
   label(x,cy,String(i),13,muted,'middle',800)
  }
 }
 if(east){
  label(267,98,'KITTE側',13,ink,'middle')
  label(267,118,'南寄り入口',13,ink,'middle')
 }else{
  label(147,239,'中央入口',14,ink,'end')
  if(n)label(23,186,'右へ',11,ink,'middle')
  if(n)label(112,196,'左へ57m',12,ink,'middle')
 }
 label(148,263,kitte?'KITTE 1階':'JRゲートタワー',13,ink,'end')
 label(148,291,via,13,ink,'end')
 label(160,364,from+'から',14,ink,'middle')
 return map
}

// 金山は中央改札から通路へ出る向きと、北口へ向かう曲がり角を示す。
function kanayamaMap(exit,lift,platform,symbol){
 const lineTitle=symbol==='E'?'名港線':'名城線'
 const {map,box,label,line,trail}=plan(325,'金山 '+exit+'から北口方面へ。地下鉄南改札口から'+lineTitle+(platform||'ホーム')+'へ')
 box(9,8,302,163)
 label(20,26,'1F',13,muted)
 label(191,25,'北口方面',14)
 label(178,146,'南口',12,muted)
 line([[151,23],[151,151]],lane,32)
 line([[151,108],[260,108]],lane,22)
 line([[55,68],[151,68]],lane,22)
 box(45,50,64,36,'var(--field)')
 label(77,38,'JR線',12,muted,'middle')
 label(97,104,'西改札',13,lift?ink:muted,'middle')
 label(227,86,'中央改札',13,lift?muted:ink,'middle')
 label(252,140,'名鉄線',15,ink,'middle')
 for(const x of [91,188])for(const delta of [-12,-6,6,12])box(x,(x===91?68:108)+delta-1,10,3,muted,1)
 label(185,51,lift?'地下鉄行きEV':'地下鉄へ下りる',13)
 trail([lift?[72,68]:[262,108],lift?[151,68]:[151,108],[151,40]])
 if(!lift)label(124,130,'右へ',13)
 box(9,184,302,64)
 box(9,262,302,54)
 box(9,262,5,54,color.M,2)
 label(22,215,'B1',13,muted)
 label(22,289,'B2',13,muted)
 line([[71,176],[71,290]],lane,19)
 for(const x of [55,61,81,87])box(x,209,3,12,muted,1)
 trail([[71,196],[71,290]])
 label(108,209,'地下鉄 南改札口に入る',14)
 label(108,231,lift?'エレベーターで下りる':'階段・エスカレーター',12,muted)
 label(105,289,lineTitle+' '+(platform||'ホーム'),16)
 return map
}

const levelNumber=s=>s?.startsWith('B')?-Number(s.slice(1)):parseInt(s)
const gateFloor=(s,gate)=>layouts[s]?.[gate]
function subwayStages(route,lift){
 const {station,from,to}=route
 const steps=lift&&route.lift||route.steps
 let floors=transferFloors(route)
 const stops=[]
 if(lift&&route.lift){
  // EVで経由しない階や階段を表示しない。
  if(station==='丸の内')return floors.slice(1,-1).map(f=>[f,'連絡通路'])
  if(station==='本山'){
   const routeVia=[['B3','連絡通路']]
   if([from,to].includes('Hdown'))routeVia.push(['B2','高畑方面ホーム'],['B1','西改札口の内側'])
   return from[0]==='H'?routeVia.reverse():routeVia
  }
  const l=layouts[station]
  const middle=[]
  for(const s of steps){
   const name=s.match(/([東西南北中]改札口)の階/)?.[1]
   if(name&&l[name])middle.push([l[name],name+'の内側'])
  }
  if(!middle.length&&steps.some(s=>s.includes('連絡通路')))middle.push(['',steps.some(s=>s.includes('スロープ'))?'連絡通路のスロープ':'連絡通路'])
  return middle
 }
 for(const level of floors.slice(1,-1)){
  const name=steps.join('').match(/[北東南西中]改札口/g)?.find(g=>gateFloor(station,g)===level)
  stops.push([level,name?name+'の内側':station==='伏見'?'改札階の通路':'連絡通路'])
 }
 if(!stops.length&&steps.some(x=>x.includes('連絡通路')))stops.push(['','連絡通路'])
 return stops
}

function stages(route,terminal,gate,lift,platform){
 const site=route.station
 const a=route.from?.[0],b=route.to?.[0]
 const from=route.operator||route.line||(lineName[a]?a:route.from)
 const to=lineName[b]?b:route.to
 const l=layouts[site==='名鉄名古屋'?'名古屋':site]
 const start=[l?.[from]||'',(lineName[from]||from)+'ホーム',from]
 const end=[l?.[to]||'',(lineName[to]||to)+(platform?' '+platform:'ホーム'),to]
 if(route.gate===false)return [start,...subwayStages(route,lift),end]
 const leave=[l?.[gate]||'',gate||'改札口']
 if(terminal){
  if(terminal.name==='名鉄バスセンター')return [start,leave,['1F','ナナちゃん人形'],['3F・4F','名鉄バスセンター']]
  return [start,leave,['','オアシス21'],['','栄バスターミナル']]
 }
 if(site==='金山')return [start,['1F','西改札・JRのりかえ口'],end]
 let via=[]
 if(route.enter)via.push([lineName[to]&&layouts.名古屋[route.enter]||'',(lineName[to]||to)+' '+route.enter])
 if(to==='JR'&&from==='S')via.push(['1F','JR中央コンコース'])
 if(to==='近鉄')via.push(['','近鉄の改札口'])
 if(to==='名鉄'&&!route.enter)via.push(['','名鉄の改札口'])
 return [start,leave,...via,end]
}

// 地下鉄は階を上から順に配置し、いったん上の階へ出る経路は
// 改札内の通路を横切って別のホームへ下りる。左右は地理的な方角ではない。
function subwayMap(route,sections,lift){
 const floor=([f,text])=>levelNumber(f)+(route.station==='伏見'&&text.startsWith('東山線') ? .25 : 0)
 const levels=[...new Set(sections.map(floor))].sort((a,b)=>b-a)
 const peak=sections.findIndex(s=>floor(s)===levels[0])
 const bridge=peak>0&&peak<sections.length-1
 const elevator=lift&&route.lift
 const description=route.station+' 構内の断面略図。'+sections.map(([f,s])=>f+' '+s).join(' → ')
 const {map,box,label,line,trail}=plan(88+(levels.length-1)*82,description)
 const points=[]
 const action=route.steps.join(' ').match(/エスカレーター|階段/g)||[]
 if(route.station==='八事'&&action.length===2)action[0]='階段・エスカレーター'
 const showEquipment=i=>{
  if(elevator){
   if(route.station==='本山'&&[sections[i-1][0],sections[i][0]].sort().join()==='B2,B3')return 'スロープ'
   return 'エレベーター'
  }
  return action[i-1]||action.at(-1)||''
 }
 for(const [j,f] of levels.entries()){
  const y=43+j*82
  const same=sections.filter(s=>floor(s)===f)
  label(18,y,same[0][0],13,muted,'middle')
  if(bridge&&j===0){
   box(35,y-31,272,60,area,9)
   line([[51,y+10],[291,y+10]],lane,22)
   label(171,y-15,same[0][1],14,ink,'middle')
   continue
  }
  for(const s of same){
   const i=sections.indexOf(s)
   const right=bridge&&i>peak
   const [_,name,symbol]=s
   const x=right?175:35,width=bridge?132:272
   box(x,y-22,width,44,area,8)
   if(symbol){
    for(const dy of [-18,18])line([[x+6,y+dy],[x+width-6,y+dy]],color[symbol],2.5)
   }else line([[x+10,y],[x+width-10,y]],lane,27)
   label(right?273:bridge?69:110,y,name,bridge?Math.min(14,92/name.length):15,ink,right?'end':'start')
  }
 }
 for(const [i,s] of sections.entries()){
  const y=43+levels.indexOf(floor(s))*82
  if(bridge&&i===peak){
   points.push([51,y+10],[291,y+10])
   continue
  }
  const x=bridge?(i<peak?51:291):78
  points.push([x,y])
 }
 // 通過するだけの階には停止地点を置かない。
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  if(a[1]===b[1])continue
  line([a,b],lane,20)
  const middle=(a[1]+b[1])/2
  const index=bridge&&i>peak?i-1:i
  const name=showEquipment(index)
  if(bridge){
   const right=b[0]===291
   label(right?274:68,middle,name,12,muted,right?'end':'start')
  }else{
   const up=b[1]<a[1]?'上がる':'下りる'
   label(110,middle,(name?name+'で':'')+up,13,muted)
  }
 }
 trail(points)
 return map
}

export function concourseMap(route,terminal,stand,lift,platform,symbol){
 const gate=lift&&route.liftGate||route.gate
 if(!terminal&&route.station==='金山'&&route.to==='M')return kanayamaMap(gate,lift,platform,symbol)
 if(terminal?.name==='名古屋駅 市バスターミナル')
  return cityBusMap(route,gate,stand,lift&&!!route.lift)
 const sections=stages(route,terminal,gate,lift,platform)
 if(route.gate===false&&sections.every(([f],i)=>f&&(route.station==='伏見'||f!==sections[i-1]?.[0])))
  return subwayMap(route,sections,lift)
 const elevator=lift&&!!route.lift
 const {map,box,label,line,trail}=plan(32+62*(sections.length-1)+32,
  route.station+' 構内のつながり。'+sections.map(([f,s])=>f+' '+s).join(' → '))
 // 横方向はホーム・改札・通路、縦方向は乗換順。方角や距離には用いない。
 const x=75,points=[]
 for(const [i,[level,text,symbol]] of sections.entries()){
  const y=32+62*i
  const barrier=/改札/.test(text)&&!text.includes('内側')&&!text.includes('通路')
  if(i){
   const [last]=sections[i-1]
   const diff=levelNumber(level)-levelNumber(last)
   const up=diff>0?'上がる':diff<0?'下りる':''
   const action=up?(elevator?'エレベーターで':'')+up:''
   line([[x,y-62],[x,y]],lane,22)
   if(action)label(95,y-32,action,12,muted)
  }
  if(symbol){
   box(13,y-22,294,44,area,8)
   box(14,y-15,5,30,color[symbol]||muted,2)
   for(const dy of [-16,16])line([[29,y+dy],[294,y+dy]],lane,2)
  }else{
   box(17,y-14,286,28,lane)
   if(barrier)for(const start of [54,62,88,96])box(start,y-10,5,20,muted,2)
  }
  if(level)label(26,y,level,level.length>3?10:12,ink)
  label(barrier?105:95,y,text,text.length>12?12:14,ink)
  points.push([x,y])
 }
 trail(points)
 return map
}

import {places,suggest,distance} from './places.js'
import {network,choices} from './lines.js'
import {parseItinerary,arrivalMinutes} from './itinerary.js'
import {subwayGuide,isOpen,boarding} from './guide.js'
import {railPosition,unknown} from './positions.js'
import {underground} from './underground.js'
import {navigation,device} from './navigation.js'
import {googleClient,session,outside} from './google.js'

const $=id=>document.getElementById(id)
function el(tag,text,cls){
 const n=document.createElement(tag)
 if(text)n.textContent=text
 if(cls)n.className=cls
 return n
}
function button(text,action,cls){
 const b=el('button',text,cls)
 b.onclick=action
 return b
}
const os=device(navigator)
function get(key,fallback){
 try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function put(key,value){
 try{localStorage.setItem(key,JSON.stringify(value))}catch{$('notice').textContent='この端末では保存できません。'}
}
const load=async name=>(await fetch('./data/'+name+'.json')).json()
try{navigator.serviceWorker?.register('./sw.js').catch(()=>{})}catch{}
function chooseMap(target,retry){
 const dialog=el('dialog',null,'mapDialog')
 dialog.setAttribute('aria-label','ナビに使う地図アプリ')
 dialog.append(el('strong',target.name+'まで徒歩で道案内'))
 if(retry)dialog.append(el('p','Googleマップが開かなかった場合は、iPhoneのマップをお試しください。'))
 const select=app=>{dialog.close();maps.select(target,app)}
 const google=button('Googleマップでナビ',()=>select('google'))
 const apple=button(retry?'iPhoneのマップで開く':'iPhoneのマップでナビ',()=>select('apple'))
 if(retry)apple.className='walkPrimary'
 dialog.append(...(retry?[apple,google]:[google,apple]),button('やめる',()=>dialog.close()))
 dialog.onclose=()=>dialog.remove()
 document.body.append(dialog)
 dialog.showModal()
}
const maps=navigation(os,chooseMap,enabled=>{
 for(const b of document.querySelectorAll('.changeMap'))b.hidden=!enabled
})
const [data,guide,mall]=await Promise.all(['stations','station-guide','underground'].map(load)).catch(error=>{
 $('status').textContent='データを読み込めません。接続して開き直してください。'
 throw error
})
guide.links=data.links
const groups=places({...data,underground:mall}),net=network(data,groups),graph=underground(mall,guide)
const client=googleClient(),lookup=session(client)
let nodes=[{},{}],destination,detail,walk
client.ready.then(()=>{if(destination&&client.enabled())render()})
const label=g=>g.name+'　'+g.operators.join('・')+(g.area||'')
const stationId=g=>[g.name,g.lat,g.lon].join('/')
// 並行する路線や環状線は、降車直前の駅と方面の駅で区別する。
function stationPair(r){
 const end=r.stops.findIndex(s=>s?.name===r.to.name)
 return [r.stops.at(end-1)?.name,r.stops.at(-1)?.name]
}
const remember=g=>g?.placeId?{placeId:g.placeId,input:g.input}:g&&{name:g.name,lat:g.lat,lon:g.lon,facility:g.facility,exitNumber:g.exitNumber,exitStation:g.exitStation}
function restore(g){
 if(!g||g.gps)return
 if(g.placeId)return {...g,name:g.input}
 const match=groups.find(x=>x.name===g.name&&x.lat===g.lat&&x.lon===g.lon)
 return groups.find(x=>x.landmark&&x.name===g.facility)||match&&{...match,facility:g.facility}||g
}
const favorites=get('nagoya-fav',[])
function saved(){
 const list=$('favorites')
 list.replaceChildren()
 for(const f of favorites){
  const g=restore(f.place)
  if(!g)continue
  const row=el('div',null,'row')
  row.append(button((f.home?'家・':'')+(g.facility||g.name),()=>chooseGoal(g)),
   button('削除',()=>{favorites.splice(favorites.indexOf(f),1);put('nagoya-fav',favorites);saved()}))
  list.append(row)
 }
}
function save(home){
 if(!destination){$('notice').textContent='先に目的地を選んでください。';return}
 const place=remember(destination)
 for(let i=favorites.length-1;i>=0;i--)if(home&&favorites[i].home||JSON.stringify(place)===JSON.stringify(favorites[i].place))favorites.splice(i,1)
 favorites.unshift({home,place})
 put('nagoya-fav',favorites)
 saved()
}
$('home').onclick=()=>save(true)
$('save').onclick=()=>save(false)
function resetGoal(){
 walk=undefined
 detail?.abort()
 lookup.reset()
 $('suggestions').replaceChildren()
 $('notice').textContent=''
 destination=undefined
}
function checkGoal(station){
 if(station&&destination&&distance(station,destination)<=3000)return
 resetGoal()
 $('goal').value=''
}
async function chooseGoal(g){
 resetGoal()
 $('goal').value=g.facility||g.name
 if(g.placeId){
  $('result').replaceChildren()
  const request=detail=new AbortController()
  $('notice').textContent='場所を確認中…'
  const {place,error}=await client.details(g,request.signal)
  if(request.signal.aborted)return
  if(!place||outside({...place,address:g.address})){
   $('notice').textContent=error||'対象地域の場所を選んでください。'
   render()
   return
  }
  g=place
  $('notice').textContent='Google Maps'
 }
 destination=g
 render()
}
function searchGoal(e){
 walk=undefined
 detail?.abort()
 destination=undefined
 $('result').replaceChildren()
 $('notice').textContent=''
 const q=$('goal').value.trim(),list=$('suggestions')
 if(!q)render()
 const number=q.normalize('NFKC').toUpperCase().match(/^(\d+[A-Z]?)(?:番(?:出口)?|出口)?$/)?.[1]
 const station=nodes.at(-1).station
 const ride=number&&selected(nodes.length-2)
 const exit=number&&station&&guide.exits[station.name]?.[number]
 if(exit&&Number.isFinite(exit.lat)&&Number.isFinite(exit.lon)&&(ride?ride.symbol:station.operators.includes('地下鉄'))){
  lookup.reset()
  const g={name:station.name+'駅 '+number+'番出口',exitStation:station.name,exitNumber:number,lat:exit.lat,lon:exit.lon}
  list.replaceChildren(button(g.name,()=>chooseGoal(g)))
  return
 }
 const local=suggest(groups,q,6)
 list.replaceChildren(...local.map(g=>button(g.facility||g.name+(g.area||''),()=>chooseGoal(g))))
 lookup.search(q,groups,undefined,e.isComposing,({items,error})=>{
  if(error)$('notice').textContent=error
  else if(!items.length&&!local.length)$('notice').textContent=client.enabled()?'候補がありません。':'お店やビルの検索はまだ使えません。近くの駅名や出口番号でも調べられます。'
  if(items.length)list.append(el('small','Google Maps'),...items.map(g=>button(g.name+' '+g.address,()=>chooseGoal(g))))
 })
}
$('goal').oninput=searchGoal
$('goal').oncompositionend=searchGoal

function options(i){
 const a=nodes[i],b=nodes[i+1]
 if(!b||a.raw)return []
 return choices(net,a.station,b.station)
}
function selected(i){
 const a=nodes[i],b=nodes[i+1]
 if(!b||a.raw)return
 if(a.lineId)return options(i).find(r=>r.id===a.lineId)
 const found=choices(net,a.station,b.station,a.hint)
 if(found.length===1)return found[0]
}
function invalidate(i){
 for(const n of [nodes[i-1],nodes[i]])if(n){
  delete n.lineId
  delete n.hint
  delete n.raw
  delete n.service
  delete n.bound
  delete n.platform
 }
 $('status').textContent=''
}
function insert(i,station){
 invalidate(i)
 nodes.splice(i,0,{station})
 draw()
 if(!station)$('station'+i).focus()
}
function field(i,n){
 const wrap=el('div',null,'field'),title=i===0?'乗る駅':i===nodes.length-1?'降りる駅':'乗りかえる駅'
 const input=el('input'),caption=el('label',title),list=el('div',null,'list')
 input.id=caption.htmlFor='station'+i
 input.autocomplete='off'
 input.placeholder='駅名を入力'
 input.value=n.station?.name||n.name||''
 const row=el('div',null,'row')
 row.append(input)
 if(i&&i<nodes.length-1)row.append(button('外す',()=>{invalidate(i);nodes.splice(i,1);draw()}))
 const show=items=>list.replaceChildren(...items.map(g=>button(label(g),()=>{
  invalidate(i)
  nodes[i]={station:g}
  if(i===nodes.length-1)checkGoal(g)
  draw()
 })))
 input.oninput=()=>{
  invalidate(i)
  nodes[i]={name:input.value}
  show(suggest(net.stations,input.value).map(g=>net.stations.find(s=>stationId(s)===stationId(g))))
  $('result').replaceChildren()
  for(const id of [i-1,i])$('line'+id)?.replaceChildren()
 }
 input.onfocus=()=>input.select()
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&list.childElementCount===1)list.firstChild.click()}
 wrap.append(caption,row,list)
 if(!n.station&&n.candidates?.length)show(n.candidates)
 if(!n.station&&n.name&&!n.candidates)show(suggest(net.stations,n.name).map(g=>net.stations.find(s=>stationId(s)===stationId(g))))
 const facts=[n.arrival&&n.arrival+'着',n.time&&(n.time+(n.kind||'')),n.service,n.platform,n.bound,
  n.exit&&i<nodes.length-1&&n.exit+'番出口'].filter(Boolean)
 if(facts.length)wrap.append(el('small',facts.join('　')))
 return wrap
}
function lineField(i,n){
 const box=el('div',null,'line')
 box.id='line'+i
 if(n.raw){
  box.append(el('p',n.raw,'raw'),button('この区間を直す',()=>{invalidate(i);draw()}))
  return box
 }
 const a=n.station,b=nodes[i+1].station
 if(!a||!b)return box
 const list=options(i),ride=selected(i)
 const lineLabel=r=>n.bound&&r.id===ride?.id?(r.symbol?'':r.op+' ')+r.line:r.label
 if(!list.length){
  box.append(el('p','乗りかえる駅を足してください。'))
  if(a!==b)for(const g of net.changes(a,b))box.append(button('＋ '+g.name,()=>insert(i+1,g)))
 }else if(list.length===1&&ride)box.append(el('p',lineLabel(ride)))
 else{
  const select=el('select')
  select.setAttribute('aria-label',a.name+'からの路線・方面')
  select.add(new Option('路線・方面を選ぶ',''))
  for(const r of list)select.add(new Option(lineLabel(r),r.id))
  select.value=ride?.id||''
  select.onchange=()=>{
   n.lineId=select.value
   n.hint={}
   delete n.service
   delete n.bound
   delete n.platform
   draw()
  }
  box.append(select)
 }
 return box
}
function draw(){
 const order=$('order')
 order.replaceChildren()
 nodes.forEach((n,i)=>{
  order.append(field(i,n))
  if(i<nodes.length-1)order.append(lineField(i,n))
 })
 render()
}
function train(board){
 const diagram=el('div',null,'train')
 diagram.setAttribute('aria-hidden','true')
 diagram.append(el('small','前'))
 for(let n=1;n<=board.doorsPerTrain;n+=board.doorsPerCar){
  const index=Math.ceil(n/board.doorsPerCar)
  const car=el('div',String(index),index===board.car?'coach selected':'coach')
  const doors=el('div')
  for(let j=0;j<board.doorsPerCar;j++)doors.append(el('i',null,n+j===board.door?'active':''))
  car.append(doors)
  diagram.append(car)
 }
 diagram.append(el('small','後'))
 return diagram
}
function walkingGuide(info,ride){
 const candidates=info.candidates||[]
 const id=JSON.stringify([ride.to.name,ride.to.code,destination.placeId,destination.lat,destination.lon,
  candidates.map(x=>[x.label,x.origin.lat,x.origin.lon])])
 if(walk?.id!==id)walk={id}
 const state=walk
 if(!candidates.length)return info
 if(!state.started&&client.enabled()){
  state.started=true
  state.pending=true
  client.compare(candidates.map(x=>x.origin),destination).then(index=>{
   state.pending=false
   state.index=index
   if(walk===state&&!state.manual)render()
  })
 }
 const manual=info.exits.find(x=>x.label===state.manual)
 const chosen=manual||candidates[state.index]||candidates[0]
 return {...info,...info.select(chosen),note:manual?'':state.pending?'歩く時間を比べています…':
  state.index==null?'直線で近い出口です':'徒歩の時間が最短の出口です'}
}
function walkingMap(box,origin,title){
 const url=client.embed(origin,destination)
 if(!url)return
 function show(){
  walk.map=true
  const frame=el('iframe')
  frame.title=title+'から目的地までの徒歩経路'
  frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin')
  frame.src=url
  holder.replaceChildren(frame)
 }
 const holder=el('div',null,'walkingMap')
 if(walk.map)show()
 else holder.append(button('歩く道を地図で見る',show))
 box.append(holder)
}
function render(focus=false){
 const result=$('result')
 result.replaceChildren()
 const rides=nodes.slice(0,-1).map((_,i)=>selected(i))
 if(rides.some((ride,i)=>!ride&&!nodes[i].raw)){
  if(focus){
   $('status').textContent='駅と路線を候補から選んでください。'
   $('status').scrollIntoView({block:'center'})
  }
  return
 }
 if($('goal').value.trim()&&!destination){
  if(focus){$('notice').textContent='目的地を候補から選んでください。';$('goal').focus()}
  return
 }
 const lift=$('lift').checked,last=nodes.at(-1),time=arrivalMinutes(last.arrival||last.time)
 let final
 for(const [i,r] of rides.entries()){
  const box=el('section',null,'ride')
  result.append(box)
  if(!r){box.append(el('p',nodes[i].raw,'raw'));continue}
  const end=i===rides.length-1
  const guideNext=rides[i+1]||(nodes[i+1].raw?.includes('徒歩')?rides[i+2]:undefined)
  const exact=end&&r.symbol&&destination?.exitStation===r.to.name&&destination?.exitNumber
  const info=r.symbol?subwayGuide(guide,graph,r,guideNext,end&&!exact?destination:null,time,lift):
   {board:railPosition(data.positions,r,lift,guideNext)}
  if(end&&destination&&!exact){
   final=walkingGuide(info,r)
   info.board=final.board
  }
  const stop=nodes[i+1]
  const number=exact||(!(end&&destination)&&stop.exit)
  const exit=r.symbol&&number&&guide.exits[r.to.name]?.[number]
  const closed=exit&&!isOpen(exit,arrivalMinutes(stop.arrival||stop.time))
  if(end&&exit&&!closed){
   const platform=guide.platforms[r.to.code]
   info.board=boarding(platform,r.dir,{exit:number,elevator:lift})
   box.append(el('small',number+'番出口'))
   if(exact&&!platform?.gates.length&&info.board)box.append(el('small','この出口に通じる改札は不明です。ホームの乗る位置のめやすです。'))
  }
  const b=info.board
  const n=nodes[i]
  const trainName=n.bound?[r.op,r.line,n.service,n.bound].filter(Boolean).join(' '):r.label
  box.append(el('h2',r.from.name+'駅で'+trainName+'に乗る'))
  if(r.op==='名鉄'&&['特急','快速特急'].includes(n.service))box.append(el('small','特別車は別料金です'))
  if(b){
   box.append(el('strong',b.text||'前から'+b.car+'両目・'+b.door+'番ドアあたり','big'),el('p',b.reason))
   if(b.door)box.append(train(b))
   if(b.liftNote)box.append(el('p',b.liftNote))
  }else box.append(el('p',r.symbol?unknown:'この駅の乗る位置はまだ分かりません。'))
  box.append(el('strong','↓ '+r.to.name+'で降りる'))
  if(b?.exit)box.append(el('p',b.exit+'番出口から乗りかえ'))
  if(closed)box.append(el('p',number+'番出口は閉まっている時間です。','warning'))
 }
 if(!destination)result.append(el('p','行きたい場所を入れると、近い出口が分かります'))
 else{
  const box=el('section'),way=final?.way
  const title=final?.label||destination.facility||destination.name
  box.append(el('h2',title))
  if(destination.facility)box.append(el('small','この施設の位置は最寄りの'+destination.name+'駅を目安にしています。'))
  if(final?.note)box.append(el('small',final.note))
  if(final&&!way)box.append(el('p','この駅の出口はまだ分かりません'))
  if(final?.closed)box.append(el('p','近い出口や通路が閉まっている時間です。','warning'))
  if(way?.steps.length){
   const list=el('ol')
   for(const step of way.steps)list.append(el('li',step))
   box.append(list)
  }
  if(final?.exits?.length>1){
   const more=el('details')
   more.append(el('summary','ほかの出口'))
   for(const x of final.exits)if(x.label!==title)more.append(button(x.label,()=>{
    walk.manual=x.label
    render()
   }))
   box.append(more)
  }
  if(final&&!way?.direct&&!way?.center){
   const station=rides.at(-1).to
   walkingMap(box,final.origin||station,final.label||station.name+'駅')
  }
  const target=destination.facility?{name:destination.facility}:destination
  const change=button('地図アプリを変更',()=>maps.change(),'changeMap')
  change.hidden=!maps.hasChoice()
  box.append(button(way?.direct||way?.center?'地図を開く':'出口を出た → 地図',()=>maps.open(target),'primary'),change)
  result.append(box)
 }
 if(nodes.every(n=>n.station&&!n.raw))put('nagoya-last',{stations:nodes.map((n,i)=>({id:stationId(n.station),via:rides[i]&&options(i).length>1?stationPair(rides[i]):undefined})),destination:remember(destination)})
 if(focus){result.focus();result.scrollIntoView({block:'start'})}
}
function parse(text){
 walk=undefined
 const parsed=parseItinerary(text,net)
 nodes=parsed.nodes
 while(nodes.length<2)nodes.push({})
 checkGoal(nodes.at(-1).station)
 $('status').textContent=parsed.errors.join('　')
 $('source').value=''
 $('manualPaste').hidden=true
 draw()
}
$('paste').onclick=async()=>{
 let value
 try{value=await navigator.clipboard.readText()}catch{}
 if(value?.trim())return parse(value)
 $('manualPaste').hidden=false
 $('source').focus()
}
$('read').onclick=()=>parse($('source').value)
$('add').onclick=()=>insert(nodes.length-1)
$('clear').onclick=()=>{
 resetGoal()
 $('goal').value=$('source').value=$('status').textContent=''
 $('manualPaste').hidden=true
 nodes=[{},{}]
 put('nagoya-last',null)
 draw()
}
$('lift').checked=get('nagoya-lift',0)===1
$('lift').onchange=()=>{put('nagoya-lift',Number($('lift').checked));render()}
$('go').onclick=()=>render(true)
$('paste').disabled=false
$('status').textContent=''
saved()
const last=get('nagoya-last')
if(Array.isArray(last?.stations)&&last.stations.length>=2){
 nodes=last.stations.map(({id})=>({station:net.stations.find(g=>stationId(g)===id)}))
 last.stations.forEach(({via},i)=>{
  if(!via)return
  const matches=options(i).filter(r=>stationPair(r).join()===via.join())
  if(matches.length===1)nodes[i].lineId=matches[0].id
 })
 const g=restore(last.destination)
 if(g)chooseGoal(g)
}
draw()

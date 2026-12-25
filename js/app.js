import {nearby,navitimeURL} from './search.js'
import {places,suggest,distance} from './places.js'
import {network,choices} from './lines.js'
import {parseItinerary,arrivalMinutes} from './itinerary.js'
import {subwayGuide,isOpen,boarding} from './guide.js'
import {railGuide} from './positions.js'
import {underground} from './underground.js'
import {navigation,device} from './navigation.js'
import {googleClient,session,outside} from './google.js'
import {takeShare,shortcutURL} from './shortcut.js'

// データ読み込み中も URL からすぐに消し、目的地の復元開始後に処理する。
let pendingShare=takeShare(),ready=false
window.addEventListener('hashchange',()=>{
 const text=takeShare()
 if(text===undefined)return
 if(ready)return receive(text)
 pendingShare=text
})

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
load('shortcut').then(config=>{
 const href=shortcutURL(config.url)
 if(!href)return
 const link=el('a','共有ボタンから送れるようにする')
 link.href=href
 link.rel='noopener'
 link.target='_blank'
 if(get('nagoya-shortcut',false))link.className='compact'
 link.onclick=()=>{
  link.className='compact'
  put('nagoya-shortcut',true)
 }
 $('shortcut').append(link)
}).catch(()=>{})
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
const [data,guide,mall,railExits]=await Promise.all([
 load('stations'),load('station-guide'),load('underground'),load('rail-exits').catch(()=>({stations:[]}))
]).catch(error=>{
 $('status').textContent='データを読み込めません。接続して開き直してください。'
 throw error
})
guide.links=data.links
const groups=places({...data,underground:mall}),net=network(data,groups),graph=underground(mall,guide)
const client=googleClient(),lookup=session(client)
let nodes=[{},{}],destination,detail,walk,pasted=false,waitingForGoal=false
let recent=get('nagoya-recent',[]),localStations=[]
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
 detail=undefined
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
async function chooseGoal(g,restoring=false){
 resetGoal()
 $('goal').value=g.facility||g.name
 if(g.placeId){
  $('result').replaceChildren()
  const request=detail=new AbortController()
  request.goal=g
  $('notice').textContent='場所を確認中…'
  request.ready=client.details(g,request.signal)
  const {place,error}=await request.ready
  if(request.signal.aborted)return
  detail=undefined
  if(!place||outside({...place,address:g.address})){
   $('notice').textContent=error||'対象地域の場所を選んでください。'
   render()
   return
  }
  g=place
  $('notice').textContent='Google Maps'
 }
 destination=g
 if(!restoring&&!pasted&&!waitingForGoal&&!g.exitNumber){
  nodes=[{station:nodes[0].station},{station:nearby(net,g)[0]?.station}]
  $('status').textContent=''
 }
 const showResult=waitingForGoal&&!restoring
 waitingForGoal=false
 draw(showResult)
}
function searchGoal(e){
 if(destination)pasted=false
 walk=undefined
 detail?.abort()
 detail=undefined
 destination=undefined
 $('arrivals').replaceChildren()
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
function field(i,n,quick=false){
 const wrap=el('div',null,'field'),title=i===0?'乗る駅':i===nodes.length-1?'降りる駅':'乗りかえる駅'
 const input=el('input'),caption=el('label',title),list=el('div',null,'list')
 input.id=caption.htmlFor=quick?(i?'to':'from'):'station'+i
 input.autocomplete='off'
 input.placeholder='駅名を入力'
 input.value=n.station?.name||n.name||''
 const row=el('div',null,'row')
 row.append(input)
 if(i&&i<nodes.length-1)row.append(button('外す',()=>{invalidate(i);nodes.splice(i,1);draw()}))
 const show=items=>list.replaceChildren(...items.map(g=>button(label(g),()=>{
  if(quick)return setEndpoint(i,g)
  invalidate(i)
  nodes[i]={station:g}
  if(i===nodes.length-1)checkGoal(g)
  draw()
 })))
 input.oninput=()=>{
  invalidate(i)
  nodes[i]={name:input.value}
  if(i===0||i===nodes.length-1){
   if(quick)drawOrder()
   else drawInputs()
   drawButtons()
  }
  show(suggest(net.stations,input.value).map(g=>net.stations.find(s=>stationId(s)===stationId(g))))
  $('result').replaceChildren()
  for(const id of [i-1,i])$('line'+id)?.replaceChildren()
 }
 input.onfocus=()=>input.select()
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&list.childElementCount===1)list.firstChild.click()}
 if(quick){
  input.setAttribute('aria-label',title)
  wrap.append(row,list)
 }else wrap.append(caption,row,list)
 if(!n.station&&n.candidates?.length)show(n.candidates)
 if(!n.station&&n.name&&!n.candidates)show(suggest(net.stations,n.name).map(g=>net.stations.find(s=>stationId(s)===stationId(g))))
 const facts=[n.arrival&&n.arrival+'着',n.time&&(n.time+(n.kind||'')),n.service,n.platform,n.bound,
  n.exit&&i<nodes.length-1&&n.exit+'番出口'].filter(Boolean)
 if(!quick&&facts.length)wrap.append(el('small',facts.join('　')))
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
function setEndpoint(i,station){
 pasted=false
 waitingForGoal=false
 nodes=i?[{station:nodes[0].station},{station}]:[{station},{station:nodes.at(-1).station}]
 if(i)checkGoal(station)
 $('status').textContent=''
 draw()
}
function drawInputs(){
 $('departure').replaceChildren(field(0,nodes[0],true))
 $('arrival').replaceChildren(field(nodes.length-1,nodes.at(-1),true))
}
let copyRequest=0,copyTimer
function resetCopy(){
 copyRequest++
 clearTimeout(copyTimer)
 $('copyArrival').textContent=$('copyDeparture').textContent='コピー'
 $('manualCopy').hidden=true
 $('copyName').value=''
}
function stationCopy(id,buttonId,title){
 const name=$(id),copy=$(buttonId)
 let current
 copy.onclick=async()=>{
  if(!current)return
  resetCopy()
  const request=copyRequest
  try{
   await navigator.clipboard.writeText(current)
   if(request!==copyRequest)return
   copy.textContent='コピーしました'
   copyTimer=setTimeout(resetCopy,2500)
  }catch{
   if(request!==copyRequest)return
   $('manualCopy').hidden=false
   const input=$('copyName')
   input.value=current
   input.focus()
   input.select()
   input.setSelectionRange(0,current.length)
  }
 }
 return station=>{
  if(current!==station?.name)resetCopy()
  current=station?.name
  name.textContent=current||'未選択'
  copy.disabled=!current
  copy.setAttribute('aria-label',title+'の駅名をコピー')
 }
}
const showArrival=stationCopy('arrivalName','copyArrival','降りる駅')
const showDeparture=stationCopy('departureName','copyDeparture','乗る駅')
function drawButtons(){
 const from=nodes[0].station,to=nodes.at(-1).station
 showArrival(to)
 showDeparture(from)
 const link=$('navitimeWeb')
 link.setAttribute('aria-disabled',String(!from||!to))
 if(from&&to)link.href=navitimeURL(from.name,to.name,data.navitimeNames)
 else link.removeAttribute('href')
 function option(g,end=false){
  const b=button(g.name+(g.area||''),()=>setEndpoint(end?nodes.length-1:0,g))
  b.setAttribute('aria-pressed',String(g===(end?to:from)))
  return b
 }
 function card({station,meters,operators},end){
  const b=option(station,end)
  b.append(el('small',operators.join('・')+' 約'+Math.round(meters)+'m'))
  return b
 }
 const rows=nearby(net,destination)
 $('arrivals').replaceChildren(...rows.map(row=>card(row,true)))
 if(destination&&!rows.length)$('arrivals').append(el('p','近くに対応している駅がありません'))
 $('nearby').replaceChildren(...localStations.map(row=>card(row,false)))
 $('recent').replaceChildren(...recent.map(id=>net.stations.find(g=>stationId(g)===id)).filter(Boolean).map(g=>option(g)))
}
function rememberStart(){
 if(!nodes[0].station)return
 const id=stationId(nodes[0].station)
 recent=[id,...recent.filter(x=>x!==id)].slice(0,3)
 put('nagoya-recent',recent)
 drawButtons()
}
function saveSearch(){
 const from=nodes[0].station,to=nodes.at(-1).station
 if(!from||!to)return
 put('nagoya-last',{stations:[from,to].map(g=>({id:stationId(g)})),destination:remember(destination||detail?.goal)})
}
for(const id of ['navitime','navitimeWeb']){
 $(id).onpointerdown=saveSearch
 $(id).onclick=()=>{
  saveSearch()
  if(nodes[0].station&&nodes.at(-1).station)rememberStart()
 }
}
$('locate').onclick=()=>{
 const status=$('locationStatus')
 const finish=message=>{
  $('locate').disabled=false
  status.textContent=message
 }
 localStations=[]
 $('nearby').replaceChildren()
 $('locate').disabled=true
 status.textContent='現在地を確認中…'
 const fail=()=>finish('現在地を取得できませんでした。')
 try{
  navigator.geolocation.getCurrentPosition(({coords})=>{
   localStations=nearby(net,{lat:coords.latitude,lon:coords.longitude},3,Infinity)
   finish(localStations.length?'':'近くに対応している駅がありません')
   drawButtons()
  },fail,{timeout:10000})
 }catch{fail()}
}
function drawOrder(){
 const order=$('order')
 order.replaceChildren()
 nodes.forEach((n,i)=>{
  order.append(field(i,n))
  if(i<nodes.length-1)order.append(lineField(i,n))
 })
}
function draw(focus=false){
 drawInputs()
 drawButtons()
 drawOrder()
 render(focus)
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
 const id=JSON.stringify([ride.op,ride.to.name,ride.to.code,destination.placeId,destination.lat,destination.lon,
  candidates.map(x=>[x.label,x.origin.lat,x.origin.lon])])
 if(walk?.id!==id)walk={id}
 const state=walk
 if(!candidates.length)return info
 if(!state.started&&client.enabled()){
  state.started=true
  state.pending=true
  client.compare(candidates.map(x=>x.origin),destination).then(comparison=>{
   state.pending=false
   state.comparison=comparison
   if(walk===state)render()
  })
 }
 const manual=info.exits.find(x=>x.label===state.manual)
 const chosen=manual||candidates[state.comparison?.index]||candidates[0]
 const seconds=state.comparison?.seconds[candidates.indexOf(chosen)]
 return {...info,...info.select(chosen),seconds,pending:state.pending&&!manual}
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
   $('manual').open=true
   if(!$('status').textContent)$('status').textContent='駅と路線を候補から選んでください。'
   $('status').scrollIntoView({block:'center'})
  }
  return
 }
 if($('goal').value.trim()&&!destination){
  if(focus){$('notice').textContent='目的地を候補から選んでください。';$('goal').focus()}
  return
 }
 const lift=$('lift').checked,last=nodes.at(-1),time=arrivalMinutes(last.arrival||last.time)
 let final,needsGoal=false
 for(const [i,r] of rides.entries()){
  const box=el('section',null,'ride')
  result.append(box)
  if(!r){box.append(el('p',nodes[i].raw,'raw'));continue}
  const end=i===rides.length-1
  const guideNext=rides[i+1]||(nodes[i+1].raw?.includes('徒歩')?rides[i+2]:undefined)
  const exact=end&&r.symbol&&destination?.exitStation===r.to.name&&destination?.exitNumber
  let info=r.symbol?subwayGuide(guide,graph,r,guideNext,end&&!exact?destination:null,time,lift):
   railGuide(data.positions,railExits,r,lift,guideNext,end&&destination)
  if(end&&destination&&!exact){
   final=walkingGuide(info,r)
   info=final
  }
  const stop=nodes[i+1]
  const number=exact||(!(end&&destination)&&stop.exit)
  const exit=r.symbol&&number&&guide.exits[r.to.name]?.[number]
  const closed=exit&&!isOpen(exit,arrivalMinutes(stop.arrival||stop.time))
  if(end&&exit&&!closed){
   const platform=guide.platforms[r.to.code]
   const gate=platform?.gates.find(g=>g.exits.includes(number))?.name
   const steps=gate?[gate+'を出る']:[]
   steps.push('駅の'+number+'番出口から外へ出る')
   info={board:boarding(platform,r.dir,{gateName:gate,exit:number,elevator:lift}),way:{steps}}
  }
  if(end&&!destination&&info.needsGoal){
   needsGoal=true
   box.append(el('p','行きたい場所を入れると、乗る位置が1つに決まります'),button('行きたい場所を入力',()=>{
    waitingForGoal=true
    $('goal').focus()
    $('goal').scrollIntoView({block:'center'})
   }))
   continue
  }
  const b=info.board
  const n=nodes[i]
  const trainName=n.bound?[r.op,r.line,n.service,n.bound].filter(Boolean).join(' '):r.label
  box.append(el('h2',r.from.name+'駅で'+trainName+'に乗る'))
  if(n.platform)box.append(el('p',n.platform.replace(/\s*番.*$/,'番のりば')))
  if(r.op==='名鉄'&&['特急','快速特急'].includes(n.service))box.append(el('small','特別車は別料金です'))
  if(b){
   box.append(el('strong',b.text||'前から'+b.car+'両目・'+b.door+'番ドアあたり','big'))
   if(guideNext?.symbol&&r.symbol&&b.reason)box.append(el('small',b.reason))
   if(b.door)box.append(train(b))
   if(b.liftNote)box.append(el('p',b.liftNote))
  }else box.append(el('strong','まだ分かりません','big'))
  box.append(el('strong','↓ '+r.to.name+'で降りる'))
  for(const step of info.way?.steps||[])box.append(el('p',step))
  if(info.seconds!=null)box.append(el('p','歩いて約'+Math.ceil(info.seconds/60)+'分'))
  if(info.pending)box.append(el('small','歩く時間を比べています…'))
  if(b?.exit)box.append(el('p',b.exit+'番出口から乗りかえ'))
  if(closed)box.append(el('p',number+'番出口は閉まっている時間です。','warning'))
 }
 if(destination){
  const box=el('section'),way=final?.way
  const title=final?.label||destination.facility||destination.name
  if(destination.facility)box.append(el('small','この施設の位置は最寄りの'+destination.name+'駅を目安にしています。'))
  if(final?.closed)box.append(el('p','近い出口や通路が閉まっている時間です。','warning'))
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
 if(focus&&waitingForGoal&&needsGoal){
  $('notice').textContent='「行きたい場所」を入力して、候補から選んでください。'
  $('goal').scrollIntoView({block:'center'})
  return
 }
 if(focus){rememberStart();result.focus();result.scrollIntoView({block:'start'})}
}
async function parse(text,shared=false){
 if(detail){
  const request=detail
  await request.ready
  if(request.signal.aborted)return
 }
 walk=undefined
 const parsed=parseItinerary(text,net)
 pasted=true
 nodes=parsed.nodes
 while(nodes.length<2)nodes.push({})
 checkGoal(nodes.at(-1).station)
 waitingForGoal=shared&&!destination
 $('status').textContent=parsed.errors.join('　')
 $('source').value=''
 $('manualPaste').hidden=true
 draw(true)
}
$('paste').onclick=async()=>{
 let value
 try{value=await navigator.clipboard.readText()}catch{}
 if(value?.trim())return parse(value)
 $('manualPaste').hidden=false
 $('source').focus()
}
$('source').onpaste=e=>{
 const text=e.clipboardData?.getData('text/plain')
 if(text?.trim()){e.preventDefault();parse(text)}
}
$('read').onclick=()=>parse($('source').value)
$('add').onclick=()=>insert(nodes.length-1)
$('clear').onclick=()=>{
 pasted=false
 waitingForGoal=false
 localStations=[]
 $('locationStatus').textContent=''
 $('manual').open=false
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
 if(!recent.length&&nodes[0].station)recent=[stationId(nodes[0].station)]
 const g=restore(last.destination)
 if(g)chooseGoal(g,true)
}
draw()
function receive(text){
 if(text===undefined)return
 if(!text){
  $('status').textContent='共有された文章を読み取れません。20,000文字以内の検索結果を送ってください。'
  return
 }
 return parse(text,true)
}
ready=true
receive(pendingShare)
pendingShare=undefined

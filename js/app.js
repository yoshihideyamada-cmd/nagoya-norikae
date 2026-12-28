import {personalPlaces,modes} from './personal.js'
import {nearby,navitimeURL,japanNow,transportOptions} from './search.js'
import {places,suggest,norm,distance,busEligible,busCandidates,busArrival,busKey} from './places.js'
import {localRoutes} from './local-routes.js'
import {journeyNodes,busOptions,cityBusPlatform,nearbyRailOptions} from './local-journey.js'
import {subwayDepartures} from './subway-schedule.js'
import {network,choices} from './lines.js'
import {parseItinerary,arrivalMinutes,webStationLabel} from './itinerary.js'
import {exitLabel,subwayGuide,isOpen,boarding,matchesTransfer,terminalWay,terminalStand,transferReason,exitGate,gateApproach,subwayExitWay,walkingStart} from './guide.js'
import {railGuide,trainBand} from './positions.js'
import {underground,indoorExitRoute} from './underground.js'
import {walkingSections,walkingPhotos} from './walking.js'
import {transferPlans,floorChange} from './concourse.js'
import {routeSummary,rankArrivals,arrivalFirst} from './route-cards.js'
import {setupShare,alightTime} from './route-share.js'
import {routeLinks} from './route-link.js'
import {platformExit} from './platform-exit.js'
import {areaPlan} from './exit-area.js'
import {exitPlans} from './exit-plans.js'
import {floorMap} from './floor-map.js'
import {mallPlans} from './mall-routes.js'
import {diagram,gateDiagram,walkingDiagram} from './diagram.js'
import {navigation,device} from './navigation.js'
import {subwayHalls} from './metro-halls.js'
import {walkOrigin} from './walk-origin.js'
import {compareStop} from './stop-comparison.js'
import {arrivalMap} from './arrival-map.js'
import {mapInput} from './map-input.js'
import {googleClient,session,outside,bindSearch,addressInput} from './google.js'
import {takeShare,shortcutURL} from './shortcut.js'
import {readingRules,supportsRules,scriptUpdate,setupIntro} from './navitime-bridge.js'
import {holdUpdate} from './update.js'

// データ読み込み中も URL からすぐに消し、目的地の復元開始後に処理する。
function takeQuery(){
 const hash=location.hash
 if(!hash.startsWith('#q='))return
 history.replaceState(history.state,'',location.href.split('#')[0])
 if(hash.length>1800)return
 const q=new URLSearchParams(hash.slice(1)).get('q')?.trim()
 if(q&&q.length<=200&&!/[\x00-\x1f\x7f]/.test(q))return q
}
const startedWithLink=!!location.hash
let pendingShare=takeShare(),pendingQuery=takeQuery(),ready=false
const incoming=location.hash.startsWith('#r=')?location.hash:''
let sharedView,openingLink
function leaveLink(){
 openingLink?.abort()
 openingLink=undefined
 if(!sharedView)return
 sharedView=undefined
 if(location.hash.startsWith('#r='))history.replaceState(history.state,'',location.href.split('#')[0])
}
const finishStartup=holdUpdate(()=>$('source').value||(!destination&&!activeSlot&&$('goal').value)||
 nodes.some(n=>n.name&&!n.station))
window.addEventListener('hashchange',()=>{
 // 別のリンクに移った場合も、前の経路や検索中の応答を混ぜない。
 if(location.hash.startsWith('#r=')||sharedView&&!location.hash)return location.reload()
 if(sharedView&&(location.hash.startsWith('#q=')||location.hash.startsWith('#t=')))leaveLink()
 const query=takeQuery()
 if(query){
  if(ready)return openQuery(query)
  pendingQuery=query
  return
 }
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
const paths={
 fastest:'M14 2 4 14h7l-1 8 10-13h-7z',
 copy:'M9 9h11v12H9z M15 6V3H4v12h2',
 check:'M4 12l5 5L20 6',
 stop:'M12 7a5 5 0 1 1 0 10 5 5 0 1 1 0-10',
 gate:'M3 20V5h5v15H3m13 0V5h5v15h-5M8 10h5',
 stairs:'M3 20h6v-5h5v-5h5V5h3M4 12l8-8M6 4h6v6',
 lift:'M5 3h14v18H5zM12 3v18M7 10l2-2 2 2m2 4 2 2 2-2',
 exit:'M12 3H4v18h8M9 12h12m-5-5 5 5-5 5',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 walk:'M14 4a1 1 0 1 1-2 0 1 1 0 1 1 2 0M5 13l2-4 5-2 4 5h4m-8-5-2 7 5 3 1 5M9 17l-4 5'
}
function icon(name){
 const make=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
 const svg=make('svg'),path=make('path')
 svg.setAttribute('viewBox','0 0 24 24')
 svg.setAttribute('aria-hidden','true')
 path.setAttribute('d',paths[name])
 svg.append(path)
 return svg
}
function copyIcon(b,done=false){
 b.replaceChildren(icon(done?'check':'copy'),el('span',done?'コピーしました':'コピー','sr'))
}
const os=device(navigator)
const navitimeReturnKey='nagoya-navitime-return'
const queryKey='nagoya-navitime-search'
let background=false,retryInTab=false,localSearch
function clearNavitimeReturn(){
 localSearch=undefined
 background=false
 retryInTab=false
 $('routeUpdate').hidden=true
 $('cancelSearch').hidden=true
 $('navitime').removeAttribute('aria-busy')
 $('reopenChoices').hidden=true
 $('reopenChoices').onclick=null
 $('routeList').replaceChildren()
 try{sessionStorage.removeItem(navitimeReturnKey);sessionStorage.removeItem(queryKey)}catch{}
}
function get(key,fallback){
 try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function put(key,value){
 try{localStorage.setItem(key,JSON.stringify(value));return true}catch{$('notice').textContent='この端末では保存できません。'}
}
const assetBase=document.documentElement?.getAttribute?.('data-assets')||'./'
const load=async name=>(await fetch(assetBase+'data/'+name+'.json')).json()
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
function chooseMap(target){
 const dialog=el('dialog',null,'mapDialog')
 dialog.setAttribute('aria-label','ナビに使う地図アプリ')
 dialog.append(el('strong',target.name+'まで徒歩で道案内'))
 const select=app=>{dialog.close();maps.select(target,app)}
 const google=button('Googleマップでナビ',()=>select('google'))
 const apple=button('iPhoneのマップでナビ',()=>select('apple'))
 dialog.append(google,apple,button('やめる',()=>dialog.close()))
 dialog.onclose=()=>dialog.remove()
 document.body.append(dialog)
 dialog.showModal()
}
const maps=navigation(os,chooseMap,enabled=>{
 for(const b of document.querySelectorAll('.changeMap'))b.hidden=!enabled
})
const [data,guide,mall,{transfers,terminals},railExits,busStops,navitimeCodes,stationAreas,railLandmarks]=await Promise.all([
 load('stations'),load('station-guide'),load('underground'),load('transfers'),load('rail-exits').catch(()=>({stations:[]})),
 load('bus-stops').then(data=>data.stops.map(([name,lat,lon,count,,operators])=>
  ({name,lat,lon,count,operators,bus:true,keys:[norm(name),norm(name+'バス停')]}))).catch(()=>[]),
 load('navitime-codes').catch(()=>({})),load('station-areas').catch(()=>load('station-areas')).catch(()=>null),
 load('rail-landmarks').catch(()=>null)
]).catch(error=>{
 $('status').textContent='データを読み込めません。接続して開き直してください。'
 throw error
})
if(stationAreas&&railLandmarks)stationAreas.landmarks=railLandmarks.stations
guide.links=data.links
const groups=places({...data,underground:mall,terminals}),net=network(data,groups),graph=underground(mall,guide)
net.terminals=terminals
net.busStops=busStops
const links=routeLinks(net,groups,guide)
const client=googleClient(),lookup=session(client)
const showStops=arrivalMap($('arrivalMap'),client,station=>setEndpoint(nodes.length-1,station),previewWalk,compareNearby)
async function compareNearby(from,goal,rows,options){
 const now=new Date()
 const [subway,bus]=await Promise.all([timetable('subway'),timetable('bus')])
 return rows.map(row=>compareStop(net,from,goal,row,options,now,subway,bus))
}
function previewWalk(station,goal){
 const url=client.embed(station,goal)
 if(!url)return
 const dialog=$('largeMap'),frame=el('iframe')
 const title=station.name+(station.bus?'（バス停）':'駅')+' → '+goal.name
 frame.title=title+'の徒歩ルート'
 frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin')
 frame.src=url
 dialog.replaceChildren(button('閉じる',()=>dialog.close(),'close'),el('strong',title),frame)
 dialog.addEventListener('close',()=>dialog.replaceChildren(),{once:true})
 dialog.showModal()
}
let nodes=[{},{}],destination,detail,walk,pasted=false
let recent=get('nagoya-recent',[]),localStations=[]
client.ready.then(()=>{if(client.enabled()&&(destination||nodes.some(isWalkingLeg)))render()})
const label=g=>g.name+(g.bus?'（バス停）':'')+'　'+g.operators.join('・')+(g.area||'')
const stationId=g=>[g.name,g.lat,g.lon].join('/')
const isWalkingLeg=node=>!node?.busFrom&&!node?.terminal&&!!node?.raw?.includes('徒歩')
const endpoints=net.stations.concat(busStops)
const searchableGoals=groups.concat(busStops)
const recentEndpoint=id=>endpoints.find(s=>stationId(s)===id)
// 並行する路線や環状線は、降車直前の駅と方面の駅で区別する。
function stationPair(r){
 const end=r.stops.findIndex(s=>s?.name===r.to.name)
 return [r.stops.at(end-1)?.name,r.stops.at(-1)?.name]
}
const remember=g=>g?.placeId?{placeId:g.placeId,input:g.input}:g&&{name:g.name,lat:g.lat,lon:g.lon,
 facility:g.facility,exitNumber:g.exitNumber,exitStation:g.exitStation,bus:g.bus||undefined}
function restore(g){
 if(!g||g.gps)return
 if(g.placeId)return {...g,name:g.input}
 if(g.bus)return busStops.find(stop=>stationId(stop)===stationId(g))||g
 const match=groups.find(x=>x.name===g.name&&x.lat===g.lat&&x.lon===g.lon)
 return groups.find(x=>x.landmark&&x.name===g.facility)||match&&{...match,facility:g.facility}||g
}
const favorites=get('nagoya-fav',[])
const historyKey='nagoya-goal-history',historyPanel=$('goalHistory')
let goalHistory=get(historyKey,[])
if(!Array.isArray(goalHistory))goalHistory=[]
let activeSlot
const personal=personalPlaces({$,button,client,net,groups,favorites,restore,remember,stationId,travel,
 depart:station=>setEndpoint(0,station),canDepart,
 commit(next,key,keepRoute=false){
  if(!put('nagoya-fav',next)){
   $('placeStatus').textContent='この端末では保存できません。'
   return false
  }
  favorites.splice(0,favorites.length,...next)
  if(keepRoute)return true
  if(!personal.entry(key)&&goalHistory.some(g=>g?.slot===key))
   setGoalHistory(goalHistory.filter(g=>g?.slot!==key))
  if(activeSlot===key)resetTrip()
  else if(get('nagoya-last')?.destination?.slot===key)put('nagoya-last',null)
  return true
 }
})
function storedGoal(){
 return activeSlot?{slot:activeSlot}:remember(destination||detail?.goal)
}
function setGoalHistory(next){
 if(put(historyKey,next))goalHistory=next
 drawGoalHistory()
 updateHistoryVisibility()
}
function rememberGoal(goal){
 const key=g=>g?.slot||g?.placeId||JSON.stringify(g)
 const id=key(goal)
 if(key(goalHistory[0])===id)return
 setGoalHistory([goal,...goalHistory.filter(g=>key(g)!==id)].slice(0,5))
}
function drawGoalHistory(){
 if(!historyPanel)return
 const list=$('recentGoals')
 list.replaceChildren()
 for(const record of goalHistory){
  if(record?.slot){
   const label=personal.labels[record.slot]
   if(label&&personal.entry(record.slot))list.append(button(label,()=>$(record.slot).click()))
  }else{
   const goal=restore(record)
   const name=goal?.facility||goal?.name
   if(name)list.append(button(name+(goal.area||''),()=>chooseGoal(goal)))
  }
 }
}
function updateHistoryVisibility(){
 if(historyPanel)historyPanel.hidden=!!$('goal').value.trim()||!$('recentGoals').firstChild
}
if(historyPanel)$('clearGoalHistory').onclick=()=>{
 setGoalHistory([])
 $('goal').focus()
}
async function travel(key,name,g,to,restoring=false){
 if(!restoring){leaveLink();clearNavitimeReturn()}
 resetGoal()
 activeSlot=key
 $('goal').value=name
 goalField.reset()
 if(!restoring){
  showing=opened=pasted=registering=false
  $('status').textContent=''
  $('manualPaste').hidden=true
  const from=nodes[0].station||recent.map(recentEndpoint)
   .find(s=>s&&s.name!==to.name&&!net.sameHub(to).includes(s))
  nodes=[{station:from},{station:to}]
  rememberGoal({slot:key})
 }
 if(g.placeId&&!Number.isFinite(g.lat)){
  const request=detail=new AbortController()
  $('notice').textContent='場所を確認中…'
  request.ready=client.details(g,request.signal)
  draw()
  const {place}=await request.ready
  if(request.signal.aborted)return
  detail=undefined
  if(!place||outside(place)){
   $('notice').textContent='場所を取得できませんでした。登録した駅で検索できます。'
   draw()
   return
  }
  g=place
  $('notice').textContent='Google Maps'
 }
 destination=g
 draw()
 if(!restoring){
  if(nodes[0].station?.gps)startWalk()
  else focusArea()
 }
}
let registering=false,showing=false,opened=false,editingFrom=false
const menu=$('options'),manage=$('manage')
$('menu').onclick=()=>menu.showModal()
menu.onclose=()=>layout()
const share=setupShare($,links)
for(const sheet of [menu,manage,$('routePicker'),$('shareSheet')]){
 sheet.querySelector('.close').onclick=()=>sheet.close()
}
$('plus').onclick=$('register').onclick=()=>{
 $('saving').textContent=destination&&!activeSlot?$('goal').value:'登録する目的地を検索してください。'
 $('save').textContent=destination&&!activeSlot?'＋ 目的地を保存':'目的地を検索'
 manage.showModal()
}
$('destination').onclick=()=>{
 resetGoal()
 if(!pasted)nodes=[nodes[0],{}]
 searchGoal(false)
 saveSearch()
 $('goal').focus()
 $('goal').select()
}
$('erase').onclick=()=>{
 $('goal').value=''
 goalField.reset()
 searchGoal(false)
 $('goal').focus()
}
$('keepFrom').onclick=()=>{editingFrom=false;layout()}
$('fromBrief').onclick=$('startStation').onclick=()=>{
 editingFrom=true
 layout()
 $('from').focus()
 $('from').scrollIntoView({block:'center'})
}
$('summary').onclick=()=>{
 leaveLink()
 showing=false
 if(nodes[0].onFoot){
  delete nodes[0].onFoot
  pasted=false
  walk=undefined
  $('status').textContent=''
  draw()
  if(destination)focusArea()
  return
 }
 pasted=true
 layout()
 saveSearch()
 if(!destination)$('goal').focus()
 else $('destination').focus()
}
$('resume').onclick=()=>render(true)
const transportKeys=Object.keys(transportOptions)
for(const key of transportKeys){
 const label=el('label',null,'check')
 const input=el('input')
 input.type='checkbox'
 input.id='use-'+key
 label.append(input,el('span',transportOptions[key]))
 $('transportList').append(label)
}
let choosingFrom=false
function restoreOptions(c={}){
 choosingFrom=false
 const now=japanNow()
 $('searchWhen').value=c.mode||'now'
 $('searchDate').value=c.date||now.date
 $('searchTime').value=c.time||now.time
 $('searchOrder').value=c.order||'4'
 $('searchSpeed').value=c.speed||'100'
 for(const key of transportKeys)$('use-'+key).checked=!c.off?.includes(key)
 $('searchMore').open=false
 $('preferWeb').checked=false
}
function searchOptions(){
 const mode=$('searchWhen').value
 const fixed=['arrival','departure'].includes(mode)
 return {mode,date:fixed||['last','first'].includes(mode)?$('searchDate').value:undefined,
  time:fixed?$('searchTime').value:undefined,order:$('searchOrder').value,speed:$('searchSpeed').value,
  off:transportKeys.filter(key=>!$('use-'+key).checked)}
}
function displayConditions(c){
 $('whenTitle').textContent=['nowArrival','arrival'].includes(c.mode)?'いつ到着？':'いつ出発？'
 $('searchClock').hidden=c.mode==='now'||c.mode==='nowArrival'
 $('timeBox').hidden=!['departure','arrival'].includes(c.mode)
 $('defaultOrder').textContent=arrivalFirst(c.mode)?'到着が早い順':'おすすめ'
 const order=$('searchOrder').selectedOptions?.[0]?.textContent
 const speed=$('searchSpeed').selectedOptions?.[0]?.textContent
 $('optionSummary').textContent=[c.off.length?c.off.length+'項目オフ':'全て利用',order?.replace('乗り換えが少ない順','乗換少なめ').replace('時間が短い順','時間優先').replace('運賃が安い順','運賃優先'),c.speed!=='100'&&speed].filter(Boolean).join('・')
}
for(const id of ['searchWhen','searchDate','searchTime','searchOrder','searchSpeed',...transportKeys.map(k=>'use-'+k)]){
 $(id).onchange=()=>{
  if(id==='searchWhen'&&!['now','nowArrival'].includes($(id).value)&&$('searchClock').hidden){
   const now=japanNow()
   $('searchDate').value=now.date
   $('searchTime').value=now.time
  }
  clearNavitimeReturn()
  drawButtons()
  saveSearch()
 }
 if(id==='searchDate'||id==='searchTime')$(id).oninput=$(id).onchange
}
restoreOptions()
const bindScript=scriptUpdate({doc:document,win:window,save:()=>saveSearch(),
 canReload:()=>ready&&!background&&!detail&&!$('source').value&&(!!destination||!!activeSlot||!$('goal').value)&&
  !nodes.some(n=>n.name&&!n.station)})
function launchButtons(complete){
 const from=nodes[0].station,to=nodes.at(-1).station
 const link=$('navitime'),hint=$('hint')
 link.hidden=hint.hidden=!complete
 const auto=document.documentElement?.dataset?.nagoyaNavitime==='ready'
 const returns=document.documentElement?.dataset?.nagoyaAutoReturn==='ready'
 const choices=document.documentElement?.dataset?.nagoyaRouteChoices==='ready'
 const canStay=document.documentElement?.dataset?.nagoyaBackground==='ready'&&!retryInTab
 const synced=supportsRules(document.documentElement?.dataset)
 const legacy=(choices||auto)&&!synced
 const local=$('railOnly')
 const direct=!!(destination&&from&&(from.gps||from===to||to&&!!from.bus===!!to.bus&&stationId(from)===stationId(to)))
 const walkButton=$('justWalk')
 walkButton.hidden=!(from&&destination&&!background&&!opened&&!pasted)
 $('walkInstead').hidden=walkButton.hidden||direct||!complete
 walkButton.hidden=walkButton.hidden||!direct&&complete
 walkButton.className=direct||!complete?'primary':''
 walkButton.textContent=direct?(from.gps?'現在地から徒歩で案内':from.name+(from.bus?'バス停':'駅')+'から徒歩で案内'):'徒歩のみ'
 const canSearch=complete&&!direct&&from!==to&&!background
 const preferLocal=canSearch&&!opened&&!auto&&!choices
 local.hidden=!canSearch
 local.className=preferLocal?'primary':''
 local.textContent=preferLocal?'このアプリで検索':'連携なしで検索'
 link.className=canSearch&&!opened&&!preferLocal?'primary':''
 $('paste').hidden=!opened||background
 $('pasteMore').hidden=!$('paste').hidden||background
 $('safariSetup').textContent=synced?'NAVITIME連携　読み取り設定は自動更新':
  legacy?'NAVITIME連携の設定・更新手順':'NAVITIMEの自動連携を設定'
 $('scriptUpgrade').hidden=!legacy||background
 bindScript($('scriptUpgrade'),true)
 $('updateScript').hidden=!canSearch||synced&&!retryInTab||os!=='ios'
 $('updateScript').textContent=legacy?'スクリプトを更新':retryInTab?'NAVITIMEの連携を確認':'NAVITIMEの自動連携を設定'
 bindScript($('updateScript'),legacy)
 bindScript($('routeUpdate'),legacy)
 $('cancelSearch').hidden=!background
 $('webMode').hidden=!choices
 const batch=choices&&!$('preferWeb').checked
 if(link.dataset){
  link.dataset.navitimeRules=readingRules
  link.dataset.navitimeChoices=batch?'ready':'off'
  link.dataset.navitimeBackground=batch&&canStay?'ready':'off'
 }
 const conditions=searchOptions()
 displayConditions(conditions)
 hint.className=''
 if(direct){
  link.hidden=local.hidden=hint.hidden=$('updateScript').hidden=true
  link.removeAttribute('href')
  return
 }
 if(!complete)return
 const code=station=>navitimeCodes[station.bus?'bus':'rail']?.[stationId(station)]
 const fromCode=code(from),toCode=code(to)
 const name=station=>station.bus?station.name:station.name+(station.area||'')
 try{
  link.href=navitimeURL(fromCode,toCode,name(from),name(to),conditions)
 }catch(error){
  if(!(error instanceof RangeError))throw error
  local.hidden=true
  hint.textContent=error.message
  link.hidden=true
  link.removeAttribute('href')
  return
 }
 const canResolve=document.documentElement?.dataset?.nagoyaBusLookup==='ready'
 const lookupBus=(station,id)=>!id&&station.bus&&!station.placeId&&Number.isFinite(station.lat)&&Number.isFinite(station.lon)
  ?{name:station.name,lat:station.lat,lon:station.lon,operators:station.operators}:undefined
 const bus=[lookupBus(from,fromCode),lookupBus(to,toCode)]
 if(link.dataset)link.dataset.navitimeBusStops=JSON.stringify(bus)
 const missing=[!fromCode&&!(canResolve&&bus[0])&&'出発「'+from.name+'」',
  !toCode&&!(canResolve&&bus[1])&&'到着「'+to.name+'」'].filter(Boolean)
 if(background){
  link.hidden=true
  hint.textContent='NAVITIMEで経路を検索中…'
  return
 }
 if(missing.length&&batch&&canStay){
  link.hidden=true
  local.className='primary'
  hint.textContent=missing.join('・')+'を自動で指定できません。駅を選び直すか、検索条件でWeb版を選んでください。'
  return
 }
 if(missing.length&&link.dataset)link.dataset.navitimeBackground='off'
 link.textContent=retryInTab?'同じ条件でWeb版を開く':batch&&!missing.length?'経路を検索':missing.length?'乗換NAVITIMEのWeb版を開く':'乗換NAVITIMEのWeb版で検索'
 if(preferLocal){
  if(!missing.length)hint.className='sr'
  hint.textContent=missing.length?'Web版では'+missing.join('・')+'を候補から選んでください。':
   from.bus||to.bus?'市バスの発着時刻・鉄道との乗り換え':'鉄道の乗り換え・地下鉄の発車時刻・市バス'
  return
 }
 const standalone=navigator.standalone||window.matchMedia?.('(display-mode: standalone)').matches
 const back=standalone?'「完了」またはホーム画面のアイコンで戻る':(os==='ios'?'Safari':'ブラウザ')+'の「戻る」'
 if(batch&&canStay&&!missing.length&&!bus.some(Boolean))hint.className='sr'
 hint.textContent=[missing.length&&!opened&&'Web版で'+missing.join('・')+'を候補から選んでください。',
  !opened&&bus.some(Boolean)&&(canResolve?'停留所の名称と位置を照合して検索します。':'Safariの自動取り込み設定から、停留所を自動照合する拡張スクリプトを入れられます。'),
  batch&&canStay&&!missing.length?'この画面に経路候補を表示します。':batch&&!missing.length?'NAVITIMEを開いた後、自動でここに戻ります。候補はこの画面で選べます。':
  returns?'経路をタップすると、自動でここに戻ります。':
  auto?'経路を選んでSafariの「戻る」を押すと、自動で取り込みます。':
   opened?'NAVITIMEでコピーした経路の詳細を取り込みます。':
   '経路の詳細をコピー → '+back+' → 検索結果を貼り付け'].filter(Boolean).join('\n')
}
let inline=false,previousTrip
function discardUndo(){
 previousTrip=undefined
 $('undo').hidden=true
}
const searchSteps=['stepTime','stepFrom','stepGoal','stepRoutes','stepGuide']
function showStep(step){
 searchSteps.forEach((id,i)=>{
  const item=$(id)
  item.setAttribute('data-stop',i+1<step?'✓':String(i+1))
  item.className=i+1<step?'done':''
  item.setAttribute('aria-current',step===i+1?'step':'false')
 })
}
// 「今すぐ出発」は確定ボタンなしで使える。出発地を選び始めたら次へ進める。
for(const id of ['searchOptions','boarding']){
 const enter=()=>{
  if(nodes[0].station||editingFrom||showing)return
  choosingFrom=id==='boarding'
  showStep(choosingFrom?2:1)
 }
 $(id).addEventListener('focusin',enter)
 $(id).addEventListener('click',enter)
}
function layout(){
 const hasGoal=!!(destination||activeSlot)
 const segment=hasGoal||pasted||$('manual').open
 const complete=!!(segment&&nodes[0].station&&(nodes.at(-1).station||destination&&nodes[0].station.gps))
 const viewing=showing&&!!$('result').firstChild
 const after=viewing&&!hasGoal
 if(inline!==after){
  inline=after
  $(after?'afterTrip':'beforeTrip').append($('search'))
 }
 $('afterTrip').hidden=!after
 $('goalTitle').textContent=after?'降りた後の行き先':'どこへ行く？'
 const hasFrom=!!nodes[0].station
 const needsFrom=choosingFrom||nodes[0].name||segment||opened
 showStep(viewing?5:editingFrom?2:complete?4:hasFrom?3:needsFrom?2:1)
 const compact=hasFrom&&!editingFrom
 $('boarding').hidden=compact
 $('keepFrom').hidden=!editingFrom||!hasFrom
 $('fromBrief').hidden=!compact
 $('fromBriefName').textContent=hasFrom?nodes[0].station.name+(nodes[0].station.bus?'（バス停）':''):''
 if(viewing||segment||opened||$('goal').value||nodes.some(n=>n.station))discardUndo()
 $('result').hidden=!viewing
 $('resume').hidden=viewing||!$('result').firstChild||!(pasted||activeSlot)
 $('resume').textContent=activeSlot&&!pasted?'乗る位置を見る':'案内に戻る'
 $('summary').hidden=!viewing
 $('guideActions').hidden=!viewing||!$('shareRoute').onclick
 $('jumpWalk').hidden=!viewing||!$('jumpWalk').onclick
 $('editor').hidden=viewing
 const end=nodes[0].onFoot?'徒歩':nodes.at(-1).station?.name||nodes.at(-1).name
 $('routeText').textContent=[nodes[0].station?.name||nodes[0].name,end].filter(Boolean).join(' → ')+
  (hasGoal&&end!==$('goal').value?' ・ '+$('goal').value:'')
 // 共有された目的地や貼り付け済みの経路は、入力済みの内容をそのまま使う。
 const canChooseGoal=!editingFrom&&(hasFrom||!!$('goal').value||pasted||registering)
 $('beforeTrip').hidden=hasGoal||!canChooseGoal
 $('search').hidden=hasGoal
 updateHistoryVisibility()
 $('erase').hidden=!$('goal').value
 $('places').hidden=hasGoal||!canChooseGoal
 $('destination').hidden=!hasGoal
 const title=el('span','✓ '+$('goal').value)
 const place=destination?.place||destination?.address
 if(place)title.append(el('small',place))
 $('destination').replaceChildren(title)
 $('destination').setAttribute('aria-label',[$('goal').value,place,'行き先を変更'].filter(Boolean).join('　'))
 $('segment').hidden=!segment||!!nodes[0].station?.gps
 $('register').hidden=!destination||!!activeSlot
 const manual=!$('manualPaste').hidden
 $('actions').hidden=viewing||manual
 $('actions').className=complete&&!manual?'dock':''
 $('startStation').hidden=!hasGoal||!nodes.at(-1).station||!!nodes[0].station||opened
 launchButtons(complete)
 $('paste').className=opened?'primary':''
 $('findGoal').className=manual||(opened||complete)&&!viewing?'':'primary'
}
document.addEventListener('visibilitychange',()=>{
 if(!opened||background||document.documentElement?.dataset?.nagoyaBackground==='ready'&&!$('preferWeb').checked)return
 if(document.visibilityState!=='visible'||showing||!$('manualPaste').hidden||$('routePicker').open)return
 if(!nodes.at(-1).station&&!$('goal').value.trim())return
 opened=true
 layout()
 saveSearch()
})
if('ResizeObserver' in window){
 const header=$('appHeader')
 // 更新の帯もヘッダーに収め、折り返しや文字サイズの変更に追従する。
 function includeUpdateBar(){
  const bar=document.querySelector('body > #updateBar')
  if(bar)header.prepend(bar)
 }
 new MutationObserver(includeUpdateBar).observe(document.body,{childList:true})
 includeUpdateBar()
 new ResizeObserver(()=>{
  document.documentElement.style.setProperty('--header-height',header.offsetHeight+'px')
 }).observe(header)
 for(const row of document.querySelectorAll('.chips')){
  const updateEdge=()=>row.classList.toggle('moreRight',row.scrollWidth-row.clientWidth-row.scrollLeft>1)
  row.addEventListener('scroll',updateEdge,{passive:true})
  new ResizeObserver(updateEdge).observe(row)
  new MutationObserver(updateEdge).observe(row,{childList:true,subtree:true})
 }
 const observer=new ResizeObserver(()=>{
  const bar=$('result').hidden?$('actions'):$('result').querySelector('.dock')
  const height=bar?.classList.contains('dock')?bar.offsetHeight:0
  document.documentElement.style.setProperty('--dock',height+'px')
 })
 observer.observe($('actions'))
 observer.observe($('result'))
}
function saved(){
 const list=$('favorites')
 list.replaceChildren()
 $('removePlaces').replaceChildren()
 for(const f of favorites){
  if(f.home||f.work)continue
  const g=restore(f.place)
  if(!g)continue
  const row=el('div',null,'row')
  const name=g.facility||g.name
  row.append(button(name,()=>chooseGoal(g)))
  list.append(row)
  const remove=button('削除',()=>{favorites.splice(favorites.indexOf(f),1);put('nagoya-fav',favorites);saved()})
  remove.setAttribute('aria-label',name+'を削除')
  const item=el('div',null,'row')
  item.append(el('span',name),remove)
  $('removePlaces').append(item)
 }
}
function save(){
 manage.close()
 if(activeSlot)resetTrip()
 if(!destination){
  registering=true
  $('notice').textContent='登録する目的地を選んでください。'
  $('goal').focus()
  return
 }
 const place=remember(destination)
 for(let i=favorites.length-1;i>=0;i--)if(!favorites[i].home&&!favorites[i].work&&JSON.stringify(place)===JSON.stringify(favorites[i].place))favorites.splice(i,1)
 favorites.unshift({place})
 put('nagoya-fav',favorites)
 saved()
 $('notice').textContent='登録しました'
}
$('save').onclick=save
const busResults=new Map()
let busRequest,extraStops=[]
function cancelBus(){
 busRequest?.abort()
 busRequest=undefined
 $('busSearch').hidden=true
}
async function findBus(goal,meters){
 const key=goal.placeId||[goal.lat,goal.lon].join(',')
 const request=busRequest=new AbortController()
 await client.ready
 if(request.signal.aborted)return
 if(!busResults.has(key)&&client.enabled()&&!client.unavailable(false)){
  $('busSearch').hidden=false
  busResults.set(key,[])
  const stops=await client.busStops(goal,request.signal)
  if(request.signal.aborted)return
  busResults.set(key,stops)
 }
 $('busSearch').hidden=true
 busRequest=undefined
 extraStops=busResults.get(key)||[]
 if(!extraStops.length||pasted||opened||showing)return
 const best=busCandidates(goal,meters,busStops,extraStops).find(row=>row.auto)
 if(best&&!nodes.at(-1).manual){
  nodes.at(-1).station=best.station
  draw()
 }else drawButtons()
}
function resetGoal(){
 editingFrom=false
 showStops()
 cancelBus()
 extraStops=[]
 activeSlot=undefined
 walk=undefined
 detail?.abort()
 detail=undefined
 lookup.reset()
 $('suggestions').replaceChildren()
 $('searchStatus').textContent=''
 $('notice').textContent=''
 destination=undefined
}
function registeredStop(station){
 if(activeSlot&&station)return personal.registered(activeSlot).find(x=>x.id===stationId(station))
}
function checkGoal(station){
 if(registeredStop(station))return personal.lastUsed(activeSlot,station)
 if(station&&destination&&distance(station,destination)<=3000)return
 resetGoal()
 $('goal').value=''
 goalField.reset()
}
async function chooseGoal(g,restoring=false){
 if(!restoring){leaveLink();clearNavitimeReturn()}
 resetGoal()
 $('goal').value=g.facility||g.name
 goalField.reset()
 if(g.placeId){
  $('searchStatus').textContent='探しています…'
  const request=detail=new AbortController()
  request.goal=g
  $('notice').textContent='場所を確認中…'
  request.ready=client.details(g,request.signal)
  const {place,error}=await request.ready
  if(request.signal.aborted)return
  detail=undefined
  if(!place||outside({...place,address:g.address})){
   $('searchStatus').textContent=error||'対象地域の場所を選んでください。'
   render()
   return
  }
  g={...place,address:g.address}
  $('notice').textContent='Google Maps'
 }
 destination=g
 if(!restoring)rememberGoal(remember(g))
 if(pasted&&!restoring&&nodes.at(-2).busFrom){
  const last=nodes.at(-1)
  last.station=busArrival(last.label||last.station?.name||last.name,last.station?.placeId?last.station:null,g,busStops)
 }
 if(!restoring){
  opened=false
  $('manualPaste').hidden=true
 }
 if(!restoring&&!pasted&&(!g.exitNumber||nodes.at(-1).station?.name!==g.exitStation)){
  const nearest=g.mallStation?{station:net.stations.find(s=>s.name===g.mallStation&&s.operators.includes('地下鉄'))}:g.exitNumber
   ?{station:net.stations.find(s=>s.name===g.exitStation&&s.operators.includes('地下鉄'))}
   :nearby(net,g)[0]
  const best=g.bus?g:busCandidates(g,nearest?.meters,busStops).find(row=>row.auto)?.station
  const last=nodes.at(-1)
  const servesMall=g.mallStation&&(last.station?.name===g.mallStation||
   g.mallStation==='名古屋'&&['名鉄名古屋','近鉄名古屋'].includes(last.station?.name)||
   last.station?.name==='栄町'&&(g.center==='CP中'||g.mallExit?.startsWith('出口セントラルパーク'))||
   last.station?.name==='国際センター'&&(g.center==='UM887'||g.mallExit?.startsWith('出口ユニモール'))||
   last.station?.name==='久屋大通'&&(g.center==='CP中'||g.mallExit?.startsWith('出口セントラルパーク')))
  const manual=!g.exitNumber&&last.manual&&(!g.mallStation||servesMall)&&distance(last.station,g)<=3000
  nodes=[{station:nodes[0].station},manual&&!g.bus?nodes.at(-1):{station:best||nearest?.station}]
  if(!nodes[0].station?.gps&&!best&&busEligible(g,nearest?.meters))findBus(g,nearest?.meters)
  $('status').textContent=''
 }
 if(showing&&!restoring)pasted=true
 draw(!restoring&&pasted)
 if(!restoring&&!showing){
  if(nodes[0].station?.gps)startWalk()
  else focusArea()
 }
 if(registering){registering=false;$('register').click()}
}
function startWalk(){
 leaveLink()
 const station=nodes[0].station
 if(!station||!destination)return
 clearNavitimeReturn()
 cancelBus()
 opened=pasted=editingFrom=false
 walk=undefined
 $('status').textContent=''
 $('reopenChoices').hidden=true
 nodes=[{station,onFoot:true},{station:nodes.at(-1).station,manual:nodes.at(-1).manual}]
 draw(true)
}
$('justWalk').onclick=$('walkInstead').onclick=startWalk
let locating
function gpsWalk(control){
 const token=locating={}
 const goal=destination,origin=nodes[0]
 control.disabled=true
 const current=()=>{
  control.disabled=false
  return locating===token&&origin===nodes[0]&&goal===destination
 }
 const fail=()=>{
  if(!current())return
  const text='現在地を取得できません。駅名かバス停名からも歩けます。'
  if(showing)control.textContent='現在地を取得できませんでした。再試行'
  else $('locationStatus').textContent=text
 }
 try{
  navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!current())return
   const from={name:'現在地',lat:coords.latitude,lon:coords.longitude,gps:true}
   $('locationStatus').textContent=''
   if(destination){
    nodes[0]={station:from}
    startWalk()
   }else setEndpoint(0,from)
  },fail,{enableHighAccuracy:true,timeout:10000})
 }catch{fail()}
}
$('gpsWalk').onclick=()=>gpsWalk($('gpsWalk'))
function focusArea(){
 const map=$('arrivalMap')
 const start=map.hidden?$('steps'):nodes[0].station?map:$('destination')
 start.scrollIntoView({block:'start'})
}
function openQuery(query){
 showing=pasted=opened=false
 $('routePicker').close()
 nodes=[{station:nodes[0].station},{}]
 $('goal').value=query
 goalField.reset()
 searchGoal(false)
 $('steps').scrollIntoView({block:'start'})
}
function searchGoal(composing,submitted=false){
 clearNavitimeReturn()
 cancelBus()
 extraStops=[]
 discardUndo()
 if(!showing){
  opened=false
  if(!$('manualPaste').hidden){$('manualPaste').hidden=true;$('status').textContent=''}
  if(destination||activeSlot)pasted=false
  $('arrivals').replaceChildren()
  showStops()
  $('result').replaceChildren()
 }
 activeSlot=undefined
 walk=undefined
 detail?.abort()
 detail=undefined
 destination=undefined
 $('notice').textContent=''
 const raw=$('goal').value.trim(),list=$('suggestions'),status=$('searchStatus')
 const {query:q,link}=mapInput(raw)
 const pick='行き先を選んでください'
 status.textContent=q?'探しています…':''
 layout()
 if(!q&&!pasted)$('status').textContent=''
 if(raw&&!q){
  lookup.reset()
  list.replaceChildren()
  status.textContent=link?'短いリンクだけでは場所が分かりません。地図を開いて、店名か住所を貼り付けてください。':'施設名か住所を入力してください。'
  if(link){
   const open=el('a','Google マップで開く')
   open.href=link
   open.target='_blank'
   open.rel='noopener noreferrer'
   list.append(open)
  }
  return
 }
 const number=q.normalize('NFKC').toUpperCase().match(/^(\d+[A-Z]?)(?:番(?:出口)?|出口)?$/)?.[1]
 const station=nodes.at(-1).station
 const ride=number&&selected(nodes.length-2)
 const exit=number&&station&&guide.exits[station.name]?.[number]
 if(exit&&Number.isFinite(exit.lat)&&Number.isFinite(exit.lon)&&(ride?ride.symbol:station.operators?.includes('地下鉄'))){
  lookup.reset()
  const g={name:station.name+'駅 '+exitLabel(number),exitStation:station.name,exitNumber:number,lat:exit.lat,lon:exit.lon}
  status.textContent=pick
  list.replaceChildren(button(g.name,()=>chooseGoal(g)))
  return
 }
 const local=suggest(number?groups:searchableGoals,q,/(地下街|ちかがい)$/.test(norm(q))?20:6)
 if(local.length)status.textContent=pick
 list.replaceChildren(...local.map(g=>button(g.bus?label(g):g.facility||g.name+(g.area||''),()=>chooseGoal(g))))
 if(!submitted&&!composing&&addressInput(q)){
  lookup.cancel()
  status.textContent='「探す」を押すと、この住所をGoogleで検索します。'
  return
 }
 lookup.search(q,groups,undefined,composing,({items,error})=>{
  status.textContent=items.length||local.length?pick:error||'見つかりません。別の言葉で探してください'
  if(!items.length)return
  list.append(el('small','Google Maps'))
  for(const g of items){
   const row=button(null,()=>chooseGoal(g),'placeResult')
   const label=el('span')
   label.append(el('strong',g.name))
   if(g.address)label.append(el('small',g.address))
   row.append(label)
   list.append(row)
  }
 },{submitted,hasLocal:!!local.length})
}
const goalField=bindSearch($('goal'),searchGoal)
$('findGoal').onclick=()=>{
 if(!$('goal').value.trim()){
  $('searchStatus').textContent='行き先を入力してください'
  $('goal').focus()
  return
 }
 goalField.reset()
 searchGoal(false,true)
 $('goal').blur?.()
}
$('goal').onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){
  e.preventDefault()
  $('findGoal').click()
 }
}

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
// 駅・路線を修正した区間に、変更前の列車の発着時刻を残さない。
function clearLegTimes(i){
 const from=nodes[i],to=nodes[i+1]
 if(!from||!to)return
 if(from.kind!=='着')delete from.time
 delete to.arrival
 if(to.kind!=='発')delete to.time
}
function invalidate(i){
 clearLegTimes(i-1)
 clearLegTimes(i)
 clearNavitimeReturn()
 cancelBus()
 opened=false
 for(const n of [nodes[i-1],nodes[i]])if(n){
  delete n.lineId
  delete n.hint
  delete n.raw
  delete n.busRide
  delete n.bus
  delete n.busFrom
  delete n.boardingStop
  delete n.terminal
  delete n.service
  delete n.bound
  delete n.platform
  delete n.arrivalPlatform
  delete n.door
  delete n.exit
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
 const wrap=el('div',null,'field'),title=i===0?(n.station?.bus?'乗る所':'乗る駅'):i===nodes.length-1?(n.station?.bus?'降りる所':'降りる駅'):'乗りかえる駅'
 const input=el('input'),caption=el('label',title),list=el('div',null,'list')
 input.id=caption.htmlFor=quick?(i?'to':'from'):'station'+i
 input.autocomplete='off'
 input.placeholder=quick?'駅名・バス停名を入力':'駅名を入力'
 input.value=n.station?.name||n.name||''
 if(n.station?.bus)input.value+='（バス停）'
 const row=el('div',null,'row')
 const mark=el('strong','✓','checkMark')
 if(quick&&i&&n.station)row.append(mark)
 row.append(input)
 if(i&&i<nodes.length-1)row.append(button('外す',()=>{invalidate(i);nodes.splice(i,1);draw()}))
 const show=items=>list.replaceChildren(...items.map(g=>button(label(g),()=>{
  if(quick)return setEndpoint(i,g)
  invalidate(i)
  nodes[i]={station:g,manual:i===nodes.length-1}
  if(i===nodes.length-1)checkGoal(g)
  draw()
 })))
 const matches=value=>suggest(quick?endpoints:net.stations,value).map(g=>(g.bus?busStops:net.stations).find(s=>stationId(s)===stationId(g)))
 input.oninput=()=>{
  invalidate(i)
  nodes[i]={name:input.value}
  mark.hidden=true
  saveSearch()
  if(i===0||i===nodes.length-1){
   if(quick)drawOrder()
   else drawInputs()
   drawButtons()
  }
  show(matches(input.value))
  $('result').replaceChildren()
  layout()
  for(const id of [i-1,i])$('line'+id)?.replaceChildren()
 }
 input.onfocus=()=>input.select()
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&list.childElementCount===1)list.firstChild.click()}
 if(quick){
  input.setAttribute('aria-label',title)
  wrap.append(row,list)
 }else wrap.append(caption,row,list)
 if(!n.station&&n.candidates?.length)show(n.candidates)
 if(!n.station&&n.name&&!n.candidates)show(matches(n.name))
 const facts=[n.arrival&&n.arrival+'着',n.time&&(n.time+(n.kind||'')),n.service,n.platform,n.bound,
  n.exit&&i<nodes.length-1&&exitLabel(n.exit)].filter(Boolean)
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
 if(!a||!b||a.bus||b.bus)return box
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
   if(ride&&ride.id!==select.value)clearLegTimes(i)
   n.lineId=select.value
   n.hint={}
   delete n.service
   delete n.bound
   delete n.platform
   delete n.arrivalPlatform
   delete n.door
   draw()
  }
  box.append(select)
 }
 return box
}
function setEndpoint(i,station){
 editingFrom=false
 clearNavitimeReturn()
 cancelBus()
 if(i&&registeredStop(station)){
  checkGoal(station)
  if(station===nodes.at(-1).station)return
  invalidate(i)
  nodes[i]={station}
  showing=false
  walk=undefined
  return draw()
 }
 opened=showing=false
 pasted=false
 nodes=i?[{station:nodes[0].station},{station,manual:true}]:[{station},{station:nodes.at(-1).station,manual:nodes.at(-1).manual}]
 if(i){
  checkGoal(station)
  if(station.bus&&!destination&&!activeSlot){
   destination=station
   $('goal').value=station.name
   rememberGoal(remember(station))
  }
 }
 $('status').textContent=''
 draw()
 if(!i){
  if(destination)focusArea()
  else if(!activeSlot)$('goal').focus({preventScroll:true})
 }
}
function canDepart(station){
 const to=nodes.at(-1).station
 return !activeSlot||!to||!net.sameHub(to).includes(station)
}
function drawInputs(){
 $('departure').replaceChildren(field(0,nodes[0],true))
 $('arrival').replaceChildren(field(nodes.length-1,nodes.at(-1),true))
}
let copyRequest=0,copyTimer
function resetCopy(){
 copyRequest++
 clearTimeout(copyTimer)
 $('copied').textContent=''
 for(const id of ['copyArrival','copyDeparture'])copyIcon($(id))
 $('manualCopy').hidden=true
 $('copyName').value=''
}
function stationCopy(id,buttonId,title){
 const name=$(id),copy=$(buttonId)
 copyIcon(copy)
 let current
 copy.onclick=async()=>{
  if(!current)return
  resetCopy()
  const request=copyRequest
  try{
   await navigator.clipboard.writeText(current)
   if(request!==copyRequest)return
   copyIcon(copy,true)
   $('copied').textContent='コピーしました'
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
  name.textContent=current?current+(station.bus?'（バス停）':''):'未選択'
  copy.disabled=!current
  copy.setAttribute('aria-label',station?.bus?'バス停名をコピー':title+'の駅名をコピー')
 }
}
const showArrival=stationCopy('arrivalName','copyArrival','降りる駅')
const showDeparture=stationCopy('departureName','copyDeparture','乗る駅')
function drawButtons(){
 layout()
 const from=nodes[0].station,to=nodes.at(-1).station
 showArrival(to)
 const explicit=nodes.at(-1).manual||activeSlot||destination?.bus||destination?.stationKeys&&!destination?.facility
 showStops(pasted||from?.gps||nodes[0].onFoot?undefined:destination,net.stations,busStops,extraStops,to,!!explicit,from,searchOptions())
 $('busCredit').hidden=!(to?.bus&&to.placeId)
 $('arrivalTitle').textContent=to?.bus?'降りる所':'降りる駅'
 const caution=to?.count===null?'本数は分からないので、時刻を確かめてください。':
  to?.count<20?'本数が少ないバス停です（1日約'+to.count+'本）。時刻を確かめてください。':''
 $('busReason').hidden=!to?.bus||pasted||(!caution&&!!explicit)
 $('busReason').textContent=caution||'駅から遠いので、近くのバス停にしました。電車とバスのどちらがよいかは乗換NAVITIMEが比べます。'
 showDeparture(from)
 function option(g,end=false){
  const b=button(g.name+(!end&&g.bus?'（バス停）':'')+(g.area||''),()=>setEndpoint(end?nodes.length-1:0,g))
  if(!end&&!canDepart(g))b.disabled=true
  b.setAttribute('aria-pressed',String(g===(end?to:from)))
  return b
 }
 function card({station,meters,operators},end){
  const b=option(station,end)
  const distance='約'+Math.round(meters)+'m'+(station.bus&&station.count!==null&&station.count<20?'・1日約'+station.count+'本':'')
  const kind=end&&buses.length?(station.bus?'バス停・':'駅・'):''
  b.setAttribute('aria-label',[station.name,station.area,operators?.join('・'),kind+distance].filter(Boolean).join(' '))
  b.append(el('small',kind+distance))
  if(station.bus&&station.placeId)b.append(el('small','Google Maps','credit'))
  return b
 }
 const rows=nearby(net,destination)
 const buses=busCandidates(destination,rows[0]?.meters,busStops,extraStops)
 // 地図から選んだ駅・バス停が既存の自動推薦対象外でも、降車地の欄に選択状態を残す。
 if(destination&&nodes.at(-1).manual&&to&&distance(to,destination)<=3000&&
    ![...rows,...buses].some(row=>row.station===to)&&!registeredStop(to)){
  const row={station:to,meters:distance(to,destination),operators:to.operators}
  if(to.bus)buses.unshift({...row,auto:true})
  else rows.unshift(row)
 }
 const saved=activeSlot?personal.registered(activeSlot):[]
 $('arrivals').replaceChildren(...saved.map(x=>option(x.station,true)),...buses.filter(row=>row.auto).map(row=>card(row,true)),
  ...rows.filter(row=>!registeredStop(row.station)).map(row=>card(row,true)),...buses.filter(row=>!row.auto).map(row=>card(row,true)))
 if(destination&&!rows.length&&!saved.length&&!buses.length)$('arrivals').append(el('p','近くに対応している駅がありません'))
 $('nearby').replaceChildren(...localStations.map(row=>card(row,false)))
 $('recent').replaceChildren(...recent.map(recentEndpoint).filter(Boolean).map(g=>option(g)))
}
function rememberStart(){
 if(sharedView)return
 if(!nodes[0].station||nodes[0].station.gps)return
 const point=nodes[0].station
 const stop=nodes[0].local&&point.bus&&busStops.find(s=>busKey(s.name)===busKey(point.name)&&distance(s,point)<550)
 const id=stationId(stop||point)
 recent=[id,...recent.filter(x=>x!==id)].slice(0,3)
 put('nagoya-recent',recent)
 drawButtons()
}
const lifetime=12*60*60*1000
let expiryTimer
function expireAt(time){
 clearTimeout(expiryTimer)
 expiryTimer=setTimeout(()=>{
  if(get('nagoya-last')?.expires===time)put('nagoya-last',null)
  if(previousTrip?.saved?.expires===time)discardUndo()
 },Math.max(0,time-Date.now()))
 expiryTimer.unref?.()
}
function saveSearch(launch=false){
 if(!ready||detail||pendingQuery||sharedView)return
 const goal=storedGoal()
 if(!goal&&!nodes.some(n=>n.station||n.busFrom||isWalkingLeg(n)))return put('nagoya-last',null)
 const stations=nodes.map((n,i)=>{
  if(n.station?.gps)return {}
  const ride=selected(i)
  const stop=n.station?.bus&&n.station.placeId?n.station:undefined
  const track=value=>value?.match(/^(\d+(?:・\d+)*)\s*番(?:線|ホーム|のりば|乗り場|乗場)$/)?.[1]
  return {local:n.local,indoorExit:n.indoorExit,id:!stop&&n.station?stationId(n.station):undefined,via:ride&&options(i).length>1?stationPair(ride):undefined,
   googleBus:stop&&{placeId:stop.placeId,lat:stop.lat,lon:stop.lon},
   manual:n.manual||undefined,bus:!stop&&n.station?.bus?n.station.name:undefined,busFrom:n.busFrom,
   terminal:n.busFrom?n.terminal?.name:undefined,walk:isWalkingLeg(n)||undefined,
   busDetail:n.bus,platform:n.busFrom?n.platform:undefined,
   exit:n.exit,track:ride?track(n.platform):undefined,arrivalTrack:ride?track(n.arrivalPlatform):undefined,
   door:ride?n.door:undefined,service:ride?n.service:undefined,bound:ride?n.bound:undefined,
   time:n.busFrom||nodes[i-1]?.busFrom||nodes[i+1]?.busFrom||isWalkingLeg(n)||n.kind?n.time:undefined,
   kind:n.kind,
   arrival:n.arrival,
   busTo:nodes[i-1]?.busFrom&&!n.station?n.name:undefined,
   walkTo:(isWalkingLeg(nodes[i-1])||isWalkingLeg(n))&&!n.station?n.label||n.name:undefined}
 })
 const state={conditions:searchOptions(),walkOnly:nodes[0].onFoot&&!nodes[0].station?.gps||undefined,result:showing&&!nodes[0].station?.gps,opened:opened||launch,pasted,stations,destination:goal,exitChoice:walk?.manual}
 const {expires:old,...previous}=get('nagoya-last',{})
 if(old>Date.now()&&JSON.stringify(previous)===JSON.stringify(state))return
 const expires=Date.now()+lifetime
 put('nagoya-last',{expires,...state})
 expireAt(expires)
}
$('preferWeb').onchange=()=>{clearNavitimeReturn();layout()}
$('pasteMore').onclick=()=>{menu.close();$('paste').click()}
$('safariSetup').onclick=()=>saveSearch()
$('navitime').onpointerdown=()=>saveSearch(true)
$('navitime').onclick=()=>{
 if($('searchWhen').value==='nowArrival')launchButtons(true)
 clearNavitimeReturn()
 opened=true
 saveSearch()
 const link=$('navitime')
 if(link.dataset?.navitimeChoices==='ready'){
  try{
   const state=get('nagoya-last')
   if(!state||detail)throw Error()
   sessionStorage.setItem(queryKey,JSON.stringify({url:link.href,state,until:Date.now()+30*60*1000}))
  }catch{link.dataset.navitimeChoices='off'}
 }
 menu.close()
 if(nodes[0].station&&nodes.at(-1).station)rememberStart()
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
function timeline(box,type,text){
 const row=el('div',null,'step '+type)
 row.append(icon(type),el('span',text))
 box.append(row)
 return row
}
function cueRow(box,cue){
 const row=el('div',null,'step turn')
 box.append(row)
 const label=el('span')
 for(const part of cue.text.split(/(「[^」]+」)/u)){
  if(!part)continue
  const shop=part.startsWith('「')&&cue.shops.some(name=>name.startsWith(part.slice(1,-1)))
  label.append(el(shop?'strong':'span',part))
 }
 row.replaceChildren(turnIcon(cue.turn==='straight'?'STRAIGHT':'TURN_'+cue.turn.toUpperCase()),label)
}
function exitSign(row,x,step){
 const e=x.way?.exit,number=e?.ref||x.number
 const name=number||x.label
 const caption=e?e.mall+'の出口'+(x.way.side||'')+(e.toward?'・'+e.toward+'方面':''):
  step?.includes('乗りかえ')?'乗りかえ':number?'駅の出口':x.origin?.approximate?'駅前の目印':step?'外へ出る':''
 const sign=el('span',null,'exitSign')
 if(name.length>4)sign.setAttribute('data-long','true')
 sign.setAttribute('aria-hidden','true')
 sign.append(el('strong',name),el('span',caption))
 const spoken=(e?number+'番出口':number?exitLabel(number):name)+' '+caption
 if(step)row.replaceChildren(icon('exit'),sign,el('span',
  e?step.replace(number+'出口',number+'番出口'):step==='乗りかえ'?spoken:step,'sr'))
 else{
  row.setAttribute('aria-label',spoken)
  row.append(sign)
 }
}
function showDiagram(box,way,lift){
 const plans=mallPlans(mall,way,lift)
 drawFloors(box,plans)
 if(plans.length&&!way.path.some(p=>p.area==='サカエチカ'))return
 const map=diagram(mall,way)
 if(!map)return
 const open=button(null,()=>{
  const dialog=$('largeMap')
  dialog.replaceChildren(button('閉じる',()=>dialog.close(),'close'),diagram(mall,way,true))
  dialog.showModal()
 },'mapPreview')
 open.append(map,el('small','案内図を拡大'))
 if(!plans.length)return box.append(open)
 const detail=el('details')
 detail.append(el('summary','お店の位置を確認'),open)
 box.append(detail)
}
function showIndoorStep(box,station,view){
 timeline(box,'walk',view.text)
 showIndoorPhoto(box,station,view)
}
function showIndoorPhoto(box,station,view){
 const photo=el('figure',null,'indoorView')
 const caption=el('figcaption')
 const link=el('a','写真を開く','walkPoint')
 link.href='https://www.google.com/maps/@?'+new URLSearchParams({api:1,map_action:'pano',pano:view.pano,heading:view.heading})
 link.target='_blank'
 link.rel='noopener noreferrer'
 caption.append(el('span',view.caption),link)
 photo.append(caption)
 box.append(photo)
 function addFrame(){
  const src=client.panorama(view)
  if(!src||photo.isConnected===false)return
  const frame=el('iframe')
  frame.title=station+'駅 '+view.caption
  frame.setAttribute('loading','lazy')
  frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin')
  frame.setAttribute('tabindex','-1')
  frame.src=src
  photo.replaceChildren(frame,caption)
 }
 if(client.enabled())addFrame()
 else client.ready.then(addFrame)
}
const sakaeS8Stairs={pano:'ErsoGEbfePq-pjz4jryGsw',heading:270,caption:'S8出口の階段を地上へ'}
const isMeitetsuNorthGate=(ride,gate)=>ride.op==='名鉄'&&ride.to.name==='名鉄名古屋'&&/^(北改札|北改札口)$/.test(gate)
const compass=['北','北東','東','南東','南','南西','西','北西']
function turnIcon(maneuver,relative){
 const svg=icon('walk'),p=svg.firstChild
 const turn=maneuver.endsWith('_RIGHT')||maneuver.endsWith('_LEFT')
 if(relative==null&&!turn&&!['STRAIGHT','NAME_CHANGE'].includes(maneuver))return svg
 let d='M12 21V3m-6 6 6-6 6 6'
 if(turn){
  d='M5 21V9h16m-6-6 6 6-6 6'
  if(maneuver.startsWith('UTURN'))d='M5 21V10a7 7 0 0 1 14 0v8m-5-5 5 5 4-5'
  else if(maneuver.includes('SLIGHT')||/^(FORK|RAMP|KEEP)/.test(maneuver))d='M6 21v-6L18 3M9 3h9v9'
  else if(maneuver.includes('SHARP'))d='M5 21V3l15 13m-9 0h9V7'
  if(maneuver.endsWith('_LEFT'))p.setAttribute('transform','translate(24 0) scale(-1 1)')
 }
 if(relative!=null)p.setAttribute('transform','rotate('+relative*45+' 12 12)')
 p.setAttribute('d',d)
 return svg
}
function walkAction(maneuver){
 const side=maneuver.endsWith('_LEFT')?'左':maneuver.endsWith('_RIGHT')?'右':''
 if(maneuver.startsWith('UTURN'))return side+'に折り返す'
 if(maneuver.startsWith('TURN_SLIGHT'))return '斜め'+side+'へ'
 if(maneuver.startsWith('FORK')||maneuver.startsWith('KEEP'))return side+'の道へ'
 if(maneuver.startsWith('TURN'))return side+'に曲がる'
 if(maneuver==='STRAIGHT'||maneuver==='NAME_CHANGE')return 'まっすぐ進む'
 return ''
}
function departureAction(origin,{start,maneuver,text}){
 const facing=compass.indexOf(origin.facing)
 if(facing<0||!start||distance(origin,start)>25||maneuver!=='DEPART')return
 const heading=compass.indexOf(text.match(/^([東西南北]{1,2})(?:方向)?に/)?.[1])
 if(heading<0)return
 const relative=(heading-facing+8)%8
 const action=['まっすぐ','右斜め前へ','右へ',null,null,null,'左へ','左斜め前へ'][relative]
 if(action)return {action,relative}
}
function walkPointLink(step,first){
 if(!step.start)return
 const point=p=>p.lat+','+p.lon
 const edge=(first||step.maneuver==='DEPART')&&step.end&&distance(step.start,step.end)>1
 const params=edge?{api:1,travelmode:'walking',origin:point(step.start),destination:point(step.end)}:{api:1,query:point(step.start)}
 const link=el('a','地図で確認','walkPoint')
 link.href='https://www.google.com/maps/'+(edge?'dir':'search')+'/?'+new URLSearchParams(params)
 link.target='_blank'
 link.rel='noopener noreferrer'
 return link
}
function streetArrow(arrow){
 const make=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
 const svg=make('svg')
 svg.setAttribute('aria-hidden','true')
 svg.setAttribute('class','streetArrow')
 svg.setAttribute('viewBox','0 0 300 244')
 for(const [kind,d] of [['outline',arrow.line],['head',arrow.head],['shaft',arrow.line]]){
  const path=make('path')
  path.setAttribute('class',kind)
  path.setAttribute('d',d)
  svg.append(path)
 }
 return svg
}
function walkPhoto(step,view,link){
 if(!view)return
 const url=client.panorama(view)
 if(!url)return
 function frameForPhoto(){
  const frame=el('iframe')
  frame.title=view.turn?walkAction(view.turn)+'・曲がる手前のストリートビュー':'徒歩ルート付近のストリートビュー'
  frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin')
  frame.src=url
  return frame
 }
 function scene(frame){
  if(!view.arrow)return frame
  const box=el('div',null,'turnScene')
  frame.setAttribute('tabindex','-1')
  box.append(frame,streetArrow(view.arrow))
  return box
 }
 const open=button('写真を拡大',()=>{
  const dialog=$('largeMap')
  const close=button('閉じる',()=>dialog.close(),'close')
  const point=walkPointLink(step,false)
  // 操作して向きが変わる間は矢印を外す。案内に戻すときは元の向きから読み直す。
  function display(guided){
   const frame=frameForPhoto()
   dialog.replaceChildren(close,el('p',view.caption),guided?scene(frame):frame)
   if(view.arrow)dialog.append(button(guided?'写真を動かす':'矢印に戻す',()=>display(!guided),'switchScene'))
   dialog.append(point)
  }
  display(!!view.arrow)
  dialog.addEventListener('close',()=>dialog.replaceChildren(),{once:true})
  dialog.showModal()
 },'walkPoint')
 const preview=el('figure',null,'walkPhotoPreview')
 const frame=frameForPhoto(),caption=el('figcaption')
 frame.setAttribute('loading','lazy')
 frame.setAttribute('tabindex','-1')
 caption.append(el('span',view.caption),link,open)
 preview.append(scene(frame),caption)
 return preview
}
const meters=m=>'約'+(m?Math.max(10,Math.round(m/10)*10):0)+'m'
const walkingErrors={
 network:'徒歩案内の通信が一時的に途切れました。',
 offline:'インターネットに接続すると徒歩案内を取得できます。',
 busy:'地図サービスが混み合っています。時間をおいてお試しください。',
 settings:'徒歩案内サービスに接続できません。地図サービスの設定をご確認ください。',
 range:'駅から目的地が離れているため、徒歩ルートは地図で確認できます。',
 unavailable:'この出発地点からの徒歩手順が見つかりませんでした。'
}
function arrival(box,info,from,target,via=false){
 const name=target.facility||target.name
 const preview=el('div'),holder=el('div'),mapLink=el('div')
 const heading=el('h3',via?from+'から'+name+'まで徒歩':from+'から目的地まで','transfer')
 box.append(heading)
 const startName=info.label||info.way?.exit?.ref||from
 if(info.origin&&!info.way?.direct&&!info.way?.center){
  const start=el('div',null,'walkStart')
  start.append(el('strong','徒歩の出発地点　'+startName))
  if(info.origin.approximate)start.append(el('small','地図は出入口に近い歩道や駅前からの目安です。'))
  if(info.estimated)start.append(el('small','出口の位置が未登録のため、地図は駅付近からの目安です。'))
  if(info.origin.cue)start.append(el('small',info.origin.cue))
  box.append(start)
 }
 box.append(preview,holder,mapLink)
 timeline(holder,'pin',(info.seconds!=null?'歩いて約'+Math.ceil(info.seconds/60)+'分　':'')+name)
 if(info.way?.direct||info.way?.center)return
 const walking={heading,preview,mapLink,pending:info.pending}
 if(!info.origin||info.pending||target.facility||!client.enabled()||!(showing||pasted))return walking
 const status=el('p','徒歩の道順を取得中…','walkStatus')
 status.setAttribute('role','status')
 const retry=button('徒歩の道順を再取得',()=>loadSteps(),'walkRetry')
 retry.hidden=true
 holder.append(status,retry)
 // 各描画の専用領域だけを更新する。選び直すと以前の領域は画面から外れる。
 async function loadSteps(){
  status.textContent='徒歩の道順を取得中…'
  retry.hidden=true
  const {route,error}=await client.directions(info.origin,target)
  if(holder.isConnected===false)return
  if(!route){
   status.textContent=walkingErrors[error]||walkingErrors.unavailable
   retry.hidden=!['network','offline','busy','unavailable'].includes(error)
   if(walking.overview)walking.overview.open=true
   return
  }
  holder.replaceChildren()
  walking.minutes=route.minutes
  const sections=walkingSections(route.steps,info.origin)
  const path=walkingDiagram(route.steps,sections,startName,name)
  if(path){
   const overview=el('figure',null,'walkRoute')
   const caption=el('figcaption')
   caption.append(el('span','① 出発　'+startName),el('span','⚑ 到着　'+name))
   overview.append(path,caption)
   if(walking.mapAvailable){
    const numbered=el('details',null,'walkNumbered')
    numbered.append(el('summary','番号付きの道順を表示'),overview)
    holder.append(numbered)
   }else holder.append(overview)
  }
  const photos=walkingPhotos(sections)
  const rows=sections.map((step,i)=>{
   const {text,maneuver}=step
   const row=el('div',null,'step turn'),visual=el('span',null,'turnVisual')
   const description=el('div',null,'turnDetail')
   const view=photos[i]
   const direction=i===0&&!view?.pano&&departureAction(info.origin,step)
   const junction=text.match(/^([^（(]+)[（(]交差点[）)]/)?.[1]
   const action=step.action||(i?(maneuver==='DEPART'?'この地点から次の道へ':walkAction(maneuver)):
    direction?direction.action:startName+'から歩き始める')
   visual.append(el('span',String(i+1)),turnIcon(step.icon||(i?maneuver:'DEPART'),step.icon?undefined:direction?.relative))
   if(junction)description.append(el('small',junction+'交差点'))
   else if(direction&&!step.action)description.append(el('small',startName+'を背にして'))
   description.append(el('strong',action||text||'道なりに進む'))
   if(step.m)description.append(el('span',meters(step.m)+(i===sections.length-1?'で到着':'進む'),'turnFrom'))
   if(action&&action!==text&&/(?:線|通り|道路|国道|県道|橋|交差点|入口|広場|側道)/.test(text)){
    const road=text.split('\n')[0].replace(/^[^（(]+[（(]交差点[）)]\s*を?/,'').replace(/^(?:[左右]折して|(?:斜め)?[左右]方向に曲がり|[左右]に曲がって)\s*/,'')
    if(road&&road!==action)description.append(el('small',road))
   }
   const side=text.match(/目的地は(?:前方)?([左右])側/)
   if(side&&i===sections.length-1&&!description.textContent.includes(side[0]))description.append(el('small','目的地は'+side[1]+'側'))
   const link=walkPointLink(step,i===0)
   const photo=walkPhoto(step,view,link)
   if(link&&!photo){
    const actions=el('div',null,'walkLook')
    actions.append(link)
    description.append(actions)
   }
   row.append(visual,description)
   if(photo)row.append(photo)
   return row
  })
  const cards=el('div',null,'walkCards')
  cards.append(...rows)
  holder.append(cards)
  const pin=timeline(holder,'pin',name)
  pin.append(el('small','歩いて約'+route.minutes+'分・'+meters(route.m)))
  holder.append(el('small','Google Maps','credit'))
  for(const warning of route.warnings)holder.append(el('small',warning,'credit'))
 }
 loadSteps()
 return walking
}
function train(board){
 const diagram=el('div',null,'train')
 diagram.setAttribute('aria-hidden','true')
 diagram.append(el('small','前'))
 if(!board.door){
  const band=el('div',null,'body')
  band.append(el('i',null,trainBand(board.text)))
  diagram.append(band)
 }
 for(let n=1;n<=(board.doorsPerTrain||0);n+=board.doorsPerCar){
  const index=Math.ceil(n/board.doorsPerCar)
  const car=el('div',String(index),index===board.car?'coach selected':'coach')
  const doors=el('div')
  for(let j=0;j<board.doorsPerCar;j++)doors.append(el('i',null,n+j===board.door?'active':''))
  car.append(doors)
  diagram.append(car)
 }
 diagram.append(el('small','後ろ'))
 return diagram
}
function exitGuide(info,ride,by,target){
 const requested=target.mallExit&&info.exits?.find(x=>x.mallExit===target.mallExit)
 const candidates=requested?[requested]:(info.candidates||[]).filter(x=>distance(x.origin,target)<=2000)
 const id=JSON.stringify([ride.op,ride.to.name,ride.to.code,target.placeId,target.lat,target.lon,
  candidates.map(x=>[x.label,x.origin.lat,x.origin.lon])])
 if(walk?.id!==id)walk={id,manual:walk?.restored}
 const state=walk
 if(!info.candidates?.length)return info
 const manual=info.exits.find(x=>x.label===state.manual)
 if(!manual&&by==='walking'&&!target.facility&&candidates.length>1&&!state.started&&client.enabled()&&(showing||pasted)){
  state.started=true
  state.pending=true
  client.compare(candidates.map(x=>x.origin),target).then(comparison=>{
   state.pending=false
   state.comparison=comparison
   if(walk===state)render()
  })
 }
 const chosen=manual||candidates[state.comparison?.index]||info.candidates[0]
 const seconds=state.comparison?.seconds[candidates.indexOf(chosen)]
 return {...info,...info.select(chosen),seconds,pending:state.pending&&!manual}
}
function routeMap(box,bar,origin,title,by,walking,destination){
 const state=bar?walk:{}
 const params=new URLSearchParams({api:1,travelmode:by,origin:Number.isFinite(origin.lat)?origin.lat+','+origin.lon:title,
  destination:destination.facility||(Number.isFinite(destination.lat)?destination.lat+','+destination.lon:destination.name)})
 if(destination.placeId)params.set('destination_place_id',destination.placeId)
 const directions='https://www.google.com/maps/dir/?'+params
 const mapsLink=text=>{
  const link=el('a',text)
  link.href=directions
  link.rel='noopener noreferrer'
  link.target='_blank'
  return link
 }
 const url=by==='walking'&&!destination.facility&&client.embed(origin,destination)
 const fallback=by==='walking'&&walking&&mapsLink('Google マップで徒歩ルートを開く')
 if(fallback)fallback.className='walkingMapLink'
 if(!url){
  if(fallback)walking.mapLink.append(fallback)
  const link=activeSlot?button(by==='walking'?'歩く道':'地図を開く',
   ()=>window.open(directions,'_blank','noopener,noreferrer'),by==='walking'?'':'primary'):mapsLink('歩く道')
  bar?.append(link)
  return
 }
 if(walking)walking.mapAvailable=true
 function show(){
  const frame=el('iframe')
  frame.title=title+'から'+destination.name+'までの徒歩経路'
  frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin')
  frame.setAttribute('loading','lazy')
  frame.src=url
  holder.replaceChildren(frame)
 }
 const holder=el('div',null,'walkingMap')
 if(state.map??(walking&&!walking.pending))show()
 const overview=walking&&el('details',null,'walkOverview')
 if(overview){
  overview.open=state.map??!walking.pending
  overview.ontoggle=()=>{
   if(!walking.pending)state.map=overview.open
   if(overview.open&&!holder.firstChild)show()
  }
  overview.append(el('summary','Google マップの徒歩ルート'),holder)
  if(fallback)overview.append(fallback)
  walking.overview=overview
 }
 const open=button('歩く道',()=>{
  state.map=true
  if(!holder.firstChild)show()
  if(overview)overview.open=true
  holder.scrollIntoView({block:'center'})
 })
 open.setAttribute('aria-label','歩く道を地図で見る')
 bar?.append(open)
 if(overview)walking.preview.append(overview)
 else box.append(holder)
}
const platformName=value=>value?.replace(/\s*番.*$/,'番のりば')
function ridePlatform(ride,node){
 if(node.platform)return platformName(node.platform)
 if(ride.ring&&ride.from.name==='金山')return (ride.dir==='up'?4:1)+'番のりば'
}
function rideDirection(ride,node){
 if(node.bound)return node.bound
 if(ride.ring&&ride.from.name==='金山')return ride.dir==='up'?'右回り（栄・大曽根方面）':'左回り（新瑞橋方面）'
 if(ride.ring)return (ride.dir==='up'?'右回り':'左回り')+'（'+ride.to.name+'方面）'
 return ride.label.split('（').at(-1).replace('）','')
}
function nextBoarding(ride,node){
 const platform=ridePlatform(ride,node)
 const train=[node.time&&node.time+'発',node.service,ride.line,rideDirection(ride,node)].filter(Boolean).join(' ')
 return (platform?platform+'から、':'')+train+'に乗る'
}
const floorPair=p=>p.start+(p.area&&!p.route?' ・ ':' → ')+p.end
function showFloor(p){
 const dialog=$('largeMap')
 const viewport=el('div',null,'floorPan')
 const map=floorMap(p,assetBase)
 viewport.append(map)
 let zoom=1
 const resize=by=>{
  zoom=Math.min(3,Math.max(1,zoom+by))
  map.setAttribute('data-zoom',zoom)
  less.disabled=zoom===1
  more.disabled=zoom===3
 }
 const controls=el('div',null,'floorZoom')
 const less=button('縮小',()=>resize(-1)),more=button('拡大',()=>resize(1))
 controls.append(less,more)
 resize(0)
 dialog.replaceChildren(button('閉じる',()=>dialog.close(),'close'),
  el('strong',p.floor+(p.schematic?'・模式図':'')+'　'+floorPair(p),'floorCaption'),viewport,el('span',[p.caution,p.title,p.hint].filter(Boolean).join(' '),'floorCaption floorDetail'),controls)
 dialog.showModal()
}
function drawFloors(box,maps){
 if(!maps.length)return
 const stack=el('div',null,'floorStack')
 for(const [i,p] of maps.entries()){
  if(p.caution)stack.append(el('p',p.caution,'liftCaution'))
  if(p.alternative)stack.append(el('strong',p.alternative,'platformCase'))
  else if(i)stack.append(el('div',floorChange(maps[i-1],p),'floorLink'))
  if(p.sequence&&!maps[i-1]?.sequence&&!p.alternative)stack.append(el('small','構内の順路','sequenceLabel'))
  const preview=button(null,()=>showFloor(p),'concoursePreview')
  preview.setAttribute('aria-label',p.floor+' '+floorPair(p)+'の地図を拡大')
  const head=el('span',null,'floorHeader')
  head.append(el('strong',p.floor+(p.schematic?'・模式図':''),'floorBadge'),el('span',floorPair(p),'floorPair'),el('span','拡大','floorExpand'))
  preview.append(head,floorMap(p,assetBase))
  if(!p.sequence&&!p.order&&!p.locationOnly&&p.title!==p.link&&p.title!==floorPair(p))preview.append(el('strong',p.title,'floorCaption'))
  if(p.hint)preview.append(el('small',p.hint,'floorHint'))
  stack.append(preview)
 }
 box.append(stack)
}
function directions(box,route,ride,next,nextLeg,terminal,lift,busLeg){
 const stand=terminalStand(terminal,busLeg)
 const platform=next&&ridePlatform(next,nextLeg)
 const maps=transferPlans({...route,arrivalDir:ride.dir,nextDir:next?.dir,nextSymbol:next?.symbol,
  terminal:terminal?.name,stand,platform},lift)
 const heading=el('h3',terminal?'バス乗り場へ':ride.to.name+'で乗り換え','transfer')
 if(next){
  const badge=r=>{
   const mark=el('span',r.symbol?r.name:r.op+(r.op==='JR'?'':'線'),'badge')
   mark.setAttribute('data-line',r.symbol||r.op)
   return mark
  }
  const pair=el('span',null,'meta')
  pair.append(badge(ride),el('span','→'),badge(next))
  heading.append(pair)
 }
 box.append(heading)
 if(terminal)box.append(el('strong',terminal.name),el('small',terminal.place))
 const city=terminal?.name==='名古屋駅 市バスターミナル'
 const steps=[...(lift&&route.liftApproach||route.approach||[])]
 const gate=lift&&route.liftGate||route.gate
 if(lift&&!route.lift)box.append(el('p','この区間は通常経路です。エレベーターの位置は駅の案内板で確認してください。','liftCaution'))
 if(!maps.length)drawFloors(box,exitPlans(ride,{way:{gate}},lift,stationAreas,guide,railExits,next&&{...next,boardingPlatform:platform}))
 const notes=maps.length?el('details',null,'floorNotes'):box
 if(maps.length){
  if(steps.length)box.append(el('p',steps.join('。')))
  drawFloors(box,maps)
  notes.append(el('summary','文字で道順を確認'))
  box.append(notes)
 }
 if(gate&&!(route.station==='金山'&&route.to==='JR'))steps.push(gate+'を出る')
 if(city&&route.line==='H'&&!lift&&Number(stand)>=1&&Number(stand)<=6){
  steps.push('改札を出たら右へ。「KITTE名古屋」の地下連絡口に進み、階段かエスカレーターで1階へ')
 }else steps.push(...(lift&&route.lift||route.steps))
 if(city)steps.push(...maps.slice(-2).flatMap(p=>[p.title,p.hint].filter(Boolean)))
 if(route.enter&&!steps.some(s=>s.includes(route.enter))){
  const i=steps.findIndex(s=>s.includes('改札に入'))
  if(i<0)steps.push(route.enter+'に入る')
  else steps[i]=steps[i].replace('改札に入',route.enter+'に入')
 }
 if(stand){
  if(!city)steps.push(...maps.slice(-2).map(p=>p.title))
  const bus=[busLeg.bus?.code,busLeg.bus?.bound].filter(Boolean).join(' ')
  steps.push(stand+'番のりばで'+(bus?'「'+bus+'」を待つ':'待つ'))
 }else if(terminal)steps.push(...terminal.after)
 if(next)steps.push(nextBoarding(next,nextLeg))
 for(const [i,text] of steps.entries()){
  const row=el('div',null,'step')
  const label=text.replaceAll('ホームの前方','ホームの前方（電車の進む方向）')
   .replaceAll('ホームの後方','ホームの後方（進む方向と逆）')
  const marker=el('span',null,'transferMarker')
  const turn=label.match(/^(?:改札を出て)?([左右])(?:へ|に曲がる)/)?.[1]
  const equipment=label.includes('エレベーター')?'lift':/階段|エスカレーター/.test(label)?'stairs':undefined
  const symbol=turn?turnIcon('TURN_'+(turn==='右'?'RIGHT':'LEFT')):
   icon(equipment||(/改札.*(?:入る|出る)$/.test(label)?'gate':/のりばから/.test(label)?'stop':'walk'))
  symbol.setAttribute('aria-hidden','true')
  marker.append(el('strong',String.fromCodePoint(0x2460+i)),symbol)
  row.append(marker,el('span',label))
  notes.append(row)
 }
 if(route.gate===false)notes.append(el('small','改札は出ません'))
 box.append(el('small','駅の案内板も見てください','credit'))
}

function walkingEndpoint(node,near,bus=false){
 const local=p=>Number.isFinite(p?.lat)&&Number.isFinite(p.lon)&&
  (!Number.isFinite(near?.lat)||distance(p,near)<=2000)
 if((!bus||node.station?.bus)&&local(node.station))return node.station
 const name=node.busFrom||node.label||node.name||node.station?.name
 if(!name)return
 if(!bus){
  const place=groups.find(g=>g.landmark&&local(g)&&g.keys.includes(norm(name)))
  if(place)return place
 }
 const key=busKey(name)
 const matches=stopsForTrip(node.boardingStop).filter(stop=>local(stop)&&busKey(stop.name)===key)
 if(matches.length===1)return matches[0]
}

function transferWalk(box,info,from,target){
 const preview=arrival(box,info,from,target,true)
 if(preview)routeMap(box,null,info.origin,info.label||from,'walking',preview,target)
}

function walkFloors(box,station,info,lift){
 if(info.way?.path?.length)return showDiagram(box,info.way,lift)
 if(station.gps||station.bus||info.estimated||!info.origin)return
 const gate=info.way?.gate
 for(const id of station.ids||[]){
  const to=data.stops[id],floor=guide.indoor?.[to.code]?.gates?.[gate]
  if(!floor)continue
  const stepFree=lift&&!!(info.origin.liftApproach||info.origin.elevator)
  const plans=(!stepFree||to.code==='S01')&&subwayHalls({to},info,floor,stepFree)
  if(plans?.length)return drawFloors(box,plans)
 }
 const area=areaPlan({op:info.op,symbol:!info.op&&station.ids?.length,to:station},info,stationAreas,guide,railExits,null,lift)
 if(area)drawFloors(box,[area])
}
function render(focus=false){
 const result=$('result')
 result.replaceChildren()
 $('jumpWalk').onclick=null
 $('shareRoute').onclick=null
 const onFoot=!!nodes[0].onFoot
 const rides=onFoot?[]:nodes.slice(0,-1).map((_,i)=>selected(i))
 if(rides.some((ride,i)=>!ride&&!nodes[i].raw)){
  showing=false
  layout()
  saveSearch()
  if(focus){
   $('manual').open=true
   if(!menu.open)menu.showModal()
   if(!$('status').textContent)$('status').textContent='駅と路線を候補から選んでください。'
   $('manualHelp').textContent=$('status').textContent
   $('manualHelp').scrollIntoView({block:'center'})
  }
  return
 }
 if(focus){
  menu.close()
  showing=true
  $('manualHelp').textContent=''
  $('manualPaste').hidden=true
 }
 if((activeSlot||onFoot)&&!destination&&detail){layout();return}
 const lift=$('lift').checked,last=nodes.at(-1)
 const stamp=sharedView?.stamp||japanNow()
 const time=arrivalMinutes(last.arrival||last.time||stamp.time)
 const tripDate=searchOptions().date||stamp.date
 // 一つ前の乗車と最後の徒歩だけを結ぶ。連続する徒歩は各経由地を残す。
 const hasWalk=isWalkingLeg(nodes.at(-2))
 const walkFrom=rides.length-Number(hasWalk)
 const points=[]
 for(const [i,n] of nodes.entries()){
  if(isWalkingLeg(nodes[i-1]))points[i]=walkingEndpoint(n,points[i-1],!!n.busFrom)
  else if(isWalkingLeg(n))points[i]=rides[i-1]?.to||walkingEndpoint(n,nodes[i+1].station,!!nodes[i-1]?.busFrom)
 }
 const endpoint=hasWalk&&points.at(-1)
 const atDestination=!hasWalk&&!activeSlot&&last.station&&!destination?.facility&&
  (destination?.stationKeys||destination?.bus)&&(stationId(last.station)===stationId(destination)||
   last.local&&last.station.bus&&destination.bus&&busKey(last.station.name)===busKey(destination.name)&&distance(last.station,destination)<550)
 const goal=onFoot?destination:atDestination?undefined:destination||endpoint
 const tail=hasWalk&&!!goal
 const sharedMode=Object.keys(modes).find(k=>modes[k]===sharedView?.onward)
 const by=onFoot||tail?'walking':sharedMode||registeredStop(last.station)?.by||'walking'
 const onwardText=by==='transit'?'ここからバス。のりばは駅の案内板で確認':'ここから'+modes[by]
 let final,exitRow,skipWalk,walkingPreview,chosenExit
 if(onFoot&&goal){
  const station=nodes[0].station,box=el('section',null,'ride onlyWalk')
  const name=station.name+(station.gps?'':station.bus?'（バス停）':'駅')
  const now=stamp
  const samePlace=!goal.facility&&(goal.stationKeys||goal.bus)&&!!goal.bus===!!station.bus&&stationId(station)===stationId(goal)
  const start=samePlace?{way:{direct:true}}:walkOrigin(data,guide,railExits,graph,station,goal,lift,arrivalMinutes(now.time),now.date)
  final=exitGuide(start,{op:'徒歩',to:station},'walking',goal)
  result.append(box)
  if(!station.gps){
   box.append(el('strong',name+(samePlace?'が目的地です':'から歩く'),'footTitle'))
   const gps=button('現在地から歩く',()=>gpsWalk(gps),'changeOrigin')
   box.append(gps)
  }
  if(final.origin?.from?.length)box.append(el('small','線路の両側で出入口が異なります。今いる側に合わせて「変更」で選んでください。'))
  walkFloors(box,station,final,lift)
  for(const [i,step] of (final.way?.steps||[]).entries()){
   const cue=final.way.turns?.[i]
   if(cue){cueRow(box,cue);continue}
   const type=step.includes('から外へ')?'exit':step.endsWith('を出る')?'gate':'walk'
   exitRow=timeline(box,type,step)
   if(type==='exit')exitSign(exitRow,final,step)
  }
  if(!exitRow&&final.exits?.length)exitRow=timeline(box,'exit',final.label)
  if(goal.exitNumber&&goal.exitStation===station.name&&goal.exitNumber===final.number||goal.mallExit&&goal.mallExit===final.mallExit){
   final.way={...final.way,direct:true}
  }
  walkingPreview=arrival(box,final,name,goal)
 }
 for(const [i,r] of rides.entries()){
  if(tail&&walkFrom>0&&i>=walkFrom&&(rides[walkFrom-1]||nodes[walkFrom-1].busFrom))break
  if(i===skipWalk)continue
  const box=el('section',null,'ride')
  result.append(box)
  const leg=nodes[i]
  if(leg.busFrom){
   const stop=nodes[i+1]
   const {code,bound,service,boarding}=leg.bus||{}
   const title=[code,leg.time&&leg.time+'発',bound].filter(Boolean).join(' ')
   box.append(el('small',leg.busFrom+'で乗る'))
   if(title)box.append(el('strong',title))
   const stand=terminalStand(leg.terminal,leg)
   const detail=[service,stand?stand+'番のりば':leg.platform].filter(Boolean).join('・')
   if(detail)box.append(el('small',detail))
   if(leg.bus?.reference)box.append(el('small',busReference(leg.bus.reference)))
   if(boarding)box.append(el('small',boarding))
   timeline(box,'stop',[alightTime(stop),(stop.station?.name||stop.name)+'で降りる'].filter(Boolean).join(' '))
   if(stop.station?.placeId)box.append(el('small','Google Maps','credit'))
   if((stop===last||tail&&i===walkFrom-1)&&goal){
    const alight=walkingEndpoint(stop,goal,true)
    final={origin:alight}
    walkingPreview=arrival(box,final,alight?.name||stop.name,goal)
   }
   if(stop.busFrom)timeline(box,'walk','次はバス停「'+stop.busFrom+'」'+(stop.platform||'')+'へ')
   else if(rides[i+1])timeline(box,'walk',nextBoarding(rides[i+1],stop))
   continue
  }
  if(!r){
   const stop=nodes[i+1]
   const from=leg.station?.name||leg.name,to=stop.station?.name||stop.name
   if(tail&&i===walkFrom){
    const origin=points[i]||walkingEndpoint(leg,goal,!!nodes[i-1]?.busFrom)
    if(origin){
     final={origin}
     walkingPreview=arrival(box,final,origin.name,goal)
     break
    }
   }
   if(isWalkingLeg(leg)&&from&&to){
    const target=points[i+1],origin=points[i]||walkingEndpoint(leg,target,!!nodes[i-1]?.busFrom)
    if(origin&&target)transferWalk(box,{origin},from,target)
    else{
     box.append(el('h3','徒歩で移動','transfer'))
     timeline(box,'walk',from+'から'+to+'へ歩く')
     const link=el('a','地図で場所を確認','walkingMapLink')
     link.href='https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,travelmode:'walking',
      origin:origin?origin.lat+','+origin.lon:from,destination:target?target.lat+','+target.lon:to})
     link.target='_blank'
     link.rel='noopener noreferrer'
     box.append(link)
    }
    if(stop.busFrom)timeline(box,'walk','バス停「'+stop.busFrom+'」'+(stop.platform||'')+'で待つ')
    else if(rides[i+1])timeline(box,'walk',nextBoarding(rides[i+1],stop))
   }else box.append(el('p',leg.raw,'raw'))
   continue
  }
  const end=tail?i===walkFrom-1:i===rides.length-1
  const stop=nodes[i+1]
  const walking=isWalkingLeg(stop)
  const nextIndex=walking?i+2:i+1
  const following=rides[nextIndex],nextLeg=nodes[nextIndex]
  const bus=end&&by==='transit'&&terminals.find(t=>terminalWay(t,r))
  const terminal=bus||(end&&by==='walking'&&goal?.ways?goal:stop.terminal||(walking&&nodes[i+2]?.terminal))
  const route=terminal?terminalWay(terminal,r):following&&transfers.find(t=>matchesTransfer(t,r,following))
  // 別の駅まで歩く場合、乗り換え先の電車を降車駅の構内で案内しない。
  const guideNext=!walking||route?following:undefined
  const busLeg=walking?nodes[i+2]:stop
  const toBus=busLeg?.busFrom
  const stopPoint=toBus&&!route&&walkingEndpoint(busLeg,r.to,true)
  const nearby=stopPoint&&(walking||distance(r.to,stopPoint)<=500)&&stopPoint
  const via=walking&&!end&&!route&&!toBus&&points[i+2]
  if((route||nearby||via)&&walking)skipWalk=i+1
  const target=end?(by!=='walking'&&goal?{lat:goal.lat,lon:goal.lon}:goal):toBus&&!route?nearby:via||terminal||null
  const at=end||toBus||via?arrivalMinutes(stop.arrival||stop.time||stamp.time):time
  const exact=end&&by==='walking'&&r.symbol&&goal?.exitStation===r.to.name&&goal?.exitNumber
  const number=exact||((!end||!goal||tail)&&stop.exit)
  const exit=r.symbol&&number&&guide.exits[r.to.name]?.[number]
  const closed=exit&&!isOpen(exit,at,undefined,tripDate)
  // 指定出口が閉鎖中でも駅の中心に戻さず、営業中の出入口を案内する。
  const exitTarget=closed?target||exit:exact&&exit?null:target
  let info=r.symbol?subwayGuide(guide,graph,r,guideNext,exitTarget,at,lift,route,tripDate):
   railGuide(data.positions,railExits,r,lift,guideNext,target,graph,at,lift&&route?.liftGate||route?.board||route?.gate,tripDate)
  if(end&&route)final={way:{direct:true}}
  else if(end&&goal&&(!exact||closed||!exit)){
   final=exitGuide(info,r,by,goal)
   info=final
  }
  const platform=r.symbol&&guide.platforms[r.to.code]
  const gate=number&&exitGate(platform,r.dir,number,lift)?.name
  if((end||via||nearby)&&(exit||gate)&&!closed){
   info={number,origin:exit,label:exitLabel(number),
    board:boarding(platform,r.dir,{gateName:gate,exit:number,elevator:lift,target:goal||exit,exits:guide.exits[r.to.name]}),
    way:subwayExitWay(gate,exit,number,lift)}
   if(end)final=info
  }
  if(target&&!route&&!guideNext&&(!end||by==='walking')){
   info=walkingStart(info,r.to)
   if(end)final=info
  }
  // 駅だけ指定した場合も、実在する出口を選んでホームからの経路を確認できる。
  let exitChoices,mallChoices,previewExit
  if(end&&!goal&&!number&&!route&&!guideNext&&Number.isFinite(r.to.lat)){
   const station=r.symbol?subwayGuide(guide,graph,r,null,r.to,at,lift,null,tripDate):
    railGuide(data.positions,railExits,r,lift,null,r.to,graph,at,null,tripDate)
   exitChoices=station.exits?.filter(x=>!x.way?.path)
   mallChoices=station.exits?station.exits.filter(x=>x.mallExit&&x.way?.path?.length):[]
   if((exitChoices?.length||mallChoices?.length)&&station.select){
    const options=exitChoices.concat(mallChoices)
    const selectedExit=options.find(x=>x.label===stop.indoorExit)
    chosenExit=selectedExit?.label
    const choice=selectedExit||options[0]
    if(options.length===1||selectedExit||info.way?.gate===choice.way?.gate&&info.board)info=station.select(choice)
    else previewExit=station.select(choice)
   }
  }
  const b=info.board
  const onward=guideNext&&(guideNext.symbol||guideNext.op==='JR'||r.op===guideNext.op&&guideNext.line?guideNext.line:guideNext.op+'線')
  const n=nodes[i]
  const meta=el('div',null,'meta')
  const line=el('span',(r.symbol?'':r.op+' ')+r.line,'badge')
  line.setAttribute('data-line',r.symbol||r.op)
  const departurePlatform=ridePlatform(r,n)
  const platformLabel=departurePlatform&&el('strong',departurePlatform)
  meta.append(line,el('span',[n.service,rideDirection(r,n)].filter(Boolean).join(' ')))
  if(platformLabel)meta.append(platformLabel)
  box.append(meta,el('small',r.from.name+'駅で乗る'))
  if(n.time)box.append(el('small',n.time+'発'))
  else if(n.local&&r.op==='地下鉄'&&!isWalkingLeg(nodes[0])&&!isWalkingLeg(nodes.at(-2))){
   const dep=el('span',null,'localDepartures')
   box.append(dep)
   departureLabel(r,searchOptions(),new Date(stamp.date+'T'+stamp.time+':00+09:00'),dep)
   if(i>0)box.append(el('small','検索時刻を基準に表示。乗り継ぎは未計算です。'))
  }
  if(lift)box.append(el('small','階段がにがて','tag'))
  if(r.op==='名鉄'&&['特急','快速特急'].includes(n.service))box.append(el('small','特別車は別料金です'))
  if(b?.door||b?.text){
   if(b.approximate||b.text?.startsWith('おおよそ・'))box.append(el('small','おおよそ','tag'))
   box.append(el('h2',b.text?.replace(/^おおよそ・/,'')||'前から'+b.car+'両目','big'))
   if(b.door)box.append(el('strong',b.door+'番ドアあたり'))
   box.append(train(b))
   if(route){
    const reason=transferReason(b,route,guideNext,lift)
    if(reason)box.append(el('small',reason))
   }
   else if(onward&&!b.approximate)box.append(el('small',onward+'への乗り換えに近い'))
   if(b.liftNote&&(!route||route.lift))box.append(el('p',b.liftNote))
  }else if(info.needsGoal&&!toBus)box.append(el('strong','乗る位置'),el('p','行き先を選ぶと決まります'))
  else if(!toBus&&r.symbol&&(info.way?.gate||info.label)){
   const toward=info.way?.gate||info.label
   box.append(el('strong',r.to.name+'駅で「'+toward+'」へ'),el('small','この経路は乗車位置を確認できていません'))
  }else if(!toBus&&!info.estimated&&(r.op==='名鉄'||r.op==='JR')&&(info.label||info.way?.gate||previewExit||guideNext)){
   const toward=guideNext?onward+'へ乗り換え':info.way?.gate||info.label||previewExit.label
   box.append(el('strong',r.to.name+'駅　'+toward,'unknown'),el('small','この区間の乗車位置は未確認です'))
  }else if(!toBus){
   box.append(el('strong','改札の案内板にしたがってください','unknown'))
   if(!r.symbol)box.append(el('small','この駅は乗る位置の情報がまだありません'))
  }
  const stopRow=timeline(box,'stop',r.to.name+'で降りる')
  const arrived=alightTime(stop)
  const arrivalNote=[arrived&&arrived+'着',n.arrivalPlatform&&n.arrivalPlatform+'に到着',n.door&&n.door+'のドアが開きます'].filter(Boolean)
  if(arrivalNote.length)stopRow.children[1].append(el('small',arrivalNote.join(' ・ ')))
  const approachGate=lift&&route?.liftGate||route?.gate||info.way?.gate
  const north=isMeitetsuNorthGate(r,approachGate)
  // 両側にホームがあるため、ドア側から左右を決めず岐阜・犬山側の階段を示す。
  const approach=(end||terminal||toBus||via)&&!guideNext&&!b?.liftNote&&gateApproach(platform,r.dir,approachGate,
   north&&b?{...b,doorSide:undefined}:b,north?undefined:n.door)
  const arriving={...r,arrivalPlatform:n.arrivalPlatform,door:n.door}
  const connection=guideNext&&{...guideNext,boardingPlatform:ridePlatform(guideNext,nextLeg)}
  const floors=route?[]:exitPlans(arriving,previewExit||info,lift,stationAreas,guide,railExits,connection)
  const platformPlan=floors[0]?.area&&!north&&platformExit(r,info,platform,approach)
  if(platformPlan)floors.unshift(platformPlan)
  const mapped=platformPlan||floors[0]?.schematic||floors[0]?.order||floors[0]?.sequence||floors.length>1&&!floors[0].area&&!/改札/.test(floors[0].start)
  // 分岐や階段までの実際の動線を描く場合は、車両位置から推測した左右を重ねない。
  if(approach&&!floors[0]?.gatePlan){
   const row=timeline(box,'walk')
   const detail=north?'ホームの岐阜・犬山寄り。「北改札口」の表示がある階段を上がる':approach.detail
   row.children[1].append(el('strong',approach.title),el('small',detail))
   if(!mapped)row.children[1].append(gateDiagram(b,approach))
  }else if(b?.walk&&!floors[0]?.gatePlan)timeline(box,'walk',b.walk)
  if(route){
   directions(box,route,arriving,guideNext,nextLeg,terminal,lift,busLeg)
   if(end&&by!=='walking')timeline(box,'pin',onwardText)
   continue
  }
  if(onward)box.append(el('h3',r.to.name+'で乗り換え','transfer'))
  if(exitChoices&&exitChoices.length+mallChoices.length>1){
   const bar=el('div',null,'chips floorChoices')
   const selectExit=label=>{
    stop.indoorExit=label
    render()
    $('result').querySelector('.floorChoices:not([hidden]), .mallChoices')?.scrollIntoView({block:'center'})
   }
   for(const x of exitChoices){
    const item=button(x.label,()=>selectExit(x.label))
    item.setAttribute('aria-pressed',String(x.label===(previewExit||info).label))
    bar.append(item)
   }
   box.append(el('small','出口を選んで構内の経路を確認'),bar)
   bar.hidden=!exitChoices.length
   if(mallChoices?.length){
    const pick=el('select',null,'mallChoices')
    pick.setAttribute('aria-label','地下街の出口を選ぶ')
    pick.add(new Option('地下街の出口を選ぶ',''))
    for(const x of mallChoices.sort((a,b)=>a.label.localeCompare(b.label,'ja',{numeric:true})))
     pick.add(new Option(x.label,x.label))
    pick.value=info.mallExit?info.label:''
    pick.onchange=()=>selectExit(pick.value)
    box.append(pick)
   }
   if(previewExit)box.append(el('strong',previewExit.label+'へ行く場合の例'))
  }
  drawFloors(box,floors)
  const out=previewExit||info
  const onRail=r.op==='名鉄'||r.op==='JR'
  if(floors.length&&!floors.some(p=>p.area)&&!out.way?.path?.length&&
   (!guideNext&&onRail&&out.origin||!onRail&&floors.some(p=>p.sequence||p.orientation))){
   const area=areaPlan(r,out,stationAreas,guide,railExits,guideNext,lift)
   if(area&&onRail)drawFloors(box,[{...area,floor:'駅周辺'}])
   else if(area){
    const view=el('details',null,'floorNotes')
    view.append(el('summary','駅と出入口の位置を見る'))
    drawFloors(view,[area])
    box.append(view)
   }
  }
  if(!floors.length&&!info.way?.path?.length&&!stationAreas)
   box.append(el('small','位置図を読み込めません。通信を確認して開き直してください。'))
  const indoor=r.symbol&&indoorExitRoute(r.to.name,r.symbol,info.way,info.number,lift)
  const diagramAfter=Math.max(0,info.way?.steps?.findIndex(s=>s.endsWith('を出る'))??0)
  for(const [i,step] of (info.way?.steps||[]).entries()){
   const cue=info.way.turns?.[i]
   if(cue){
    cueRow(box,cue)
    continue
   }
   const type=step.includes('から外へ')||info.outside&&i===info.way.steps.length-1?'exit':step.endsWith('を出る')?'gate':'walk'
   if(type==='exit'&&indoor&&!indoor.afterGate)for(const view of indoor.steps)showIndoorStep(box,r.to.name,view)
   const row=timeline(box,type,step)
   if(type==='exit')exitSign(row,info,step)
   if(type==='exit'&&info.way.exit?.mall==='サカエチカ'&&info.way.exit.ref==='S8')showIndoorPhoto(box,r.to.name,sakaeS8Stairs)
   if(type==='gate'&&indoor?.afterGate)for(const view of indoor.steps)showIndoorStep(box,r.to.name,view)
   if(i===diagramAfter&&info.way.path?.length&&!info.way.start?.startsWith('伏見東'))showDiagram(box,info.way,lift)
   if(end)exitRow=row
  }
  if(via&&(info.origin||info.way?.direct||info.way?.center))transferWalk(box,info,r.to.name+'駅',via)
  if(nearby){
   const label=info.label
   const walkDistance=meters(distance(info.origin||r.to,nearby)*1.3)
   timeline(box,'walk',(label?label+(info.origin?.approximate?'から、':'を出て、'):'')+'バス停「'+nearby.name+'」'+(busLeg.platform||'')+'へ（'+walkDistance+'）')
   if(walking&&info.origin){
    if(distance(info.origin,nearby)>100)transferWalk(box,info,r.to.name+'駅',nearby)
    else{
     const preview=el('div')
     box.append(preview)
     routeMap(box,null,info.origin,info.label||r.to.name+'駅','walking',{preview,mapLink:preview},nearby)
    }
   }
   box.append(button('バス停まで → 地図',()=>maps.open(nearby)))
   if(nearby.placeId)box.append(el('small','Google Maps','credit'))
  }else if(toBus){
   timeline(box,'walk','バス停「'+toBus+'」'+(busLeg.platform||'')+'へ。バス乗り場は駅の案内板で確認')
  }
  const fushimi=r.to.name==='伏見'&&(target?.center==='伏見中'||target?.mallExit?.startsWith('出口伏見地下街'))
  if(end&&target?.mallExit&&!fushimi&&!info.way?.connection&&info.mallExit!==target.mallExit&&
   !info.exits?.some(x=>x.mallExit===target.mallExit)){
   box.append(el('p','指定した地下街の出口まで通れる経路を確認できません。表示中の出口から地上を歩きます。','warning'))
  }
  if(fushimi&&!info.way?.start?.startsWith('伏見東')&&!info.exits?.some(x=>x.way?.start?.startsWith('伏見東'))){
   box.append(el('p','伏見地下街の東改札口を通らない経路です。直結は月〜土曜の7:30〜23:00（日祝・休業日を除く）。開場状況をご確認ください。','warning'))
   const hours=el('a','伏見地下街の開場案内 ↗')
   hours.href='https://fushimi-chikagai.jp/'
   hours.rel='noreferrer'
   hours.target='_blank'
   const preview=el('details',null,'floorNotes')
   preview.append(el('summary','開場時の構内図を見る'))
   const previewWay={gate:'東改札口',start:'伏見東'+r.symbol,center:!!target.center,exit:mall.nodes[target.mallExit]}
   drawFloors(preview,exitPlans(r,{way:previewWay},lift,stationAreas,guide,railExits))
   box.append(hours,preview)
  }
  if(end&&!goal&&!route&&graph.has(r.to.name)){
   const links=groups.filter(g=>g.center&&graph.lookup({...r.to,operator:r.op},g,at,tripDate)?.center)
   if(links.length){
    const tunnels=el('div',null,'mallLinks')
    tunnels.append(el('strong','地下街へ'))
    for(const g of links)tunnels.append(button(g.name,()=>chooseGoal(g)))
    box.append(tunnels)
   }
  }
  if(info.pending)box.append(el('small','歩く時間を比べています…'))
  if(b?.exit)exitSign(timeline(box,'exit'),{number:b.exit},'乗りかえ')
  if(onward)timeline(box,'walk',onward+'の案内板に沿って進み、'+nextBoarding(guideNext,nextLeg))
  if(end&&by!=='walking')timeline(box,'pin',onwardText)
  else if(end&&goal?.mallExit&&goal.mallExit===info.mallExit)timeline(box,'pin',goal.name+'に到着')
  else if(end&&goal)walkingPreview=arrival(box,info,r.to.name+'駅',goal)
  if(closed)box.append(el('p',exitLabel(number)+'は閉まっている時間です。','warning'))
 }
 if(goal){
  const box=el('section'),way=final?.way
  const title=final?.label||goal.facility||goal.name
  if(goal.facility)box.append(el('small','この施設の位置は最寄りの'+goal.name+'駅を目安にしています。'))
  if(final?.closed&&!goal.exitNumber&&goal.center!=='伏見中'&&!goal.mallExit?.startsWith('出口伏見地下街'))box.append(el('p','近い出口や通路が閉まっている時間です。','warning'))
  if(final?.exits?.length>1){
   const more=el('details')
   const toggle=el('summary','変更')
   toggle.setAttribute('aria-label','ほかの出口に変更')
   more.append(toggle,el('small','ほかの出口'))
   for(const x of final.exits)if(x.label!==title){
    const choice=button(null,()=>{walk.manual=x.label;render()})
    exitSign(choice,x)
    more.append(choice)
   }
   const parent=exitRow||box
   parent.append(more)
  }
  const target=goal.facility?{name:goal.facility}:goal
  const change=button('地図アプリを変更',()=>maps.change(),'changeMap')
  change.hidden=by!=='walking'||!maps.hasChoice()
  const direct=way?.direct||way?.center||goal.mallExit&&goal.mallExit===final?.mallExit
  const bar=el('div',null,'dock maps')
  if(by==='walking')bar.append(button(walkingPreview&&(rides.at(-1)||final?.origin)?'徒歩ナビを開く':
   last.station?.bus?'バスを降りた → 地図':direct?'地図を開く':'出口を出た → 地図',()=>maps.open(target),'primary'))
  if((by!=='walking'||!direct)&&(rides.at(-1)||final?.origin)){
   const station=final?.origin||rides.at(-1)?.to||last.station
   walk??={}
   const from=final?.label||(station.name?station.name+(station.bus?'':'駅'):goal.name)
   routeMap(box,bar,final?.origin||station,from,by,walkingPreview,goal)
  }
  if(!onFoot&&walkingPreview?.heading&&by==='walking'){
   const {heading}=walkingPreview
   heading.tabIndex=-1
   $('jumpWalk').onclick=()=>{
    heading.focus({preventScroll:true})
    heading.scrollIntoView({block:'start'})
   }
  }
  box.append(change,bar)
  result.append(box)
 }
 if(sharedView?.missingGoal){
  const note=el('section','目的地の位置を取得できなかったため、降りるところまで表示しています。','ride')
  note.append(button('徒歩案内を再読み込み',()=>location.reload()))
  result.append(note)
 }
 // 出口の比較中に、仮の乗車位置・出口で送らない。文面は共有を開いた時点で固定する。
 $('shareRoute').disabled=!!final?.pending
 $('shareLabel').textContent=final?.pending?'出口を比較中…':'LINEで共有'
 $('shareRoute').onclick=()=>share({nodes,rides,goal,lift,stamp,conditions:searchOptions(),
  slot:personal.labels[activeSlot]||sharedView?.slot,onward:modes[by],
  exit:!final?.pending&&!final?.estimated&&!final?.way?.direct&&!final?.way?.center&&final?.exits?.length?final.label:chosenExit,
  minutes:walkingPreview?.minutes})
 layout()
 saveSearch()
 if(focus){
  rememberStart()
  result.focus()
  $('summary').scrollIntoView({block:'start'})
 }
}
function pasteError(message,manual=!$('manualPaste').hidden){
 showing=false
 opened=!manual
 $('status').textContent=message
 $('manualPaste').hidden=!manual
 $('source').value=''
 layout()
 if(manual)$('source').focus()
 $('status').scrollIntoView({block:'center'})
}
function savedRequest(){
 try{
  const q=JSON.parse(sessionStorage.getItem(queryKey))
  if(q?.state?.expires>Date.now()&&q.until>Date.now()&&q.url)return q
 }catch{}
}
function sameEndpoint(expected,node){
 if(!expected?.name||!node?.label)return false
 if(expected.bus){
  const name=busKey(node.label)
  return busKey(expected.name)===name||expected.name==='市役所'&&name==='名古屋城'&&Math.abs(expected.lat-35.18132)<.001
 }
 if(node.station&&stationId(expected)===stationId(node.station))return true
 if(node.candidates?.some(g=>stationId(g)===stationId(expected)))return true
 return !node.candidates?.length&&norm(expected.name)===norm(node.name||node.label)
}
// 時刻表の読み込み失敗時も鉄道の接続と構内図は使える。失敗は次回再試行する。
const timetables=new Map()
function timetable(name){
 if(!timetables.has(name))timetables.set(name,load(name+'-schedule').catch(()=>{
  timetables.delete(name)
  return null
 }))
 return timetables.get(name)
}
function departureLabel(ride,conditions,now,element){
 timetable('subway').then(table=>{
  const {times,error}=subwayDepartures(table,ride,conditions,now)
  const label=conditions.mode==='last'?'発の最終便':conditions.mode==='first'?'発の始発':'発'
  const value=times.length?times.join('　'):!table?'時刻表を読み込めませんでした':
   error==='none'?'この時間以降の直通便なし':error==='date'?'指定日の時刻は未対応':'到着指定の逆算は未対応'
  element.textContent=ride.from.name+label+'　'+value
 })
}
function busReference(times){
 return '参考　市バスの発車時刻 '+times.join('・')+'（鉄道との接続は未確認）'
}
function railLines(choice,rides,conditions,now,showTimes=true){
 for(const r of rides){
  const badge=el('span',r.ring?r.label:r.symbol?r.line:r.op+' '+r.line,'badge')
  badge.setAttribute('data-line',r.symbol||r.op)
  const row=el('span',null,'journeyLines')
  row.append(badge,el('span',r.from.name+' → '+r.to.name))
  choice.append(row)
  if(showTimes&&r.op==='地下鉄'){
   const line=el('span',null,'journeySchedule')
   choice.append(line)
   departureLabel(r,conditions,now,line)
  }
 }
}
function markEarliest(choice,row){
 choice.className+=' earliest'
 const badge=el('span',null,'arrivalBadge')
 badge.append(icon('fastest'),el('span','最速到着'))
 row.append(badge)
}
function busLine(choice,l,timed){
 const row=el('span',null,'busTime')
 row.append(el('strong',timed?l.departure:'乗車'),el('span',l.from.name+' '+cityBusPlatform(l)),
  el('small',l.line+'　'+l.headsign+'行'),el('strong',timed?l.arrival:'下車'),el('span',l.to.name))
 choice.append(row)
}
$('railOnly').onclick=()=>showLocalOptions(false)
async function showLocalOptions(fallback){
 const picker=$('routePicker')
 if(showing||picker.open)return
 const from=nodes[0].station,to=nodes.at(-1).station
 if(!from||!to)return
 clearNavitimeReturn()
 const token=localSearch={},conditions=searchOptions(),now=new Date()
 const routes=localRoutes(net,from,to,conditions)
 const nearbyRail=nearbyRailOptions(net,from,to,conditions)
 const select=journey=>button(null,()=>{
  if(token!==localSearch)return
  picker.close()
  cancelBus()
  walk=undefined
  opened=false
  pasted=true
  nodes=journeyNodes(net,from,to,journey)
  retryInTab=false
  $('status').textContent=journey.walkFrom||journey.walkTo?'徒歩と鉄道の経路です。発着時刻は未計算です。':journey.hub?'鉄道と市バスの接続時刻は未確認です。':
   journey.rides?'鉄道の乗り換え案内。発車時刻は駅ごとの目安です。':'名古屋市バスの時刻表で案内します。'
  draw(true)
 },'journeyChoice')
 const list=$('routeList')
 $('routeContext').textContent=from.name+' → '+to.name
 $('routeTitle').textContent='アプリ内の経路'
 $('routeInfo').hidden=false
 $('routeInfo').textContent=(fallback?'NAVITIMEから受信できず、アプリ内で検索しました。':'')+
  (routes.length?(['arrival','nowArrival'].includes(conditions.mode)?'鉄道は到着時刻を逆算できません。':
   routes.some(rr=>rr.some(r=>r.symbol))?'地下鉄は駅ごとの発車時刻です。乗り継ぎは未計算です。':'')+
   ((routes.some(rr=>rr.some(r=>!r.symbol)))?'名鉄・JR・近鉄は経路のみです。':''):nearbyRail.length?'近くの駅を使う経路です。発着時刻は含みません。':'市バスは直通・乗換1回に対応しています。')
 $('routeUpdate').hidden=!fallback||supportsRules(document.documentElement?.dataset)
 $('routeUpdate').textContent='スクリプトを更新'
 list.replaceChildren(...routes.map(rides=>{
  const choice=select({rides})
  choice.append(el('strong',rides.length>1?'乗換'+(rides.length-1)+'回　'+rides.slice(1).map(r=>r.from.name).join('・'):'乗換なし'))
  railLines(choice,rides,conditions,now)
  return choice
 }))
 for(const journey of nearbyRail){
  const {rides,walkFrom,walkTo}=journey
  const choice=select(journey)
  choice.append(el('strong','徒歩＋鉄道　'+(rides.length>1?rides.slice(1).map(r=>r.from.name).join('・')+'で乗換':'乗換なし')))
  function connection(text,a,b){
   const row=el('span',null,'journeyLines')
   row.append(el('span',text))
   if(a&&b)row.append(el('span','直線 約'+Math.max(10,Math.round(distance(a,b)/10)*10)+'m','walkRange'))
   choice.append(row)
  }
  if(walkFrom)connection(from.name+'バス停 → 徒歩で'+walkFrom.name+'駅へ',from,walkFrom)
  railLines(choice,rides,conditions,now,false)
  if(walkTo){
   const goal=destination&&!destination.bus?destination:to
   connection(walkTo.name+'駅 → 徒歩で'+(goal===to?to.name+'バス停':goal.facility||goal.name)+'へ',
    walkTo,goal===to?to:null)
  }
  list.append(choice)
 }
 $('reopenChoices').hidden=false
 $('reopenChoices').textContent='経路を選び直す'
 $('reopenChoices').onclick=()=>picker.showModal()
 const message=el('small','市バスの時刻を確認中…')
 list.append(message)
 picker.showModal()
 const data=conditions.off.includes('mtrplbus')?null:await timetable('bus')
 if(token!==localSearch)return
 const found=data?busOptions(net,data,from,to,conditions,now):
  {error:conditions.off.includes('mtrplbus')?'disabled':'fetch',routes:[],connections:[]}
 message.hidden=true
 if(found.routes.length){
  list.append(el('h3','市バス　時刻表','groupLabel'))
  const timed=found.routes.map(legs=>({legs,s:{departure:legs[0].departure,arrival:legs.at(-1).arrival}}))
  for(const {legs,earliest} of rankArrivals(timed,conditions)){
   const choice=select({legs})
   if(earliest)markEarliest(choice,choice)
   for(const [i,l] of legs.entries()){
    if(i)choice.append(el('small','ここで乗り換え'))
    busLine(choice,l,true)
   }
   list.append(choice)
  }
 }
 if(found.connections.length){
  list.append(el('h3','鉄道と市バス','groupLabel'),el('small','乗り継ぎ時刻は未計算です。'))
  for(const c of found.connections){
   const choice=select({...c,legs:[c.bus]})
   choice.append(el('strong',c.hub.name+'駅で乗り換え'))
   if(!c.first)railLines(choice,c.rides,conditions,now)
   busLine(choice,c.bus,false)
   if(c.first)choice.append(el('small',busReference(c.times)))
   if(c.first)railLines(choice,c.rides,conditions,now)
   list.append(choice)
  }
 }
 if(!routes.length&&!nearbyRail.length&&!found.routes.length&&!found.connections.length){
  message.hidden=false
  message.textContent=({date:'市バスの時刻表は'+data?.start+'〜'+data?.end+'に対応しています。',
   disabled:'検索条件で「路線バス」をオンにしてください。',fetch:'市バスの時刻表を読み込めませんでした。',
   stops:'この区間はアプリ内の時刻表で検索できません。',none:'指定の条件で市バスの便が見つかりませんでした。'})[found.error]
  list.append(button('条件を見直す',()=>picker.close(),'primary'))
  $('reopenChoices').hidden=true
 }
}
// 受信失敗でも同じ条件から案内を続ける。外部サイトへの再送はタップ時だけ。
function recoverSearch(){
 if(showing||$('routePicker').open||!$('manualPaste').hidden)return
 opened=false
 clearNavitimeReturn()
 showLocalOptions(true)
 retryInTab=true
 layout()
 $('hint').textContent='時刻表を受信できませんでした。Web版で再検索できます。'
 saveSearch()
}
function returnCandidates(){
 const data=document.documentElement?.dataset
 if(!data?.nagoyaCandidates||!ready)return
 const payload=data.nagoyaCandidates
 delete data.nagoyaCandidates
 const request=savedRequest()
 if(!request||pendingShare!==undefined||location.hash)return
 let batch
 try{batch=JSON.parse(payload)}catch{return}
 if(batch?.request!==request.url||!Array.isArray(batch.choices))return
 clearNavitimeReturn()
 const entries=[]
 const local={...net,busStops:stopsForTrip()}
 for(const item of batch.choices){
  if(!Array.isArray(item?.places)||typeof item?.text!=='string'||item.text.length>20000)continue
  const route=parseItinerary(item.text,local)
  // 発着時刻だけが同一の別経路、途中駅を読み落とした経路を混ぜない。
  if(!route.nodes||route.nodes.length<2||route.nodes.length!==item.places.length||
     !route.nodes.every((n,i)=>typeof item.places[i]==='string'&&n.label?.normalize('NFKC')===webStationLabel(item.places[i]).normalize('NFKC'))||
     !route.hasRide&&!route.nodes.slice(0,-1).every(isWalkingLeg)||
     !sameEndpoint(nodes[0].station,route.nodes[0])||!sameEndpoint(nodes.at(-1).station,route.nodes.at(-1)))continue
  const s=routeSummary(route)
  if(!s.departure||!s.arrival||!s.from||!s.to)continue
  const price=/^[\d,]+円$/.test(item.price)?item.price:''
  if(route.nodes.length>2&&isWalkingLeg(route.nodes.at(-2))){
   const walk=route.nodes.at(-2).station?.name
   if(walk)s.lines.push(walk+'から徒歩')
  }
  entries.push({item,s,price})
 }
 opened=false
 if(!entries.length){
  $('preferWeb').checked=false
  recoverSearch()
  return
 }
 const picker=$('routePicker')
 const first=entries[0].s
 const partial=entries.length<batch.choices.length
 $('routeContext').textContent=first.from+' → '+first.to
 $('routeTitle').textContent='経路を選ぶ'
 $('routeInfo').textContent=partial?'経路を確認できた候補のみ表示しています。':''
 $('routeInfo').hidden=!partial
 const ranked=rankArrivals(entries,request.state.conditions)
 $('routeList').replaceChildren(...ranked.map(({item,s,price,earliest})=>{
  const b=button(null,()=>{
   picker.close()
   // 案内開始時には再解析し、選択後の出口変更などが他の候補に混ざらないようにする。
   const route=parseItinerary(item.text,local)
   return guideRoute(route,true)
  },'journeyChoice')
  const time=el('span',null,'journeyTime')
  time.append(el('strong',s.departure),el('span','→'),el('strong',s.arrival),el('span',s.duration))
  const facts=el('span',null,'journeyFacts')
  if(earliest)markEarliest(b,facts)
  for(const value of [s.changes,price])if(value)facts.append(el('span',value))
  const via=s.via.length?s.via.join('・')+'で乗換':''
  b.append(time,facts)
  if(via)b.append(el('span',via,'journeyVia'))
  const legs=el('span',null,'journeyLines')
  for(const [j,line] of s.lines.entries()){
   if(j)legs.append(el('span','→'))
   const label=el('span',line)
   label.setAttribute('data-service',line.match(/名鉄|JR|名城線|東山線|桜通線|鶴舞線|バス|近鉄/)?.[0]||'')
   legs.append(label)
  }
  b.append(legs)
  return b
 }))
 $('reopenChoices').hidden=false
 $('reopenChoices').textContent='経路候補を見る（'+entries.length+'件）'
 $('reopenChoices').onclick=()=>{if(!picker.open)picker.showModal()}
 $('preferWeb').checked=false
 $('status').textContent=''
 layout()
 menu.close()
 if(!picker.open)picker.showModal()
 picker.scrollTop=0
}
async function parse(text,automatic=false){
 discardUndo()
 clearNavitimeReturn()
 if(!text?.trim())return pasteError('コピーされていません。検索結果をコピーしてください')
 if(/^https?:\/\/\S+$/i.test(text.trim()))
  return pasteError('リンクがコピーされています。NAVITIMEで経路の詳細を開き、出発時刻から到着駅までの文字をコピーしてください。')
 const parsed=parseItinerary(text,{...net,busStops:stopsForTrip()})
 if(parsed.missingRoute)return pasteError('経路の文字が入っていません。発の時刻から着の駅までを選んでコピーしてください')
 if(parsed.routes){
  $('routeContext').textContent=''
  $('routeUpdate').hidden=true
  $('routeInfo').hidden=true
  $('routeTitle').textContent='経路を選ぶ'
  menu.close()
  const picker=$('routePicker')
  const entries=parsed.routes.map(route=>({route,s:routeSummary(route)}))
  const {from,to}=entries[0].s
  const sameTrip=from&&to&&entries.every(({s})=>s.from===from&&s.to===to)
  if(sameTrip)$('routeContext').textContent=from+' → '+to
  const ranked=sameTrip?rankArrivals(entries,searchOptions()):entries
  $('routeList').replaceChildren(...ranked.map(({route,earliest})=>{
   const choice=button(null,()=>{
    picker.close()
    return guideRoute(route,automatic)
   },'journeyChoice')
   if(earliest)markEarliest(choice,choice)
   choice.append(el('span',route.label))
   return choice
  }))
  picker.showModal()
  picker.scrollTop=0
  return
 }
 return guideRoute(parsed,automatic)
}
function stopsForTrip(stop=nodes.at(-1).station){
 return stop?.bus&&stop.placeId?[stop,...busStops]:busStops
}
async function guideRoute(parsed,automatic){
 editingFrom=false
 const walkOnly=parsed.nodes.length>1&&parsed.nodes.slice(0,-1).every(isWalkingLeg)
 if(parsed.nodes.length<2||(!walkOnly&&!parsed.nodes.some(n=>n.candidates?.length||n.busFrom)&&!parsed.nodes.every(n=>n.kind)))
  return pasteError('乗換の文章ではありません。検索結果をコピーしてください')
 const unknown=parsed.nodes.find((n,i)=>n.name&&!n.candidates?.length&&!n.terminal&&!n.busFrom&&!parsed.nodes[i-1]?.busFrom&&!parsed.nodes[i-1]?.terminal)
 if(unknown&&!parsed.hasRide&&!walkOnly)
  return pasteError(unknown.name+'は対応していません。別の経路を貼り付けてください')
 if(detail){
  const request=detail
  await request.ready
  if(request.signal.aborted)return
 }
 walk=undefined
 const previous=nodes.at(-1).station
 cancelBus()
 pasted=true
 nodes=parsed.nodes
 if(previous?.bus&&previous.placeId)for(const leg of nodes){
  if(leg.busFrom&&busKey(leg.busFrom)===busKey(previous.name))leg.boardingStop=previous
 }
 const first=nodes[0],last=nodes.at(-1)
 if(nodes.at(-2).busFrom)last.station=busArrival(last.label||last.name,previous,destination,busStops)
 const station=last.station
 if(registeredStop(station))personal.lastUsed(activeSlot,station)
 const changed=!!(destination||activeSlot)&&previous&&station&&stationId(previous)!==stationId(station)
 const endpoint=(n,time)=>[n.station?.name||n.name,time].filter(Boolean).join(' ')
 const summary=endpoint(first,first.time)+' → '+endpoint(last,last.arrival||last.time)
 const legs=nodes.slice(0,-1)
 const valid=legs.every((n,i)=>selected(i)||n.raw)
 const report=message=>[message,summary,
  changed&&(station.bus?'降りる所':'降りる駅')+'を'+station.name+'に変えました',...parsed.errors].filter(Boolean).join('\n')
 $('status').textContent=report(valid?'✓ 読み取れました':'駅と路線を選んでください')
 $('source').value=''
 $('manualPaste').hidden=true
 menu.close()
 draw(true)
 if(automatic&&valid&&showing){
  const complete=!parsed.errors.length&&legs.every(n=>!n.raw||n.busFrom||isWalkingLeg(n))
  $('status').textContent=report(complete?'✓ 選んだ経路を反映しました':'一部の区間を読み取れませんでした')
 }
 if(showing&&!destination&&!activeSlot&&$('goal').value.trim()&&!$('suggestions').firstChild)searchGoal(false)
}
$('paste').onclick=async()=>{
 discardUndo()
 let value
 try{value=await navigator.clipboard.readText()}
 catch{return pasteError('貼り付けが許可されませんでした。下の欄を長押しして貼り付けてください',true)}
 return parse(value)
}
$('source').onpaste=e=>{
 const text=e.clipboardData?.getData('text/plain')
 if(text!==undefined){e.preventDefault();parse(text)}
}
$('read').onclick=()=>parse($('source').value)
$('add').onclick=()=>insert(nodes.length-1)
function resetTrip(){
 const wasShared=!!sharedView
 leaveLink()
 if(wasShared)$('lift').checked=get('nagoya-lift',0)===1
 editingFrom=false
 restoreOptions()
 clearNavitimeReturn()
 discardUndo()
 menu.close()
 showing=opened=registering=false
 pasted=false
 localStations=[]
 $('locationStatus').textContent=''
 $('manual').open=false
 $('manualHelp').textContent=''
 resetGoal()
 $('goal').value=$('source').value=$('status').textContent=''
 goalField.reset()
 $('manualPaste').hidden=true
 nodes=[{},{}]
 if(wasShared){
  drawInputs()
  drawButtons()
  drawOrder()
  $('result').replaceChildren()
  layout()
 }else{
  put('nagoya-last',null)
  draw()
 }
}
$('clear').onclick=resetTrip
$('restart').onclick=()=>{
 const hasTrip=destination||activeSlot||showing||nodes.some(n=>n.station)
 const saved=hasTrip&&!sharedView?get('nagoya-last'):null
 const draft=hasTrip||sharedView?'':$('goal').value
 resetTrip()
 if(saved?.expires>Date.now()||draft.trim()){
  previousTrip={saved,draft}
  $('undo').hidden=false
 }
 window.scrollTo(0,0)
}
$('undo').onclick=()=>{
 if(!previousTrip)return
 const {saved,draft}=previousTrip
 discardUndo()
 if(draft){
  $('goal').value=draft
  goalField.reset()
  searchGoal(false)
 }else if(saved.expires>Date.now()&&put('nagoya-last',saved))location.reload()
}
$('lift').checked=get('nagoya-lift',0)===1
$('lift').onchange=()=>{if(!sharedView)put('nagoya-lift',Number($('lift').checked));render()}
$('go').onclick=()=>render(true)
$('paste').disabled=false
$('status').textContent=''
saved()
drawGoalHistory()
let last=incoming||pendingQuery?null:(!pendingShare&&savedRequest()?.state)||get('nagoya-last')
if(last&&!(last.expires>Date.now())){
 put('nagoya-last',null)
 last=null
}
if(last){
 expireAt(last.expires)
 restoreOptions(last.conditions)
}
if(Array.isArray(last?.stations)&&last.stations.length>=2){
 nodes=last.stations.map(({id,local,indoorExit,bus,busFrom,busTo,walkTo,busOperator,terminal,walk,manual,busDetail,platform,time,arrival,
   kind,exit,track,arrivalTrack,door,service,bound})=>{
  const [lat,lon]=local&&bus&&id?id.split('/').slice(-2).map(Number):[]
  const bay=lat>=34&&lat<=36&&lon>=135&&lon<=138&&{name:bus,lat,lon,bus:true,operators:['名古屋市営']}
  const station=bus?busStops.find(g=>stationId(g)===id)||bay||{name:bus,bus:true}:net.stations.find(g=>stationId(g)===id)
  return {station,local,indoorExit,manual,busFrom,bus:busDetail||(busOperator&&{service:busOperator}),time,arrival,kind,exit,door,service,bound,
   platform:track?track+'番のりば':platform,arrivalPlatform:arrivalTrack&&arrivalTrack+'番ホーム',
   name:busFrom||busTo||walkTo,label:walkTo,terminal:terminals.find(t=>t.name===terminal),
   raw:walk?'徒歩':busFrom?'バス':undefined}
 })
 last.stations.forEach(({via},i)=>{
  if(!via)return
  const matches=options(i).filter(r=>stationPair(r).join()===via.join())
  if(matches.length===1)nodes[i].lineId=matches[0].id
 })
 if(last.walkOnly&&nodes[0].station)nodes[0].onFoot=true
 if(!recent.length&&nodes[0].station)recent=[stationId(nodes[0].station)]
 const key=last.destination?.slot
 const g=restore(key?personal.entry(key)?.place:last.destination)
 opened=last.opened??(!!nodes[0].station&&!!nodes.at(-1).station)
 showing=last.result??(nodes.length>2||last.stations.some(n=>n.via))
 pasted=last.pasted??showing
 const savedBus=last.stations.at(-1).googleBus
 const request=busRequest=new AbortController()
 const stop=savedBus&&await client.busDetails(savedBus,request.signal)
 if(!request.signal.aborted){
  busRequest=undefined
  if(stop)nodes.at(-1).station=stop
  else if(savedBus){
    nodes=[{station:nodes[0].station},{}]
   opened=showing=pasted=false
   $('status').textContent='「降りる所」を選び直してください。'
  }
  if(g&&key)travel(key,personal.labels[key],g,null,true)
  else if(g)chooseGoal(g,true)
  if(stop)extraStops=[stop]
  if(last.exitChoice&&!pendingShare)walk={restored:last.exitChoice}
 }
}

// 開いた端末の前回検索・自宅・職場には触れず、通常の案内描画に復元する。
async function openSharedRoute(hash){
 const state=links.decode(hash)
 if(!state){
  $('status').textContent='経路リンクが不完全か、現在のデータでは開けません。送り直してもらってください。'
  history.replaceState(history.state,'',location.href.split('#')[0])
  return
 }
 sharedView=state
 const request=openingLink=new AbortController()
 $('status').textContent='共有された経路を開いています…'
 const tasks=new Map()
 const locate=async g=>{
  if(!g?.placeId)return
  if(!tasks.has(g.placeId)){
   if(tasks.size>=16)throw new Error()
   tasks.set(g.placeId,client.details(g,request.signal))
  }
  const {place}=await tasks.get(g.placeId)
  if(!place||outside(place))throw new Error()
  g.lat=place.lat
  g.lon=place.lon
  if(!g.bus)g.landmark=true
 }
 // 施設の再取得に失敗しても、鉄道・バス・選んだ出口の案内を残す。
 const locateGoal=async()=>{
  try{await locate(state.goal)}catch(error){
   if(state.nodes[0].onFoot||request.signal.aborted)throw error
   state.missingGoal=true
   state.nodes.at(-1).indoorExit??=state.exit
   state.goal=state.slot=state.exit=undefined
  }
 }
 try{
  await Promise.all([locateGoal(),...state.nodes.flatMap(n=>[locate(n.station),locate(n.boardingStop)])])
 }catch{
  if(request.signal.aborted)return
  request.abort()
  $('status').textContent='共有された場所の位置を取得できませんでした。接続を確認して開き直してください。'
  $('status').append(button('再読み込み',()=>location.reload()))
  return
 }
 if(request.signal.aborted)return
 openingLink=undefined
 restoreOptions(state.conditions)
 $('lift').checked=state.lift
 nodes=state.nodes
 destination=state.goal
 $('goal').value=state.slot||destination?.facility||destination?.name||''
 goalField.reset()
 walk=state.exit?{restored:state.exit}:undefined
 pasted=!nodes[0].onFoot
 showing=true
 $('status').textContent='共有された経路'
}
if(incoming)await openSharedRoute(incoming)
draw()
async function receive(text){
 if(text===undefined)return
 const finish=holdUpdate()
 try{
  const data=document.documentElement?.dataset
  const automatic=data?.nagoyaNavitimeImport==='pending'
  if(automatic)delete data.nagoyaNavitimeImport
  if(text)await parse(text,automatic)
  else $('status').textContent='共有された文章を読み取れません。20,000文字以内の検索結果を送ってください。'
 }finally{finish()}
}
ready=true
window.addEventListener('nagoya-navitime-extension',()=>layout())
window.addEventListener('nagoya-navitime-candidates',returnCandidates)
window.addEventListener('nagoya-navitime-start',()=>{
 if(!savedRequest()||showing)return
 background=true
 $('navitime').setAttribute('aria-busy','true')
 layout()
})
$('cancelSearch').onclick=()=>{
 clearNavitimeReturn()
 opened=false
 layout()
 saveSearch()
}
window.addEventListener('pagehide',()=>{if(background)$('cancelSearch').onclick()})
window.addEventListener('nagoya-navitime-no-result',()=>{
 if(background){
  recoverSearch()
  return
 }
 if(opened&&!showing&&$('manualPaste').hidden){
  if(savedRequest())recoverSearch()
  else $('hint').textContent='経路を受信できませんでした。Web版で経路を選び直せます。'
 }
})
try{
 if(pendingQuery)openQuery(pendingQuery)
 else await receive(pendingShare)
}finally{pendingQuery=undefined;finishStartup()}
pendingShare=undefined
returnCandidates()

// 共有・検索の復元を優先し、使い始めの空の画面だけで案内する。
if(os==='ios'&&!startedWithLink&&!location.hash&&!last&&!sharedView&&!showing&&!opened&&!background&&
 !recent.length&&!favorites.length&&!goalHistory.length&&!nodes.some(n=>n.station||n.name)&&!destination){
 setupIntro(document,window)
}

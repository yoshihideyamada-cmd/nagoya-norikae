import {tokyo,shift,serviceLabel} from './date.js'
import {suggest,distance} from './places.js'
import {guidance,railOptions} from './guide.js'
import {recommendation,position,unknown} from './positions.js'
import {annual,overnightNotice} from './special.js'
import {device,navigation,navigationStep} from './navigation.js'
const $=id=>document.getElementById(id)
function el(tag,text,cls){
 const n=document.createElement(tag)
 if(text!=null)n.textContent=text
 if(cls)n.className=cls
 return n
}
function button(text,action,cls){
 const b=el('button',text,cls)
 b.type='button';b.onclick=action
 return b
}
function link(text,url){
 const a=el('a',text+' ↗')
 a.href=url;a.target='_blank';a.rel='noopener noreferrer'
 return a
}
const status=text=>$('status').textContent=text
const pad=n=>String(n).padStart(2,'0')
const clock=m=>(m>=1440?'深夜':'')+Math.floor(m/60)%24+':'+pad(m%60)
const current={name:'現在地',gps:true}
let guide,groups=[],selected={from:current},response,chosen=0,serial=0
const today=tokyo()
$('date').value=today.date
$('time').value=pad(Math.floor(today.minute/60))+':'+pad(today.minute%60)
let locationHint
const badges=g=>g.operators||[]
function badgeNode(name){
 const tone=Array.from(name).reduce((n,c)=>n+c.codePointAt(0),0)%5
 return el('span',name,'badge tone'+tone)
}
const placeName=g=>g.facility?g.facility+'（最寄り駅 '+g.name+'）':g.name+(g.area||'')
const label=g=>g.facility||g.name
try{$('lift').checked=localStorage.getItem('nagoya-lift')==='1'}catch{}
$('lift').onchange=()=>{
 try{localStorage.setItem('nagoya-lift',$('lift').checked?'1':'0')}catch{}
 if(response){
  const o=response.o
  if(o.lift!==undefined){
   $('go').disabled=true
   worker.postMessage({...o,lift:$('lift').checked,serial:++serial})
  }else render(false)
 }
}
function setPlace(id,g){
 selected[id]=g;$(id).value=g?label(g):''
 $(id+'list').hidden=true;$(id).setAttribute('aria-expanded','false')
 $(id).removeAttribute('aria-activedescendant')
}
for(const id of ['from','to']){
 const input=$(id),list=$(id+'list')
 let items=[],index=-1
 function close(){list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')}
 function show(limit=10){
  index=-1;items=suggest(groups,input.value,locationHint,limit+1)
  const more=items.length>limit
  if(more)items.length=limit
  list.replaceChildren();close()
  if(!items.length)return
  for(const [i,g] of items.entries()){
   const li=el('li',placeName(g))
   li.id=id+i;li.setAttribute('role','option');li.setAttribute('aria-selected','false')
   const tags=el('span',null,'badges')
   for(const badge of badges(g))tags.append(badgeNode(badge))
   li.append(tags)
   li.onmousedown=e=>e.preventDefault()
   li.onclick=()=>{setPlace(id,g);status('')}
   list.append(li)
  }
  if(more){
   const li=el('li','もっと見る')
   li.id=id+items.length;li.setAttribute('role','option')
   li.onmousedown=e=>e.preventDefault()
   li.onclick=()=>show(limit+10)
   list.append(li)
  }
  list.hidden=false;input.setAttribute('aria-expanded','true')
 }
 input.onfocus=()=>{if(selected[id])input.select();else show()}
 input.oninput=()=>{selected[id]=null;show()}
 input.onblur=()=>setTimeout(close,180)
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Escape')return close()
  if(e.key==='Enter'&&!list.hidden){
   e.preventDefault();list.children[Math.max(0,index)].onclick();return
  }
  if(!['ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault()
  if(list.hidden)show()
  if(!items.length)return
  index=(index+(e.key==='ArrowDown'?1:-1)+list.children.length)%list.children.length
  Array.from(list.children).forEach((li,i)=>li.setAttribute('aria-selected',String(i===index)))
  input.setAttribute('aria-activedescendant',id+index)
  list.children[index].scrollIntoView({block:'nearest'})
 }
}
$('swap').onclick=()=>{
 const from=selected.from||suggest(groups,$('from').value,locationHint)[0]
 const to=selected.to||suggest(groups,$('to').value,locationHint)[0]
 setPlace('to',from);setPlace('from',to)
 if(!to)$('from').focus()
}
const form=$('search')
function syncWhen(){
 $('picker').hidden=form.elements.when.value!=='time'
 $('time').hidden=$('type').selectedIndex>1
}
form.onchange=syncWhen
const modeSelect=$('mode')
function syncMode(){
 $('modeSummary').textContent=modeSelect.value?'　'+modeSelect.selectedOptions[0].textContent:''
}
modeSelect.onchange=syncMode
addEventListener('pageshow',syncMode)
syncMode()
function resolve(id){
 if(!selected[id]){
  const matches=suggest(groups,$(id).value,locationHint)
  if(matches.length)setPlace(id,matches[0])
 }
 if(!selected[id]){
  status((id==='to'?'目的地':'出発地')+'の名前を入力し、候補から選んでください。')
  $(id).focus()
 }
 return selected[id]
}
async function locate(id){
 status('現在地を確認しています。位置情報の利用を許可してください。')
 try{
  const {coords}=await new Promise((ok,fail)=>navigator.geolocation.getCurrentPosition(ok,fail,{timeout:10000,maximumAge:30000}))
  const p={name:'現在地',lat:coords.latitude,lon:coords.longitude,gps:true}
  if(groups.length&&!groups.some(g=>distance(g,p)<=1200/1.3))throw Error()
  locationHint=p
  setPlace(id,p);status('現在地を確認しました。')
  return p
 }catch{
  setPlace(id,null);$(id).focus()
  status('現在地を使えません。近くの駅やバス停を入力してください。')
 }
}
$('gps').onclick=()=>locate('from')
function read(key){
 try{const a=JSON.parse(localStorage.getItem(key));if(Array.isArray(a))return a}catch{}
 return []
}
let favorites=read('nagoya-fav'),recent=read('nagoya-recent')
function persist(){
 try{
  localStorage.setItem('nagoya-fav',JSON.stringify(favorites))
  localStorage.setItem('nagoya-recent',JSON.stringify(recent))
 }catch{$('hint').textContent='この端末では保存できません。検索はそのまま使えます。'}
 saved()
}
// 更新後は古い配列番号を使わず、名前と位置で引き直す。
const remember=g=>g.gps?current:{name:g.name,lat:g.lat,lon:g.lon,meitetsu:g.meitetsu,jr:g.jr,kintetsu:g.kintetsu,facility:g.facility}
function restore(g){
 if(g.gps)return current
 if(g.facility==='オアシス21')return groups.find(x=>x.landmark&&x.name===g.facility)
 const place=groups.find(x=>x.name===g.name&&x.lat===g.lat&&x.lon===g.lon)||
  groups.find(x=>x.name===g.name&&(!g.meitetsu||x.meitetsu)&&(!g.jr||x.jr)&&distance(x,g)<500)
 return place&&g.facility?{...place,facility:g.facility}:place
}
function saved(){
 $('favorites').replaceChildren();$('recent').replaceChildren()
 favorites.forEach((f,i)=>{
  const g=restore(f.place)
  if(!g)return
  const row=el('div')
  row.append(button((f.home?'家 ・ ':'')+label(g),()=>{setPlace('to',g);form.requestSubmit()}),
   button('削除',()=>{favorites.splice(i,1);persist()}))
  $('favorites').append(row)
 })
 $('home').textContent=favorites.some(f=>f.home)?'家を変更':'＋ 家を登録'
 for(const pair of recent){
  const a=restore(pair.from),b=restore(pair.to)
  if(a&&b)$('recent').append(button(label(a)+' → '+label(b),()=>{
   setPlace('from',a);setPlace('to',b);form.requestSubmit()
  }))
 }
 $('history').hidden=!$('recent').childElementCount
}
function save(home){
 const g=resolve('to')
 if(!g||g.gps){$('hint').textContent='目的地に保存したい駅・バス停を選んでください。';return}
 favorites=favorites.filter(x=>!(home&&x.home)&&JSON.stringify(x.place)!==JSON.stringify(remember(g)))
 favorites.unshift({home,place:remember(g)})
 $('hint').textContent=placeName(g)+'を'+(home?'家として':'')+'保存しました。'
 persist()
}
$('home').onclick=()=>save(true)
$('save').onclick=()=>save(false)
$('clear').onclick=()=>{recent=[];persist()}
const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
const failure=()=>{status('読み込めませんでした。通信を確認してページを再読み込みしてください。');$('go').disabled=true}
worker.onerror=failure
worker.onmessage=({data})=>{
 if(data.loadError)return failure()
 if(data.groups){
  groups=data.groups;guide=data.guide
  saved();$('go').disabled=false;status('');return
 }
 $('go').disabled=false
 if(data.error)return status('検索できませんでした。場所や日時を選び直してください。')
 if(data.o.serial!==serial)return
 response=data;chosen=0
 const pair={from:remember(data.o.from),to:remember(data.o.to)}
 recent=[pair,...recent.filter(p=>JSON.stringify(p)!==JSON.stringify(pair))].slice(0,5)
 persist();render()
}
form.onsubmit=async e=>{
 e.preventDefault()
 let to=resolve('to')
 if(!to)return
 let from=resolve('from')
 if(!from)return
 if(from.gps)from=await locate('from')
 if(to.gps)to=await locate('to')
 if(!from||!to)return
 if(from===to||distance(from,to)===0)return status('出発地と違う目的地を選んでください。')
 let {serviceDate,departAt}=tokyo(),kind='plan'
 const when=form.elements.when.value
 if(when==='last')kind='last'
 if(when==='time'){
  kind=['plan','arrive','first','last'][$('type').selectedIndex]
  if(!$('date').value||(!$('time').hidden&&!$('time').value))return status('日付と時刻を入力してください。')
  serviceDate=$('date').value
  if(!$('time').hidden){
   const [h,m]=$('time').value.split(':').map(Number)
   departAt=h*60+m
   if(h<4){serviceDate=shift(serviceDate,-1);departAt+=1440}
  }
 }
 status('ルートを調べています…');$('go').disabled=true
 const mode=$('mode').value
 worker.postMessage({from,to,lift:$('lift').checked,modes:mode?[mode]:undefined,serviceDate,departAt,arriveAt:departAt,kind,walk:$('slow').checked?'slow':'normal',serial:++serial})
}
const dedicated=g=>g.trains?.length&&!g.rail&&!g.timedRail
function railPanel({from,to},connection){
 const box=el('div',null,'boarding')
 const ops=connection?[connection.op]:['JR','名鉄','近鉄'].filter(op=>to.trains?.includes(op))
 if(!ops.length)return
 const content=el('div'),tabs=el('div',null,'row')
 function show(op){
  response.railOp=op
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===op))
  const title=connection?(connection.reverse?op+'で'+to.name+'まで':connection.point.name+'で'+op+'に乗りかえ'):op+'に乗るなら'
  content.replaceChildren(el('h2',title))
  if(connection)content.append(el('p',connection.segments.map(s=>s.line+'（'+s.toward+'方面）').join(' → ')))
  const lift=$('lift').checked
  const info=recommendation(guide.positions,groups,from,to,op,lift,connection?.position)
  if(!info||info.message){content.append(el('p',info?.message||unknown));return}
  const {entry,pos,cars,elevator,start,changes,line}=info
  const context=[start&&start+'駅から乗る場合',!connection&&line,changes?'最後に乗る電車では':'',elevator?'エレベーターの近く':''].filter(Boolean)
  content.append(el('p',context.join(' ・ ')),el('strong',position(pos),'door'))
  if(lift&&!elevator)content.append(el('p','エレベーターの位置は不明です。階段・改札の位置を示しています。'))
  const train=el('div',null,'train range')
  train.setAttribute('aria-hidden','true')
  for(let i=0;i<5;i++)train.append(el('div',null,position((i+.5)/5)===position(pos)?'coach selected':'coach'))
  content.append(el('p',cars),el('p','← 進む方向（左が先頭）'),train,el('p','電車が進んでいく方向が前です'))
  for(const spot of entry.spots)if(spot.gate)content.append(el('p',spot.gate+'へ → '+position(spot.pos)))
  const others=elevator?entry.elevators.slice(1):entry.spots.slice(1).filter(s=>!s.gate).map(s=>s.pos)
  for(const other of new Set(others.map(position)))if(other!==position(pos))
   content.append(el('p',other+'にも'+(elevator?'エレベーター':'階段・改札')+'があります。'))
  content.append(el('small','乗る位置は目安です。','muted'))
 }
 if(ops.length>1){
  for(const op of ops)tabs.append(button(op,()=>show(op)))
  box.append(tabs)
 }
 box.append(content)
 show(connection?.op||response.railOp||ops.find(op=>from.trains?.includes(op))||ops[0])
 return box
}
function lastLabel(route){
 const legs=route?.legs||[]
 if(!legs.some(x=>x.kind==='bus'))return '終電'
 return legs.some(x=>x.kind==='subway'||x.kind==='train')?'終電・終バス':'終バス'
}
function external({from,to},mapsOnly=false){
 const card=el('section',null,'external')
 const url=new URL('https://www.google.com/maps/dir/')
 const coord=x=>x.lat+','+x.lon
 url.search=new URLSearchParams({api:'1',origin:coord(from),destination:coord(to),travelmode:'transit'})
 const maps=link('Googleマップでルート・'+lastLabel(response.routes[chosen]||response.last)+'を見る',url.href)
 maps.className=dedicated(from)||dedicated(to)?'maps large':'maps'
 const other=el('details')
 other.append(el('summary','ほかで調べる'),
  link('名鉄の時刻表','https://trainbus.meitetsu.co.jp/meitetsu-transfer/pc/map/Top'),
  link('JR東海の時刻表','https://railway.jr-central.co.jp/time-schedule/search/'),
  link('名鉄 主要駅構内図','https://www.meitetsu.co.jp/train/guidance/figure/'),
  link('JR東海 駅の案内','https://railway.jr-central.co.jp/station-guide/'))
 const panel=!mapsOnly&&railPanel({from,to})
 if([from,to].some(g=>g.trains?.includes('伊勢鉄道')&&!g.timedRail))
  card.append(el('p','伊勢鉄道の時刻は河原田〜津のみ収録しています。四日市・南四日市の列車はGoogleマップで確認してください。'))
 if(panel)card.append(panel)
 card.append(maps,el('p','出発地と目的地をGoogleに送ります','muted'),other)
 return card
}
const circleNumber=n=>String.fromCodePoint(n<=20?0x245f+n:0x3250+n-20)
function boardingPanel(board,name){
 const {door,car,doorsPerTrain,doorsPerCar,second,reason}=board
 const box=el('div',null,'boarding'),train=el('div',null,'train')
 box.append(el('h3','おすすめ乗り口'),el('strong',circleNumber(door)+'番ドア（'+car+'号車）','door'),
  el('p','ここから乗ると、'+name+'で'+reason+'。'),el('p','← 先頭　進行方向の前から'+car+'両目'))
 train.setAttribute('aria-hidden','true')
 for(let n=1;n<=doorsPerTrain;n+=doorsPerCar){
  const index=Math.ceil(n/doorsPerCar)
  const coach=el('div',index+'号',index===car?'coach selected':'coach')
  const doors=el('div')
  for(let j=0;j<doorsPerCar;j++)doors.append(el('i',null,n+j===door?'active':''))
  coach.append(doors);train.append(coach)
 }
 if(board.exit)box.append(el('p','駅の'+board.exit+'番出口から'))
 if(board.liftNote)box.append(el('p',board.liftNote))
 box.append(train)
 if(second)box.append(el('small',circleNumber(second)+'番も近い'))
 return box
}
function undergroundPanel(way,inbound){
 const box=el('div',null,'exit'),list=el('ol')
 box.append(el('strong',way.minutes==null?'駅の出口':way.minutes?'地下を'+way.minutes+'分ほど歩きます':'改札を出てすぐです'))
 if(way.closed)box.append(el('p','この時間は地下街が閉まっているため、駅の'+way.number+'番出口から'+(inbound?'入ります':'出ます')))
 for(const step of way.steps)list.append(el('li',step))
 box.append(list)
 if(way.fallback&&!way.number){
  const more=el('details')
  more.append(el('summary',inbound?'従来の駅出口から入る場合':'従来の駅出口から出る場合'),el('p','駅の'+way.fallback+'番出口を使います。'))
  box.append(more)
 }
 return box
}
function exitPanel({best,closed,partial,destination}){
 const box=el('div',null,'exit')
 if(best){
  if(partial)box.append(el('p','位置が分かる出口の中で近いのは'))
  box.append(el('strong','駅の'+best.number+'番出口から出る'),el('p','（'+destination+'まで約'+Math.round(best.m)+'m・直線距離）'))
 }else box.append(el('strong','出口の番号は駅の案内図で確認'))
 if(closed)box.append(el('p','駅の'+closed.number+'番出口は'+(closed.close?closed.close+'で閉まります':'')+
  (closed.open?'（'+closed.open+'から開きます）':''),'muted'))
 return box
}
const os=device(navigator)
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
function walkPanel({station,bus,target,prefix}){
 const panel=el('div',null,'walkPanel')
 const destination=()=>target||{name:input.value.trim()}
 const main=button(prefix||'地図で道案内',()=>maps.open(destination()),station?'':'walkPrimary')
 const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg')
 arrow.setAttribute('viewBox','0 0 24 24')
 arrow.setAttribute('aria-hidden','true')
 const path=document.createElementNS(arrow.namespaceURI,'path')
 path.setAttribute('d','M4 12h16m-7-7 7 7-7 7')
 arrow.append(path);main.append(arrow)
 if(prefix)main.append(el('span','地図で道案内'))
 const other=os==='android'?button('ほかの地図アプリで開く',()=>maps.open(destination(),'other')):null
 let input
 function sync(){
  const {name}=destination()
  main.disabled=!name
  main.setAttribute('aria-label',(prefix?prefix+'、':'')+(name?name+'まで':'')+'地図で道案内')
  if(other){
   other.disabled=!name
   other.setAttribute('aria-label',(name?name+'を':'')+'ほかの地図アプリで開く')
  }
 }
 if(station){
  const label=el('label',bus?'この先の行きたい場所は？':'この駅から行きたい場所は？')
  input=el('input');input.placeholder='場所の名前（任意）'
  input.oninput=sync
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!main.disabled)main.click()}
  label.append(input);panel.append(label)
 }
 sync()
 if(target)panel.append(el('strong',target.name+'まで徒歩で案内'))
 panel.append(main,el('small','目的地を地図アプリに送ります。'))
 if(other)panel.append(other)
 if(os==='ios'){
  const change=button('使う地図アプリを変える',()=>{
   maps.change()
   if(!main.disabled)main.click()
   else input.focus()
  },'changeMap')
  change.hidden=!maps.hasChoice()
  panel.append(change)
 }
 return panel
}
function delayNotice(){
 const more=el('details')
 more.append(el('summary','バスは遅れることがあります。'),link('交通局の運行情報を確認','https://www.kotsu.city.nagoya.jp/rp/emergency/'))
 return more
}
function warnings(legs){
 return [legs.some(x=>x.reserve)&&'予約・申し出が必要',legs.some(x=>x.holidayWarning)&&'年末年始は運休や変更の場合があります'].filter(Boolean)
}
function steps(route,connection,operator=connection?.op??response.operator){
 maps.dispose()
 const box=el('div',null,'steps')
 for(const [i,r] of route.legs.entries()){
  const nav=connection&&i===route.legs.length-1?null:navigationStep(route.legs,i,response.o.to,operator)
  if(r.kind==='walk'){
   const way=r.outbound||r.inbound
   if(way){
    box.append(undergroundPanel(way,!!r.inbound))
    const goal=r.inbound&&r.to.code?r.to.name+'のホーム':r.to.name
    box.append(el('p',goal+'まで 徒歩計'+r.duration+'分','foot'))
    if(nav){
     if(way.direct||way.center||r.inbound)box.append(button('地図で見る',()=>maps.open(r.to),'mapSmall'))
     else box.append(walkPanel({...nav,prefix:'出口を出た'}))
    }
    continue
   }
   const text=r.from.name===r.to.name?(r.from.code&&r.to.code?'乗りかえ':r.to.code?'改札からホームへ':r.from.code?'改札を出る':'のりばを移動'):
    (r.from.code?'改札を出て':'')+r.to.name+(r.to.code?'のホームまで歩く':'まで歩く')
   box.append(el('p',text+'　'+r.duration+'分','foot'))
   if(nav)box.append(walkPanel(nav))
   continue
  }
  const bus=r.kind==='bus',leg=el('div',null,'ride '+(r.symbol||'bus'))
  const line=el('div',null,'line')
  line.append(badgeNode(r.operator||(bus?'市バス':'地下鉄')))
  if(r.symbol)line.append(el('span',r.symbol,'mark'))
  else line.append(el('span',bus?'🚌':r.kind==='ship'?'⛴️':'🚆'))
  if(r.nickname)line.append(el('span',r.nickname))
  line.append(el('span',r.line+(r.through?' → '+r.through+' '+(r.through==='M'?'名城線':'名港線')+' 直通':'')))
  leg.append(el('p',(r.approx?'目安 ':'')+clock(r.depart)+' 発　'+r.from.name,'station'),line)
  if(r.platform)leg.append(el('strong',r.platform+' のりば'))
  for(const text of warnings([r]))leg.append(el('strong',text,'warn'))
  leg.append(el('p',[r.circle,r.head&&r.head+' 行き'].filter(Boolean).join(' ・ ')))
  if(r.notice){
   const warning=el('div',r.notice,'warn')
   if(r.approx&&r.url)warning.append(link('公式で時刻を確認',r.url))
   leg.append(warning)
  }
  const info=r.kind!=='subway'?{}:guidance(guide,route.legs,i,$('lift').checked,operator)
  if(info.board)leg.append(boardingPanel(info.board,r.to.name))
  if(r.intermediate.length){
   const more=el('details'),ol=el('ol')
   for(const stop of r.intermediate)ol.append(el('li',stop))
   more.append(el('summary','途中の'+(bus?'バス停':r.kind==='ship'?'港':'駅')+'を見る（'+r.intermediate.length+'）'),ol)
   leg.append(more)
  }
  leg.append(el('p',(r.count===1?'次の ':r.count+'駅目の ')+r.to.name+' で降りる','station'),el('p',(r.approx?'目安 ':'')+clock(r.arrive)+(r.estimatedArrival?' ごろ':'')+' 着'))
  if(info.exit)leg.append(exitPanel(info.exit))
  box.append(leg)
  if(nav)box.append(walkPanel(nav))
 }
 return box
}
const span=r=>(r.approx?'目安 ':'')+clock(r.depart)+' → '+clock(r.arrive)+(r.estimatedArrival?'ごろ':'')
function connectionResult(out){
 const {o,connections}=response
 const c=selectedConnection()
 if(!c.segments){
  const text=connections.map(x=>x.op).join('・')+(o.kind==='last'?'の終電は分かりません。全区間の終電を下のボタンで確認してください。':'の時刻がないため、指定時刻に着けるか分かりません。')
  out.append(el('p',text,'warn'),external(o,true))
  return status(text)
 }
 if(connections.length>1){
  const row=el('div',null,'row')
  for(const {op} of connections){
   const b=button(op,()=>{response.railOp=op;render(false)})
   b.setAttribute('aria-pressed',String(op===c.op))
   row.append(b)
  }
  out.append(row)
 }
 const title=c.reverse?c.point.name+'から先は'+c.directions.join(' → '):c.point.name+'までの時刻'
 if(c.reverse){
  out.append(railPanel({from:o.from,to:c.station},c),el('h3',title))
 }else{
  out.append(el('h3',title),steps(c.route,c))
  if(c.route.legs.some(x=>x.kind==='bus'))out.append(delayNotice())
  out.append(railPanel({from:c.station,to:o.to},c))
 }
 const notice=c.op+'の時刻は下のボタンで'
 out.append(el('p',notice),external(o,true))
 for(const route of response.alternatives||[]){
  const details=el('details')
  details.append(el('summary','時刻表のある交通だけで行く　'+span(route)),steps(route))
  out.append(details)
 }
 status(title+'。'+notice)
}
function selectedConnection(){
 const {connections,railOp}=response
 return connections?.find(x=>x.op===railOp)||connections?.[0]
}
function selectRoute(i){chosen=i;render()}
function render(focus=true){
 maps.dispose()
 const {o,routes,night,expired,reason,last,connections}=response,r=routes[chosen],out=$('result')
 const timed=r||selectedConnection()?.route
 out.replaceChildren()
 const externalFirst=dedicated(o.to)||dedicated(o.from)||!r
 if(expired&&timed?.legs.some(x=>x.kind==='bus'&&x.feed==null))out.append(el('p','市バスのデータが古いか有効期間外です。市バスを含む経路は公式で確認してください。','warn'))
 out.append(el('h2',label(o.from)+' → '+label(o.to)))
 const subtitle=[serviceLabel(o.serviceDate),o.kind==='last'?(night?'年末の運行案内':lastLabel(r||last)):o.kind==='first'?'始発':''].filter(Boolean)
 if(subtitle.length)out.append(el('p',subtitle.join(' ・ '),'muted'))
 if(response.special&&timed?.legs.some(x=>x.kind==='subway'||x.kind==='bus'&&x.feed==null)&&!response.day.timetable&&!night&&!response.dawn&&!timed.legs.some(x=>x.notice===annual)){
  const note=el('div',annual,'warn')
  note.append(link('公式で時刻を確認',response.day.rules.subwayUrl))
  out.append(note)
 }
 if(response.dawn){
  const note=el('div',response.day.confirmed?'始発までは地下鉄が約30分おきに走ります（上飯田線を除く）。鶴舞線は名鉄への直通がありません。':annual,'warn')
  if(!response.day.confirmed)note.append(link('公式で時刻を確認',response.day.rules.holidayUrl))
  out.append(note)
 }
 if(connections){
  connectionResult(out)
  if(focus)focusResult(out)
  return
 }
 if(reason&&(!night||reason!==overnightNotice&&reason!==annual))out.append(el('h2',reason))
 if(externalFirst)out.append(external(o))
 if(r){
  const count=el('p',null,'count');count.id='countdown'
  const times=el('div',null,'times')
  for(const m of [r.depart,r.arrive]){
   const t=el('span')
   if(m>=1440)t.append(el('small','深夜'))
   t.append(clock(m).replace('深夜',''))
   if(times.childElementCount){times.append(el('small','→'));if(r.estimatedArrival)t.append(el('small','ごろ'))}
   times.append(t)
  }
  const sum=el('div',null,'summary')
  sum.append(el('strong','合計 '+(r.arrive-r.depart)+'分'),el('span','乗りかえ '+r.changes+'回'),el('span','歩く '+r.walking+'分'))
  if(r.approx)out.append(el('strong','時刻は目安です','warnLabel'))
  out.append(count,times,sum)
  const options=railOptions(guide.links,r.legs)
  if(options.length){
   const label=el('label','この駅で乗りかえる？','railChoice'),select=el('select')
   for(const op of ['',...options]){
    const item=el('option',op?op+'へ':'ここが目的地')
    item.value=op;select.append(item)
   }
   select.value=options.includes(response.operator)?response.operator:''
   select.onchange=()=>{
    response.operator=select.value
    out.querySelector('.steps').replaceWith(steps(r))
   }
   label.append(select);out.append(label)
  }
  out.append(steps(r))
  if(r.legs.some(x=>x.kind==='bus'))out.append(delayNotice())
 }
 if(last||response.nextMorning){
  const card=el('section',null,'last');card.id='last';out.append(card)
 }
 if(routes.length>1){
  const others=el('section');others.append(el('h2','ほかの行き方・次の便'))
  routes.forEach((a,i)=>{
   if(i===chosen)return
   const b=button('',()=>selectRoute(i),'choice')
   const title=a.arrive===routes[0].arrive?'早く着く':a.changes<r.changes?'乗りかえが少ない':a.walking<r.walking?'歩きが少ない':a.depart>r.depart?'次の便':'別の便'
   b.append(el('span',title+'　'+span(a)),el('span',(a.arrive-a.depart)+'分 ・ 乗りかえ'+a.changes+'回 ・ 歩く'+a.walking+'分'))
   for(const text of warnings(a.legs))b.append(el('strong',text,'warn'))
   others.append(b)
  })
  out.append(others)
 }
 if(!externalFirst)out.append(external(o))
 tick()
 status(r?'検索結果　'+span(r)+'　合計'+(r.arrive-r.depart)+'分':night?reason:dedicated(o.from)||dedicated(o.to)?'Googleマップでルートや終電を確認できます。':reason)
 if(focus)focusResult(out)
}
function focusResult(out){
 out.focus({preventScroll:true})
 if(matchMedia('(max-width:879px)').matches)out.scrollIntoView()
}
function tick(){
 if(!response)return
 const {o,routes,last,nextMorning,night,day}=response,r=routes[chosen],now=tokyo()
 const diff=(Date.parse(o.serviceDate)-Date.parse(now.serviceDate))/86400000*1440-now.departAt
 if(r){
  const left=diff+r.depart,c=$('countdown')
  c.textContent=r.approx?'':left<0?'出発しました':left===0?'いま出発':left<1440?'あと'+left+'分で出発':''
  if(left<0&&!r.approx){
   const i=routes.indexOf(routes.filter(x=>x.depart+diff>=0).sort((a,b)=>a.depart-b.depart)[0])
   c.append(button('次の便',()=>{if(i>=0)selectRoute(i);else{form.elements.when.value='now';syncWhen();form.requestSubmit()}}))
  }
 }
 const card=$('last')
 if(!card)return
 card.replaceChildren()
 if(night){
  card.append(el('h2',day.confirmed?overnightNotice:annual))
  if(day.confirmed)card.append(el('p','鶴舞線は終夜運転中、名鉄への直通はありません。市バスには終バス、上飯田線には終電があります。'))
  if(!day.confirmed)card.append(link('公式で時刻を確認',day.rules.holidayUrl))
  return
 }
 if(last){
  const left=last.depart+diff,final=last.legs.findLast(x=>x.kind!=='walk')
  card.classList.toggle('warn',left<=60&&left>=0)
  const name=lastLabel(last)
  card.append(el('h2',(now.serviceDate===o.serviceDate?'今日の'+name:serviceLabel(o.serviceDate,now.serviceDate).replace('の運行','の'+name))+(last.approx?'（目安）':'')),
   el('strong',clock(last.depart).replace(':','時')+(last.approx?'分ごろ':left<0?'分が最終出発でした':'分にここを出れば間に合います')),
   el('p','最後に乗る便　'+final.from.name+' '+clock(final.depart)+' 発　'+final.line))
  for(const text of warnings(last.legs))card.append(el('strong',text,'warn'))
  if(last.approx){
   const affected=last.legs.find(x=>x.approx)
   card.append(el('p',affected.notice),link('公式で'+name+'を確認',affected.url))
   return
  }
  if(left<0)card.append(el('p',name+'は出発しました。'))
  else if(left<=60)card.append(el('strong','あと'+left+'分'))
  if(left>=0&&response.reason!=='本日の運行は終了しました')return
 }
 if(nextMorning)card.append(button(['翌朝の始発',span(nextMorning),...warnings(nextMorning.legs)].join('　'),()=>{
  $('date').value=nextMorning.serviceDate;form.elements.when.value='time';$('type').selectedIndex=2;syncWhen();form.requestSubmit()
 }))
}
setInterval(tick,60000)
function connection(){$('offline').hidden=navigator.onLine}
addEventListener('online',connection);addEventListener('offline',connection);connection()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{$('hint').textContent='オフライン保存ができません。通信できる場所で再読み込みしてください。'})

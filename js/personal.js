import {session,outside,bindSearch} from './google.js'
import {mapInput} from './map-input.js'
import {suggest} from './places.js'
import {nearby} from './search.js'

export const modes={walking:'徒歩',bicycling:'自転車',driving:'車・送迎',transit:'バス'}

export function personalPlaces({$,button,client,net,groups,favorites,restore,remember,stationId,commit,travel,depart,canDepart}){
 const labels={home:'自宅',work:'職場'}
 const sheet=$('personalPlace'),input=$('placeInput'),status=$('placeStatus'),list=$('placeChoices')
 const lookup=session(client,{addresses:true})
 const findButton=$('placeFind'),idle='この住所・場所を探す'
 function prompt(hasChoices){
  $('placePrompt').hidden=!hasChoices
  findButton.className=hasChoices?'':'primary'
  list.className=hasChoices?'list cards':'list'
 }
 let slot,request
 const entry=key=>favorites.find(f=>f[key])
 const stations=g=>Number.isFinite(g?.lat)?nearby(net,{lat:g.lat,lon:g.lon},6,Infinity):[]
 const byId=new Map(net.stations.map(s=>[stationId(s),s]))
 const save=$('placeSave')
 const viewport=window.visualViewport
 function fit(){
  if(!viewport||!sheet.open)return
  sheet.style.maxHeight=Math.min(window.innerHeight*.88,viewport.height)+'px'
  sheet.style.bottom=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+'px'
 }
 viewport?.addEventListener('resize',fit)
 viewport?.addEventListener('scroll',fit)
 function registered(key){
  const f=entry(key)
  if(!f)return []
  const rows=f.stations||[{id:f.station,by:'walking'}]
  const valid=rows.map(x=>({...x,station:byId.get(x.id)})).filter(x=>x.station)
  if(valid.length)return valid
  const station=stations(f.place)[0]?.station
  return station?[{id:stationId(station),station,by:'walking'}]:[]
 }
 function lastUsed(key,station){
  const f=entry(key),id=stationId(station)
  if(f?.last===id||!f?.stations?.some(x=>x.id===id))return
  commit(favorites.map(x=>x===f?{...x,last:id}:x),key,true)
 }
 function cancel(){
  lookup.reset()
  request?.abort()
 }
 function close(){
  cancel()
  save.onclick=null
  input.value=status.textContent=''
  list.replaceChildren()
  sheet.close()
 }
 sheet.querySelector('.close').onclick=close
 sheet.oncancel=close
 function page(title,search=false){
  cancel()
  save.hidden=true
  save.onclick=null
  $('placeTitle').textContent=title
  $('placeLocation').hidden=$('placeSearch').hidden=!search
  findButton.textContent=idle
  prompt(false)
  input.value=status.textContent=''
  field.reset()
  list.replaceChildren()
  if(!sheet.open)sheet.showModal()
  fit()
  sheet.scrollTop=0
  if(search)input.focus()
 }
 function update(key,record){
  const next=favorites.filter(f=>!f[key])
  if(record)next.push(record)
  if(!commit(next,key))return false
  refresh()
  return true
 }
 function pick(key,leaving){
  slot=key
  const name=labels[key],f=entry(key)
  if(!f)return page(name+'を登録',true)
  const stops=registered(key)
  const go=(station,place=restore(f.place))=>leaving?depart(station):travel(key,name,place,station)
  const allowed=station=>!leaving||canDepart(station)
  const title=leaving?'どの駅から乗る？':'どの駅で降りる？'
  if(!stops.length){
   page(name+(leaving?'の乗る駅':'の降りる駅'))
   return choose(restore(f.place),true,(station,place)=>{
    if(allowed(station)){
     close()
     return go(station,place)
    }
    status.textContent='降りる駅と同じ駅です。ほかの乗る駅を選んでください。'
   })
  }
  if(stops.length===1&&allowed(stops[0].station))return go(stops[0].station)
  page(title)
  for(const {id,station,by} of stops){
   const b=button(station.name+(station.area||'')+'　'+modes[by],()=>{
    close()
    if(!leaving)lastUsed(key,station)
    return go(station)
   },'stopChoice')
   b.disabled=!allowed(station)
   if(!leaving&&f.last===id){
    const tag=document.createElement('small')
    tag.textContent='前回'
    b.append(tag)
   }
   list.append(b)
  }
  if(!stops.some(({station})=>allowed(station)))
   status.textContent='降りる駅と同じ駅です。ほかの乗る駅を選んでください。'
 }
 function refresh(){
  for(const [key,name] of Object.entries(labels)){
   const f=entry(key)
   const stops=registered(key)
   const names=stops.map(x=>x.station.name).join('・')
   $(key+'Station').textContent=f?(names?names+(stops.length===1?'駅':''):'降りる駅を選ぶ'):'登録する'
   $(key+'More').hidden=!f
   $(key).onclick=()=>pick(key,false)
   $(key+'More').onclick=()=>{
    slot=key
    page(name+'の設定')
    list.append(button('場所を変える',()=>page(name+'を変更',true)),
     button('降りる駅を変える',()=>choose(restore(f.place),true)),
     button('登録を消す',()=>{
      page(name+'の登録を消しますか？')
      list.append(button('やめる',close),button('登録を消す',()=>{if(update(key))close()}))
     }))
   }
  }
 }
 async function choose(g,editing=false,legacy){
  cancel()
  if(g.placeId){
   const c=request=new AbortController()
   status.textContent='場所を確認中…'
   const {place,error}=await client.details(g,c.signal)
   if(c.signal.aborted)return
   if(!place||outside({...place,address:g.address})){
    status.textContent=error||'対象地域の場所を選んでください。'
    return
   }
   g=place
  }
  const rows=stations(g)
  if(!rows.length){status.textContent='近くに対応している駅がありません';return}
  // 旧「家」のGoogle登録には駅も座標もない。初回の取得後に駅だけ補う。
  if(legacy){
   const station=rows[0].station
   if(update(slot,{...entry(slot),stations:[{id:stationId(station),by:'walking'}]}))return legacy(station,g)
   return
  }
  page(labels[slot]+(editing?'の降りる駅':'で使う駅'))
  status.textContent=(g.placeId?'Google Maps　':'')+'1〜4駅を選んでください'
  const selected=new Map(editing?registered(slot).map(x=>[x.id,x.by]):[])
  const options=document.createElement('div'),results=document.createElement('div')
  const search=document.createElement('input')
  search.placeholder='駅名'
  search.autocomplete='off'
  search.setAttribute('aria-label','駅名')
  search.hidden=true
  const more=button('ほかの駅を探す',()=>{
   search.hidden=false
   more.hidden=true
   search.focus()
   search.scrollIntoView({block:'nearest'})
  })
  const near=new Set(rows.map(x=>stationId(x.station)))
  function add(parent,station,meters){
   const id=stationId(station),on=selected.has(id)
   const title=station.name+'駅'+(station.area||'')+(meters==null?'':'　約'+Math.round(meters)+'m')
   const b=button((on?'✓ ':'')+title,()=>{
    if(on)selected.delete(id)
    else if(selected.size<4)selected.set(id,'walking')
    if(parent===results){
     search.value=''
     search.hidden=true
     more.hidden=false
    }
    draw(on?null:id)
   })
   b.disabled=!on&&selected.size>=4
   b.setAttribute('aria-pressed',String(on))
   parent.append(b)
   if(!on)return
   const group=document.createElement('div')
   group.className='by'
   group.setAttribute('role','group')
   group.setAttribute('aria-label',station.name+'駅から')
   const choices=new Map()
   for(const [by,label] of Object.entries(modes)){
    const choice=button(label,()=>{
     selected.set(id,by)
     mark()
    })
    choices.set(by,choice)
    group.append(choice)
   }
   function mark(){
    for(const [by,b] of choices)b.setAttribute('aria-pressed',String(by===selected.get(id)))
   }
   mark()
   parent.append(group)
   return group
  }
  function draw(reveal){
   options.replaceChildren()
   let group
   function row(station,meters){
    const methods=add(options,station,meters)
    if(stationId(station)===reveal)group=methods
   }
   for(const {station,meters} of rows)row(station,meters)
   for(const id of selected.keys())if(!near.has(id))row(byId.get(id))
   save.disabled=!selected.size
   search.oninput()
   group?.scrollIntoView({block:'nearest'})
  }
  search.oninput=()=>{
   results.replaceChildren()
   const matches=suggest(net.stations,search.value,6)
   for(const station of matches){
    if(!selected.has(stationId(station)))add(results,station)
   }
   if(search.value.trim()&&!results.firstChild)results.textContent=matches.length?'選択済みです':'駅が見つかりません'
  }
  list.append(options,more,search,results)
  save.hidden=false
  save.onclick=()=>{
   if(!selected.size)return
   const place=g.placeId?{placeId:g.placeId,input:labels[slot]}:remember(g)
   const stations=Array.from(selected,([id,by])=>({id,by}))
   const last=editing&&entry(slot).last
   if(update(slot,{[slot]:true,place,stations,last:selected.has(last)?last:undefined}))close()
  }
  draw()
 }
 const field=bindSearch(input,composing=>search(input.value.trim(),composing))
 findButton.onclick=()=>{
  if(!input.value.trim()){
   status.textContent='住所・場所を入力してください。'
   input.focus()
   return
  }
  field.reset()
  search(input.value.trim(),false,false,true)
 }
 function search(raw,composing,retry=false,submitted=false){
  const {query:q}=mapInput(raw)
  if(raw&&!q){
   request?.abort()
   lookup.reset()
   list.replaceChildren()
   status.textContent='リンクの代わりに、施設名か住所を入力してください。'
   return
  }
  request?.abort()
  status.textContent=retry?'番地が見つからないので、近い場所を選んでください':''
  const local=suggest(groups,q,6)
  list.replaceChildren(...local.map(g=>button(g.facility||g.name+(g.area||''),()=>choose(g))))
  prompt(!!local.length)
  if(q&&!local.length&&!retry)status.textContent='探しています…'
  lookup.search(q,groups,undefined,composing,({items,error})=>{
   prompt(!!(items.length||local.length))
   if(!retry)status.textContent=''
   if(error)status.textContent=error
   else if(!items.length&&!local.length){
    if(!retry&&client.enabled()){
     const address=q.normalize('NFKC')
     const town=address.replace(/(?:[一二三四五六七八九十]+丁目|\d)[\d\s丁目番号地のー−-]*$/u,'').trim()
     if(town&&town!==address)return search(town,false,true)
    }
    status.textContent='候補がありません。近くの駅名でも探せます。'
   }
   if(items.length){
    const credit=document.createElement('small')
    credit.textContent='Google Maps'
    list.append(credit,...items.map(g=>button(g.name+' '+g.address,()=>choose(g))))
   }
  },{town:retry,submitted,hasLocal:!!local.length})
 }
 $('placeGPS').onclick=()=>{
  cancel()
  field.reset()
  findButton.textContent=idle
  prompt(false)
  const c=request=new AbortController()
  status.textContent='現在地を確認中…'
  const fail=()=>{if(!c.signal.aborted)status.textContent='現在地を取得できませんでした。'}
  try{
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(!c.signal.aborted)choose({name:labels[slot],lat:coords.latitude,lon:coords.longitude})
   },fail,{timeout:10000})
  }catch{fail()}
 }
 for(const key of Object.keys(labels)){
  const shortcut=$(key+'Departure')
  if(shortcut)shortcut.onclick=()=>pick(key,true)
 }
 refresh()
 return {entry,labels,registered,lastUsed}
}

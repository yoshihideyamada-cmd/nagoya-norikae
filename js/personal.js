import {session,outside,bindSearch} from './google.js'
import {suggest} from './places.js'
import {nearby} from './search.js'

export function personalPlaces({$,button,client,net,groups,favorites,restore,remember,stationId,commit,travel}){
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
 const stations=g=>Number.isFinite(g?.lat)?nearby(net,{lat:g.lat,lon:g.lon},4,Infinity):[]
 const find=id=>net.stations.find(s=>stationId(s)===id)
 function cancel(){
  lookup.reset()
  request?.abort()
 }
 function close(){
  cancel()
  input.value=status.textContent=''
  list.replaceChildren()
  sheet.close()
 }
 sheet.querySelector('.close').onclick=close
 sheet.oncancel=close
 function page(title,search=false){
  cancel()
  $('placeTitle').textContent=title
  $('placeLocation').hidden=$('placeSearch').hidden=!search
  findButton.textContent=idle
  prompt(false)
  input.value=status.textContent=''
  field.reset()
  list.replaceChildren()
  if(!sheet.open)sheet.showModal()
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
 function refresh(){
  for(const [key,name] of Object.entries(labels)){
   const f=entry(key)
   const station=f&&(find(f.station)||stations(f.place)[0]?.station)
   $(key+'Station').textContent=f?(station?station.name+'駅':'降りる駅を選ぶ'):'登録する'
   $(key+'More').hidden=!f
   $(key).onclick=()=>{
    slot=key
    if(!f)return page(name+'を登録',true)
    if(!station){
     page(name+'の降りる駅')
     return choose(restore(f.place),true,true)
    }
    return travel(key,name,restore(f.place),station)
   }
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
 async function choose(g,editing=false,legacy=false){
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
   if(update(slot,{...entry(slot),station:stationId(station)})){
    close()
    return travel(slot,labels[slot],g,station)
   }
   return
  }
  page(labels[slot]+'の降りる駅')
  status.textContent=g.placeId?'Google Maps':g.facility||g.name
  let selected=editing&&rows.find(row=>stationId(row.station)===entry(slot).station)||rows[0]
  const options=rows.map(row=>button(row.station.name+'駅　約'+Math.round(row.meters)+'m',()=>{
   selected=row
   mark()
  }))
  function mark(){options.forEach((b,i)=>b.setAttribute('aria-pressed',String(rows[i]===selected)))}
  mark()
  list.append(...options,button('保存',()=>{
   const place=g.placeId?{placeId:g.placeId,input:labels[slot]}:remember(g)
   if(update(slot,{[slot]:true,place,station:stationId(selected.station)}))close()
  },'primary'))
 }
 const field=bindSearch(input,composing=>search(input.value.trim(),composing))
 findButton.onclick=()=>{
  if(!input.value.trim()){
   status.textContent='住所・場所を入力してください。'
   input.focus()
   return
  }
  field.reset()
  search(input.value.trim(),false)
 }
 function search(q,composing,retry=false){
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
  },{town:retry})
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
 refresh()
 return {entry,labels}
}

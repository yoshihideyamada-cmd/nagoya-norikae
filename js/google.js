import {streetFov,streetPitch} from './street-arrow.js'
import {distance,norm,prefectures} from './places.js'

export const keyName='nagoya-places-key'
const counter='nagoya-places-count',base='https://places.googleapis.com/v1/places'
const daily='今日のGoogle検索は上限に達しました'
const invalid='Google検索のキーや設定を確認してください。'
const failure='Google検索を利用できません。'
const fallback={lat:35.1709,lon:136.8815}
const day=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10)
const validPoint=p=>Number.isFinite(p?.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,512}$/.test(id)
function busPlace(p){
 const {latitude:lat,longitude:lon}=p?.location||{},text=p?.displayName?.text
 if(!validId(p?.id)||!validPoint({lat,lon})||typeof text!=='string'||text.length>200||/[\x00-\x1f\x7f]/.test(text))return
 const name=text.trim().replace(/(?:（バス停?）|\(バス停?\)|バス停)$/,'').trim()
 if(name)return {placeId:p.id,name,lat,lon,bus:true,count:null,operators:null}
}
export const addressInput=input=>/丁目|番地|\d+[-−ー]\d+|〒\d{3}/u.test(norm(input))
export function eligible(input,groups,addresses=false){
 const q=norm(input),station=q.replace(/(?:駅|えき)$/,'')
 if([...q].length<2||/[市区郡町村]$/u.test(q)||!addresses&&addressInput(q))return false
 return !groups.some(g=>g.stationKeys?.some(k=>k===q||k===station))
}
export function outside({lat,lon,address=''}){
 const pref=address.replace(/^日本[、,\s]*/,'').match(/北海道|東京都|大阪府|京都府|[一-龥]{2,3}県/)?.[0]
 if(pref)return !Object.values(prefectures).includes(pref)
 // 県名のない候補と履歴の再取得では、座標だけで明らかな範囲外を除く。
 return lat<33.7||lat>36.5||lon<135.8||lon>139.3
}
// 読みだけでは別の支店が優先される店名は、正式表記も検索語に使う。
// 位置・営業情報などは固定せず、ほかの候補と同じ検索で取得する。
function alternateName(input){
 const name=norm(input).replace(/[・･]/g,'')
 if(/^(?:名古屋|栄)?(?:しゅらすこ)?ぴっこべー?っ?ろ(?:名古屋店?|なごや|栄店?)?$/.test(name))
  return 'CHURRASCO PICCO BELLO NAGOYA'
}
// 表示言語によっては、フロア・番地が先頭に来る。日本の住所で構成要素を
// 確定できる場合だけ並び替え、不明な建物名や部屋番号は削らない。
function addressLabel(place){
 const raw=place.formattedAddress
 if(!Array.isArray(place.addressComponents)||/^(?:〒|日本)/.test(raw))return raw
 const parts=place.addressComponents
 const part=key=>parts.find(c=>c?.types?.includes(key))?.longText
 const pref=part('administrative_area_level_1'),city=part('locality')
 if(!pref||!city||raw.indexOf(city)<0||raw.indexOf(pref)<raw.indexOf(city))return raw
 const line=parts.filter(c=>c?.longText&&!c.types?.some(t=>t==='country'||t==='postal_code')).reverse()
 if(line[0]?.longText!==pref||line[1]?.longText!==city)return raw
 let address=''
 for(const c of line){
  const word=c.longText.replace(/[０-９]/g,n=>n.normalize('NFKC'))
  if(c.types?.some(t=>t==='floor'||t==='subpremise')||c.types?.includes('premise')&&!/^\d+$/.test(word))address+=' '
  else if(/\d$/.test(address)&&/^\d/.test(word))address+='-'
  address+=word
 }
 return address
}
export function googleClient(){
 let shared='',blocked=false,usage
 const ready=(async()=>{
  try{
   const r=await fetch('./data/google.json',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)})
   if(r.ok){
    const {key}=await r.json()
    if(typeof key==='string')shared=key.trim()
   }
  }catch{}
 })()
 function key(){
  try{return localStorage.getItem(keyName)?.trim()||shared}catch{return shared}
 }
 function quota(){
  try{usage=JSON.parse(localStorage.getItem(counter))||usage}catch{}
  if(usage?.date!==day())usage={date:day(),count:0}
  return usage
 }
 function save(){try{localStorage.setItem(counter,JSON.stringify(usage))}catch{}}
 function unavailable(prediction){
  const today=quota()
  if(today.stop||prediction&&today.count>=100)return daily
  if(blocked)return invalid
  if(navigator.onLine===false)return 'オフラインのためGoogle検索は使えません。'
 }
 async function request(path,mask,signal,body,secret){
  await ready
  secret=secret||key()
  if(signal?.aborted||!secret)return {}
  const nearby=path===':searchNearby',text=path===':searchText'
  const error=unavailable(!!body&&!nearby)
  if(error)return {error}
  if(body&&!nearby){usage.count++;save()}
  try{
   const headers={'X-Goog-Api-Key':secret,'X-Goog-FieldMask':mask}
   if(body)headers['Content-Type']='application/json'
   const r=await fetch(base+path,{method:body?'POST':'GET',headers,body:JSON.stringify(body),
    cache:'no-store',redirect:'error',referrerPolicy:'strict-origin-when-cross-origin',
    signal:AbortSignal.any([AbortSignal.timeout(8000),...(signal?[signal]:[])])})
   // 追加検索だけの失敗で、通常の候補や選択後の場所確認まで止めない。
   if(text&&!r.ok)return {error:'施設の追加検索を利用できません。'}
   if(nearby&&!r.ok)return {}
   if([400,403].includes(r.status)){blocked=true;return {error:invalid}}
   if(r.status===429){quota().stop=true;save();return {error:daily}}
   if(r.ok)return {data:await r.json()}
  }catch{}
  return {error:failure}
 }
 async function predict(input,sessionToken,center=fallback,signal,secret){
  const {data,error}=await request(':autocomplete','suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat',signal,
   {input,languageCode:'ja',regionCode:'JP',includedRegionCodes:['jp'],sessionToken,
    locationBias:{circle:{center:{latitude:center.lat,longitude:center.lon},radius:50000}}},secret)
  const items=[]
  if(Array.isArray(data?.suggestions))for(const suggestion of data.suggestions){
   const p=suggestion?.placePrediction
   const name=p?.structuredFormat?.mainText?.text
   if(typeof p?.placeId==='string'&&typeof name==='string'&&name)items.push({placeId:p.placeId,name,address:p.structuredFormat.secondaryText?.text||'',input,sessionToken})
   if(items.length===5)break
  }
  return {items,error}
 }
 // 入力候補に出ない施設は、独立したテキスト検索で所在地も確認する。
 async function searchPlaces(input,center=fallback,signal,regional=false){
  const q=input.normalize('NFKC').replace(/(\d)[−ー](?=\d)/g,'$1-').trim()
  const specifyCity=regional&&!/名古屋|nagoya|なごや|ナゴヤ|愛知|三重|岐阜|静岡|[市区郡町村]/i.test(q)
  const textQuery=alternateName(q)||(specifyCity?'名古屋 '+q:q)
  const {data,error}=await request(':searchText','places.id,places.displayName,places.formattedAddress,places.addressComponents,places.location',signal,
   {textQuery,languageCode:'ja',regionCode:'JP',pageSize:10,
    locationBias:{circle:{center:{latitude:center.lat,longitude:center.lon},radius:50000}}})
  const items=[]
  for(const place of Array.isArray(data?.places)?data.places:[]){
   const name=place?.displayName?.text,address=place?.formattedAddress||''
   const {latitude:lat,longitude:lon}=place?.location||{}
   if(!validId(place?.id)||typeof name!=='string'||!name.trim()||typeof address!=='string'||
      !validPoint({lat,lon})||outside({lat,lon,address}))continue
   items.push({placeId:place.id,name:name.trim(),input,address:addressLabel(place)||address,lat,lon,fromText:true})
  }
  return {items,error}
 }
 async function details(g,signal){
  // この検索で受け取った位置だけを使う。保存した履歴はIDで再取得する。
  if(g.fromText&&validId(g.placeId)&&validPoint(g))return {place:{placeId:g.placeId,
   input:g.input,name:g.name,lat:g.lat,lon:g.lon,landmark:true}}

  const params=new URLSearchParams({languageCode:'ja',regionCode:'JP',sessionToken:g.sessionToken||crypto.randomUUID()})
  const {data,error}=await request('/'+encodeURIComponent(g.placeId)+'?'+params,'id,location',signal)
  const {latitude:lat,longitude:lon}=data?.location||{}
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return {error:error||failure}
  return {place:{placeId:g.placeId,input:g.input,name:g.name||g.input,lat,lon,landmark:true}}
 }
 async function busStops(center,signal){
  if(!validPoint(center))return []
  const {data}=await request(':searchNearby','places.id,places.location,places.displayName',signal,{
   includedTypes:['bus_stop'],maxResultCount:20,rankPreference:'DISTANCE',languageCode:'ja',regionCode:'JP',
   locationRestriction:{circle:{center:{latitude:center.lat,longitude:center.lon},radius:500}}
  })
  if(!Array.isArray(data?.places)||data.places.length>20)return []
  return data.places.map(busPlace).filter(s=>s&&distance(center,s)<=500)
 }
 async function busDetails(stop,signal){
  if(!validId(stop?.placeId)||!validPoint(stop))return
  const {data}=await request('/'+stop.placeId+'?languageCode=ja&regionCode=JP','id,location,displayName',signal)
  if(data?.id===stop.placeId)return busPlace(data)
 }
 async function routes(path,mask,body,secret){
  await ready
  secret??=key()
  if(!secret)return {error:'settings'}
  if(navigator.onLine===false)return {error:'offline'}
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),8000)
  try{
   const r=await fetch('https://routes.googleapis.com/'+path,{
    method:'POST',cache:'no-store',redirect:'error',signal:controller.signal,
    referrerPolicy:'strict-origin-when-cross-origin',
    headers:{'Content-Type':'application/json','X-Goog-Api-Key':secret,
     'X-Goog-FieldMask':mask},
    body:JSON.stringify({...body,travelMode:'WALK'})
   })
   if(r.ok)return {data:await r.json()}
   if(r.status===401||r.status===403)return {error:'settings'}
   if(r.status===429)return {error:'busy'}
   return {error:r.status===408||r.status>=500?'network':'unavailable'}
  }catch{
   return {error:navigator.onLine===false?'offline':'network'}
  }finally{clearTimeout(timer)}
 }
 const point=({lat,lon})=>({location:{latLng:{latitude:lat,longitude:lon}}})
 async function compare(origins,target){
  if(!origins.length||origins.length>5)return
  const wrap=p=>({waypoint:point(p)})
  const {data}=await routes('distanceMatrix/v2:computeRouteMatrix',
   'originIndex,destinationIndex,status,condition,distanceMeters,duration',
   {origins:origins.map(wrap),destinations:[wrap(target)]})
  return fastest(data,origins.length)
 }
 const walks=new Map()
 async function fetchWalk(body){
  await ready
  const secret=key()
  const request=apiKey=>routes('directions/v2:computeRoutes',
   'routes.distanceMeters,routes.duration,routes.warnings,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction,routes.legs.steps.startLocation,routes.legs.steps.endLocation,routes.legs.steps.polyline.geoJsonLinestring',
   body,apiKey)
  let result=await request(secret)
  if(result.error==='settings'&&shared&&secret!==shared)result=await request(shared)
  else if(result.error==='network'){
   await new Promise(resolve=>setTimeout(resolve,450))
   result=await request(secret)
  }
  if(result.error)return result
  const route=walkingRoute(result.data)
  return route?{route}:{error:'unavailable'}
 }
 async function directions(origin,target){
  if(!origin||!target||!(distance(origin,target)<=2000))return {error:'range'}
  const body={origin:point(origin),destination:target.placeId?{placeId:target.placeId}:point(target),
   languageCode:'ja',units:'METRIC',polylineEncoding:'GEO_JSON_LINESTRING'}
  const id=JSON.stringify(body)
  if(walks.has(id))return walks.get(id)
  const pending=fetchWalk(body).then(result=>{
   if(!result.route)walks.delete(id)
   return result
  })
  walks.set(id,pending)
  return pending
 }
 return {ready,unavailable,enabled:()=>!!key(),shared:()=>!!shared,predict,searchPlaces,details,busStops,busDetails,compare,directions,
  embed:(origin,target)=>embedUrl(key(),origin,target),
  area:({lat,lon},zoom)=>{
   const secret=key()
   if(!secret||!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isInteger(zoom)||zoom<1||zoom>21)return
   const center=lat.toFixed(7)+','+lon.toFixed(7)
   return 'https://www.google.com/maps/embed/v1/view?'+new URLSearchParams({key:secret,center,zoom,language:'ja',region:'JP'})
  },
  panorama({pano,heading,location,radius,turn,pitch=streetPitch}){
   const secret=key()
   if(!secret||!Number.isFinite(heading)||heading<(-180)||heading>360)return
   const query=new URLSearchParams({key:secret,heading,language:'ja'})
   if(turn){
    query.set('fov',streetFov)
    if(!Number.isFinite(pitch)||Math.abs(pitch)>90)return
    query.set('pitch',pitch)
   }
   if(validId(pano))query.set('pano',pano)
   else if(!pano&&validPoint(location)&&Number.isInteger(radius)&&radius>0&&radius<=15){
    query.set('location',location.lat+','+location.lon)
    query.set('source','outdoor')
    query.set('radius',radius)
   }else return
   return 'https://www.google.com/maps/embed/v1/streetview?'+query
  }}
}

function walkingRoute(data){
 const r=Array.isArray(data?.routes)&&data.routes[0]
 const validMeters=n=>Number.isInteger(n)&&n>=0&&n<=100000
 const clean=s=>typeof s==='string'&&s.length<=500&&!/[\x00-\x1f\x7f]/.test(s)&&s.trim()
 if(!validMeters(r?.distanceMeters)||typeof r.duration!=='string'||!/^\d{1,5}(?:\.\d{1,9})?s$/.test(r.duration)||
  !Array.isArray(r.legs)||r.legs.length!==1||!Array.isArray(r.legs[0]?.steps)||r.legs[0].steps.length>200)return
 const warnings=r.warnings??[]
 if(!Array.isArray(warnings)||warnings.length>20||!warnings.every(clean))return
 const steps=[]
 for(const step of r.legs[0].steps){
  const nav=step?.navigationInstruction
  // 最終区間では道路名の次の行に、目的地が道のどちら側にあるかが届く。
  const instruction=nav?.instructions
  const text=typeof instruction==='string'&&instruction.length<=500&&
   !/[\x00-\x09\x0b\x0c\x0e-\x1f\x7f]/.test(instruction)?instruction.trim().replace(/\r\n?/g,'\n'):''
  const start=routePoint(step?.startLocation),end=routePoint(step?.endLocation)
  if(!validMeters(step?.distanceMeters)||!text&&(!start||!end))continue
  const maneuver=typeof nav?.maneuver==='string'&&/^[A-Z_]{1,48}$/.test(nav.maneuver)?nav.maneuver:''
  const coords=step.polyline?.geoJsonLinestring?.coordinates
  const path=Array.isArray(coords)&&coords.length>=2&&coords.length<=2048
   ?coords.map(p=>({lat:p?.[1],lon:p?.[0]})):undefined
  steps.push({text,maneuver,m:step.distanceMeters,...(start&&{start}),...(end&&{end}),
   ...(path?.every(validPoint)&&{path})})
 }
 if(steps.length)return {steps,warnings,m:r.distanceMeters,minutes:Math.ceil(parseFloat(r.duration)/60)}
}
function routePoint(location){
 const {latitude:lat,longitude:lon}=location?.latLng||{}
 const point={lat,lon}
 if(validPoint(point))return point
}

function fastest(rows,count){
 if(!Array.isArray(rows)||rows.length!==count)return
 const times=new Map()
 for(const row of rows){
  const i=row?.originIndex
  if(!Number.isInteger(i)||i<0||i>=count||times.has(i)||row.destinationIndex!==0||
   row.condition!=='ROUTE_EXISTS'||!row.status||(row.status.code??0)!==0||
   !Number.isFinite(row.distanceMeters)||row.distanceMeters<0||
   !/^\d+(?:\.\d+)?s$/.test(row.duration))return
  times.set(i,Number(row.duration.slice(0,-1)))
 }
 let best=0
 for(let i=1;i<count;i++)if(times.get(i)<times.get(best))best=i
 return {index:best,seconds:Array.from({length:count},(_,i)=>times.get(i))}
}

export function embedUrl(key,origin,target){
 const coords=p=>Number.isFinite(p?.lat)&&Number.isFinite(p.lon)?p.lat+','+p.lon:null
 const destination=target.placeId?'place_id:'+target.placeId:coords(target)
 if(!key||!coords(origin)||!destination)return
 const params=new URLSearchParams({
  key,origin:coords(origin),destination,mode:'walking',language:'ja',region:'JP'})
 if(coords(target)&&distance(origin,target)<=220){
  // 上部の出発・到着欄が短い徒歩ルートにかぶらないよう、地図の中心を北に寄せる。
  const lat=(origin.lat+target.lat)/2+0.00038
  const lon=(origin.lon+target.lon)/2
  params.set('center',lat.toFixed(6)+','+lon.toFixed(6))
  params.set('zoom','17')
 }
 return 'https://www.google.com/maps/embed/v1/directions?'+params
}

export function bindSearch(input,search){
 let searched
 function run(composing){
  searched=composing?undefined:input.value.trim()
  search(composing)
 }
 function submit(){
  if(input.value.trim()&&input.value.trim()!==searched)run(false)
 }
 input.addEventListener('input',e=>{
  if(e.isComposing||!input.value.trim()||input.value.trim()!==searched)run(!!e.isComposing)
 })
 input.addEventListener('compositionend',submit)
 input.addEventListener('blur',submit)
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing)submit()
 })
 return {submit,reset(){searched=input.value.trim()}}
}

export function session(client,{addresses=false}={}){
 let timer,controller,token,count=0
 const cache=new Map(),extra=new Map()
 function cancel(){clearTimeout(timer);controller?.abort()}
 function reset(){cancel();token=null;count=0;cache.clear();extra.clear()}
 function search(input,groups,center,composing,show,{town=false,submitted=false,hasLocal=false}={}){
  cancel()
  if(!input){reset();return}
  if(composing)return
  const c=controller=new AbortController()
  const deliver=result=>{if(!c.signal.aborted)show(result)}
  // 番地を含む行き先は、明示的に「探す」を押した場合だけ送る。
  const address=addressInput(input)
  const explicit=address&&!addresses&&submitted
  if(!(addresses&&town)&&!eligible(input,groups,addresses||explicit))return client.ready.then(()=>deliver({items:[]}))
  timer=setTimeout(async()=>{
   await client.ready
   if(c.signal.aborted)return
   if(!client.enabled())return deliver({items:[]})
   const error=client.unavailable(true)
   if(error)return deliver({items:[],error})
   let result=cache.get(input)
   if(!result&&!explicit){
    if(count>=8&&!submitted)return deliver({items:[],error:'「探す」を押すと、入力した名前で検索できます。'})
    count++
    result=await client.predict(input,token??=crypto.randomUUID(),center,c.signal)
    if(c.signal.aborted)return
    if(result.error)return deliver(result)
    cache.set(input,result)
   }
   const matches=(result?.items||[]).filter(g=>!outside(g))
   const expand=client.searchPlaces&&!town&&(explicit||!address&&(submitted||alternateName(input)||
    !hasLocal&&!matches.length&&[...input].length>=3))
   if(!expand)return deliver({items:matches})
   let found=extra.get(input)
   if(!found){
    if(!submitted){
     // 入力途中の断片ごとに追加検索しない。
     await new Promise(resolve=>setTimeout(resolve,400))
     if(c.signal.aborted)return
    }
    found=await client.searchPlaces(input,center,c.signal,!matches.length)
    if(c.signal.aborted)return
    if(!found.error)extra.set(input,found)
   }
   const seen=new Set()
   const ordered=alternateName(input)?[...found.items,...matches]:[...matches,...found.items]
   const items=ordered.filter(g=>{
    if(seen.has(g.placeId))return false
    seen.add(g.placeId)
    return true
   })
   deliver({items,error:items.length?undefined:found.error})
  },submitted?0:350)
 }
 return {search,cancel,reset}
}

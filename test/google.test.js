import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {googleClient,keyName,session,eligible,outside,embedUrl} from '../js/google.js'
import {buildSite} from '../tools/site.mjs'
import {places} from '../js/places.js'
import stations from '../data/stations.json' with {type:'json'}

const read=file=>readFileSync(file,'utf8')
const secret='dummy-only-123'
const prediction={placePrediction:{placeId:'abc',structuredFormat:{mainText:{text:'平和ビル'},secondaryText:{text:'愛知県名古屋市'}}}}
const answer=data=>({ok:true,json:async()=>data})
const tick=()=>new Promise(resolve=>setImmediate(resolve))
function mock(t,key=secret){
 const store=new Map(),calls=[]
 const state={online:true,status:200,store,calls}
 for(const [name,value] of Object.entries({
  navigator:{get onLine(){return state.online},userAgent:'Windows'},
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  fetch:async(url,options)=>{
   if(url==='./data/google.json'){
    assert.equal(options.cache,'no-store')
    return answer({key})
   }
   calls.push({url,options})
   const status=state.statuses?.shift()??state.status
   if(status!==200)return {status}
   if(state.matrix)return answer(state.matrix)
   return answer(options.method==='GET'?{id:'abc',location:{latitude:35.17,longitude:136.9}}:
    {suggestions:Array(6).fill(prediction)})
  }
 })){
  const old=Object.getOwnPropertyDescriptor(globalThis,name)
  Object.defineProperty(globalThis,name,{configurable:true,value})
  t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
 }
 return state
}
const points=[{lat:35,lon:136},{lat:35.1,lon:136}]
test('候補地図は中心と縮尺だけを指定し、未設定時は埋め込まない',async t=>{
 const state=mock(t),client=googleClient()
 assert.equal(client.area(points[0],15),undefined)
 await client.ready
 const url=new URL(client.area({...points[0],name:'テスト',placeId:'123'},15))
 assert.equal(url.origin+url.pathname,'https://www.google.com/maps/embed/v1/view')
 assert.equal(url.searchParams.get('center'),'35.0000000,136.0000000')
 assert.equal(url.searchParams.get('zoom'),'15')
 assert.equal(url.searchParams.get('key'),secret)
 assert.deepEqual([...url.searchParams.keys()].sort(),['center','key','language','region','zoom'])
 assert.equal(client.area({},15),undefined)
 assert.equal(client.area(points[0],100),undefined)
 assert.equal(state.calls.length,0)
})
test('周辺のバス停は必要な項目だけ取得し、回数を制限しない',async t=>{
 const state=mock(t),client=googleClient(),center=points[0]
 const location={latitude:35,longitude:136}
 const place={id:'bus1',location,displayName:{text:'公園前（バス）'}}
 state.matrix={places:['（バス）','(バス)','（バス停）','バス停'].map((suffix,i)=>
  ({...place,displayName:{text:i+' '+suffix}})).concat([null,{...place,id:''},{...place,displayName:{text:'バス停'}},
   {...place,location:{latitude:36,longitude:136}}])}
 for(const p of [null,{}, {lat:91,lon:0},{lat:0,lon:Infinity}])assert.deepEqual(await client.busStops(p),[])
 state.online=false
 await client.busStops(center)
 state.online=true
 await client.busStops(center,AbortSignal.abort())
 assert.equal(state.calls.length,0)
 const stops=await client.busStops(center)
 assert.deepEqual(stops.map(s=>s.name),['0','1','2','3'])
 assert.equal(stops[0].count,null)
 assert.equal(stops[0].operators,null)
 const {url,options}=state.calls[0]
 assert.equal(url,'https://places.googleapis.com/v1/places:searchNearby')
 assert.equal(options.method,'POST')
 assert.equal(options.headers['X-Goog-FieldMask'],'places.id,places.location,places.displayName')
 assert.equal(options.headers['X-Goog-Api-Key'],secret)
 assert.equal(options.referrerPolicy,'strict-origin-when-cross-origin')
 assert.deepEqual(JSON.parse(options.body),{includedTypes:['bus_stop'],rankPreference:'DISTANCE',maxResultCount:20,
  locationRestriction:{circle:{center:location,radius:500}},languageCode:'ja',regionCode:'JP'})
 await Promise.all(Array.from({length:10},()=>googleClient().busStops(center)))
 assert.equal(state.calls.length,11)
 assert.equal(state.store.has('nagoya-places-count'),false)
 state.matrix=place
 assert.equal((await client.busDetails(stops[0])).name,'公園前')
 assert.equal(state.calls.at(-1).options.headers['X-Goog-FieldMask'],'id,location,displayName')
 state.status=500
 assert.deepEqual(await client.busStops(center),[])
 assert.equal(state.calls.length,13)
})
test('キーがないときはバス停を問い合わせない',async t=>{
 const state=mock(t,''),client=googleClient()
 assert.deepEqual(await client.busStops(points[0]),[])
 assert.equal(state.calls.length,0)
})
test('出口からの徒歩手順は旧版の利用回数に関係なく取得し、同じ経路の応答は再利用する',async t=>{
 const state=mock(t),client=googleClient(),origin=points[0],target={...origin,placeId:'private'}
 const oldCounter=JSON.stringify({date:new Date(Date.now()+9*3600000).toISOString().slice(0,10),count:30})
 state.store.set('nagoya-routes-count',oldCounter)
 const step={distanceMeters:122,navigationInstruction:{instructions:'左に曲がる',maneuver:'TURN_LEFT'}}
 state.matrix={routes:[{distanceMeters:122,duration:'60.5s',legs:[{steps:[null,step,
  {...step,navigationInstruction:{instructions:'長'.repeat(501)}},{...step,distanceMeters:-1}]}]}]}
 const get=()=>client.directions(origin,target)
 state.online=false
 assert.deepEqual(await get(),{error:'offline'})
 state.online=true
 assert.deepEqual(await client.directions(origin,points[1]),{error:'range'})
 assert.deepEqual(await client.directions(origin),{error:'range'})
 const [a,b]=await Promise.all([get(),get()])
 assert.equal(a,b)
 assert.deepEqual(a.route,{minutes:2,m:122,warnings:[],steps:[{text:'左に曲がる',maneuver:'TURN_LEFT',m:122}]})
 assert.equal(state.calls.length,1)
 const {url,options}=state.calls[0]
 assert.equal(url,'https://routes.googleapis.com/directions/v2:computeRoutes')
 assert.equal(options.method,'POST')
 assert.equal(options.headers['X-Goog-FieldMask'],'routes.distanceMeters,routes.duration,routes.warnings,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction,routes.legs.steps.startLocation,routes.legs.steps.endLocation,routes.legs.steps.polyline.geoJsonLinestring')
 const p={location:{latLng:{latitude:35,longitude:136}}}
 assert.deepEqual(JSON.parse(options.body),{origin:p,destination:{placeId:'private'},travelMode:'WALK',languageCode:'ja',units:'METRIC',polylineEncoding:'GEO_JSON_LINESTRING'})
 await client.directions(origin,origin)
 assert.deepEqual(JSON.parse(state.calls[1].options.body).destination,p)
 for(let i=0;i<29;i++)await client.compare([origin],target)
 assert.equal(state.calls.length,31)
 assert.ok((await client.directions({...origin,lat:35.002},target)).route)
 assert.equal(state.calls.length,32)
 assert.equal(await get(),a)
 assert.equal(state.store.get('nagoya-routes-count'),oldCounter)
 assert.doesNotMatch(JSON.stringify([...state.store]),/private|左に曲がる|136/)
})
test('不明な徒歩手順は出さず、一時的な障害の後は同じ条件で取得できる',async t=>{
 const state=mock(t),p=points[0]
 const r={distanceMeters:100,duration:'30s',legs:[{steps:[{distanceMeters:100,navigationInstruction:{instructions:'直進'}}]}]}
 for(const bad of [null,{}, {...r,legs:[null]}, {...r,duration:[]},{...r,warnings:[{}]},
  {...r,distanceMeters:-1},{...r,legs:[{steps:[{distanceMeters:1,navigationInstruction:{instructions:[]}}]}]}]){
  state.matrix={routes:[bad]}
  assert.deepEqual(await googleClient().directions(p,p),{error:'unavailable'})
 }
 const client=googleClient()
 state.matrix={routes:[r]}
 state.statuses=[503,503]
 assert.deepEqual(await client.directions(p,p),{error:'network'})
 state.statuses=[503,200]
 assert.equal((await client.directions(p,p)).route.steps[0].text,'直進')
 assert.equal(state.calls.length,11)
})
test('個人のキーに権限がない場合は公開キーを使い、通信が戻っても応答は再利用する',async t=>{
 const state=mock(t),client=googleClient(),p=points[0]
 state.store.set(keyName,'personal')
 state.matrix={routes:[{distanceMeters:100,duration:'30s',legs:[{steps:[{distanceMeters:100,navigationInstruction:{instructions:'直進'}}]}]}]}
 state.statuses=[403,200]
 const result=await client.directions(p,p)
 assert.equal(result.route.steps[0].text,'直進')
 assert.deepEqual(state.calls.map(c=>c.options.headers['X-Goog-Api-Key']),['personal',secret])
 assert(!state.store.has('nagoya-routes-count'))
 assert.equal(await client.directions(p,p),result)
 state.statuses=[429]
 assert.deepEqual(await client.directions(p,{...p,placeId:'different'}),{error:'busy'})
 assert.equal(state.calls.length,3)
})
test('徒歩行列の列・行、部分失敗、通信不可、提供元の混雑',async t=>{
 const state=mock(t),client=googleClient()
 const compare=()=>client.compare(points,points[0])
 const row=originIndex=>({originIndex,destinationIndex:0,status:{},condition:'ROUTE_EXISTS',
  duration:originIndex?'45.5s':'90s',distanceMeters:123})
 state.matrix=[row(1),row(0)]
 assert.deepEqual(await compare(),{index:1,seconds:[90,45.5]})
 const {url,options}=state.calls[0]
 assert.equal(url,'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix')
 assert.equal(options.method,'POST')
 assert.equal(options.headers['X-Goog-Api-Key'],secret)
 assert.equal(options.headers['X-Goog-FieldMask'],'originIndex,destinationIndex,status,condition,distanceMeters,duration')
 assert.equal(JSON.parse(options.body).travelMode,'WALK')
 for(const bad of [{status:{code:7}},{condition:'ROUTE_NOT_FOUND'},{originIndex:1},{destinationIndex:2},{duration:''}]){
  state.matrix=[row(1),{...row(0),...bad}]
  assert.equal(await compare(),undefined)
 }
 state.matrix=[row(1)]
 assert.equal(await compare(),undefined)
 state.online=false
 assert.equal(await compare(),undefined)
 assert.equal(state.calls.length,7)
 state.online=true
 state.status=429
 assert.equal(await compare(),undefined)
 state.status=200
 state.matrix=[row(1),row(0)]
 assert.deepEqual(await compare(),{index:1,seconds:[90,45.5]})
 assert.equal(state.calls.length,9)
 assert(!state.store.has('nagoya-routes-count'))
})
test('キーなしの比較と埋め込み、徒歩地図の座標と場所ID',async t=>{
 const state=mock(t,''),client=googleClient()
 assert.equal(await client.compare(points,points[0]),undefined)
 assert.equal(state.calls.length,0)
 assert(!client.embed(...points))
 const url=new URL(embedUrl('key',points[0],{placeId:'a&b'}))
 assert.equal(url.origin+url.pathname,'https://www.google.com/maps/embed/v1/directions')
 assert.deepEqual(Object.fromEntries(url.searchParams),{key:'key',origin:'35,136',destination:'place_id:a&b',mode:'walking',language:'ja',region:'JP'})
 assert.equal(new URL(embedUrl('key',...points)).searchParams.get('destination'),'35.1,136')
 assert.equal(new URL(embedUrl('key',...points)).searchParams.get('center'),null)
 const short=new URL(embedUrl('key',points[0],{lat:35.001,lon:136,placeId:'near'})).searchParams
 assert.equal(short.get('destination'),'place_id:near')
 assert.equal(short.get('center'),'35.000880,136.000000')
 assert.equal(short.get('zoom'),'17')
})
test('変換中・住所・駅名は送らず、350msで候補を取得し同じセッションで確定',async t=>{
 const {calls,store}=mock(t),client=googleClient(),s=session(client)
 await client.ready
 store.set(keyName,'personal')
 t.mock.timers.enable({apis:['setTimeout']})
 const groups=places(stations)
 for(const q of ['栄','刈谷駅','名古屋','中区錦三丁目','名古屋市西区','東1-2'])assert(!eligible(q,groups))
 let result
 const run=(q,ime=false)=>s.search(q,groups,{lat:35,lon:137},ime,r=>result=r)
 run('名古屋平和',true);t.mock.timers.tick(400);await tick()
 run('刈谷駅');t.mock.timers.tick(400);await tick()
 run('平和');t.mock.timers.tick(349);await tick()
 assert.equal(calls.length,0)
 t.mock.timers.tick(1);await tick()
 assert.equal(result.items.length,5)
 const {options}=calls[0],body=JSON.parse(options.body)
 assert.equal(options.headers['X-Goog-Api-Key'],'personal')
 assert.deepEqual(body.locationBias.circle,{center:{latitude:35,longitude:137},radius:50000})
 assert.equal(options.headers['X-Goog-FieldMask'],'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat')
 for(const q of ['平和ビル','平和']){run(q);t.mock.timers.tick(350);await tick()}
 assert.equal(calls.length,2)
 assert(options.signal.aborted)
 assert.equal(JSON.parse(calls[1].options.body).sessionToken,body.sessionToken)
 const {place}=await client.details(result.items[0])
 assert.equal(place.name,'平和ビル')
 assert.equal(calls[2].options.headers['X-Goog-FieldMask'],'id,location')
 assert.equal(new URL(calls[2].url).searchParams.get('sessionToken'),body.sessionToken)
 assert(!JSON.stringify([place,calls.map(c=>c.url)]).includes('personal'))
 for(let i=0;i<9;i++){run('平和'+i);t.mock.timers.tick(350);await tick()}
 assert.equal(calls.length,9)
 assert.match(result.error,/探す/)
 s.search('平和ビル本館',groups,undefined,false,r=>result=r,{submitted:true})
 t.mock.timers.tick(0);await tick()
 assert.equal(result.items[0].placeId,'abc')
 assert.equal(JSON.parse(calls[9].options.body).input,'平和ビル本館')
 assert(outside({lat:35,lon:136,address:'滋賀県大津市'}))
})
for(const status of [400,403,429])test(status+' とオフラインでは繰り返し送信しない',async t=>{
 const state=mock(t),client=googleClient()
 state.online=false
 assert.match((await client.predict('平和')).error,/オフライン/)
 state.online=true;state.status=status
 const first=await client.predict('平和')
 assert(!JSON.stringify(first).includes(secret))
 const next=await (status===429?googleClient():client).predict('名古屋平和')
 assert.equal(first.error,next.error)
 assert.equal(state.calls.length,1)
})
test('1日100回の候補上限をページをまたいで適用',async t=>{
 const {calls}=mock(t),client=googleClient()
 for(let i=0;i<100;i++)await client.predict('テスト')
 assert.match((await googleClient().predict('テスト')).error,/今日/)
 assert.equal(calls.length,100)
})
test('CSP・公開対象・空の原本・公開用の複製だけにキーを挿入',t=>{
 for(const p of ['index.html','about.html','setup.html']){
  assert.match(read(p),/connect-src 'self' https:\/\/places\.googleapis\.com https:\/\/routes\.googleapis\.com; frame-src https:\/\/www\.google\.com"/)
  assert.match(read(p),/strict-origin-when-cross-origin/)
  assert.doesNotMatch(read(p),/<script[^>]+src="https:/)
 }
 assert.match(read('about.html'),/type="password"/)
 assert.doesNotMatch(read('sw.js').split('const assets=')[1].split('self.addEventListener')[0],/google\.json/)
 const root=mkdtempSync(join(tmpdir(),'norikae-'))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 for(const key of ['',secret]){
  const dir=join(root,key?'shared':'empty')
  buildSite(dir,key)
  assert.deepEqual(readdirSync(dir).sort(),['.nojekyll','about.html','css','data','icons','index.html','js','manifest.webmanifest','releases','safari.html','setup.html','sw.js'])
  assert.match(read(join(dir,'js/navitime.user.js')),/@grant\s+GM\.getTab/)
  assert.deepEqual(JSON.parse(read(join(dir,'data/google.json'))),{key})
 }
 assert.equal(read('data/google.json').trim(),'{"key":""}')
})
test('遅れて返った候補は一覧に戻さず、確定後はセッションを更新',async t=>{
 const pending=[],shown=[]
 const client={ready:Promise.resolve(),enabled:()=>true,unavailable:()=>null,
  predict:(input,token)=>new Promise(resolve=>pending.push({input,token,resolve}))}
 const lookup=session(client)
 t.mock.timers.enable({apis:['setTimeout']})
 async function run(q){
  lookup.search(q,[],undefined,false,r=>shown.push(r.items[0]))
  t.mock.timers.tick(350);await tick()
 }
 await run('平和');await run('平和ビル')
 pending[1].resolve({items:['現在']});pending[0].resolve({items:['過去']})
 await tick()
 assert.deepEqual(shown,['現在'])
 lookup.reset();await run('平和')
 assert.notEqual(pending[0].token,pending[2].token)
})
test('共通キーのある設定画面は折りたたみ、試行は1回、個人キーを表示しない',async t=>{
 const state=mock(t),nodes={},get=id=>nodes[id]??={value:''}
 const old=Object.getOwnPropertyDescriptor(globalThis,'document')
 Object.defineProperty(globalThis,'document',{value:{getElementById:get},configurable:true})
 t.after(()=>old?Object.defineProperty(globalThis,'document',old):delete globalThis.document)
 await import('../js/settings.js?test')
 assert.equal(get('personal').open,false)
 get('key').value='private-test'
 get('storeKey').onclick()
 assert.equal(get('key').value,'')
 assert.equal(state.store.get(keyName),'private-test')
 state.status=403
 await get('testKey').onclick()
 assert.equal(state.calls.length,1)
 const {url,options}=state.calls[0]
 assert.equal(JSON.parse(options.body).input,'名古屋駅')
 assert.equal(options.headers['X-Goog-Api-Key'],'private-test')
 assert.doesNotMatch(JSON.stringify([nodes,url,options.body]),/private-test|dummy-only/)
 get('deleteKey').onclick()
 assert(!state.store.has(keyName))
})

test('行政区名を含む施設は検索し、行政区だけの入力や番地は除く',()=>{
 const groups=places(stations)
 for(const q of ['東海市役所','東海市芸術劇場','中村区役所','瑞穂区民センター','町田商店'])assert(eligible(q,groups),q)
 for(const q of ['東海市','中村区','知多郡','東浦町','飛島村','本町２丁目','栄3番地','錦１－２'])assert(!eligible(q,groups),q)
})

test('屋外は指定範囲を検索し、構内の写真は指定したパノラマだけを表示する',async t=>{
 mock(t)
 const client=googleClient()
 await client.ready
 const view={location:{lat:35.14256,lon:136.89914},heading:269,radius:15}
 const url=new URL(client.panorama(view))
 assert.equal(url.origin+url.pathname,'https://www.google.com/maps/embed/v1/streetview')
 assert.equal(url.searchParams.get('location'),'35.14256,136.89914')
 assert.equal(url.searchParams.get('heading'),'269')
 assert.equal(url.searchParams.get('source'),'outdoor')
 assert.equal(url.searchParams.get('radius'),'15')
 assert(!url.searchParams.has('pano'))
 const approach=new URL(client.panorama({...view,turn:'TURN_LEFT'})).searchParams
 assert.equal(approach.get('pitch'),'-6')
 assert.equal(approach.get('fov'),'95')
 assert.equal(new URL(client.panorama({pano:'known',turn:'TURN_RIGHT',heading:220,pitch:-3})).searchParams.get('pitch'),'-3')
 assert.equal(client.panorama({...view,turn:'TURN_LEFT',pitch:NaN}),undefined)
 const id=new URL(client.panorama({heading:80,pano:'pin_123'})).searchParams
 assert.equal(id.get('pano'),'pin_123')
 assert(!id.has('location')&&!id.has('source'))
 for(const invalid of [{location:{lat:95,lon:1}},{heading:NaN},{radius:0},{radius:50},{pano:'bad id'}]){
  assert.equal(client.panorama({...view,...invalid}),undefined)
 }
})

test('改行した最終区間の道路名と目的地の左右を保持し、不正な制御文字は拒否する',async t=>{
 const state=mock(t)
 const make=instructions=>({distanceMeters:60,navigationInstruction:{instructions,maneuver:'TURN_RIGHT'}})
 const first='右折して金山線支線第1号に入る',second='目的地は前方左側です'
 const steps=[make(first+'\r\n'+second),make(first+'\x00'+second)]
 state.matrix={routes:[{distanceMeters:60,duration:'50s',legs:[{steps}]}]}
 const result=await googleClient().directions(points[0],points[0])
 assert.deepEqual(result.route.steps.map(s=>s.text),[first+'\n'+second])
})

test('地域外の候補しか出ないときだけ名古屋を補って検索し、選択時は同じ位置を使う',async t=>{
 const state=mock(t),client=googleClient(),lookup=session(client)
 await client.ready
 t.mock.timers.enable({apis:['setTimeout']})
 const tokyo={placePrediction:{placeId:'other',structuredFormat:{mainText:{text:'別支店'},secondaryText:{text:'東京都世田谷区'}}}}
 state.matrix={suggestions:[tokyo]}
 let rows
 const run=(q,submitted=false)=>lookup.search(q,[],undefined,false,r=>rows=r,{submitted})
 run('おみせ')
 t.mock.timers.tick(350);await tick()
 assert.equal(state.calls.length,1)
 const shop={id:'shop_1',displayName:{text:'SHOP'},formattedAddress:'愛知県名古屋市中区錦',
  location:{latitude:35.17,longitude:136.91}}
 state.matrix={places:[shop,{...shop,id:'other',formattedAddress:'東京都渋谷区'},shop,null,{id:'abc'}]}
 t.mock.timers.tick(400);await tick()
 assert.equal(state.calls.length,2)
 const extra=state.calls[1]
 assert.match(extra.url,/:searchText$/)
 assert.equal(JSON.parse(extra.options.body).textQuery,'名古屋 おみせ')
 assert.equal(JSON.parse(extra.options.body).sessionToken,undefined)
 assert.deepEqual(rows.items.map(g=>g.name),['SHOP'])
 const {place}=await client.details(rows.items[0])
 assert.deepEqual(place,{placeId:'shop_1',input:'おみせ',name:'SHOP',lat:35.17,lon:136.91,landmark:true})
 run('おみせ',true);t.mock.timers.tick(0);await tick()
 assert.equal(state.calls.length,2)
 run('三重県の店舗',true);t.mock.timers.tick(0);await tick()
 assert.equal(JSON.parse(state.calls.at(-1).options.body).textQuery,'三重県の店舗')
})

test('住所は行き先で入力しただけでは送らず、探すを押すと番地まで検索できる',async t=>{
 const state=mock(t),client=googleClient(),lookup=session(client)
 await client.ready
 t.mock.timers.enable({apis:['setTimeout']})
 const search=(q,submitted)=>lookup.search(q,[],undefined,false,()=>{},{submitted})
 search('錦３丁目１４−２１',false)
 t.mock.timers.tick(800);await tick()
 assert.equal(state.calls.length,0)
 search('錦３丁目１４−２１',true)
 t.mock.timers.tick(0);await tick()
 assert.equal(state.calls.length,1)
 assert.match(state.calls[0].url,/:searchText$/)
 assert.equal(JSON.parse(state.calls[0].options.body).textQuery,'名古屋 錦3丁目14-21')
})

test('施設の追加検索の応答が遅れても新しい検索に混ぜない。通常候補は重複させない',async t=>{
 const pending=[],seen=[]
 const item={name:'喫茶店',address:'愛知県',placeId:'a'}
 const lookup=session({ready:Promise.resolve(),enabled:()=>true,unavailable:()=>null,
  predict:async()=>({items:[item]}),
  searchPlaces:(q,center,signal)=>new Promise(resolve=>pending.push({q,signal,resolve}))})
 t.mock.timers.enable({apis:['setTimeout']})
 const run=async q=>{
  lookup.search(q,[],undefined,false,r=>seen.push(r.items),{submitted:true})
  t.mock.timers.tick(0);await tick()
 }
 await run('珈琲')
 await run('喫茶')
 assert(pending[0].signal.aborted)
 const next={name:'喫茶別館',placeId:'b'}
 pending[1].resolve({items:[item,next]})
 pending[0].resolve({items:[{name:'古い結果',placeId:'c'}]})
 await tick()
 assert.deepEqual(seen,[[item,next]])
})

test('追加検索のみ利用不可のときも、入力補完と選択は続けられる',async t=>{
 const state=mock(t),client=googleClient()
 state.statuses=[403,200,200]
 assert.match((await client.searchPlaces('おみせ')).error,/追加検索/)
 const result=await client.predict('おみせ')
 assert.equal(result.items[0].placeId,'abc')
 assert.equal((await client.details(result.items[0])).place.name,'平和ビル')
})

test('海外式の住所は日本語の順番で階数まで表示する。並びが曖昧な場合は元の表記を使う',async t=>{
 const state=mock(t),client=googleClient()
 const parts=['subpremise','premise','sublocality_level_4','sublocality_level_3','sublocality_level_2','sublocality_level_1','locality','administrative_area_level_1']
 const addressComponents=['3F','６','５','１丁目','本町','中区','名古屋市','愛知県'].map((longText,i)=>({longText,types:[parts[i]]}))
 const formattedAddress='3F, １丁目-５-６ 本町 中区 名古屋市 愛知県'
 const shop={id:'place',displayName:{text:'店舗'},formattedAddress,addressComponents,location:{latitude:35.17,longitude:136.91}}
 state.matrix={places:[shop,{...shop,id:'place2',addressComponents:[]}]}
 const {items}=await client.searchPlaces('店舗')
 assert.equal(items[0].address,'愛知県名古屋市中区本町1丁目5-6 3F')
 assert.equal(items[1].address,formattedAddress)
})

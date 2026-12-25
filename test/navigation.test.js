import test from 'node:test'
import assert from 'node:assert/strict'
import {device,walkingUrl,navigationStep,navigation} from '../js/navigation.js'
import {places,suggest} from '../js/places.js'
import stations from '../data/stations.json' with {type:'json'}

const point={name:'現在地',lat:35.1,lon:136.9,gps:true}
test('端末別の徒歩URLは出発地を指定しない',()=>{
 assert.equal(device({userAgent:'Android'}),'android')
 assert.equal(device({userAgent:'iPhone'}),'ios')
 assert.equal(device({platform:'MacIntel',maxTouchPoints:5}),'ios')
 assert.equal(device({userAgent:'Windows'}),'pc')
 const web='https://www.google.com/maps/dir/?api=1&destination=35.1,136.9&travelmode=walking'
 assert.equal(walkingUrl('pc',null,point),web)
 assert.equal(walkingUrl('android',null,point),web+'&dir_action=navigate')
 assert.equal(walkingUrl('android','other',point),'geo:35.1,136.9?q=35.1,136.9('+encodeURIComponent(point.name)+')')
 assert.equal(walkingUrl('ios','google',point),'comgooglemaps://?daddr=35.1,136.9&directionsmode=walking')
 assert.equal(walkingUrl('ios','apple',point),'https://maps.apple.com/?daddr=35.1,136.9&dirflg=w')
})
test('駅からの自由入力を1つの検索語として渡す',()=>{
 const name='栄 A&B #3? + /名古屋=駅'
 for(const [os,app,key] of [['ios','apple','daddr'],['ios','google','daddr'],['android','other','q'],['android',null,'destination'],['pc',null,'destination']]){
  const url=new URL(walkingUrl(os,app,{name}))
  assert.equal(url.searchParams.get(key),name)
  assert.equal(url.hash,'')
 }
})
test('駅の改札、バス停、施設、現在地、徒歩だけ、乗りかえの表示位置',()=>{
 const groups=places(stations),station=suggest(groups,'名古屋港')[0]
 const facility=suggest(groups,'なごやこうすいぞくかん')[0]
 const stop=suggest(groups,'高辻')[0]
 const subway={kind:'subway',to:{name:station.name}},walk={kind:'walk'},bus={kind:'bus',from:stop,to:stop}
 assert.deepEqual(navigationStep([subway,walk],1,station),{station:true})
 assert.equal(navigationStep([subway,walk],1,station,'JR'),undefined)
 assert.deepEqual(navigationStep([subway,walk],1,facility),{prefix:'出口を出た',target:{name:'名古屋港水族館'}})
 assert.deepEqual(navigationStep([walk],0,station),{prefix:'',target:station})
 assert.deepEqual(navigationStep([bus],0,stop),{station:true,bus:true})
 assert.deepEqual(navigationStep([{...bus,b:stop.ids[0]},walk],1,stop),{station:true,bus:true})
 assert.deepEqual(navigationStep([{...bus,b:-1},walk],1,stop),{prefix:'バスを降りた',target:stop})
 assert.deepEqual(navigationStep([bus,walk],1,point),{prefix:'バスを降りた',target:point})
 assert.deepEqual(navigationStep([subway,walk],1,point),{prefix:'出口を出た',target:point})
 assert.deepEqual(navigationStep([subway,walk,bus],1,point),{prefix:'出口を出た',target:stop})
 assert.equal(navigationStep([subway,walk,subway],1,point),undefined)
 assert.equal(navigationStep([walk,bus],0,point),undefined)
 assert.equal(navigationStep([bus,walk,bus],1,point),undefined)
})
test('初回選択、再読込、自動起動、変更、未起動の選び直し、非表示後の復帰',t=>{
 const values=new Map(),choices=[],updates=[],opened=[]
 const doc=new EventTarget(),win=new EventTarget()
 win.open=(...args)=>opened.push(args)
 const mocks={document:doc,window:win,location:{},localStorage:{
  getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)
 }}
 for(const [key,value] of Object.entries(mocks)){
  const old=Object.getOwnPropertyDescriptor(globalThis,key)
  t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  Object.defineProperty(globalThis,key,{value,configurable:true})
 }
 t.mock.timers.enable({apis:['setTimeout']})
 const create=()=>navigation('ios',(...args)=>choices.push(args),v=>updates.push(v))
 const first=create()
 first.open(point)
 assert.deepEqual(choices.pop(),[point,false])
 assert.equal(location.href,undefined)
 first.select(point,'apple')
 assert.equal(location.href,walkingUrl('ios','apple',point))
 const next=create()
 assert(next.hasChoice())
 next.open({name:'栄'})
 assert.equal(location.href,walkingUrl('ios','apple',{name:'栄'}))
 next.change()
 assert(!create().hasChoice())
 next.open(point)
 assert.deepEqual(choices.pop(),[point,false])
 next.select(point,'google')
 assert.equal(location.href,walkingUrl('ios','google',point))
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));doc.hidden=false
 t.mock.timers.tick(3000)
 assert.equal(choices.length,0)
 next.open(point)
 t.mock.timers.tick(3000)
 assert.deepEqual(choices,[[point,true]])
 assert(!create().hasChoice())
 assert.equal(updates.at(-1),false)
 assert.equal(opened.length,0)
 navigation('pc').open(point)
 assert.deepEqual(opened,[[walkingUrl('pc',null,point),'_blank','noopener,noreferrer']])
})

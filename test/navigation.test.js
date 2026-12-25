import test from 'node:test'
import assert from 'node:assert/strict'
import {device,walkingUrl,navigation} from '../js/navigation.js'
const point={name:'目的地',lat:35.1,lon:136.9}
test('端末別の徒歩URLは出発地を指定しない',()=>{
 assert.equal(device({userAgent:'Android'}),'android')
 assert.equal(device({userAgent:'iPhone'}),'ios')
 assert.equal(device({platform:'MacIntel',maxTouchPoints:5}),'ios')
 assert.equal(device({userAgent:'Windows'}),'pc')
 const web='https://www.google.com/maps/dir/?api=1&destination=35.1,136.9&travelmode=walking'
 assert.equal(walkingUrl('pc',null,point),web)
 assert.equal(walkingUrl('android',null,point),web+'&dir_action=navigate')
 assert.equal(walkingUrl('android','other',point),'geo:35.1,136.9?q=35.1,136.9('+encodeURIComponent(point.name)+')')
 assert.equal(walkingUrl('ios','google',point),web+'&dir_action=navigate')
 const link=new URL(walkingUrl('ios','google',{...point,placeId:'dest'}))
 assert.equal(link.searchParams.get('destination_place_id'),'dest')
 assert(!link.searchParams.has('origin'))
 assert.equal(walkingUrl('ios','apple',point),'https://maps.apple.com/?daddr=35.1,136.9&dirflg=w')
})
test('駅からの自由入力を1つの検索語として渡す',()=>{
 const name='栄 A&B #3? + /名古屋=駅'
 for(const [os,app,key] of [['ios','apple','daddr'],['ios','google','destination'],['android','other','q'],['android',null,'destination'],['pc',null,'destination']]){
  const url=new URL(walkingUrl(os,app,{name}))
  assert.equal(url.searchParams.get(key),name)
  assert.equal(url.hash,'')
 }
})
test('地図アプリの初回選択、再読込、起動、変更',t=>{
 const values=new Map(),choices=[],updates=[],opened=[]
 const win=new EventTarget()
 win.open=(...args)=>opened.push(args)
 const mocks={window:win,location:{},localStorage:{
  getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)
 }}
 for(const [key,value] of Object.entries(mocks)){
  const old=Object.getOwnPropertyDescriptor(globalThis,key)
  t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  Object.defineProperty(globalThis,key,{value,configurable:true})
 }
 const create=()=>navigation('ios',(...args)=>choices.push(args),v=>updates.push(v))
 const first=create()
 first.open(point)
 assert.deepEqual(choices.pop(),[point])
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
 assert.deepEqual(choices.pop(),[point])
 next.select(point,'google')
 assert.equal(location.href,walkingUrl('ios','google',point))
 next.open(point)
 assert.deepEqual(choices,[])
 assert(create().hasChoice())
 assert.equal(updates.at(-1),true)
 assert.equal(opened.length,0)
 navigation('pc').open(point)
 assert.deepEqual(opened,[[walkingUrl('pc',null,point),'_blank','noopener,noreferrer']])
})

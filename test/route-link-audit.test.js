import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import mall from '../data/underground.json' with {type:'json'}
import transfers from '../data/transfers.json' with {type:'json'}
import bus from '../data/bus-stops.json' with {type:'json'}
import {places,norm} from '../js/places.js'
import {network,choices} from '../js/lines.js'
import {exitLabel} from '../js/exits.js'
import {parseItinerary} from '../js/itinerary.js'
import {routeLinks} from '../js/route-link.js'

// 送信側と受信側で独立した駅・停留所のオブジェクトを使う。
function device(){
 const groups=places({...data,underground:mall,terminals:transfers.terminals})
 const net=network(data,groups)
 net.terminals=transfers.terminals
 net.busStops=bus.stops.map(([name,lat,lon,count,,operators])=>({
  name,lat,lon,count,operators,bus:true,keys:[norm(name),norm(name+'バス停')]
 }))
 return {groups,net,links:routeLinks(net,groups,{...guide,links:data.links})}
}
const {groups,net,links}=device(),receiver=device()
const store=groups.find(g=>g.name==='名古屋三越 栄店')
function reopen(input,label){
 const hash=links.encode({lift:false,conditions:{mode:'now'},...input})
 assert.ok(hash,label)
 const state=receiver.links.decode(hash)
 assert.ok(state,label)
 return state
}
const walk=(station,goal,exit)=>reopen({nodes:[{station,onFoot:true},{}],rides:[],goal,exit},station.name+' → '+goal.name)

test('LINEのリンクだけで全駅・全バス停からの徒歩案内を復元し、同名の地点を区別する',t=>{
 assert.ok(net.stations.length>=747&&net.busStops.length>=2271)
 for(const station of [...net.stations,...net.busStops]){
  const {nodes,goal}=walk(station,store)
  const origin=nodes[0].station
  assert.ok(nodes[0].onFoot,station.name)
  assert.equal(origin.name,station.name)
  assert.equal(!!origin.bus,!!station.bus,station.name)
  assert.equal(origin.lat,station.lat,station.name)
  assert.equal(origin.lon,station.lon,station.name)
  assert.equal(goal.name,store.name)
 }
 t.diagnostic(net.stations.length+'駅・'+net.busStops.length+'バス停からの徒歩リンク')
})

test('同じ駅間で複数の鉄道経路を選べる全区間で、選んだ路線と方面が一致する',t=>{
 let pairs=0,count=0
 const nagoya=new Set()
 for(const from of net.stations)for(const to of net.stations){
  if(from===to)continue
  const options=choices(net,from,to)
  if(options.length<2)continue
  pairs++
  for(const ride of options){
   const label=from.name+' → '+to.name+' '+ride.id
   const {nodes}=reopen({nodes:[{station:from},{station:to}],rides:[ride]},label)
   const [a,b]=nodes
   // app.js の selected() と同じく、受信端末の候補から lineId で区間を引き直す。
   const selected=choices(receiver.net,a.station,b.station).find(r=>r.id===a.lineId)
   assert.equal(selected?.id,ride.id,label)
   assert.equal(selected.from.name,ride.from.name,label)
   assert.equal(selected.to.name,ride.to.name,label)
   assert.equal(selected.previous,ride.previous,label)
   if(from.name==='名古屋'&&to.name==='金山')nagoya.add(selected.id)
   count++
  }
 }
 assert.ok(nagoya.size>=2)
 t.diagnostic(pairs+'組・'+count+'通りの路線と方面')
})

test('地下街の接続口・地下街の中心・バスターミナルの構内案内を別端末で復元する',t=>{
 const points=groups.filter(g=>g.mallExit||g.center||g.ways)
 assert.ok(points.some(g=>g.mallExit)&&points.some(g=>g.center)&&points.some(g=>g.ways))
 for(const target of points){
  const station=net.stations.find(g=>g.name===(target.mallStation||'名古屋'))
  const {goal}=walk(station,target)
  assert.equal(goal.name,target.name)
  assert.equal(goal.mallExit,target.mallExit,target.name)
  assert.equal(goal.center,target.center,target.name)
  assert.deepEqual(goal.ways,target.ways,target.name)
 }
 t.diagnostic(points.length+'件の地下街・ターミナル')
})

test('栄駅の番号出口を目的地にした場合と、店までの途中に地下街の出口を選んだ場合を区別する',()=>{
 const station=net.stations.find(g=>g.name==='栄')
 const {lat,lon}=guide.exits.栄['10']
 const {goal}=walk(station,{name:'栄駅 '+exitLabel('10'),exitStation:'栄',exitNumber:'10',lat,lon})
 assert.equal(goal.exitStation,'栄')
 assert.equal(goal.exitNumber,'10')
 const exit='セントラルパーク 10A出口'
 const state=walk(station,store,exit)
 assert.equal(state.exit,exit)
 assert.equal(state.goal.name,store.name)
})

test('到着ホームやバス乗り場の記載がなくても名鉄名古屋から市バスへの乗換を復元する',()=>{
 const text='▽16:52発【聚楽園】\n｜2・3番のりば 名鉄常滑・空港線 準急 新鵜沼行\n△17:11着【名鉄名古屋】\n｜徒歩\n▽17:21発【名古屋駅（名古屋市営バスターミナル）】\n｜名古屋市営 基幹２ 猪高車庫行\n▼18:04着【光ケ丘】'
 const {nodes}=parseItinerary(text,net)
 const rides=nodes.slice(0,-1).map((n,i)=>n.raw?undefined:choices(net,n.station,nodes[i+1].station,n.hint)[0])
 nodes.at(-1).station={name:'光ケ丘',bus:true}
 nodes[2].bus.boarding=''
 const s=reopen({nodes,rides,lift:true,goal:store,exit:'S8出口'})
 assert.equal(s.nodes[0].lineId,rides[0].id)
 assert.equal(s.nodes[1].arrivalPlatform,undefined)
 assert.equal(s.nodes[1].raw,'徒歩')
 assert.equal(s.nodes[2].terminal.name,'名古屋駅 市バスターミナル')
 assert.equal(s.nodes[2].bus.code,'基幹2')
 assert.equal(s.nodes[2].time,'17:21')
 assert.equal(s.nodes.at(-1).station.name,'光ケ丘')
 assert.equal(s.lift,true)
})

test('現在地や登録先は明示したときだけ含め、途中で欠けた経路は開かない',()=>{
 const gps={gps:true,lat:35.169012,lon:136.908777,name:'現在地'}
 const foot={nodes:[{station:gps,onFoot:true},{}],rides:[],goal:store}
 assert.equal(links.encode(foot),undefined)
 const hash=links.encode(foot,true)
 const origin=receiver.links.decode(hash).nodes[0].station
 assert.equal(origin.lat,gps.lat)
 assert.equal(origin.lon,gps.lon)
 assert.equal(receiver.links.decode(hash.slice(0,-3)),null)
 assert.equal(receiver.links.decode(hash.replace('#r=1.','#r=2.')),null)
 const a=net.stations.find(g=>g.name==='金山'),b=net.stations.find(g=>g.name==='栄')
 const goal={placeId:'ChIJ_example',name:'目的地',address:'送らない住所',input:'検索した文字'}
 const train={nodes:[{station:a},{station:b}],rides:[choices(net,a,b)[0]],goal,exit:'10番出口'}
 for(const slot of ['自宅','職場']){
  const route={...train,slot}
  const hidden=reopen(route)
  assert.equal(hidden.nodes[1].station.name,'栄')
  assert.equal(hidden.goal,undefined)
  assert.equal(hidden.exit,undefined)
  assert.equal(hidden.slot,undefined)
  assert.equal(links.encode({...foot,nodes:[{station:b,onFoot:true},{}],slot}),undefined)
  const full=links.encode(route,true)
  const s=receiver.links.decode(full)
  assert.equal(s.slot,slot)
  assert.equal(s.goal.placeId,goal.placeId)
  assert.equal(s.exit,train.exit)
  assert.doesNotMatch(Buffer.from(full.split('.')[1],'base64url').toString(),/送らない住所|検索した文字/)
 }
})

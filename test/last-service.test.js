import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import busData from '../data/bus-stops.json' with {type:'json'}
import transfers from '../data/transfers.json' with {type:'json'}
import codes from '../data/navitime-codes.json' with {type:'json'}
import {network,choices} from '../js/lines.js'
import {places} from '../js/places.js'
import {parseItinerary} from '../js/itinerary.js'
import {lastPlan,latestService} from '../js/last-service.js'

const net=network(data,places(data))
net.terminals=transfers.terminals
net.busStops=busData.stops.map(([name,lat,lon,,,operators])=>({name,lat,lon,operators,bus:true}))
const code=s=>codes[s.bus?'bus':'rail'][[s.name,s.lat,s.lon].join('/')]
const terminal='名古屋駅（名古屋市営バスターミナル）',taiko='名古屋駅（太閤通口）'
const train='名鉄常滑・空港線 急行 新鵜沼行',bus='名古屋市営 基幹２ 猪高車庫行',metro='地下鉄名城線右回り'

// 駅、停留所、地点コードはアプリの収録データ。時刻は比較のためのテスト値。
function item(...rows){
 const places=rows.map(row=>row[1])
 // Safari連携が渡す形式では、乗換地点は「着」「発」「地名」の順。
 const text=rows.flatMap(([time,name,line,arrival],i)=>{
  if(i===rows.length-1)return [time+' 着',name]
  return [...(arrival?[arrival+' 着']:[]),time+' 発',name,line]
 }).join('\n')
 return {places,text}
}
function plan(sample){
 const {nodes,errors}=parseItinerary(sample.text,net)
 assert.deepEqual(errors,[])
 const rides=nodes.slice(0,-1).map((n,i)=>{
  if(n.raw)return
  const possible=choices(net,n.station,nodes[i+1].station,n.hint)
  assert.equal(possible.length,1)
  return possible[0]
 })
 if(nodes.at(-2).busFrom)nodes.at(-1).station=net.busStops.find(s=>s.name===nodes.at(-1).name)
 const conditions={mode:'departure',date:'2027-01-02',time:'17:10',speed:'125',order:'4',off:['airplane']}
 return lastPlan({nodes,rides,net,conditions,date:conditions.date,code})
}
const mixed=item(['17:10','太田川',train],['17:32','名鉄名古屋','徒歩','17:32'],
 ['17:42',terminal,bus,'17:39'],['18:23','光ケ丘'])
const params=task=>new URL(task.url).searchParams
const clocks=legs=>legs.map(l=>[l.departure,l.arrival])

test('太田川から名鉄名古屋で徒歩乗換、基幹2で光ケ丘へ。通しと各乗車区間を同じ日の終発で検索する',()=>{
 const tasks=plan(mixed)
 assert.deepEqual(tasks.map(t=>t.legs.length),[2,1,1])
 for(const task of tasks){
  const q=params(task)
  assert.deepEqual(['basis','month','day','hour','minute'].map(k=>q.get(k)),['3','2027/01','02','00','00'])
  assert.equal(task.buses.length,2)
 }
 const [whole,rail,local]=tasks
 assert.deepEqual(tasks.map(t=>[params(t).get('orvStationCode'),params(t).get('dnvStationCode')]),[
  ['00005479','00191614'],['00005479','00004372'],['00191447','00191614']
 ])
 assert.equal(params(whole).get('thrStationCode1'),'00004372')
 assert.equal(params(whole).get('thrStationCode2'),'00191447')
 assert.equal(params(whole).has('thrStationCode3'),false)
 assert.equal(params(local).get('sort'),'2')
 assert.equal(params(local).has('thrStationCode1'),false)
 assert.equal(params(whole).get('mtrplbus'),'1')
 assert.equal(params(rail).get('mtrplbus'),'0')
 assert.equal(params(local).get('mtrplbus'),'1')
 assert.equal(local.buses[0],undefined)
})

test('接続できる最終と区間単独の終電・終バスを混ぜない。徒歩の着時刻をバス発車に使わない',()=>{
 const [whole,rail,local]=plan(mixed)
 const connection=item(['22:10','太田川',train],['22:32','名鉄名古屋','徒歩','22:32'],
  ['22:42',terminal,bus.replace('２','2'),'22:39'],['23:23','光ケ丘'])
 const laterTrain=item(['23:20','太田川',train],['23:43','名鉄名古屋'])
 const laterBus=item(['23:00',terminal,bus],['23:41','光ケ丘'])
 const result=latestService(whole,[mixed,connection],net)
 assert.deepEqual([result.departure,result.arrival],['22:10','23:23'])
 assert.deepEqual(clocks(result.legs),[['22:10','22:32'],['22:42','23:23']])
 assert.equal(latestService(whole,[laterTrain,laterBus],net),undefined)
 assert.equal(latestService(rail,[laterTrain],net).departure,'23:20')
 assert.equal(latestService(local,[laterBus],net).departure,'23:00')
})

test('太閤通口と市バスターミナル、別系統、違う降車地を除外する',()=>{
 const [local]=plan(item(['17:42',terminal,bus],['18:23','光ケ丘']))
 const otherStop=item(['23:40',taiko,bus],['00:21','光ケ丘'])
 const [west]=plan(otherStop)
 assert.equal(west.buses[0].name,taiko)
 assert.equal(west.buses[0].lat,35.17096)
 const valid=item(['22:45',terminal,bus],['23:26','光ケ丘'])
 const wrong=[otherStop,item(['23:35',terminal,bus.replace('２','１')],['00:16','光ケ丘']),
  item(['23:25',terminal,bus],['00:06','竹越'])]
 assert.equal(latestService(local,wrong,net),undefined)
 assert.equal(latestService(west,[valid],net),undefined)
 assert.equal(latestService(local,[...wrong,valid],net).departure,'22:45')
})

test('金山で名城線に乗換。到着と次の発車を区別し、逆回りや別の乗換駅を最終にしない',()=>{
 const trip=item(['17:10','太田川',train],['17:32','金山',metro,'17:28'],['17:38','栄'])
 const [whole]=plan(trip)
 assert.equal(params(whole).get('thrStationCode1'),code(net.stations.find(s=>s.name==='金山')))
 assert.equal(params(whole).has('thrStationCode2'),false)
 const valid=item(['23:31','太田川',train],['23:55','金山',metro,'23:49'],['00:02','栄'])
 const reverse=item(['23:37','太田川',train],['23:59','金山','地下鉄名城線左回り','23:55'],['00:50','栄'])
 const different=item(['23:38','太田川',train],['00:01','名鉄名古屋','徒歩','00:01'],
  ['00:11','名古屋','地下鉄東山線','00:08'],['00:16','栄'])
 assert.equal(latestService(whole,[reverse,different],net),undefined)
 const result=latestService(whole,[valid,reverse,different],net)
 assert.deepEqual(clocks(result.legs),[['23:31','23:49'],['23:55','00:02']])
})

test('乗換なしは検索1件。23時台の後に来る0時台・24時台を発時刻順で比較する',()=>{
 const trainAt=(dep,arr)=>item([dep,'金山',metro],[arr,'栄'])
 const tasks=plan(trainAt('17:03','17:10'))
 assert.equal(tasks.length,1)
 const [task]=tasks
 const early=trainAt('23:57','00:04'),late=trainAt('0:03','0:10'),latest=trainAt('24:07','24:14')
 assert.equal(latestService(task,[early,late],net).departure,'00:03')
 assert.equal(latestService(task,[late,early],net).arrival,'00:10')
 assert.equal(latestService(task,[early,latest,late],net).departure,'24:07')
})

test('名古屋から金山まで同じJRの並行路線は混ぜず、同一路線での列車種別の変更は許す',()=>{
 const [task]=plan(item(['17:05','名古屋','JR東海道本線 快速'],['17:09','金山']))
 const other=item(['23:55','名古屋','JR中央本線 普通'],['23:59','金山'])
 const same=item(['23:50','名古屋','JR東海道本線 普通'],['23:54','金山'])
 assert.equal(latestService(task,[other],net),undefined)
 assert.equal(latestService(task,[other,same],net).departure,'23:50')
})

test('徒歩だけの経路では終発を検索しない',()=>{
 assert.deepEqual(plan(item(['17:05','名鉄名古屋','徒歩'],['17:11','名古屋'])),[])
})

test('発着の欠落、本文と地点一覧の不一致、途中駅の欠落は時刻を推測しない',()=>{
 const [task]=plan(mixed)
 const bad=[{text:'',places:[]},{...mixed,text:mixed.text.replace('18:23','18:82')},
  {...mixed,text:mixed.text.replace('17:42 発','17:38 発')},
  {...mixed,places:['太田川',terminal,'光ケ丘']},{...mixed,places:['太田川','金山',terminal,'光ケ丘']}]
 assert.equal(latestService(task,bad,net),undefined)
 assert.equal(latestService(task,[...bad,mixed],net).departure,'17:10')
})

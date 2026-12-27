import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import bus from '../data/bus-stops.json' with {type:'json'}
import {places} from '../js/places.js'
import {network} from '../js/lines.js'
import {arrivalRows,mapView,mapLabels,pinWidths} from '../js/arrival-map.js'

import {compareStop,awardStops} from '../js/stop-comparison.js'
import table from '../data/subway-schedule.json' with {type:'json'}

const net=network(data,places(data))
const {stations}=net
const stops=bus.stops.map(([name,lat,lon,count])=>({name,lat,lon,count,bus:true}))
const at=name=>stations.find(s=>s.name===name)
const stop=name=>stops.find(s=>s.name===name)

test('栄の近くでも駅とバス停を比較でき、同じ乗換拠点の別駅も選択できる',()=>{
 const goal={lat:35.17268,lon:136.90641}
 const rows=arrivalRows(goal,stations,stops,[],at('栄'))
 assert.equal(rows[0].station.name,'桜通大津')
 assert.equal(rows[0].station.bus,true)
 assert.equal(rows.find(r=>r.active).station,at('栄'))
 assert.ok(rows.some(r=>r.station===at('栄町')))
 assert.ok(rows.some(r=>r.station===at('久屋大通')))
 const chosen=arrivalRows(goal,stations,stops,[],rows[0].station)
 assert.equal(chosen.find(r=>r.active).station,rows[0].station)
 assert.deepEqual(chosen.map(r=>r.station),rows.map(r=>r.station))
 assert.deepEqual(arrivalRows(null,stations,stops,[]),[])
 assert.deepEqual(arrivalRows({lat:35,lon:135},stations,stops,[]),[])
})

test('同名の駅とバス停を区別し、重複する追加の停留所をまとめる',()=>{
 const train=at('金山'),bus=stop('金山')
 const extra={...bus,placeId:'test',lon:bus.lon+.00001}
 const rows=arrivalRows(train,stations,stops,[extra],bus)
 assert.deepEqual(rows.filter(r=>r.station.name==='金山').map(r=>r.station),[train,bus])
 assert.equal(rows.filter(r=>r.active).length,1)
 assert.equal(rows.find(r=>r.active).station,bus)
 const {points,zoom}=mapView(train,[{station:train}],288,326)
 assert.equal(zoom,17)
 assert.deepEqual(points,[{x:144,y:163},{x:144,y:163}])
})

test('駅から離れた場所でも最寄り駅と手動選択した降車地を残す',()=>{
 const goal={lat:35.17899,lon:136.97419}
 const rows=arrivalRows(goal,stations,stops,[],at('本山'))
 assert.ok(rows.some(r=>r.station.name==='自由ヶ丘'))
 assert.equal(rows.find(r=>r.active).station.name,'本山')
 const north={station:{lat:goal.lat+.01,lon:goal.lon}}
 const east={station:{lat:goal.lat,lon:goal.lon+.01}}
 const {points:[p,n,e]}=mapView(goal,[north,east],358,360)
 assert.ok(p.x===n.x&&n.y<p.y&&p.y===e.y&&e.x>p.x)
})

test('全駅と全バス停で地図の枠内に収め、狭い画面でも各候補を別々に押せる',t=>{
 const width=288,height=326
 let count=0
 for(const goal of [...stations,...stops]){
  const rows=arrivalRows(goal,stations,stops,[],goal)
  assert.equal(rows.filter(r=>r.active).length,1,goal.name)
  assert.ok(rows.length<=6)
  const {points}=mapView(goal,rows,width,height)
  const labels=mapLabels(points,width,height,pinWidths(rows))
  assert.equal(labels.length,points.length)
  for(const {x,y} of points)assert.ok(x>0&&x<width&&y>46&&y<height-65)
  for(const [i,a] of labels.entries()){
   assert.ok(a.x>=0&&a.x+a.w<=width&&a.y>=0&&a.y+a.h<=height-65,goal.name)
   assert.ok(a.x>=130||a.y>=46,goal.name)
   assert.ok(!points.some(p=>a.x<p.x&&p.x<a.x+a.w&&a.y<p.y&&p.y<a.y+a.h),goal.name)
   if(i)assert.ok(a.w>=44&&a.h>=44)
   for(const b of labels.slice(i+1)){
    assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,goal.name)
   }
  }
  count+=rows.length
 }
 t.diagnostic(stations.length+'駅・'+stops.length+'バス停、計'+count+'候補の位置とタップ範囲を検査')
})

test('最寄りと到着目安・乗換回数を別に比較し、同率は併記、時刻が不明なら対象外',()=>{
 const rows=awardStops([{near:30,fast:20,few:0},{near:35,fast:15,few:0},{near:37}])
 assert.deepEqual(rows.map(r=>r.awards),[['near','few'],['fast','few'],[]])
 assert.deepEqual(awardStops([{fast:22},{}]).map(r=>r.awards),[[],[]])
})

test('栄からの徒歩を比較でき、到着指定や時刻表がない鉄道は最速と断定しない',()=>{
 const query={mode:'departure',date:'2026-12-27',time:'17:43'}
 const goal={name:'店',lat:35.17,lon:136.905}
 const compare=(from,to,options=query)=>compareStop(net,at(from),goal,{station:at(to),meters:200},options,new Date(),table)
 const foot=compare('栄','栄')
 assert.equal(foot.fast,17*60+43+4)
 assert.equal(foot.few,0)
 assert.equal(compare('金山','栄').fast,17*60+52+4)
 assert.equal(compare('金山','栄',{...query,mode:'arrival'}).fast,undefined)
 assert.equal(compare('聚楽園','金山').fast,undefined)
})

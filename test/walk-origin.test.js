import test from 'node:test'
import assert from 'node:assert/strict'
import {walkOrigin} from '../js/walk-origin.js'
import {network} from '../js/lines.js'
import {places} from '../js/places.js'
import {underground} from '../js/underground.js'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import mall from '../data/underground.json' with {type:'json'}

const graph=underground(mall,guide)
const {stations}=network(data,places({...data,underground:mall}))
const at=name=>stations.find(s=>s.name===name)
const start=(station,lift=false)=>walkOrigin(data,guide,rail,graph,station,
 {name:'店',lat:station.lat+.001,lon:station.lon-.002},lift,1100,'2026-12-27')

test('到着列車がなくても栄の改札と出口を案内し、別の出口も選べる',()=>{
 const info=start(at('栄'))
 const exit=info.exits.find(x=>x.label==='1番出口')
 assert.equal(info.select(exit).way.gate,'西改札口')
 assert.ok(info.exits.some(x=>x.label==='10番出口'))
 assert.ok(info.exits.some(x=>x.mallExit))
})

test('徒歩だけの出発では今いる側の出入口を選べる',()=>{
 const side=start(at('朝日')).exits
 assert.equal(side.length,2)
 assert.ok(side.every(s=>s.origin.from.length&&!s.board))
 assert.notEqual(side[0].label,side[1].label)
})

test('全収録駅の徒歩出発に有効な出入口があり、列車や乗車位置を捏造しない',()=>{
 assert.ok(stations.length>=747)
 for(const station of stations){
  for(const lift of [false,true]){
   const result=start(station,lift)
   const choice=result.candidates?.[0]
   assert.ok(choice,station.name)
   assert.ok(choice.label&&Number.isFinite(choice.m),station.name)
   assert.equal(result.select(choice).board,undefined,station.name)
  }
 }
})

test('現在地・バス停からはその座標で徒歩開始',()=>{
 for(const station of [{name:'現在地',gps:true},{name:'光ケ丘',bus:true}]){
  const point={...station,lat:35.1,lon:136.9}
  assert.equal(start(point).origin,point)
 }
})

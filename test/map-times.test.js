import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import table from '../data/subway-schedule.json' with {type:'json'}
import {network} from '../js/lines.js'
import {places} from '../js/places.js'
import {subwayArrival} from '../js/map-times.js'

const net=network(data,places(data))
const station=name=>net.stations.find(s=>s.name===name)
const ride=(from,to,symbol,dir)=>net.direct(station(from),station(to)).find(r=>r.symbol===symbol&&r.dir===dir)
const sakae=ride('金山','栄','M','up'),hisaya=ride('金山','久屋大通','M','up')
const query={mode:'departure',date:'2026-12-27',time:'17:43'}

test('地下鉄の比較は検索日時と方面の各駅発車時刻を使い、乗換に5分を見込む',()=>{
 assert.equal(subwayArrival(table,[sakae],query),17*60+52)
 assert.equal(subwayArrival(table,[hisaya],query),17*60+54)
 assert.equal(subwayArrival(table,[hisaya],{mode:'now'},new Date('2026-12-27T08:43Z')),17*60+54)
 assert.equal(subwayArrival(table,[sakae],{mode:'first',date:query.date}),5*60+39)
 const rides=[ride('名古屋','栄','H','down'),ride('栄','久屋大通','M','up')]
 assert.equal(subwayArrival(table,rides,query),17*60+59)
 assert.equal(subwayArrival(table,[rides[0],hisaya],query),undefined)
})

test('前日の24時台を検索日からの分で比較し、翌朝へ誤接続しない',()=>{
 const rides=[ride('名古屋','久屋大通','S','down')]
 const at=(date,time)=>subwayArrival(table,rides,{mode:'departure',date,time})
 assert.equal(at('2026-12-28','23:59'),1440+8)
 assert.equal(at('2026-12-29','00:03'),8)
 assert.equal(at('2026-12-29','00:55'),undefined)
})

test('時刻のない区間・不明な乗継・対象外の日時を最速と判定しない',()=>{
 for(const mode of ['arrival','nowArrival','last'])assert.equal(subwayArrival(table,[sakae],{...query,mode}),undefined)
 for(const date of ['2028-01-01','2026-02-30'])assert.equal(subwayArrival(table,[sakae],{...query,date}),undefined)
 for(const rides of [[],[undefined],[{op:'JR'}],[ride('名古屋','藤が丘','H','down')]]){
  assert.equal(subwayArrival(table,rides,query),undefined)
 }
 const missing={...table,times:{...table.times,M03:undefined}}
 assert.equal(subwayArrival(missing,[sakae],query),undefined)
 assert.equal(subwayArrival(null,[sakae],query),undefined)
})

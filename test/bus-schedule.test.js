import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/bus-schedule.json' with {type:'json'}
import stops from '../data/bus-stops.json' with {type:'json'}
import {busJourneys} from '../js/bus-schedule.js'

const stop=label=>{
 const [name,lat,lon]=stops.stops.find(r=>r[0]===label)
 return {name,lat,lon,bus:true}
}
const mon={mode:'departure',date:'2026-12-28',time:'08:00'}
const search=(from,to,options={})=>busJourneys(data,typeof from==='string'?stop(from):from,
 typeof to==='string'?stop(to):to,{...mon,...options})
const nagoya=stop('名古屋駅'),hikari=stop('光ケ丘')
const first=options=>search(nagoya,hikari,options).routes[0][0]

test('市バス全便の停留所、順序、時刻を検査し、既存の停留所名をすべて照合',()=>{
 const names=new Set(data.stops.map(s=>s[0]))
 for(const [name,,,,,ops] of stops.stops)if(ops.includes('名古屋市営'))assert(names.has(name),name)
 assert.equal(data.days.length,(Date.parse(data.end)-Date.parse(data.start))/86400000+1)
 let trips=0
 for(const [line,headsign,codes,runs] of data.patterns){
  assert(line&&headsign&&codes.length>=2)
  for(const code of codes)assert(data.stops[Math.abs(code)-1])
  for(const [mask,start,profile] of runs){
   assert(mask>0&&start>=0&&start<30*60)
   assert.equal(profile.length,codes.length-1)
   assert.match(profile,/^[0-9a-z]+$/)
   trips++
  }
 }
 assert.equal(trips,30417)
})
test('基幹2の平日、年末特別ダイヤ、祝日、始発・終バスを区別',()=>{
 const {line,headsign,platform,departure,arrival,stops}=first()
 assert.deepEqual([line,headsign,platform,departure,arrival,stops],
  ['基幹2','猪高車庫（茶屋ケ坂経由）','10','08:01','08:45',20])
 assert.equal(first({date:'2026-12-29'}).departure,'08:04')
 assert.equal(first({date:'2026-12-29'}).departure,first({date:'2026-12-27'}).departure)
 assert.equal(first({date:'2027-01-11'}).departure,first({date:'2027-01-10'}).departure)
 assert.equal(first({mode:'first'}).departure,'06:10')
 assert.equal(first({mode:'last'}).departure,'22:38')
})
test('日時指定と日本時間の現在出発・現在到着、入力境界、適用期間外',()=>{
 const now=new Date('2026-12-27T23:00:00Z')
 const at=mode=>busJourneys(data,nagoya,hikari,{mode},now).routes[0][0]
 assert.deepEqual(at('now'),first())
 assert.deepEqual(at('nowArrival'),first({mode:'arrival'}))
 assert.equal(at('nowArrival').arrival,'07:58')
 assert.equal(first({time:'08:01'}).departure,'08:01')
 assert.equal(first({mode:'arrival',time:'08:45'}).departure,'08:01')
 for(const date of ['2026-03-27','2027-05-01','2026-02-29','2027-02-30',''])assert.equal(search(nagoya,hikari,{date}).error,'date')
 assert.equal(search(nagoya,hikari,{time:'24:00'}).error,'date')
 assert.equal(search(nagoya,hikari,{off:['mtrplbus']}).error,'disabled')
 assert.equal(search(nagoya,hikari,{time:'23:50'}).error,'none')
 assert.equal(search(nagoya,hikari,{date:data.start}).routes[0][0].line,'基幹2')
 assert.equal(search(nagoya,hikari,{date:data.end}).routes[0][0].line,'基幹2')
})
test('実際ののりば、駅名と停留所の違い、遠隔地の同名停留所を区別',()=>{
 const station={name:'名鉄名古屋',lat:35.16925,lon:136.88419}
 assert.deepEqual(search(station,hikari,{directOnly:true}).routes[0][0],first())
 assert.deepEqual([first().from.lat,first().from.lon],[35.172613,136.881807])
 const free={name:'自由ヶ丘',lat:35.17526,lon:136.96673}
 const via=search(free,hikari,{directOnly:true}).routes[0][0]
 assert.equal(via.from.name,'地下鉄自由ケ丘')
 assert.equal(via.line,'星丘11')
 assert.equal(search({...hikari,lat:36},nagoya).error,'stops')
 assert.equal(search({...hikari,name:'別のバス停'},nagoya).error,'stops')
 assert.equal(search(hikari,hikari).error,'stops')
})
test('栄から金山の直行、金山から光ケ丘の乗換と直行限定',()=>{
 const direct=search('栄','金山',{directOnly:true}).routes
 assert(direct.every(r=>r.length===1))
 const [s]=direct[0]
 assert.deepEqual([s.line,s.platform,s.departure,s.arrival],['栄21','20','08:03','08:21'])
 assert.equal(search('金山','光ケ丘',{directOnly:true}).error,'none')
 const [a,b]=search('金山','光ケ丘').routes[0]
 assert.equal(a.to.name,b.from.name)
 assert.notEqual(a.line,b.line)
 assert(a.arrival<b.departure)
 assert.equal(b.to.name,'光ケ丘')
 assert.equal(search('名古屋駅','栄',{order:'2'}).routes[0].length,1)
})
test('日をまたぐ便を24時台で表示し、翌日0時台に途中の停留所から乗車できる',()=>{
 const q=search('栄','四軒家',{mode:'last',directOnly:true}).routes[0][0]
 assert.equal(q.departure,'23:34')
 assert.equal(q.arrival,'24:23')
 const r=search('引山','四軒家',{date:'2026-12-29',time:'00:01',directOnly:true}).routes[0][0]
 assert.equal(r.departure,'00:06')
 assert.equal(r.arrival,'00:23')
})
test('降車専用では乗車できず、歩行速度に応じて乗り場間の移動時間を確保',()=>{
 const d={start:mon.date,end:mon.date,days:[1],
  stops:[['A',35.1,136.9,'1'],['B',35.11,136.9,'2'],['B',35.111,136.9,'3'],['C',35.12,136.9,'4']],
  patterns:[
   ['路線1','B',[1,-2],[[1,480,'a']]],
   ['路線2','C',[3,-4],[[1,496,'a'],[1,510,'a']]],
   ['路線3','C',[-1,-4],[[1,480,'a']]]
  ]}
 const [from,to]=['A','C'].map((name,i)=>({name,bus:true,lat:d.stops[i*3][1],lon:136.9}))
 const journey=speed=>busJourneys(d,from,to,{...mon,speed}).routes[0]
 assert.equal(journey('100')[1].departure,'08:16')
 assert.equal(journey('156')[1].departure,'08:30')
 assert.equal(busJourneys(d,from,to,{...mon,directOnly:true}).error,'none')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import schedule from '../data/subway-schedule.json' with {type:'json'}
import {subwayDepartures} from '../js/subway-schedule.js'
import {network} from '../js/lines.js'
import {places} from '../js/places.js'
const net=network(data,places(data))
const station=name=>net.stations.find(s=>s.name===name)
const ride=(from,to,symbol,dir)=>net.direct(station(from),station(to)).find(r=>r.symbol===symbol&&r.dir===dir)
const read=(r,mode='departure',time='05:00',date='2026-12-28')=>subwayDepartures(schedule,r,{mode,date,time})

test('通常ダイヤは全6路線の全駅・全方面で始発から終電まで収録',()=>{
 const keys=new Set()
 for(const route of net.routes.filter(r=>r.symbol&&!r.through)){
  const {stops,symbol,dir,ring}=route
  for(let i=0;i<stops.length-(ring?0:1);i++){
   const r=ride(stops[i].name,stops[(i+1)%stops.length].name,symbol,dir)
   keys.add(r.from.code+'/'+dir)
   for(const date of ['2026-12-28','2026-12-27']){
    const first=read(r,'first',undefined,date),last=read(r,'last',undefined,date)
    assert.match(first.times[0],/^0[56]:\d\d$/)
    assert.match(last.times[0],/^2[34]:\d\d$/)
    assert.equal(read(r,'departure','04:00',date).times[0],first.times[0])
   }
  }
 }
 assert.equal(keys.size,189) // 金山の左回りと名古屋港方面は同じ時刻表
 assert.equal(Object.keys(schedule.times).length,99)
})

test('公式駅別時刻表で照合した6路線の平日発車時刻',()=>{
 const cases=[
  ['名古屋','藤が丘','H','down',['05:38','05:46','05:56']],
  ['名古屋','徳重','S','down',['05:32','05:42','05:52']],
  ['平安通','上飯田','K','up',['05:42','05:59','06:13']],
  ['伏見','赤池','T','down',['05:43','05:55','06:06']],
  ['栄','金山','M','down',['05:44','05:56','06:10']],
  ['名古屋港','金山','E','up',['05:30','05:40','05:50']]
 ]
 for(const [a,b,line,dir,expected] of cases)assert.deepEqual(read(ride(a,b,line,dir)),{times:expected})
})

test('金山の分岐前後で港行き、左回り、金山止まりを区別する',()=>{
 const fromSakae=to=>read(ride('栄',to,'M','down'),'departure','07:06').times
 assert.deepEqual(fromSakae('金山'),['07:07','07:10','07:14'])
 assert.deepEqual(fromSakae('西高蔵'),['07:10','07:18','07:25'])
 assert.deepEqual(fromSakae('名古屋港'),['07:07','07:14','07:22'])
 assert.deepEqual(read(ride('金山','名古屋港','E','down')).times,['05:53','06:04','06:11'])
 assert.deepEqual(read(ride('金山','西高蔵','M','down')).times,['05:52','06:04','06:18'])
 assert.deepEqual(read(ride('名古屋港','栄','E','up'),'first').times,['06:54'])
 assert.deepEqual(read(ride('名古屋港','栄','E','up'),'departure','21:00'),{times:[],error:'none'})
})

test('途中止まりの列車を行先の先まで乗れるように表示しない',()=>{
 const last=(...args)=>read(ride(...args),'last').times[0]
 assert.equal(last('金山','大曽根','M','up'),'24:04')
 assert.equal(last('金山','ナゴヤドーム前矢田','M','up'),'23:54')
 assert.equal(last('金山','自由ヶ丘','M','up'),'23:44')
 assert.equal(last('名古屋','今池','S','down'),'24:19')
 assert.equal(last('名古屋','徳重','S','down'),'23:52')
 assert.equal(last('名古屋','星ヶ丘','H','down'),'24:07')
 assert.equal(last('名古屋','藤が丘','H','down'),'23:57')
 assert.equal(last('伏見','上小田井','T','up'),'24:13')
})

test('日本時間と前日の24時台、振替休日・土日・年末年始の区別',()=>{
 const r=ride('名古屋','徳重','S','down')
 const search=date=>read(r,'departure','06:02',date).times
 assert.deepEqual(search('2026-12-28'),['06:02','06:12','06:20'])
 for(const date of ['2026-12-26','2026-12-27','2026-12-29','2027-01-11','2027-03-22'])
  assert.deepEqual(search(date),['06:02','06:12','06:22'])
 assert.deepEqual(subwayDepartures(schedule,r,{mode:'now'},new Date('2026-12-27T21:02:00Z')).times,
  ['06:02','06:12','06:20'])
 const early=ride('名古屋','今池','S','down')
 assert.deepEqual(read(early,'departure','00:03','2026-12-29'),{times:['24:03','24:19']})
 assert.deepEqual(read(ride('名古屋','栄','H','down'),'first',undefined,'2026-12-31'),
  {times:[],error:'date'})
 assert.equal(read(r,'last',undefined,'2026-12-31').error,'date')
 assert.equal(read(r,'departure','01:00','2027-01-01').error,'date')
})

test('地下鉄以外、到着指定、日付や時刻が不正な時に発車時刻を作らない',()=>{
 const r=ride('平安通','上飯田','K','up')
 for(const mode of ['arrival','nowArrival'])assert.deepEqual(read(r,mode),{times:[],error:'unsupported'})
 assert.deepEqual(read({op:'名鉄'}),{times:[],error:'unsupported'})
 for(const date of ['2026-02-29','2028-04-01',''])assert.deepEqual(read(r,'first','',date),{times:[],error:'date'})
 assert.deepEqual(read(r,'departure','25:01'),{times:[],error:'date'})
})

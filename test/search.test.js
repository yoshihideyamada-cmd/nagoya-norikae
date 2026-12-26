import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {places,busCandidates,busArrival,busEligible} from '../js/places.js'
import {network} from '../js/lines.js'
import {nearby,navitimeURL,japanNow} from '../js/search.js'

const data=JSON.parse(fs.readFileSync('data/stations.json'))
const net=network(data,places(data))
const station=name=>net.stations.find(g=>g.name===name)

test('バス停は駅徒歩12分、短縮8分、徒歩10分、本数20を含む',()=>{
 const goal={lat:0,lon:0}
 const meters=min=>min*67/1.3
 const stop=(min,count=20,name='光ケ丘')=>({name,bus:true,lat:meters(min)/111195,lon:0,count})
 const eligible=(rail,walk,count)=>busCandidates(goal,meters(rail),[stop(walk,count)]).length
 assert.equal(busEligible(goal,meters(11.99)),false)
 assert.equal(busEligible(goal,meters(12)),true)
 const google={...stop(0,null,'光ヶ丘'),placeId:'abc'}
 const local={...stop(0,4),lat:300/111195}
 assert.deepEqual(busCandidates(goal,meters(20),[local],[google]),[])
 assert.equal(busCandidates(goal,meters(20),[{...local,count:8}],[google])[0].auto,false)
 assert.equal(busCandidates(goal,meters(20),[{...local,lat:301/111195}],[google])[0].station,google)
 assert.equal(busCandidates(goal,meters(12),[],[google,stop(1,null),stop(4.01,null,'東')]).length,1)
 assert.equal(eligible(12,4),1)
 assert.equal(eligible(11.99,1),0)
 assert.equal(eligible(12,4.01),0)
 assert.equal(eligible(18,10),1)
 assert.equal(eligible(19,10.01),0)
 for(const rail of [29,30]){
  assert.equal(eligible(rail,1,4),0)
  for(const count of [5,19,20,null]){
   const [row]=busCandidates(goal,meters(rail),[stop(1,count)])
   assert.equal(row.auto,rail===30||count===null||count>=20)
   if(count===null)assert.equal(row.score,1+500/30)
  }
 }
 assert.deepEqual(busCandidates(goal,meters(29),[stop(1,5),stop(9,20,'東')]).map(r=>r.auto),[true,false])
 const stops=[stop(1),stop(2,100,'東'),stop(3,100,'東'),stop(1,50,'西'),stop(2,20,'北')]
 const rows=busCandidates(goal,undefined,stops)
 assert.deepEqual(rows.map(r=>r.station.name),['東','西','光ケ丘'])
 assert.equal(rows[2].score,21)
 for(const extra of [{stationKeys:['駅']},{center:'地下街'},{ways:[]},{exitNumber:1},{lat:undefined}]){
  assert.deepEqual(busCandidates({...goal,...extra},undefined,stops),[])
 }
 assert.equal(busArrival('光が丘（愛知県）(名古屋市営)',null,goal,stops),stops[0])
 assert.equal(busArrival('光ヶ丘〔名古屋市営〕',stops[0],goal,[]),stops[0])
 assert.equal(busArrival('光ヶ丘(駅前)〔東海市〕[名鉄バス]',null,goal,stops),stops[0])
 assert.equal(busArrival('光ヶ丘',null,goal,[stop(11)]).lat,undefined)
})

test('Web版の乗換NAVITIMEに識別コードで渡し、未登録なら入力画面を開く',()=>{
 const html=fs.readFileSync('index.html','utf8')
 assert.match(html,/<a id="navitime"[^>]*href="https:\/\/www\.navitime\.co\.jp\/transfer\/" target="_self"/)
 const direct=new URL(navitimeURL('00001879','00191614'))
 const manualArrival=new URL(navitimeURL('00001879','光ケ丘'))
 const manualDeparture=new URL(navitimeURL(undefined,'00191614'))
 assert.equal(direct.origin,'https://www.navitime.co.jp')
 assert.equal(direct.pathname,'/transfer/searchlist')
 assert.equal(direct.searchParams.get('orvStationCode'),'00001879')
 assert.equal(direct.searchParams.get('dnvStationCode'),'00191614')
 assert.equal(manualArrival.pathname,'/transfer/')
 assert.equal(manualArrival.searchParams.get('orvStationCode'),'00001879')
 assert.equal(manualArrival.searchParams.has('dnvStationCode'),false)
 assert.equal(manualDeparture.pathname,'/transfer/')
 assert.equal(manualDeparture.searchParams.get('dnvStationCode'),'00191614')
 assert.equal(manualDeparture.searchParams.has('orvStationCode'),false)
 for(const url of [direct,manualArrival,manualDeparture]){
  for(const key of ['sprexprs','utrexprs','othexprs','mtrplbus','intercitybus','ferry','airplane'])
   assert.equal(url.searchParams.get(key),'1',key)
 }
 const codes=JSON.parse(fs.readFileSync('data/navitime-codes.json'))
 for(const s of net.stations)assert.match(codes.rail[[s.name,s.lat,s.lon].join('/')],/^\d{8}$/)
 for(const code of Object.values(codes.bus))assert.match(code,/^\d{8}$/)
 assert.equal(codes.bus['光ケ丘/35.17917/136.97646'],'00191614')
})

test('直線距離順で最大4駅、同じ地点の会社と別名の駅をまとめる',()=>{
 const {lat,lon}=station('名古屋')
 const rows=nearby(net,{lat,lon})
 assert.equal(rows.length,4)
 assert.equal(rows[0].station.name,'名古屋')
 assert.deepEqual(new Set(rows[0].operators),new Set(['地下鉄','JR','名鉄','近鉄']))
 assert(!rows.some(r=>['名鉄名古屋','近鉄名古屋'].includes(r.station.name)))
 assert(rows.every((r,i)=>r.meters<=3000&&(!i||rows[i-1].meters<=r.meters)))
 assert.deepEqual(nearby(net,{lat:0,lon:0}),[])
 const kanayama=station('金山')
 const around=nearby(net,{lat:kanayama.lat,lon:kanayama.lon})
 assert.equal(around.filter(r=>r.station.name==='金山').length,1)
 assert(around[0].operators.includes('地下鉄')&&around[0].operators.includes('名鉄'))
})

test('駅そのものは別名の駅も指定どおり、3kmを超える駅は除外',()=>{
 const target=station('名鉄名古屋')
 assert.deepEqual(nearby(net,target).map(r=>r.station),[target])
 const single={stations:[target],sameHub:g=>[g]}
 const offset=m=>({lat:target.lat+m/111195,lon:target.lon})
 assert.equal(nearby(single,offset(2999)).length,1)
 assert.equal(nearby(single,offset(3001)).length,0)
})

test('出発、到着、終発、始発、交通手段と並び順をWeb版の条件に変換する',()=>{
 const date='2027-01-02',time='06:09'
 const params=(opts={})=>new URL(navitimeURL('00009171','00009360','','',opts)).searchParams
 for(const [mode,id] of [['arrival','0'],['departure','1'],['last','3'],['first','4']]){
  const q=params({mode,date,time,order:'2',speed:'125',off:['airplane']})
  assert.equal(q.get('basis'),id)
  assert.equal(q.get('month'),'2027/01')
  assert.equal(q.get('day'),'02')
  assert.equal(q.get('hour')+q.get('minute'),+id<2?'0609':'0000')
  assert.equal(q.get('airplane'),'0')
  assert.equal(q.get('mtrplbus'),'1')
  assert.equal(q.get('wspeed'),'125')
  assert.equal(q.get('sort'),'2')
 }
 assert.deepEqual(japanNow(Date.parse('2026-12-31T15:00:00Z')),{date:'2027-01-01',time:'00:00'})
 const now=params({mode:'now',date,time})
 assert(!now.has('basis')&&!now.has('day')&&!now.has('hour'))
 assert.equal(params({mode:'nowArrival'}).get('basis'),'0')
 assert.throws(()=>params({mode:'arrival',date,time:''}),RangeError)
 assert.throws(()=>params({mode:'last',date:'2027-02-29'}),RangeError)
})

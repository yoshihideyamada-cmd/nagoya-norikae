import test from 'node:test'
import assert from 'node:assert/strict'
import {csv,load} from '../tools/gtfs.mjs'
import {createRouter} from '../js/router.js'
import {suggest,distance} from '../js/places.js'
import {recommendation,shortNotice} from '../js/positions.js'
import {uncertainHoliday} from '../js/date.js'
import stations from '../data/stations.json' with {type:'json'}
import trips from '../data/trips.json' with {type:'json'}
import meta from '../data/meta.json' with {type:'json'}

const router=createRouter({...stations,...trips,meta}),{groups}=router
const serviceDate='2026-12-25',jan='2027-01-01'
const query=(from,to,extra={})=>({from,to,serviceDate,departAt:360,...extra})
test('CSVの列名、引用符、BOM、改行、欠け、特別なキー、パスの拒否',()=>{
 const rows=[...csv('\uFEFF"stop_name",__proto__,stop_id,optional\r\n"A,""B""\r\nC",safe,1\n次,,2,値')]
 assert.equal(rows[0].stop_name,'A,"B"\r\nC')
 assert.equal(rows[0].__proto__,'safe')
 assert.equal(rows[0].optional,'')
 assert.equal(rows[1].stop_id,'2')
 assert.throws(()=>[...csv('bad\n"abc')])
 for(const path of ['../a.zip','C:\\a.zip','a/b.zip','a.zip:ads'])assert.throws(()=>load(path,[],()=>{},0))
})
test('116件・鉄道駅の同定・同名別地点・現在地順',()=>{
 assert.equal(meta.feeds.length,116)
 assert.equal(meta.counts.regional+meta.counts.skipped,19361)
 assert.equal(meta.counts.regionalTimes,478120)
 assert.equal(meta.counts.regionalStops,22697-61)
 for(const s of stations.railStations){
  const g=groups.find(g=>g.name===s.name&&g.trains.includes(s.op)&&distance(g,s)<=500)
  assert(g,s.name)
  if(['明知鉄道','伊勢鉄道'].includes(s.op)&&!['四日市','南四日市'].includes(s.name))assert(g.timedRail)
 }
 const matches=suggest(groups,'八田').filter(x=>x.name==='八田')
 assert(matches[0].rail&&matches.length>=3)
 assert.equal(suggest(groups,'八田',matches[2])[0],matches[2])
 assert(matches.every(x=>x.area.includes('県')&&x.operators.length))
 for(const name of ['近鉄八田','近鉄名古屋']){
  const g=suggest(groups,name)[0],s=stations.railStations.find(x=>x.name===name)
  assert(g.ids.some(i=>stations.stops[i].code)&&distance(g,s)===0)
 }
})
test('地域バス、船、鉄道、事業者をまたぐ乗りかえ、終便',()=>{
 for(const [a,b,op,kind='bus'] of [
  ['上野中学校前','太田川駅前','東海市'],['太田川駅前','共和駅前','知多乗合（知多バス）'],
  ['近鉄四日市','桜花台','三重交通'],['津駅前','三重大学前','三重交通'],['浦田町','伊勢市駅前','三重交通'],
  ['河原田','津','伊勢鉄道','train'],['明智','恵那','明知鉄道','train'],['伊良湖港','河和港','名鉄海上観光船株式会社','ship']
 ]){
  const o=query(a,b),leg=router.earliest(o).legs.find(l=>l.kind===kind)
  assert.equal(leg.operator,op)
  if(op==='東海市')assert.match(leg.nickname,/らんらんバス/)
  assert(router.lastDeparture({...o,modes:[kind]}))
 }
 const o=query('楠西小学校東','名古屋栄',{modes:['bus']})
 assert.deepEqual(router.earliest(o).legs.map(l=>l.operator),['市バス',undefined,'豊山町'])
 assert(!router.earliest(query('四日市','津',{modes:['train']})))
 assert(!router.earliest(query('河原田','津',{modes:['bus']}))?.legs.some(l=>l.kind==='train'))
})
test('元日の運休、例外のない年末年始、期限切れ、予約便',()=>{
 assert(!router.active(jan).trips.some(t=>meta.feeds[t.feed]?.org==='東海市'))
 assert(!uncertainHoliday(meta.feeds.find(f=>f.org==='東海市'),jan))
 assert(router.earliest(query('明智','恵那',{serviceDate:jan})).legs[0].holidayWarning)
 const o=query('蟹町','津',{serviceDate:jan})
 assert.equal(router.plan(o).reason,'このバスの時刻表は12月31日で終わっています')
 assert(!router.active(jan).trips.some(t=>meta.feeds[t.feed]?.org==='浜松バス株式会社'))
 assert(router.earliest(query('濃飛バス神岡営業所','下之本・神明神社前',{departAt:240})).legs.some(x=>x.reserve))
})
test('近鉄とJRの到着方向・編成・短い列車',()=>{
 for(const [op,a,b,sizes] of [
  ['近鉄','近鉄名古屋','桑名',[2,3,4,6]],['近鉄','桑名','津',[2,3,4,6]],['近鉄','津','伊勢市',[2,3,4,6]],
  ['JR','豊橋','蒲郡',[4,6,8]],['JR','千種','多治見',[8]],['JR','長島','桑名',[2,4]],['JR','豊橋','船町']
 ]){
  const get=n=>groups.find(g=>g.name===n&&g.trains.includes(op))
  const info=recommendation(stations.positions,groups,get(a),get(b),op)
  if(sizes)assert.deepEqual([...info.cars.matchAll(/(\d+)両なら/g)].map(m=>+m[1]),sizes)
  else assert.equal(info.message,shortNotice)
 }
})

test('深夜の最終便、乗降制限、到着と発車の差、予約の向き',()=>{
 const stops=['出発','途中','終点'].map((name,i)=>({name,lat:35+i*.04,lon:137}))
 const patterns=[{ids:[0,1,2],line:'深夜便',dwell:[0,4,0],flags:[2,4,9]}]
 const r=createRouter({stops,patterns,profiles:[[0,10,15]],runs:[['wd',0,0,[1470]]]})
 const first=r.lastDeparture(query('出発','途中')),second=r.lastDeparture(query('途中','終点'))
 assert.equal(first.arrive,1476)
 assert.equal(first.legs[0].reserve,false)
 assert.equal(second.depart,1480)
 assert(second.legs[0].reserve)
 assert.equal(r.arriveBy(query('出発','途中',{arriveAt:1476})).depart,1470)
 assert(!r.earliest(query('途中','終点',{departAt:1481})))
 assert.equal(r.lastDeparture(query('出発','終点')).arrive,1485)
})
test('同じ会社の離れた同名駅を経由して別路線につながない',()=>{
 const lines={JR:{甲線:['始点','同名'],乙線:['同名','終点']}}
 const points=['始点','同名','同名','終点'].map((name,i)=>({name,lat:35+i*.1,lon:137,jr:true,trains:['JR'],railLines:{JR:[i<2?'甲線':'乙線']}}))
 const data={lines,stations:[{name:'終点',operator:'JR',from:'同名',spots:[{pos:.4}]}]}
 assert(!recommendation(data,points,points[0],points[3],'JR'))
 assert.equal(recommendation(data,points,points[2],points[3],'JR').line,'乙線')
})
test('便番号が16ビットを超えると明示的に失敗',()=>{
 const r=createRouter({stops:[],patterns:[{ids:[0,1]}],profiles:[[0,1]],runs:[['wd',0,0,Array(65537).fill(300)]]})
 assert.throws(()=>r.active(serviceDate),RangeError)
})

test('磐田市の期限は当日を含み、期限後も他の交通機関を検索できる',()=>{
 const feed=meta.feeds.findIndex(f=>f.feed==='磐田市生活バス路線')
 assert(router.active(serviceDate).trips.some(t=>t.feed===feed))
 assert(!router.active(jan).trips.some(t=>t.feed===feed))
 const o=query('磐田市役所','磐田駅',{serviceDate:'2026-12-31'})
 assert.equal(router.expiryNotice(o),'')
 assert.equal(router.expiryNotice({...o,serviceDate:jan}),'このバスの時刻表は12月31日で終わっています')
 const result=router.plan(query('藤が丘','栄',{serviceDate:jan}))
 assert(!result.reason&&result.routes.some(r=>r.legs.some(l=>l.kind==='subway')))
})

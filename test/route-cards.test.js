import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import bus from '../data/bus-stops.json' with {type:'json'}
import {network} from '../js/lines.js'
import {places} from '../js/places.js'
import {parseItinerary} from '../js/itinerary.js'
import {routeSummary,rankArrivals} from '../js/route-cards.js'

const net=network(data,places(data))
const parse=text=>parseItinerary(text,net)
const fixture=name=>parse(readFileSync(new URL('./fixtures/'+name,import.meta.url),'utf8'))

test('NAVITIMEの直通候補には料金や元ページを含めない',()=>{
 const route=fixture('navitime.txt')
 assert.deepEqual(routeSummary(route),{
  from:'金山',to:'太田川',departure:'12:45',arrival:'12:58',duration:'13分',
  changes:'乗換なし',lines:['名鉄常滑線・空港線 特急'],via:[]
 })
})

test('鉄道からバス停までの徒歩は、降車駅を一度だけ乗換地点にする',()=>{
 const route=fixture('navitime-bus.txt')
 const expected={from:'金山',to:'光ケ丘',departure:'16:03',arrival:'16:42',duration:'39分',
  changes:'乗換1回',lines:['名城線 左回り','バス 猪高車庫行'],via:['自由ヶ丘']}
 route.nodes.forEach(Object.freeze)
 Object.freeze(route.nodes)
 Object.freeze(route)
 const card=routeSummary(route)
 assert.deepEqual(card,expected)
 card.lines.pop()
 assert.deepEqual(routeSummary(route),expected)
})

test('一覧ページの候補を個別に比較し、別名駅への徒歩を二重に数えない',()=>{
 const page=[
  '08:10 発 太田川 名鉄常滑・空港線特急 08:30 着 08:30 発 名鉄名古屋 構内図 徒歩 200m 08:36 着 08:38 発 名古屋 名古屋市営東山線 08:43 着 栄',
  '08:15 発 太田川 名鉄常滑・空港線急行 08:32 着 08:35 発 金山 名古屋市営名城線右回り 08:42 着 栄'
 ]
 const {routes}=parse(page.join('\n'))
 assert.deepEqual(routes.map(routeSummary),[
  {from:'太田川',to:'栄',departure:'08:10',arrival:'08:43',duration:'33分',changes:'乗換1回',
   lines:['名鉄常滑線・空港線 特急','東山線'],via:['名鉄名古屋']},
  {from:'太田川',to:'栄',departure:'08:15',arrival:'08:42',duration:'27分',changes:'乗換1回',
   lines:['名鉄常滑線・空港線 急行','名城線 右回り'],via:['金山']}
 ])
})

test('時刻は日付跨ぎ、鉄道の24時台、時刻欠落を扱う',()=>{
 for(const [departure,arrival,duration] of [
  ['23:45','00:37','52分'],['23:45','24:37','52分'],['24:40','02:00','1時間20分'],
  ['9:01','10:01','1時間'],['10:00','12:30','2時間30分'],[undefined,'12:30',''],['23:00','12:60','']
 ]){
  const card=routeSummary({nodes:[{time:departure},{time:arrival}]})
  assert.equal(card.duration,duration)
 }
 assert.equal(routeSummary(parse('名古屋→東山線→栄')).duration,'')
})

test('最初と最後の徒歩や徒歩のみの経路に余分な乗換駅を作らない',()=>{
 const a=routeSummary(parse('出発地→徒歩→栄→名城線右回り→自由ヶ丘→徒歩→光ケ丘'))
 assert.deepEqual([a.changes,a.via,a.lines],['乗換なし',[],['名城線 右回り']])
 const b=routeSummary(parse('08:15 発 自由ヶ丘 徒歩 08:22 着 光ケ丘'))
 assert.deepEqual([b.duration,b.changes,b.lines,b.via],['7分','乗換なし',['徒歩'],[]])
})

test('系統番号を優先し、料金・問い合わせ先・ページ本文を転記しない',()=>{
 const r=parse('17:21 発 名古屋駅 基幹2 猪高車庫行 名古屋市営 当駅始発 210円 交通系IC利用可 後ろから乗車 運賃 052-123-4567 後払い 18:04 着 猪高車庫')
 assert.deepEqual(routeSummary(r),{from:'名古屋駅',to:'猪高車庫',departure:'17:21',arrival:'18:04',
  duration:'43分',changes:'乗換なし',lines:['バス 基幹2'],via:[]})
 const card=routeSummary({nodes:[
  {name:'<a>広告</a>',bus:{bound:'連絡先052-123-4567行',service:'210円'},raw:'https://example.com'},
  {name:'TEL0521234567',hint:{line:'運賃210円線'}},{name:'個人@example.com'}
 ]})
 assert.deepEqual([card.from,card.to,card.via,card.lines],['','',[],['バス']])
})

test('駅とバス停の同一名称や徒歩を含む複数の乗換も経路順を保つ',()=>{
 const names=new Set([...net.stations.map(s=>s.name),...bus.stops.map(([name])=>name)])
 for(const name of names)assert.ok(routeSummary({nodes:[{name},{}]}).from,name)
 const card=routeSummary(parse('出発地→徒歩→名古屋→東山線→栄→名城線右回り→自由ヶ丘→徒歩→地下鉄自由ケ丘→市バス→光ケ丘'))
 assert.equal(card.changes,'乗換2回')
 assert.deepEqual(card.via,['栄','自由ヶ丘'])
 assert.deepEqual(card.lines,['東山線','名城線 右回り','バス'])
})

test('未取得・読み取り不能な候補では架空の時刻や乗換情報を補わない',()=>{
 const empty={from:'',to:'',departure:'',arrival:'',duration:'',changes:'',lines:[],via:[]}
 for(const r of [undefined,null,{missingRoute:true},{nodes:[]},{nodes:[{}]},{nodes:[{},{}]},parse('???')]){
  assert.deepEqual(routeSummary(r),empty)
 }
})

test('市営バスの事業者表記が付いた発着地を候補で識別できる',()=>{
 const s=routeSummary(parseItinerary('17:21 発 名古屋駅〔名古屋市営〕 基幹2 猪高車庫行 名古屋市営 18:04 着 猪高車庫〔名古屋市営〕',
  {...net,busStops:bus.stops.map(([name])=>({name}))}))
 assert.deepEqual([s.from,s.to],['名古屋駅','猪高車庫'])
})

const timed=(departure,arrival)=>({s:{departure,arrival}})

test('所要時間や出発順にかかわらず最終到着で並べ、同着はすべて強調する',()=>{
 const items=[timed('08:26','08:36'),timed('08:11','08:35'),timed('08:00','08:35')]
 for(const mode of ['now','first','departure']){
  const ranked=rankArrivals(items,{mode})
  assert.deepEqual(ranked.map(x=>x.s.departure),['08:11','08:00','08:26'])
  assert.deepEqual(ranked.map(x=>x.earliest),[true,true,false])
 }
 assert.equal(items[0].s.departure,'08:26')
 assert.equal(items[0].earliest,undefined)
})

test('別の並び順・終電・到着指定は元の順で最速の印だけを出す',()=>{
 const items=[timed('09:20','09:50'),timed('09:00','09:30')]
 for(const opts of [{order:'0'},{order:'1'},{order:'2'},{mode:'last'},{mode:'nowArrival'},{mode:'arrival'}]){
  assert.deepEqual(rankArrivals(items,opts).map(x=>x.earliest),[false,true])
 }
})

test('日付をまたぐ候補で0時台が前日の便より上に出ない',()=>{
 const items=[timed('00:01','00:20'),timed('23:44','24:10'),timed('24:02','00:10'),timed('23:48','23:58')]
 assert.deepEqual(rankArrivals(items).map(x=>x.s.arrival),['23:58','24:10','00:10','00:20'])
 assert.deepEqual(rankArrivals(items.slice(0,3)).map(x=>x.earliest),[true,true,false])
})

test('時刻が欠けた候補を最速扱いせず、比較対象がないときは強調しない',()=>{
 const items=[timed('09:00',''),timed('09:00','09:60'),timed('9:00','9:40')]
 const ranked=rankArrivals(items)
 assert.equal(ranked[0].s.arrival,'9:40')
 assert.ok(!ranked.some(x=>x.earliest))
 assert.ok(!rankArrivals([items[2]])[0].earliest)
})

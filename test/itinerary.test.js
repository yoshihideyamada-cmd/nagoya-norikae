import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import {network,choices} from '../js/lines.js'
import {places} from '../js/places.js'
import {parseItinerary,arrivalMinutes} from '../js/itinerary.js'

const net=network(data,places(data))
const parse=s=>parseItinerary(s,net)
test('乗換NAVITIME iPhone のコピーは金山から太田川の1区間',()=>{
 const {nodes,errors}=parse(readFileSync('test/fixtures/navitime.txt','utf8'))
 assert.deepEqual(errors,[])
 assert.deepEqual(nodes.map(n=>[n.station.name,n.time]),[['金山','12:45'],['太田川','12:58']])
 const [a,b]=nodes
 assert.deepEqual([a.hint.op,a.service,a.platform,a.bound],['名鉄','特急','3・4番ホーム','河和行'])
 assert.deepEqual(choices(net,a.station,b.station,a.hint).map(r=>r.previous),['新日鉄前'])
})
test('途中駅の着発が同じ行・別行、回数不一致、徒歩とバスの原文',()=>{
 for(const mid of ['△10:10着【栄】10:12発','△10:10着【栄】\n▽10:12発【栄】']){
  const s='【乗換】1回\n▽10:00発【名古屋】\n｜地下鉄東山線\n'+mid+'\n｜地下鉄名城線右回り\n▼10:20着【大曽根】'
  const {nodes,errors}=parse(s)
  assert.deepEqual(errors,[])
  assert.deepEqual([nodes.length,nodes[1].arrival,nodes[1].time],[3,'10:10','10:12'])
  assert(parse(s.replace('1回','2回')).errors.includes('読み取りが合っているか確かめてください'))
  for(const mode of ['徒歩','市バス'])assert(parse(s.replace('地下鉄東山線',mode)).nodes[0].raw.includes('｜'+mode))
 }
})
test('自作の区切り・矢印・記号・途中駅・運賃・URL・全角',()=>{
 for(const s of [
  '名古屋駅（愛知県）→東山線→栄駅',
  '名古屋 / 東山線（藤が丘行き） / 栄',
  '■名古屋 ８：００発\n└地下鉄東山線\n途中駅：伏見\n■栄 ８：０５着\n運賃 210円\n徒歩 3分',
  '名古屋\n東山線\n停車駅一覧\n伏見\n■栄\nhttps://example.com/金山',
  '名古屋 10:30 東山線 10:35 栄',
  '名古屋⇒東山線(途中駅:伏見)⇒栄',
  '名古屋から栄駅'
 ]){
  const {nodes,errors}=parse(s)
  assert.deepEqual(errors,[],s)
  assert.deepEqual(nodes.map(n=>n.station?.name),['名古屋','栄'],s)
  assert.equal(choices(net,nodes[0].station,nodes[1].station,nodes[0].hint)[0].symbol,'H')
 }
})
test('時刻と番線は入力にあるものだけ。出口の判定は到着時刻か日本の現在時刻',()=>{
 const {nodes:[a,b]}=parse('■名古屋駅 ８：０１\n└２番線 地下鉄東山線\n２３：４５着 栄駅 ２番出口')
 assert.deepEqual([a.time,a.platform,b.time,b.exit],['8:01','2番線','23:45','2'])
 assert.equal(arrivalMinutes(b.time),1425)
 assert.equal(arrivalMinutes(null,new Date('2026-12-24T17:03Z')),123)
 assert(!parse('名古屋→栄').nodes[1].time)
 assert(!parse('名古屋 10:05発 → 栄').nodes[1].time)
 assert.equal(parse('名古屋 10:05発 → 栄 10:10着').nodes[1].time,'10:10')
})
test('同名駅は前後や会社で解決し、不明なら選択を求める',()=>{
 assert(parse('春日井→小牧').nodes[0].station.meitetsu)
 assert(parse('ＪＲ名古屋駅→中央本線→春日井駅').nodes[1].station.jr)
 const ambiguous=parse('春日井→謎駅').nodes[0]
 assert(!ambiguous.station&&ambiguous.candidates.length>1)
 assert.equal(parse('名古屋→知らない場所→栄').nodes.length,3)
 assert.match(parse('???').errors[0],/ここが読み取れませんでした/)
})
test('複数区間、駅名の最長一致、乗換駅の重複、方向',()=>{
 const {nodes,errors}=parse('名古屋→東山線→栄 10:00着\n栄 10:05発→名城線右回り→ナゴヤドーム前矢田')
 assert.deepEqual(errors,[])
 assert.deepEqual(nodes.map(n=>n.name),['名古屋','栄','ナゴヤドーム前矢田'])
 assert.equal(nodes[1].arrival,'10:00')
 assert.equal(nodes[1].hint.dir,'up')
 assert.equal(parse('名鉄名古屋→名鉄名古屋本線→名鉄岐阜').nodes[0].hint.line,'名古屋本線')
})
test('未知の路線は原文のまま。前後の既知区間は独立',()=>{
 for(const s of ['名古屋→架空線→金山','名古屋→市バス １２号→栄'])assert.equal(parse(s).nodes[0].raw,s)
 const {nodes}=parse('東京→新幹線→名古屋→東山線→栄→バス→未知の場所')
 assert.equal(nodes[0].raw,'東京→新幹線→名古屋')
 assert.equal(nodes[1].hint.line,'東山線')
 assert.equal(nodes[2].raw,'栄→バス→未知の場所')
})

test('時刻や番線が別行で、縦線の途中駅がある場合',()=>{
 const {nodes}=parse('■名古屋\n08:02発 1番線\n└東山線 藤が丘行き\n│伏見\n08:08着 2番線\n■栄')
 assert.deepEqual(nodes.map(n=>[n.name,n.time,n.platform]),[['名古屋','08:02','1番線'],['栄','08:08','2番線']])
})

const localWeb=`08:12
発
金山
名古屋市営名城線
栄,大曽根方面
３番ホーム
途中の停車駅 東別院 上前津
４番ホームに到着 | 左側のドアが開きます
時刻表 4駅
08:19
着
栄`
test('ウェブ版の一覧と広告は数えず、詳細を時刻順に選べる',()=>{
 const page=['NAVITIME 無料 途中の停車駅を確認','検索条件 08:10発 表示順',
  '08:12 → 08:19 乗換なし 08:20 → 08:27 乗換なし','共有・保存',localWeb,
  'このルートをアプリで見る',localWeb.replace('08:12','08:20').replace('08:19','08:27'),'駅時刻表'].join('\n')
 for(const text of [page,page.replace(/\s+/g,' ')]){
  const {routes}=parse(text)
  assert.deepEqual(routes.map(r=>r.label),['08:12 → 08:19 乗換なし','08:20 → 08:27 乗換なし'])
  assert.deepEqual(routes[0],parse(localWeb))
 }
 const {nodes:[a,b],errors}=parse(localWeb)
 assert.deepEqual(errors,[])
 assert.deepEqual([a.station.name,a.platform,a.arrivalPlatform,a.door,b.station.name],['金山','3番ホーム','4番ホーム','左','栄'])
 assert.deepEqual(choices(net,a.station,b.station,a.hint).map(r=>r.steps),[4])
 assert.equal(parse('金山（愛知県）').missingRoute,true)
 assert.equal(parse('NAVITIME 名古屋 → 栄 08:12 → 08:19 乗換なし').missingRoute,true)
})
test('ウェブ版の直通と乗換、到着ホームだけの場合',()=>{
 const route='07:50 発 太田川 名鉄常滑・空港線急行 新鵜沼行 直通(神宮前) 乗換不要 １・２番ホームに到着 08:06 着 '+localWeb
 for(const text of [route,route.replace(/\s+/g,' ')]){
  const {nodes,errors,label}=parse(text)
  assert.deepEqual(errors,[])
  assert.equal(label,'07:50 → 08:19 乗換1回')
  assert.deepEqual(nodes.map(n=>n.station.name),['太田川','金山','栄'])
  assert.deepEqual([nodes[0].platform,nodes[0].arrivalPlatform,nodes[1].arrival,nodes[1].time],[undefined,'1・2番ホーム','08:06','08:12'])
 }
})
test('ウェブ版の駅間徒歩を乗換回数に加えない',()=>{
 const {nodes,label}=parse('08:10 発 太田川 名鉄常滑・空港線特急 08:30 着 08:30 発 名鉄名古屋 構内図 徒歩 200m 08:36 着 08:38 発 名古屋 名古屋市営東山線 08:43 着 栄')
 assert.equal(label,'08:10 → 08:43 乗換1回')
 assert.match(nodes[1].raw,/徒歩/)
 assert.deepEqual(nodes.map(n=>n.station.name),['太田川','名鉄名古屋','名古屋','栄'])
})

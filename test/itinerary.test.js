import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import {network,choices} from '../js/lines.js'
import {places} from '../js/places.js'
import {parseItinerary,arrivalMinutes} from '../js/itinerary.js'

const net=network(data,places(data))
const parse=s=>parseItinerary(s,net)
test('旧スクリプトで駅名に注記が付いても大江と金山の乗換を復元する',()=>{
 const {nodes,errors}=parse('08:59 発\n聚楽園\n名鉄常滑線普通 金山行\n09:08 着\n09:17 発\n大江同じホーム乗換\n名鉄常滑線急行 名鉄岐阜行\n09:24 着\n09:30 発\n金山\n名古屋市営名城線右回り\n09:36 着\n栄')
 assert.deepEqual(errors,[])
 assert.deepEqual(nodes.map(n=>n.station?.name),['聚楽園','大江','金山','栄'])
 assert.equal(nodes[1].label,'大江')
})

test('実際の乗換NAVITIMEで、徒歩後の着時刻と駅名のない発時刻を分ける',()=>{
 const {nodes,errors}=parse(readFileSync('test/fixtures/navitime-bus.txt','utf8'))
 assert.deepEqual(errors,[])
 assert.deepEqual(nodes.map(n=>[n.name,n.time]),[['金山','16:03'],['自由ヶ丘','16:31'],['地下鉄自由ケ丘','16:36'],['光ケ丘','16:42']])
 assert.equal(nodes[0].hint.line,'名城線')
 assert.equal(nodes[0].door,'左')
 assert.match(nodes[1].raw,/徒歩/)
 assert.equal(nodes[2].arrival,'16:35')
 assert.equal(nodes[2].platform,'1番のりば')
 assert.deepEqual(nodes[2].bus,{bound:'猪高車庫行',code:undefined,service:'名古屋市営 出入庫(猪.名)',boarding:'前乗り・先払い'})
})
test('会社名に頼らずコピー・ウェブ・矢印でバスを判定する',()=>{
 for(const s of ['名鉄 竹の山線 中乗り/後払い','東海市循環 北ルート 後乗り','名古屋市営 出入庫(猪.名)','2番のりば','前乗り','先払い','後払い','地域バス']){
  for(const text of ['▽08:10発【藤が丘】\n｜'+s+'\n▼08:15着【長久手市役所】','08:10 発 藤が丘 '+s+' 08:15 着 長久手市役所','藤が丘→'+s+'→長久手市役所']){
   const {nodes,errors}=parse(text)
   assert.deepEqual(errors,[],text)
   assert.equal(nodes[0].busFrom,'藤が丘',text)
   assert.ok(nodes[0].raw)
  }
 }
 const local={...net,busStops:[{name:'聚楽園駅前'},{name:'金山'}]}
 const {nodes}=parseItinerary('聚楽園駅前→北ルート系統〔荒尾住宅-名和駅〕→金山→名城線左回り→栄',local)
 assert.equal(nodes[0].busFrom,'聚楽園駅前')
 assert.equal(nodes[1].hint.line,'名城線')
 for(const s of ['徒歩','名古屋市営 名城線','JR東海道本線','新幹線','高速船','フェリー','2番ホーム']){
  const route='▽08:10発【聚楽園駅前】\n｜'+s+' 1番のりば\n▼08:15着【金山】'
  assert.equal(parseItinerary(route,local).nodes[0].busFrom,undefined,s)
 }
 assert.equal(parseItinerary('▽08:10発【金山】\n｜普通\n▼08:15着【名古屋】',local).nodes[0].busFrom,undefined)
})
test('ウェブ版のバス系統に駅名があっても鉄道と混同しない',()=>{
 for(const op of ['名鉄バス','東海市循環バス','らんらんバス']){
  const ride='北ルート系統〔荒尾住宅-名和駅〕['+op+'] 3駅'
  const {nodes,errors}=parse('08:10 発 聚楽園駅前 '+ride+' 08:15 着 しあわせ村')
  assert.deepEqual(errors,[])
  assert.equal(nodes[0].busRide,ride)
  assert.equal(nodes[0].hint,undefined)
  assert.equal(nodes[1].name,'しあわせ村')
 }
})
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

test('ヶ・ケ・がの表記を鉄道駅の候補に入れ、鉄道区間は正式名で案内する',()=>{
 for(const g of net.stations.filter(g=>/[ヶケが]/.test(g.name))){
  for(const c of ['ヶ','ケ','が']){
   const name=g.name.replace(/[ヶケが]/g,c)
   assert.ok(parse(name+'→徒歩→目的地').nodes[0].candidates.includes(g),name)
  }
 }
 for(const name of ['自由ヶ丘','自由ケ丘','自由が丘']){
  for(const route of [
   '19:40 発 栄 名古屋市営名城線右回り 20:04 着 20:04 発 '+name+' 徒歩 20:19 着 光ケ丘',
   '▽19:40発【栄】\n｜地下鉄名城線右回り\n△20:04着【'+name+'（愛知県）】\n｜徒歩\n▼20:19着【光ケ丘】',
   '栄→名城線右回り→'+name+'→徒歩→光ケ丘',
   '栄駅 名城線右回り '+name+'駅'
  ]){
   const {nodes,errors}=parse(route)
   assert.deepEqual(errors,[],route)
   assert.equal(nodes[1].station.name,'自由ヶ丘',route)
   assert.equal(nodes[0].hint.dir,'up',route)
  }
 }
})

test('正式表記優先。異なる駅の別表記が一致しても県・路線の根拠なしには決めない',()=>{
 const a={name:'南ヶ丘',pref:'愛知県'},b={name:'南が丘',pref:'三重県'}
 const local={...net,stations:[a,b]}
 const end=name=>parseItinerary('出発地→徒歩→'+name,local).nodes[1]
 assert.equal(end('南ヶ丘').station,a)
 assert.equal(end('南が丘').station,b)
 assert.equal(end('南ケ丘').station,undefined)
 assert.deepEqual(end('南ケ丘').candidates,[a,b])
 assert.equal(end('南ケ丘（三重県）').station,b)
})

test('徒歩だけでも出発地・経由地・到着地を保持し、停留所の駅を削らない',()=>{
 const local={...net,busStops:[{name:'南ケ丘'},{name:'名古屋駅'},{name:'JR岡崎駅'}]}
 for(const text of [
  '南ケ丘→徒歩→名古屋駅→徒歩→JR岡崎駅',
  '10:00 発 南ケ丘 徒歩 10:05 着 10:05 発 名古屋駅 徒歩 10:10 着 JR岡崎駅',
  '【乗換】なし\n▽10:00発【南ケ丘】\n｜徒歩\n△10:05着【名古屋駅】\n｜徒歩\n▼10:10着【JR岡崎駅】'
 ]){
  const {nodes,errors}=parseItinerary(text,local)
  assert.deepEqual(errors,[])
  assert.deepEqual(nodes.map(n=>n.name),['南ケ丘','名古屋駅','JR岡崎駅'])
  assert.ok(nodes.every(n=>!n.station))
  assert.ok(nodes.slice(0,-1).every(n=>n.raw.includes('徒歩')))
 }
 const {nodes}=parseItinerary('名古屋駅→市バス→南ケ丘→徒歩→自由ケ丘→名城線左回り→栄',local)
 assert.equal(nodes[0].busFrom,'名古屋駅')
 assert.equal(nodes[1].station,undefined)
 assert.equal(nodes[2].station.name,'自由ヶ丘')
 assert.equal(parseItinerary('名古屋駅→東山線→栄駅',local).nodes[0].station.name,'名古屋')
})

test('末尾が「駅」の収録停留所をすべてバス降車・徒歩到着の両方で照合できる',()=>{
 const {stops}=JSON.parse(readFileSync('data/bus-stops.json','utf8'))
 const busStops=stops.map(([name])=>({name})).filter(s=>s.name.endsWith('駅'))
 assert.ok(busStops.length)
 for(const {name} of busStops)for(const mode of ['市バス','徒歩']){
  const {nodes}=parseItinerary('出発地→'+mode+'→'+name,{...net,busStops})
  assert.equal(nodes[1].label,name)
  assert.equal(nodes[1].name,name)
  assert.equal(nodes[1].station,undefined)
 }
})

test('常滑・空港線の表記を常滑駅への折り返しと誤認しない',()=>{
 for(const line of ['名鉄常滑・空港線','名鉄常滑線・空港線']){
  const {nodes}=parse('聚楽園→'+line+'→金山→名城線右回り→栄')
  assert.deepEqual(nodes.map(n=>n.name),['聚楽園','金山','栄'])
  assert.equal(nodes[0].hint.line,'常滑線・空港線')
 }
})

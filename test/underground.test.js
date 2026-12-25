import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {underground,passable} from '../js/underground.js'
import {guidance,stationGates} from '../js/guide.js'
import {places,suggest} from '../js/places.js'
import {createRouter,transfer} from '../js/router.js'
import data from '../data/underground.json' with {type:'json'}
import stations from '../data/stations.json' with {type:'json'}
import original from '../data/station-guide.json' with {type:'json'}
import meta from '../data/meta.json' with {type:'json'}
import trips from '../data/trips.json' with {type:'json'}

const guide={...original,gatesByName:stationGates(original.platforms,stations.stops)}
const graph=underground(data,guide)
const groups=places({...stations,underground:data})
const find=q=>suggest(groups,q)[0]
const sakae={name:'栄',code:'H10',up:true}
const nagoya={name:'名古屋',code:'H08',up:true}
const lookup=(q,t=720,stop=sakae)=>graph.lookup(stop,find(q),t,false,false)
test('地下街の配布データと改札からの到達性（建物直結を含む）',()=>{
 assert.deepEqual(data,JSON.parse(fs.readFileSync('data-src/underground.json')))
 const seen=new Set(),used=new Set()
 for(const {a,b,area} of data.edges){
  assert(data.nodes[a]&&data.nodes[b]&&data.areas[area])
  used.add(a);used.add(b)
 }
 for(const l of data.landmarks)for(const e of l.enter||[]){
  assert(data.nodes[e.node]);used.add(e.node)
 }
 for(const [id,p] of Object.entries(data.nodes))if(p.type==='gate')seen.add(id)
 for(let size=-1;size!==seen.size;){
  size=seen.size
  for(const {a,b} of data.edges)if(seen.has(a)||seen.has(b)){seen.add(a);seen.add(b)}
 }
 assert.deepEqual([...seen].sort(),Object.keys(data.nodes).sort())
 assert.equal(used.size,seen.size)
})
test('施設・地下街の読み、表記ゆれと重複',()=>{
 for(const q of ['三越','みつこし','ＫＩＴＴＥ','きって','サカエチカ','ゆにもーる','セントラルパーク','びーの','まるえい','ちゅうにちびる']){
  assert.deepEqual(find(q).operators,['施設'],q)
 }
 assert.equal(suggest(groups,'オアシス21').length,1)
 assert.equal(lookup('サカエチカ').steps.length,1)
 assert.match(lookup('サカエチカ').steps[0],/西改札口を出て「サカエチカ」の案内板/)
 assert.equal(lookup('セントラルパーク').gate,'中改札口')
})
test('通行時間、直結と駅出口の選択、閉鎖時だけの注意',()=>{
 assert(passable(data.areas.サカエチカ,1424))
 assert(!passable(data.areas.サカエチカ,1425))
 assert(passable({open:'20:00',close:'01:00'},1484))
 assert(!passable({open:'20:00',close:'01:00'},1485))
 assert(passable(data.areas.森の地下街,1500))
 assert(lookup('三越').direct)
 assert.match(lookup('三越').steps.at(-1),/外に出ずに地下から入れます/)
 assert.equal(lookup('三越',540).number,'16')
 for(const t of [390,1330,1430,1500]){
  const way=lookup('三越',t)
  assert(way.closed&&way.number&&!way.exit,t)
 }
 assert(lookup('中日ビル',390).direct)
 assert(!lookup('中日ビル',1500).direct)
 for(const q of ['BINO','マルエイ']){
  assert.equal(lookup(q).number,'8')
  assert(!lookup(q,390).closed)
 }
 assert(lookup('ミッドランド',720,nagoya).direct)
 assert(!lookup('ミッドランド',1330,nagoya).direct)
 assert.equal(lookup('ミッドランド',1330,nagoya).number,'4')
 assert(!lookup('ミッドランド',1330,nagoya).steps.join().includes('undefined'))
 assert.equal(graph.lookup(sakae,find('BINO'),720,false,true).exit.ref,'S10a')
 const point=data.nodes['出口サカエチカS6b']
 const way=graph.lookup(sakae,point,1330)
 assert.equal(way.gate,'西改札口')
 assert.match(way.steps.join(),/森の地下街.*Phenixスクエア.*サカエチカのS6b出口/)
 assert(graph.lookup(sakae,point,1430).closed)
})
test('改札別の扉、地下街の出口に対応した案内',()=>{
 for(const [q,door] of [['BINO',1],['オアシス21',18],['三越',12]]){
  const walk={kind:'walk',outbound:lookup(q),to:find(q)}
  const ride={kind:'subway',to:sakae,arrive:720}
  assert.equal(guidance(guide,[ride,walk],0).board.door,door)
  assert(guidance(guide,[ride,walk],0,true).exit.best)
 }
 const target=data.nodes['出口ユニモールU3-1']
 const way=graph.lookup(nagoya,target,720)
 assert.match(way.steps.at(-1),/ユニモールのU3出口/)
 assert.equal(way.gate,'中改札口')
 assert.equal(guidance(guide,[{kind:'subway',to:nagoya,arrive:720},{kind:'walk',to:target,outbound:way}],0).board.door,17)
})
test('実ダイヤで往復・到着指定・終夜・階段回避と徒歩時間を照合',()=>{
 const router=createRouter({...stations,...trips,meta,guide,underground:data})
 const point={...data.nodes['出口ユニモールU11-1'],name:'目的地'}
 const o={serviceDate:'2026-12-25',from:'栄',to:point,departAt:720,modes:['subway']}
 const normal=router.earliest(o),lift=router.earliest({...o,lift:true})
 const way=normal.legs.at(-1).outbound
 assert.equal(way.exit.ref,'U11')
 assert.equal(normal.arrive-lift.arrive,way.minutes-3)
 assert.equal(normal.walking-lift.walking,way.extra)
 assert(!lift.legs.at(-1).outbound)
 const back={...o,from:point,to:'栄'}
 const steps=router.earliest(back).legs[0].inbound.steps
 assert.match(steps[0],/U11出口から地下へ/)
 assert.match(steps.at(-1),/中改札口/)
 for(const opts of [o,back]){
  const route=router.earliest(opts)
  assert.equal(router.arriveBy({...opts,arriveAt:route.arrive}).depart,route.depart)
  const last=router.lastDeparture(opts)
  assert(last&&!router.earliest({...opts,departAt:last.depart+1}))
 }
 const night=router.earliest({...o,from:'伏見',to:find('三越'),serviceDate:'2026-12-31',departAt:1500})
 assert(night.legs.at(-1).outbound.closed)
})
test('出典ページ、全ライセンス、トップの簡略化',()=>{
 const about=fs.readFileSync('about.html','utf8'),index=fs.readFileSync('index.html','utf8')
 assert.equal(about.match(/<section id="feeds">[^]*?<\/section>/)[0].match(/<li>/g).length,116)
 for(const f of meta.feeds){
  assert(about.includes('href="'+f.licenseUrl.replaceAll('&','&amp;')+'"'))
  assert(about.includes(f.to))
 }
 for(const word of ['名古屋市交通局の許可','HeartRails Express','OpenStreetMap','Wikidata','CC BY 4.0','ODbL','CC0','地下街','改正日','有効期限','もどる','運行情報'])assert(about.includes(word),word)
 assert.equal(about.match(/<meta http-equiv=.*>/)[0],index.match(/<meta http-equiv=.*>/)[0])
 assert(!/HeartRails|Wikidata|OpenStreetMap|id="feeds"|id="source"|交通局の運行情報/.test(index))
 assert(index.includes('href="./about.html"'))
})

test('地下の追加1分で乗れないバスは順・逆探索とも候補から外す',()=>{
 const stops=[sakae,nagoya].map(p=>stations.stops.find(s=>s.code===p.code&&s.up))
 stops.push(stations.stops.find(s=>s.name==='名古屋駅'&&s.platform==='21'),{name:'終点',lat:35.13,lon:136.89})
 const wait=transfer(stops[1],stops[2],'slow')
 const router=createRouter({underground:data,guide,stops,
  patterns:[{ids:[0,1],notes:['','']},{ids:[2,3],line:'バス'}],
  profiles:[[0,10],[0,5]],runs:[['wd',0,0,[710]],['wd',1,1,[720+wait,725+wait]]]})
 const o={serviceDate:'2026-12-25',from:'栄',to:'終点',departAt:700,walk:'slow'}
 const route=router.earliest(o)
 assert.equal(route.legs[2].outbound.extra,1)
 assert.equal(route.arrive,730+wait)
 assert.equal(router.earliest({...o,lift:true}).arrive,725+wait)
 assert(!router.arriveBy({...o,arriveAt:725+wait}))
 assert.equal(router.arriveBy({...o,arriveAt:730+wait}).depart,route.depart)
})

test('全駅・全路線の両方向で施設別に改札、番号出口、乗り口を照合する',()=>{
 const gates=Object.values(data.nodes).filter(n=>n.type==='gate')
 const targets=groups.filter(g=>g.landmark)
 const seen=new Set()
 for(const stop of stations.stops.filter(s=>s.code)){
  const local=guide.platforms[stop.code]?.gates||[]
  for(const target of targets)for(const arrive of [390,540,720,1330,1500]){
   const outbound=graph.lookup(stop,target,arrive,false,false)
   const inbound=graph.lookup(stop,target,arrive,false,true)
   const legs=[{kind:'subway',to:stop,arrive},{kind:'walk',to:target,outbound}]
   const {board,exit}=guidance(guide,legs,0)
   for(const way of [outbound,inbound]){
    if(!way)continue
    assert(gates.some(g=>g.station===stop.name&&g.line===stop.code[0]&&g.gate===way.gate))
    if(way.number)assert(local.some(g=>g.name===way.gate&&g.exits.includes(way.number)))
    if(way.fallback)assert(local.some(g=>g.exits.includes(way.fallback)))
    if(way===inbound)assert(way.steps.at(-1).includes(way.gate))
   }
   if(!outbound){
    if(exit?.best)assert(local.some(g=>g.exits.includes(exit.best.number)))
    continue
   }
   seen.add(stop.code)
   const gate=outbound.steps[0].split('を出')[0]
   assert.equal(gate,outbound.gate)
   const doors=local.find(g=>g.name===gate)?.[stop.up?'up':'down']
   if(!doors?.length){assert(!board);continue}
   assert(doors.includes(board.door))
   assert.equal(board.reason,(outbound.number?'駅の'+outbound.number+'番出口に通じる':'')+gate+'が近い')
  }
 }
 assert.deepEqual(seen,new Set(['H08','S02','H10','M05']))
})
test('藤が丘から正午に東山線で三越へ向かうと栄の中改札口で一致',()=>{
 const router=createRouter({...stations,...trips,meta,guide,underground:data})
 const {legs}=router.earliest({from:'藤が丘',to:find('三越'),serviceDate:'2026-12-25',departAt:720,modes:['subway']})
 const i=legs.findIndex(l=>l.kind==='subway')
 assert.equal(legs[i].to.code,'H10')
 assert.equal(legs[i+1].outbound.steps[0],'中改札口を出る')
 assert.equal(guidance(guide,legs,i).board.reason,'中改札口が近い')
})

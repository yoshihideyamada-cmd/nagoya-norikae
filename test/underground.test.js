import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {instructions,underground,passable} from '../js/underground.js'
import {stationGates,subwayGuide} from '../js/guide.js'
import {places,suggest} from '../js/places.js'
import {railGuide} from '../js/positions.js'
import rail from '../data/rail-exits.json' with {type:'json'}
import data from '../data/underground.json' with {type:'json'}
import stations from '../data/stations.json' with {type:'json'}
import original from '../data/station-guide.json' with {type:'json'}

const guide={...original,gatesByName:stationGates(original.platforms,stations.stops)}
const graph=underground(data,guide)
const groups=places({...stations,underground:data})
const find=q=>suggest(groups,q)[0]
const sakae={name:'栄',code:'H10',up:true}
const nagoya={name:'名古屋',code:'H08',up:true}
const lookup=(q,t=720,stop=sakae)=>graph.lookup(stop,find(q),t)
test('到着時刻・エレベーター優先・同じ番号の地下街出口を区別',()=>{
 const exits=guide.exits.栄
 const ride={to:{...sakae,up:false},dir:'down'}
 const plan=(t,lift)=>subwayGuide(guide,graph,ride,null,exits[2],t,lift)
 const day=plan(720,false)
 assert.equal(day.candidates.length,5)
 assert.equal(day.candidates[0].number,'2')
 assert(!plan(1410,false).exits.some(x=>x.number==='2'))
 const lift=plan(720,true)
 assert(lift.candidates.length&&lift.candidates.every(x=>x.lift))
 assert.match(lift.board.reason,/エレベーター/)
 const pair=graph.outdoor(nagoya,exits[2],720).filter(x=>x.origin.ref==='U2')
 assert.equal(new Set(pair.map(x=>x.label)).size,2)
 for(const x of pair)assert(x.way.steps.at(-1).includes(x.label.slice(-4)))
})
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
 assert.deepEqual([...seen].filter(id=>!used.has(id)).sort(),['JR太閤南','JR広小路'])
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
 // 南改札に近い7番出口を収録。地下直結が閉まった後はこちらが最短。
 for(const t of [1330,1420]){
  const way=lookup('ミッドランド',t,nagoya)
  assert.equal(way.number,'7')
  assert.equal(way.gate,'南改札口')
 }
 const exits={...guide.exits.名古屋}
 delete exits[7]
 exits[6]={...exits[6],closedDates:undefined}
 const alternate=underground(data,{...guide,exits:{...guide.exits,名古屋:exits}})
 assert.equal(alternate.lookup(nagoya,find('ミッドランド'),1330).exit.ref,'G2')
 // 名古屋駅6番出口の位置を追加。臨時閉鎖中は利用可能な別の出口へ。
 const alt=alternate.lookup(nagoya,find('ミッドランド'),1420)
 assert.equal(alt.number,'6')
 assert(!lookup('ミッドランド',1330,nagoya).steps.join().includes('undefined'))
 const point=data.nodes['出口サカエチカS6b']
 const way=graph.lookup(sakae,point,1330)
 assert.equal(way.gate,'西改札口')
 assert.match(way.steps.join(),/すき家.*Phenixスクエア.*サカエチカのS6b出口/)
 assert(graph.lookup(sakae,point,1430).closed)
})
test('JR名古屋では中央口の乗る位置からエスカへ、東山線では中改札口からゲートウォークへ',()=>{
 const ride={op:'JR',previous:'金山',to:{name:'名古屋'}}
 const plan=t=>railGuide(stations.positions,rail,ride,false,null,data.nodes['出口エスカE6'],graph,t)
 const jr=plan(720)
 assert.equal(jr.board.text,'おおよそ・後ろより')
 assert.deepEqual(jr.way.steps,['中央口を出る','JR中央コンコースを通って「エスカ」の案内板のほうへ','銀の時計を通る','エスカのE6出口から外へ出る'])
 assert(!plan(1400).exits.some(x=>x.origin.mall==='エスカ'))
 const subway=subwayGuide(guide,graph,{to:nagoya,dir:'up'},null,data.nodes['出口ゲートウォークG9'],720,false)
 assert.equal(subway.way.gate,'中改札口')
 assert.equal(subway.way.exit.ref,'G9')
 for(const name of ['エスカ','ゲートウォーク','メイチカ','ダイナード','ミヤコ地下街','イートイン・ストリート','ルーセントアベニュー'])assert(find(name)?.center,name)
 assert(!find('中央コンコース'))
})

test('栄の目印は前後の節と一致する向きだけに出す',()=>{
 const ways=graph.outdoor(sakae,{},720)
 for(const [ref,turn,shop] of [['S8','left','#C-pla'],['S9','right','トラベレックス']]){
  const way=ways.find(x=>x.origin.ref===ref).way
  assert.equal(way.gate,'西改札口')
  assert.deepEqual(Object.values(way.turns).map(c=>c.turn),['left','straight','right',turn])
  assert(way.steps.at(-2).includes(shop))
  assert(way.steps.at(-1).includes(ref+'出口'))
  assert.doesNotMatch(way.steps.join(),/案内板|を通る/)
 }
 const westEast=(start,id)=>instructions({start,path:[{id:'SC東1'},{id}]},{},data.cues).turns[0].turn
 for(const [ref,fromWest,fromEast] of [['S3','left','right'],['S5','right','left']]){
  const id='出口サカエチカ東西'+ref
  assert.equal(westEast('Phenix',id),fromWest)
  assert.equal(westEast('SC東2',id),fromEast)
 }
 const via=(start,id)=>instructions({start,path:[{id:'Phenix'},{id}]},{},data.cues)
 assert.equal(via('栄広場口','SC東1').turns[0].turn,'left')
 assert.equal(via('SC東1','栄広場口').turns[0].turn,'right')
 assert.deepEqual(via('SC西','SC東1').turns,{})
 assert.equal(via('SC東1','SC西').turns[0].turn,'straight')
})

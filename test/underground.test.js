import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {underground,passable} from '../js/underground.js'
import {stationGates,subwayGuide} from '../js/guide.js'
import {places,suggest} from '../js/places.js'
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
 const point=data.nodes['出口サカエチカS6b']
 const way=graph.lookup(sakae,point,1330)
 assert.equal(way.gate,'西改札口')
 assert.match(way.steps.join(),/森の地下街.*Phenixスクエア.*サカエチカのS6b出口/)
 assert(graph.lookup(sakae,point,1430).closed)
})

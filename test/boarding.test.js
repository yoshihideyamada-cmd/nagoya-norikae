import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import source from '../data-src/rail-positions.json' with {type:'json'}
import railExits from '../data-src/rail-exits.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import fixture from './fixtures/boarding.json' with {type:'json'}
import {boarding} from '../js/guide.js'
import {places} from '../js/places.js'
import {network,choices} from '../js/lines.js'
import {railGuide} from '../js/positions.js'

const net=network(data,places(data))
const find=name=>net.stations.find(g=>g.name===name)
const edge=(a,b)=>net.direct(net.byCode.get(a),net.byCode.get(b)).find(r=>r.steps===1&&r.to.code===b)
test('名鉄金山の徒歩は改札から総合駅の出口へ案内し、屋外から始める',()=>{
 const ride={op:'名鉄',to:{name:'金山'},previous:'神宮前'}
 const south=railGuide(data.positions,railExits,ride,false,undefined,{lat:35.14,lon:136.899})
 assert.deepEqual(south.way.steps,['西改札を出る','総合駅の通路で「南口」の表示に沿って進む','南口から外へ'])
 assert.deepEqual([south.origin.lat,south.origin.lon],[35.14253,136.90091])
 assert.match(south.origin.cue,/右手に金山南ビル/)
 const north=railGuide(data.positions,railExits,ride,true,undefined,{lat:35.144,lon:136.901})
 assert.deepEqual(north.way.steps,['西改札を出る','総合駅の通路で「北口」の表示に沿って進む','北口から外へ'])
})
test('全隣接区間・出口・乗換方向と乗車位置が一致',()=>{
 const seen=new Set()
 for(const [a,b,c,exit,elevator,expected] of fixture){
  const ride=edge(a,b)
  assert(ride,a+b)
  seen.add(a+b)
  const transfer=c&&net.direct(net.byCode.get(b),net.byCode.get(c)).find(r=>r.steps===1&&r.to.code===c)
  if(c)assert(transfer,b+c)
  const result=boarding(guide.platforms[ride.to.code],ride.dir,{transfer,exit,elevator})
  assert.deepEqual(JSON.parse(JSON.stringify(result??null)),expected,[a,b,c,exit,elevator].join('/'))
 }
 assert.equal(seen.size,190)
 assert.equal(fixture.length,1998)
})
test('改札名でも出口番号でも設備、方向案内、中央の順で選ぶ',()=>{
 const {M16}=guide.platforms
 const gate={name:'改札口',exits:['1'],down:[2,9,6,4],out:{down:{2:'front',6:'rear'}}}
 const station={doorsPerTrain:18,doorsPerCar:3,gates:[gate],
  down:gate.down.map(door=>({door,by:[door===4?'ev':'st']}))}
 for(const options of [{gateName:'改札口'},{exit:'1'}]){
  assert.equal(boarding(M16,'down',options).door,5)
  assert.equal(boarding(station,'down',options).door,6)
  assert.equal(boarding(station,'down',{...options,elevator:true}).door,4)
  const escalator={...station,down:station.down.map(x=>x.door===9?{...x,by:['es']}:x)}
  assert.equal(boarding(escalator,'down',options).door,9)
 }
})
test('環状・名港直通・上飯田線と同社内の乗りかえ候補',()=>{
 const pair=(a,b)=>choices(net,find(a),find(b))
 assert.deepEqual(pair('栄','金山').map(x=>x.dir),['down','up'])
 assert.equal(pair('西高蔵','金山')[0].dir,'up')
 assert.equal(pair('名古屋港','栄')[0].dir,'up')
 assert.equal(pair('栄','日比野').find(r=>r.through).dir,'down')
 assert.equal(pair('上飯田','平安通')[0].dir,'down')
 assert(net.changes(find('藤が丘'),find('大須観音')).some(g=>g.name==='伏見'))
})
test('非公開の乗車位置は配布せず、元データを渡しても表示しない',()=>{
 assert(!data.positions.stations.some(s=>'hidden' in s))
 for(const entry of source.stations){
  const ride={op:entry.operator,to:{name:entry.name},previous:entry.from}
  const lookup=positions=>railGuide(positions,{stations:[]},ride,false,{op:'地下鉄'}).board
  if('hidden' in entry){
   assert(!lookup(source))
   assert(!lookup(data.positions))
  }else if(['osm','figure'].includes(entry.src)&&lookup(source))assert.match(lookup(source).text,/おおよそ/)
 }
})
const ride={op:'名鉄',to:{name:'太田川'},previous:'新日鉄前'}
const gates=[{name:'南改札口',lat:35.019,lon:136.89},{name:'北改札口',lat:35.021,lon:136.89}]
const exits=gates.map((g,i)=>({...g,gate:g.name,name:i?'北口':'東口'}))
const guideFor=(target,fields={gates,exits})=>railGuide(data.positions,{stations:[
 {name:'太田川',operator:'名鉄',...fields}
]},ride,false,null,target)
test('太田川は南北それぞれ一つの位置を出し、出口の変更で改札も変わる',()=>{
 const south=guideFor(gates[0]),north=guideFor(gates[1])
 assert.equal(south.board.text,'おおよそ・前より')
 assert.deepEqual(south.way.steps,['南改札口を出る','東口から外へ'])
 assert.equal(north.board.text,'おおよそ・後ろより')
 assert.deepEqual(north.way.steps,['北改札口を出る','北口から外へ'])
 assert.deepEqual(south.select(south.exits[1]).board,north.board)
 assert.equal(guideFor(gates[0],{gates}).way.gate,'南改札口')
 assert.equal(guideFor(gates[1],{gates,exits:[{...exits[0],gate:undefined}]}).way.steps.join(),'東口から外へ')
 assert.equal(guideFor(gates[1],{exits:Array(7).fill(exits[0])}).candidates.length,5)
})
test('目的地なし、座標なし、単一改札',()=>{
 assert(guideFor().needsGoal)
 assert(!guideFor(gates[1],{}).board)
 assert.equal(guideFor(null,{gates:gates.slice(0,1)}).board.text,'おおよそ・前より')
})
test('金山の乗りかえは次の会社で選び、同じ改札なら中央寄り、階段がにがてならエレベーター',()=>{
 const kanayama={op:'名鉄',to:{name:'金山'},previous:'神宮前'}
 const show=op=>railGuide(data.positions,{stations:[]},kanayama,false,{op})
 assert.equal(show('JR').board.text,'前より')
 assert.deepEqual(show('JR').way.steps,['西改札を出る'])
 assert.equal(show('地下鉄').board.text,'まん中あたり')
 assert.deepEqual(show('地下鉄').way.steps,['中央改札を出る'])
 assert(!show('近鉄').board)
 const sample={stations:[{operator:'名鉄',name:'金山',from:'神宮前',spots:[.24,.25,.5].map(pos=>({pos,gate:'中央改札'})),elevators:[.7]}]}
 const single=lift=>railGuide(sample,{stations:[]},kanayama,lift).board
 assert.equal(single(false).text,'まん中あたり')
 assert.equal(single(true).text,'後ろより')
})

test('改札名に乗り換え先が付く駅でも、行き先に近い改札の位置と向きが出る',()=>{
 let checked=0
 for(const s of railExits.stations)for(const gate of s.gates||[]){
  if(!gate.name.includes('・')||!gate.lat)continue
  for(const entry of source.stations.filter(x=>x.operator===s.operator&&x.name===s.name&&x.src!=='osm'&&!x.hidden)){
   if(!entry.spots.some(x=>x.gate===gate.name))continue
   const result=railGuide(source,{stations:[{...s,exits:[]}]},{op:s.operator,to:{name:s.name},previous:entry.from},false,undefined,gate)
   const id=s.name+' '+gate.name+' '+entry.from
   assert.equal(result.way.gate,gate.name.split('・')[0],id)
   assert(result.board,id)
   checked++
  }
 }
 assert(checked>5)
})

test('名鉄・JR・近鉄は上りならエスカレーター、下りなら階段もある所を選ぶ',()=>{
 let up=0,down=0
 for(const entry of source.stations){
  const spots=(entry.spots||[]).filter(s=>s.by)
  if(entry.src==='osm'||entry.hidden||spots.length<2||spots.length!==entry.spots.length||spots.some(s=>s.gate))continue
  const {board}=railGuide(source,{stations:[]},{op:entry.operator,to:{name:entry.name},previous:entry.from})
  const has=type=>spots.some(s=>s.by.includes(type))
  const id=entry.name+' '+entry.from
  if(spots.every(s=>s.step==='up')&&has('es')){assert(board.spot.by.includes('es'),id);up++}
  if(spots.every(s=>s.step==='down')&&has('st')){assert(board.spot.by.includes('st'),id);down++}
 }
 assert(up>10&&down>10)
})

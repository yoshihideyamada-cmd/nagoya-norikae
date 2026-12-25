import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import source from '../data-src/rail-positions.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import fixture from './fixtures/boarding.json' with {type:'json'}
import {boarding} from '../js/guide.js'
import {places} from '../js/places.js'
import {network,choices} from '../js/lines.js'
import {railPosition} from '../js/positions.js'

const net=network(data,places(data))
const find=name=>net.stations.find(g=>g.name===name)
const edge=(a,b)=>net.direct(net.byCode.get(a),net.byCode.get(b)).find(r=>r.steps===1&&r.to.code===b)
test('旧版の便から保存した全隣接区間・出口・乗換方向と乗車位置が一致',()=>{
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
  const result=railPosition(source,ride,false)
  if('hidden' in entry){
   assert(!result)
   assert(!railPosition(data.positions,ride,true))
  }else if(['osm','figure'].includes(entry.src))assert.match(result.text,/おおよそ/)
 }
})
test('改札を特定できる乗りかえ、エレベーター、無名の階段の重複',()=>{
 const ride={op:'名鉄',to:{name:'金山'},previous:'神宮前'}
 const show=op=>railPosition(data.positions,ride,false,{op}).text
 assert.match(show('JR'),/^西改札・JRへ出るなら 前より$/)
 assert.match(show('近鉄'),/中央改札・地下鉄.*\n西改札・JR/)
 const station={operator:'名鉄',name:'金山',from:'神宮前',spots:[.24,.25,.5].map(pos=>({pos})),elevators:[.7]}
 const sample={stations:[station]}
 assert.deepEqual(railPosition(sample,ride,false),{text:'前より か まん中あたり',reason:'階段の近く'})
 assert.deepEqual(railPosition(sample,ride,true),{text:'後ろより',reason:'エレベーターの近く'})
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {approach,car,position,recommendation,unknown,railPaths} from '../js/positions.js'
import {places} from '../js/places.js'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
const groups=places(data),rail=data.positions
const station=(name,badge)=>groups.find(x=>x.name===name&&x[badge])
const jr=(a,b,lift=false)=>recommendation(rail,groups,station(a,'jr'),station(b,'jr'),'JR',lift)

test('鉄道の比較は駅間2.5分・路線変更8分。直通の遠回りとも比較する',()=>{
 const lines={A:['始','乗換'],B:['乗換','終'],C:['始','甲','乙','丙','丁','終']}
 const best=()=>railPaths(lines,[],{name:'終'},'JR',false)({name:'始'})
 assert.equal(best().cost,12.5)
 assert.equal(best().line,'C')
 lines.C.splice(1,0,'戊')
 assert.equal(best().cost,13)
 assert.deepEqual(best().segments,[{line:'A',toward:'乗換'},{line:'B',toward:'終'}])
})

test('到着する方向、同一路線優先、同距離では乗りかえ最少',()=>{
 for(const [op,a,b,prev] of [
  ['JR','刈谷','金山','熱田'],['JR','春日井','千種','大曽根'],
  ['名鉄','名鉄名古屋','神宮前','金山'],['名鉄','犬山','名鉄名古屋','栄生'],['名鉄','名鉄一宮','金山','山王']
 ]){
  const result=approach(rail.lines[op],a,b)
  assert.equal(result.from,prev)
  assert.equal(result.changes,0)
  assert(rail.stations.some(x=>x.operator===op&&x.name===b&&x.from===prev))
 }
 assert.equal(approach(rail.lines.JR,'刈谷','千種').changes,1)
 const lines={A:['a','b'],B:['b','c'],C:['c','z'],D:['a','d','e'],E:['e','z']}
 assert.equal(approach(lines,'a','z').from,'e')
 assert.equal(approach({...lines,F:['a','i','j','k','z']},'a','z').line,'F')
})
test('位置の境界、両数、中央線、未収録、エレベーター、最寄り駅',()=>{
 assert.deepEqual([0,.18,.399,.4,.6,.601,.82,.821].map(position),
  ['いちばん前のほう','前より','前より','まん中あたり','まん中あたり','後ろより','後ろより','いちばん後ろのほう'])
 assert.deepEqual([4,6,8].map(n=>car(.45,n)),[2,3,4])
 assert.equal(car(0,8),1)
 assert.equal(car(1,6),6)
 assert.equal(jr('春日井','千種').cars,'8両なら前から3両目あたり')
 assert.equal(jr('刈谷','金山').pos,.08)
 assert.equal(jr('刈谷','金山',true).pos,.29)
 assert.equal(jr('刈谷','逢妻').pos,.37)
 assert.equal(jr('刈谷','坂下'),undefined)
 assert(unknown.includes('まん中に乗ると'))
 const from={...station('刈谷','jr'),jr:false}
 assert.equal(recommendation(rail,groups,from,station('金山','jr'),'JR').start,'刈谷')
})
test('栄と金山の追加改札',()=>{
 assert.deepEqual(guide.platforms.H10.gates.map(g=>g.name),['西改札口','中改札口','東改札口'])
 assert.deepEqual(guide.platforms.M01.gates.map(g=>g.name),['北改札口','中改札口','南改札口'])
})

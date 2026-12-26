// 出口を切り替えたときに、到着したホームからの構内経路があるかを全数確認する。
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import exits from '../data/rail-exits.json' with {type:'json'}
import plans from '../data-src/indoor-kintetsu.json' with {type:'json'}

const lines=Object.values(data.positions.lines.近鉄)
const stations=exits.stations.filter(s=>s.operator==='近鉄')
assert.deepEqual(new Set(Object.keys(plans)),new Set(lines.flat()))
assert.deepEqual(new Set(stations.map(s=>s.name)),new Set(Object.keys(plans)))
let n=0
for(const {name,exits,gates} of stations){
 const {routes,url,source}=plans[name]
 assert(url.startsWith('https://www.kintetsu.co.jp/'),name)
 if(url.includes('/station_info/'))assert(source?.startsWith('https://'),name)
 const done=new Set()
 for(const line of lines.filter(line=>line.includes(name))){
  const i=line.indexOf(name)
  for(const a of [line[i-1],line[i+1]].filter(Boolean)){
   for(const b of [...exits,...gates]){
    if(b.from&&!b.from.includes(a))continue
    const id=[a,name,b.name].join(' → ')
    const ways=routes.filter(r=>(!r.from||r.from.includes(a))&&(!r.exits||r.exits.includes(b.name)))
    assert(ways.length,id)
    if(ways.length>1){
     const platforms=ways.flatMap(w=>w.platforms)
     assert(platforms.every(Number.isInteger)&&new Set(platforms).size===platforms.length,id)
    }
    for(const w of ways){
     done.add(w)
     assert(w.via.length>=2&&w.via[0][1].endsWith('ホーム'),id)
     assert(w.via.every(([f,t])=>/^(?:[123]F|M[12]F|B1|港側)$/.test(f)&&t),id)
     assert(!w.via.at(-1)[1].endsWith('ホーム'),id)
    }
    n++
   }
  }
 }
 assert.equal(done.size,routes.length,name+' に使われない経路があります')
}
console.log('近鉄',stations.length,'駅',n,'通りの到着方向・出入口を検査')

// node tools/indoor-meitetsu.mjs
// 本番APIを呼ばず、路線ごとの進入方向と既存の改札・出入口の全組合せを再検査する。
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import entries from '../data-src/indoor-meitetsu.json' with {type:'json'}
import {railRoutes,sequence} from '../js/indoor.js'
const op='名鉄'
const stops=rail.stations.filter(v=>v.operator===op)
const table={indoor:{[op]:entries}}
assert.equal(stops.length,276)
assert.deepEqual(new Set(stops.map(v=>v.name)),new Set(Object.keys(entries)))
const routes=new Set(),references=new Set()
let combinations=0
for(const [line,order] of Object.entries(data.positions.lines[op])){
 for(const [j,name] of order.entries()){
  const to=stops.find(v=>v.name===name)
  assert(to,line+' '+name)
  const entry=entries[name]
  const official=entry.official||entry.url
  assert.match(official,/^https:\/\/www\.meitetsu\.co\.jp\/train\/station_info\/line\d+\/station\/\d+\.html$/)
  references.add(official)
  assert.match(entry.source||entry.url,/^https:\/\/ja\.wikipedia\.org\/w\/index\.php\?oldid=\d+$/)
  for(const previous of [order[j-1],order[j+1]].filter(Boolean)){
   const options=(to.exits.length?to.exits:to.gates).filter(e=>!e.from||e.from.includes(previous))
   assert(options.length,previous+'→'+name)
   for(const origin of options){
    const found=railRoutes({op,to,previous,line},{origin},table)
    assert(found.length,[line,previous,name,origin.name].join(' '))
    combinations++
    for(const r of entry.routes){
     if(r.from&&!r.from.includes(previous)||r.line&&r.line!==line||r.exits&&!r.exits.includes(origin.name))continue
     assert(sequence(r.via,r.note).length)
     routes.add(r)
    }
   }
  }
 }
}
const unused=Object.entries(entries).flatMap(([name,s])=>s.routes.filter(r=>!routes.has(r)).map(r=>[name,r]))
// 上小田井の南北改札は、地上の各出入口と同じ経路に集約する。
assert.deepEqual(unused,[])
assert.equal(references.size,276)
console.log('名鉄',stops.length,'駅',routes.size,'経路',combinations,'通りの降車方向・出口を確認')

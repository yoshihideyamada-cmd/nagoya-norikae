import fs from 'node:fs'
import assert from 'node:assert/strict'

const read=name=>JSON.parse(fs.readFileSync('data-src/'+name+'.json'))
const {stations:stops,lines,through}=read('subway-lines')
for(const line of Object.values(lines)){
 assert.deepEqual(line.up,line.down.toReversed())
 for(const code of line.up)assert(stops.some(s=>s.code===code),code)
}
const {lines:rail,stations}=read('rail-positions')
const positions={lines:rail,stations:stations.filter(s=>!('hidden' in s))}
const railStations=read('rail-stations').stations.filter(s=>Object.hasOwn(rail,s.op)).map(({lines,...s})=>s)
const links=read('rail-links').links
fs.mkdirSync('data',{recursive:true})
const railExits=fs.existsSync('data-src/rail-exits.json')?read('rail-exits'):{stations:[]}
const files={'rail-exits':railExits,stations:{stops,lines,through,railStations,positions,links,navitimeNames:read('navitime-names')},
 'station-guide':read('station-guide'),underground:read('underground'),shortcut:read('shortcut'),google:{key:''}}
let size=0
for(const [name,value] of Object.entries(files)){
 const json=JSON.stringify(value)
 size+=Buffer.byteLength(json)
 fs.writeFileSync('data/'+name+'.json',json)
}
console.log('公開データ',size,'bytes')
await import('./icons.mjs')
await import('./version.mjs')

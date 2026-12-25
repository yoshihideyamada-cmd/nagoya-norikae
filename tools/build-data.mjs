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
const transfers=read('transfers')
const string=x=>typeof x==='string'&&x.trim().length>0
const list=x=>Array.isArray(x)&&x.length>0
const strings=x=>list(x)&&x.every(string)
const operator=x=>['名鉄','JR','近鉄'].includes(x)
const subway=x=>Object.hasOwn(lines,x)
const directed=x=>string(x)&&subway(x[0])&&['up','down','*'].includes(x.slice(1))
assert(list(transfers.transfers)&&list(transfers.terminals))
const seen=new Set()
for(const t of transfers.transfers){
 const key=[t.station,t.from,t.to].join('/')
 assert(string(t.station)&&strings(t.steps)&&(!('lift' in t)||strings(t.lift))&&!seen.has(key),key)
 seen.add(key)
 if(t.gate===false)assert(directed(t.from)&&directed(t.to)&&!('enter' in t),key)
 else assert(string(t.gate)&&(!('enter' in t)||string(t.enter))&&
  [t.from,t.to].every(x=>operator(x)||subway(x))&&[t.from,t.to].some(operator),key)
}
for(const t of transfers.terminals){
 assert([t.name,t.kana,t.place].every(string)&&Array.isArray(t.aliases)&&t.aliases.every(string))
 assert(Number.isFinite(t.lat)&&Math.abs(t.lat)<=90&&Number.isFinite(t.lon)&&Math.abs(t.lon)<=180)
 assert(strings(t.after)&&list(t.ways),t.name)
 for(const w of t.ways){
  assert(string(w.station)&&strings(w.steps)&&(w.gate===null||string(w.gate)),t.name)
  assert('line' in w?subway(w.line)&&!('operator' in w):operator(w.operator),t.name)
  for(const k of ['board','exit'])assert(!(k in w)||string(w[k]),t.name)
 }
}
const files={transfers,'rail-exits':railExits,stations:{stops,lines,through,railStations,positions,links,navitimeNames:read('navitime-names')},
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

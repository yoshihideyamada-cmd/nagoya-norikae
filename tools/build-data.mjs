import {exitLabel} from '../js/exits.js'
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
const guide=read('station-guide')
const access=read('rail-access')
railExits.source=access.source
railExits.stations.push(...access.stations)
// 地下鉄と名鉄が同じ改札を使う駅は、営業時間を含めて一つの原本を参照する。
for(const code of ['T01','T20','K01']){
 const {name}=stops.find(x=>x.code===code)
 let station=railExits.stations.find(x=>x.operator==='名鉄'&&x.name===name)
 if(!station){
  station={operator:'名鉄',name,gates:[]}
  railExits.stations.push(station)
 }
 station.exits=Object.entries(guide.exits[name]).map(([ref,origin])=>{
  const gate=guide.platforms[code].gates.find(g=>g.exits.includes(ref))
  assert(gate,name+ref)
  return {...origin,gate:gate.name,name:exitLabel(ref)}
 })
}
const stationKeys=new Set()
for(const {operator,name,gates,exits} of railExits.stations){
 const key=operator+'/'+name
 assert(!stationKeys.has(key)&&exits.length+gates.length>0,key)
 stationKeys.add(key)
 for(const p of [...exits,...gates]){
  assert(string(p.name)&&Number.isFinite(p.lat)&&Number.isFinite(p.lon),key)
  if(p.from)assert(Array.isArray(p.from)&&p.from.length&&p.from.every(string),key)
 }
}
for(const {op,name} of railStations)assert(stationKeys.has(op+'/'+name),op+'/'+name)
const validOut=x=>['front','rear','across','level'].includes(x)
function checkSide(entry,id){
 if('doorSide' in entry)assert(['left','right'].includes(entry.doorSide),id+' doorSide')
}
for(const entry of stations){
 const id=[entry.operator,entry.name,entry.from].join('/')
 checkSide(entry,id)
 for(const spot of entry.spots||[]){
  if('out' in spot)assert(validOut(spot.out),id+' out: '+spot.out)
  if('by' in spot)assert(spot.by.length&&spot.by.every(x=>['es','st'].includes(x)),id+' by: '+spot.by)
  if('step' in spot)assert(['up','down','flat'].includes(spot.step),id+' step: '+spot.step)
 }
}
for(const [code,platform] of Object.entries(guide.platforms)){
 checkSide(platform,code)
 for(const gate of platform.gates)for(const field of ['out','via']){
  for(const [dir,doors] of Object.entries(gate[field]||{})){
   assert(['up','down'].includes(dir),code+' '+dir)
   for(const [door,value] of Object.entries(doors)){
    const id=[code,gate.name,dir,door,field,value].join('/')
    assert(gate[dir].includes(Number(door)),id)
    assert(field==='out'?validOut(value):string(value)&&gate.out?.[dir]?.[door],id)
   }
  }
 }
}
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
 assert(!('approach' in t)||strings(t.approach),key)
 assert(!('liftGate' in t)||(string(t.liftGate)&&string(t.gate)&&strings(t.lift)&&strings(t.liftApproach)),key)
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
const busStops=read('bus-stops')
assert(list(busStops.stops))
for(const row of busStops.stops){
 assert(Array.isArray(row)&&row.length===6)
 const [name,lat,lon,count,routes,operators]=row
 assert(string(name)&&Number.isFinite(lat)&&Math.abs(lat)<=90&&Number.isFinite(lon)&&Math.abs(lon)<=180)
 assert(strings(operators)&&operators.every(op=>['名古屋市営','名鉄バス','らんらんバス'].includes(op)),name)
 const meitetsu=operators.length===1&&operators[0]==='名鉄バス'
 assert(meitetsu?count===null:Number.isInteger(count)&&count>=0,name)
 assert(Array.isArray(routes)&&routes.every(string)&&(meitetsu||routes.length),name)
}
// 新富士と岐阜羽島は在来線を持たない。収録区間内の新幹線の駅順。
positions.lines.JR.東海道新幹線='熱海 三島 新富士 静岡 掛川 浜松 豊橋 三河安城 名古屋 岐阜羽島'.split(' ')
guide.indoor=read('indoor-subway')
railExits.indoor={JR:read('indoor-jr'),名鉄:read('indoor-meitetsu'),近鉄:read('indoor-kintetsu')}
for(const station of railExits.stations){
 const route=railExits.indoor[station.operator][station.name]
 assert(route?.routes?.length,station.operator+station.name)
 for(const r of route.routes){
  assert(r.via.length>=2&&r.via.every(pair=>pair.length===2&&strings(pair)),station.name)
 }
}
for(const stop of stops)assert(guide.indoor[stop.code]?.station===stop.name,stop.name)
const files={'bus-stops':busStops,transfers,'rail-exits':railExits,stations:{stops,lines,through,railStations,positions,links,navitimeNames:read('navitime-names')},
 'station-guide':guide,underground:read('underground'),shortcut:read('shortcut'),google:{key:''}}
let size=0
for(const [name,value] of Object.entries(files)){
 const json=JSON.stringify(value)
 size+=Buffer.byteLength(json)
 fs.writeFileSync('data/'+name+'.json',json)
}
console.log('公開データ',size,'bytes')
await import('./icons.mjs')
await import('./version.mjs')

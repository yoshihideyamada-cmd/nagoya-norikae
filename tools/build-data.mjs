import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

import {stations,reconstruct} from './rail.mjs'
import {holidays,tokyo} from '../js/date.js'

const files=fs.readdirSync('data-src').sort(),bus=files.findLast(f=>f.endsWith('_bus-gtfs-jp.zip'))
import {load} from './gtfs.mjs'
const kana='たいこうどおり なごや こくさいせんたー まるのうち ひさやおおどおり たかおか くるまみち いまいけ ふきあげ ごきそ さくらやま みずほくやくしょ みずほうんどうじょうにし あらたまばし さくらほんまち つるさと のなみ なるこきた あいおいやま かみさわ とくしげ かみいいだ へいあんどおり かみおたい しょうないりょくちこうえん しょうないどおり じょうしん せんげんちょう ふしみ おおすかんのん かみまえづ つるまい あらはた かわな いりなか やごと しおがまぐち うえだ はら ひらばり あかいけ たかばた はった いわつか なかむらこうえん なかむらにっせき ほんじん かめじま さかえ しんさかえまち ちくさ いけした かくおうざん もとやま ひがしやまこうえん ほしがおか いっしゃ かみやしろ ほんごう ふじがおか かなやま ひがしべついん やばちょう なごやじょう めいじょうこうえん くろかわ しがほんどおり おおぞね なごやどーむまえやだ すなだばし ちゃやがさか じゆうがおか なごやだいがく やごとにっせき そうごうりはびりせんたー みずほうんどうじょうひがし みょうおんどおり ほりた あつたじんぐうてんまちょう あつたじんぐうにし にしたかくら ひびの ろくばんちょう とうかいどおり みなとくやくしょ つきじぐち なごやこう'.split(' ')
assert.equal(kana.length,stations.length)
const stops=[],ids=new Map()
for(const [i,s] of stations.entries())for(const code of s.codes)if(code!=='E01')for(const up of [true,false]){
 ids.set(code+up,stops.length)
 stops.push({name:s.name,lat:s.lat,lon:s.lon,kana:kana[i],code,up})
}
const guide=JSON.parse(fs.readFileSync('data-src/station-guide.json'))
const links=JSON.parse(fs.readFileSync('data-src/rail-links.json')).links
const railStations=JSON.parse(fs.readFileSync('data-src/rail-stations.json')).stations
const patterns=[],profiles=[],pmap=new Map(),tmap=new Map(),runs=new Map()
function intern(list,map,item){
 const key=JSON.stringify(item)
 if(!map.has(key))map.set(key,list.push(item)-1)
 return map.get(key)
}
function add(service,pattern,times){
 assert(pattern.ids.every(Number.isInteger))
 const p=intern(patterns,pmap,pattern),t=intern(profiles,tmap,times.map(x=>x-times[0]))
 const key=[service,p,t].join()
 if(!runs.has(key))runs.set(key,[service,p,t,[]])
 runs.get(key)[3].push(times[0])
}
const {rows,trips,stats}=reconstruct()
const seen=new Set()
for(const nodes of trips){
 for(const x of nodes)if(x.day){assert(!seen.has(x));seen.add(x)}
 add(nodes[0].day,{ids:nodes.map(x=>ids.get(x.c+nodes[0].up)),notes:nodes.map(x=>x.n),cut:nodes.at(-1).cut},nodes.map(x=>x.t))
}
assert.equal(seen.size,rows.length)
for(const [k,v] of Object.entries(stats))console.log(k,Math.min(...v),Math.max(...v))
console.log('未対応 0 / 発車',seen.size)
const {buses,ids:poles,count,range,calendar,exceptions}=load(bus,stops,add)
for(const d of holidays)if(d>=range[0]&&d<=range[1]&&new Date(d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6)).getUTCDay())
 assert(exceptions.some(([s,x,k])=>s==='city:日休'&&x===d&&k==='1'),d)
import {newYearBus} from './newyear-bus.mjs'
const busSpecial=newYearBus(buses,stops,poles,add)
const feeds=JSON.parse(fs.readFileSync('data-src/gtfs/index.json'))
let skipped=0,regional=0,regionalTimes=0,regionalStops=0
for(const [index,feed] of feeds.entries()){
 assert(/^\d{4}-\d{2}-\d{2}$/.test(feed.from)&&/^\d{4}-\d{2}-\d{2}$/.test(feed.to)&&feed.from<=feed.to,feed.file)
 const source=load(feed.file,stops,add,index)
 skipped+=source.skipped
 regional+=source.buses.size-source.skipped
 regionalTimes+=source.count
 regionalStops+=source.ids.size
 Object.assign(feed,{calendar:source.calendar,exceptions:source.exceptions})
}
console.log('停車数不足で読み飛ばし',skipped)
const revisions=Object.fromEntries(files.filter(f=>f.includes('_subway-timetable-')).map(f=>[f.split('timetable-')[1].split('line')[0],f.slice(0,8)]))
const meta={feeds,busSpecial,generated:tokyo().date,bus:bus.slice(0,8),range,revisions,calendar,exceptions,counts:{bus:buses.size,stopTimes:count,departures:rows.length,rail:trips.filter(t=>t.length>1).length,stations:stations.length,railStations:railStations.length,skipped,regional,regionalTimes,regionalStops,stops:stops.length,patterns:patterns.length,profiles:profiles.length}}
fs.mkdirSync('data',{recursive:true})
let size=gzipSync(fs.readFileSync('data/special-days.json')).length
for(const [name,obj] of Object.entries({meta,'station-guide':guide,stations:{positions:JSON.parse(fs.readFileSync('data-src/rail-positions.json')),stops,railStations,links,feeds:feeds.map(({org,pref})=>({org,pref}))},trips:{patterns,profiles,runs:[...runs.values()]}})){
 const json=JSON.stringify(obj)
 size+=gzipSync(json).length
 fs.writeFileSync('data/'+name+'.json',json)
}
console.log(meta.counts,'gzip',size)

await import('./icons.mjs')
fs.copyFileSync('data-src/underground.json','data/underground.json')
await import('./about.mjs')
await import('./version.mjs')

import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createRouter} from '../js/router.js'
import baseline from '../test/baseline.json' with {type:'json'}
import {shift} from '../js/date.js'

const raw=Object.fromEntries(fs.readdirSync('data').filter(f=>f.endsWith('.json')).map(f=>[f.slice(0,-5),fs.readFileSync('data/'+f,'utf8')]))
console.log('JSON合計',Object.values(raw).reduce((n,s)=>n+Buffer.byteLength(s),0),'bytes / gzip',Object.values(raw).reduce((n,s)=>n+gzipSync(s).length,0),'bytes')
const start=performance.now()
const {stations,trips,meta,underground,'station-guide':guide}=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,JSON.parse(v)]))
const router=createRouter({...stations,...trips,meta,guide,underground})
router.active('2026-12-25')
console.log('解析・候補・当日の索引',Math.round(performance.now()-start),'ms')
const times=[],total=[]
const metro=router.groups.filter(g=>g.rail),buses=router.groups.filter(g=>g.bus&&!g.rail)
const regional=[['上野中学校前','太田川駅前'],['太田川駅前','共和駅前'],['近鉄四日市','桜花台'],['津駅前','三重大学前'],['浦田町','伊勢市駅前'],['河原田','津'],['明智','恵那'],['伊良湖港','河和港'],['楠西小学校東','名古屋栄'],['四日市','津'],['蟹町','津'],['濃飛バス神岡営業所','下之本・神明神社前']]
const cases=baseline.map((_,i)=>({from:i%3===0?buses[i*17]:metro[i],to:metro[(i*7+41)%metro.length],serviceDate:i<18?'2026-12-25':'2027-01-11',departAt:420+i*13,walk:i%2?'slow':'normal'}))
for(const [from,to] of regional)cases.push({from,to,serviceDate:'2026-12-25',departAt:360})
for(const o of cases){
 const a=performance.now()
 const result=router.plan(o)
 const b=performance.now()
 router.lastDeparture(o)
 if(!result.nextMorning)router.firstDeparture({...o,serviceDate:shift(o.serviceDate,1)})
 times.push(b-a)
 total.push(performance.now()-a)
}
for(const [name,values] of [['出発検索',times],['終便・翌朝込み',total]]){
 values.sort((a,b)=>a-b)
 console.log(name,values.length+'組', '中央値',Math.round(values[values.length/2]),'ms / p95',Math.round(values[Math.ceil(values.length*.95)-1]),'ms')
}

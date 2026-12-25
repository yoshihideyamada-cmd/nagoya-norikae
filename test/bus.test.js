import test from 'node:test'
import assert from 'node:assert/strict'
import {acceptable} from '../tools/newyear-bus.mjs'
import {createRouter} from '../js/router.js'
import {annotate,specialDay} from '../js/special.js'
import rules from '../data/special-days.json' with {type:'json'}
import meta from '../data/meta.json' with {type:'json'}
import stations from '../data/stations.json' with {type:'json'}
import trips from '../data/trips.json' with {type:'json'}
import source from '../data-src/newyear-bus.json' with {type:'json'}

test('正月4系統の採否と全発車の重複・欠落・行先',()=>{
 assert(acceptable({used:99,total:100,bad:0}))
 assert(!acceptable({used:98,total:100,bad:0}))
 assert(!acceptable({used:100,total:100,bad:1}))
 const expected=[],actual=[]
 for(const [line,{departures}] of Object.entries(source.routes)){
  const report=meta.busSpecial.reports[line]
  assert(report.accepted&&report.used===report.total&&!report.bad)
  for(const [name,poles] of Object.entries(departures))for(const {times,note} of poles)
   for(const [t,s] of times){
    const head=note.find(x=>s?x.startsWith(s):!/^([〇●△])/.test(x)).slice(s.length).split('(')[0]
    expected.push([line,name,t,head].join())
   }
 }
 for(const [service,p,t,starts] of trips.runs)if(service==='newyearBus'){
  const {ids,line,head}=trips.patterns[p],times=trips.profiles[t]
  assert.equal(stations.stops[ids.at(-1)].name,head)
  for(const start of starts)ids.slice(0,-1).forEach((id,i)=>{
   assert(times[i+1]>=times[i]&&times[i+1]-times[i]<=10)
   actual.push([line,stations.stops[id].name,start+times[i],head].join())
  })
 }
 assert.deepEqual(actual.sort(),expected.sort())
})
test('三が日は通常便を除き、元日の迂回と臨時のりばを案内。4日は通常便',()=>{
 const router=createRouter({...stations,...trips,meta})
 const rows=date=>router.active(date).trips.filter(x=>x.line&&rules.busLines.includes(x.line.normalize('NFKC')))
 for(const date of source.dates){
  const buses=rows(date)
  assert(buses.every(b=>b.newYear))
  assert.equal(new Set(buses.map(b=>b.line)).size,4)
 }
 const plan=serviceDate=>router.plan({serviceDate,from:'栄',to:'泉楽通四丁目',departAt:560,modes:['bus']}).routes[0]
 const first=plan('2027-01-01')
 annotate(first,specialDay(first.serviceDate,rules))
 const leg=first.legs.find(x=>x.kind==='bus')
 assert.equal(leg.depart,566)
 assert.equal(leg.platform,'20')
 assert(leg.newYear&&!first.approx&&!leg.url&&leg.notice.includes('のりばが変わります'))
 assert(!leg.intermediate.includes('神宮東門')&&!leg.intermediate.includes('熱田区役所'))
 assert(leg.intermediate.includes('熱田駅')&&leg.intermediate.includes('熱田伝馬町'))
 assert(rows('2027-01-04').every(b=>!b.newYear))
 assert.equal(plan('2027-01-04').legs.find(x=>x.kind==='bus').depart,574)
})

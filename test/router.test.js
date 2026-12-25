import test from 'node:test'
import assert from 'node:assert/strict'
import {createRouter,transfer,metres} from '../js/router.js'
import stations from '../data/stations.json' with {type:'json'}
import data from '../data/trips.json' with {type:'json'}
import meta from '../data/meta.json' with {type:'json'}
import underground from '../data/underground.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import baseline from './baseline.json' with {type:'json'}
const serviceDate='2026-12-25'
const router=createRouter({...stations,...data,meta,guide,underground})
test('小さな時刻表の全乗降組合せと前・後方向の探索が一致',()=>{
 const stops=['甲','乙','丙','丁'].map((name,i)=>({name,lat:35+i*.03,lon:137}))
 const list=[
  [[0,1,0,2],[300,308,310,317],[],[0,2,0,0]],[[1,3],[308,329]],[[0,3],[304,350]],
  [[2,3],[319,325]],[[0,3],[312,313],[1,0]],[[0,3],[315,316],[0,2]],
  [[0,1],[321,324]],[[1,2,3],[326,326,332]],[[0,3],[340,355]]
 ]
 const patterns=list.map(([ids,,flags,dwell])=>({ids,flags,dwell,line:'試験',head:'丁'}))
 const r=createRouter({stops,patterns,profiles:list.map(x=>x[1]),runs:list.map((x,i)=>['wd',i,i,[0]])})
 const o={from:'甲',to:'丁',serviceDate,modes:['bus']}
 const paths=[]
 function visit(stop,min,k,depart){
  if(stop===3){paths.push({depart,arrive:min-2,k});return}
  if(k===5)return
  for(const [ids,t,f=[],dwell=[]] of list)ids.forEach((a,i)=>{
   if(a!==stop||t[i]<min||f[i]&1)return
   for(let j=i+1;j<ids.length;j++)if(!(f[j]&2))visit(ids[j],t[j]-(dwell[j]||0)+2,k+1,depart??t[i])
  })
 }
 visit(0,240,0)
 assert.equal(r.firstDeparture(o).depart,Math.min(...paths.map(x=>x.depart)))
 for(let time=295;time<=360;time++){
  const feasible=paths.filter(x=>x.depart>=time)
  const expected=[]
  for(let k=1;k<=5;k++){
   const best=Math.min(...feasible.filter(x=>x.k===k).map(x=>x.arrive))
   if(best<(expected[0]?.[0]??Infinity))expected.unshift([best,k,Math.max(...feasible.filter(x=>x.k===k&&x.arrive===best).map(x=>x.depart))])
  }
  assert.deepEqual(r.plan({...o,departAt:time}).pareto.map(x=>[x.arrive,x.changes+1,x.depart]),expected)
  const back=paths.filter(x=>x.arrive<=time)
  assert.equal(r.arriveBy({...o,arriveAt:time})?.depart,back.length?Math.max(...back.map(x=>x.depart)):undefined)
 }
})
function verify(route,o){
 assert(route)
 const {trips}=router.active(o.serviceDate)
 let clock=route.depart,previous
 for(const leg of route.legs){
  assert(leg.depart>=clock&&leg.arrive>=leg.depart)
  clock=leg.arrive
  if(leg.kind==='walk')continue
  const {id,i,j}=leg,t=trips[id]
  assert.equal(leg.depart,t.start+t.times[i]);assert.equal(leg.arrive,t.start+t.arrivals[j])
  assert.equal(t.ids[i],leg.a);assert.equal(t.ids[j],leg.b)
  assert(i<j&&!(t.flags?.[i]&1)&&!(t.flags?.[j]&2))
  if(previous){
   const a=previous.to,b=leg.from
   const cost=a===b?2:a.code&&b.code&&a.name===b.name?5:
    Math.ceil(metres(a,b)/(o.walk==='slow'?50:70))+(a.code||b.code?(a.code?3:0)+(b.code?3:0):2)
   assert(metres(a,b)<=400&&leg.depart-previous.arrive>=cost)
  }
  previous=leg
 }
 assert.equal(clock,route.arrive)
}
test('実データ36組の乗降・乗換余裕・前後一致・終電境界と翌朝',()=>{
 const groups=router.groups.filter(g=>g.rail)
 const buses=router.groups.filter(g=>g.bus&&!g.rail)
 const elapsed=[]
 for(let i=0;i<36;i++){
  const from=i%3===0?buses[i*17]:groups[i],to=groups[(i*7+41)%groups.length]
  const o={from,to,serviceDate:i<18?serviceDate:'2027-01-11',departAt:420+i*13,walk:i%2?'slow':'normal'}
  const start=performance.now(),plan=router.plan(o)
  elapsed.push(performance.now()-start)
  assert.deepEqual([from.name,to.name,plan.routes.filter(x=>x.legs.every(l=>l.feed==null)).map(x=>[x.depart,x.arrive,...x.legs.map(l=>[l.kind,l.line||'',l.from.name,l.to.name,l.depart,l.arrive])])],baseline[i])
  assert(plan.pareto.length,from.name+' → '+to.name)
  for(const r of [...plan.pareto,...plan.routes]){
   assert(r.depart>=o.departAt)
   verify(r,o)
  }
  const first=plan.pareto[0],back=router.arriveBy({...o,arriveAt:first.arrive})
  assert.equal(back.arrive,first.arrive)
  assert(back.depart>=first.depart)
  const last=router.lastDeparture(o)
  verify(last,o)
  assert(router.plan({...o,departAt:last.depart}).pareto.length)
  const late=router.plan({...o,departAt:last.depart+1})
  assert.equal(late.pareto.length,0);assert(late.reason&&late.nextMorning)
 }
 elapsed.sort((a,b)=>a-b)
 const middle=elapsed.length/2
 const median=(elapsed[Math.floor(middle)]+elapsed[Math.ceil(middle)-1])/2
 const p95=elapsed[Math.ceil(elapsed.length*.95)-1]
 console.log('検索 中央値',Math.round(median),'ms、95パーセンタイル',Math.round(p95),'ms')
 assert(median<250&&p95<600)
})
test('徒歩・位置指定・名鉄の範囲外・推定終点',()=>{
 const from=router.groups.find(g=>g.name==='名古屋')
 const close={lat:from.lat+.002,lon:from.lon}
 const o={from,to:close,departAt:600,serviceDate}
 assert(router.plan(o).routes.some(x=>x.legs.length===1&&x.legs[0].kind==='walk'))
 assert(router.plan({...o,from:close,to:'徳重'}).routes.length)
 assert(!router.plan({...o,to:'中部国際空港'}).routes.length)
 assert(router.plan({...o,to:'高畑',modes:['subway']}).pareto[0].estimatedArrival)
 assert.equal(transfer(stations.stops[0],stations.stops[0]),2)
})
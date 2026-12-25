import test from 'node:test'
import assert from 'node:assert/strict'
import source from '../data-src/newyear-timetable.json' with {type:'json'}
import rail from '../data-src/rail-links.json' with {type:'json'}
import stations from '../data/stations.json' with {type:'json'}
import data from '../data/trips.json' with {type:'json'}
import meta from '../data/meta.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import {schedule,serviceLabel,tokyo} from '../js/date.js'
import {createRouter} from '../js/router.js'
import {guidance,railOptions} from '../js/guide.js'

const router=createRouter({...stations,...data,meta})
const lines={H:'東山線',T:'鶴舞線',S:'桜通線',M:'名城線・名港線',E:'名城線・名港線'}
test('配布便の年末年始・終夜発車を駅・路線・方向・時刻・行先別に原表と照合',()=>{
 const expected=[],actual=[]
 for(const [name,table] of Object.entries(source.stations))
  for(const [line,dirs] of Object.entries(table))for(const {dir,newyear,allnight} of dirs){
   for(const [t,n] of allnight.times){
    expected.push(['1231',name,line,dir,t,n].join())
    if(t>=1680)expected.push(['0101',name,line,dir,t-1440,n].join())
   }
   for(const [t,n] of newyear?.times||[]){
    expected.push(['newyear',name,line,dir,t,n].join())
    if(t<1320)expected.push(['1231',name,line,dir,t,n].join())
    if(t>=360)expected.push(['0101',name,line,dir,t,n].join())
   }
  }
 for(const [day,p,t,starts] of data.runs){
  if(!['1231','0101','newyear'].includes(day))continue
  const {ids,notes}=data.patterns[p]
  ids.forEach((id,i)=>{
   const {name,code,up}=stations.stops[id],line=lines[code[0]]
   if(!line||notes[i]===null)return
   for(const start of starts){
    const m=start+data.profiles[t][i]
    if(code[0]==='H'||day==='1231'&&m>=1320||day==='0101'&&m<360)
     actual.push([day,name,line,up?'up':'down',m,notes[i]].join())
   }
  })
 }
 assert.equal(actual.length,expected.length)
 assert.deepEqual(actual.sort(),expected.sort())
 for(const dir of ['up','down'])for(const m of [1491,1522,1552])
  assert(actual.includes(['1231','栄','東山線',dir,m,''].join()))
})
test('運行日の境界・元日の始発前と6時越え・年度限定',()=>{
 for(const time of ['02:10','04:30','05:50']){
  const o=tokyo(Date.parse('2027-01-01T'+time+':00+09:00'))
  const r=router.plan({...o,from:'名古屋',to:'金山'}).routes[0]
  assert(r&&r.depart>=o.departAt&&r.depart<o.departAt+31)
  assert(r.legs.some(l=>l.kind==='subway'))
  if(time==='05:50')assert(r.depart<360&&r.arrive>=360)
 }
 for(const [date,service] of Object.entries({'2026-12-29':'hd','2026-12-30':'hd','2026-12-31':'1231',
  '2027-01-01':'0101','2027-01-02':'newyear','2027-01-03':'newyear','2027-01-04':'wd',
  '2027-12-31':'hd','2028-01-01':'hd','2028-01-03':'hd'}))
  assert.deepEqual([...schedule(date).services],[service])
 assert.equal(serviceLabel('2026-12-25','2026-12-25'),'')
 assert.equal(serviceLabel('2026-12-25','2026-12-26'),'12月25日(金)の運行')
})
test('実経路の地下鉄乗り口・方向・他社への切替とエレベーター',()=>{
 assert.deepEqual(stations.links,rail.links)
 const g={...guide,links:stations.links}
 const route=(from,to)=>router.plan({from,to,serviceDate:'2026-12-25',departAt:600,modes:['subway']}).routes[0].legs
 const board=(legs,op,lift=false)=>guidance(g,legs,legs.findLastIndex(l=>l.kind==='subway'),lift,op).board
 const k=route('栄','金山')
 assert.deepEqual(railOptions(g.links,k),['JR','名鉄'])
 assert(!board(k))
 const b=board(k,'名鉄')
 assert.equal(b.door,4);assert.equal(b.car,2);assert.match(b.reason,/JR・名鉄.*南改札口/)
 assert.equal(board(k,'名鉄',true).door,8)
 assert.equal(board(route('今池','千種'),'JR').door,12)
 assert.equal(board(route('栄','千種'),'JR').door,6)
 assert.equal(board(route('上前津','鶴舞'),'JR').exit,'3')
 assert.deepEqual(railOptions(g.links,route('栄','伏見')),[])
 const fallback=board(route('栄','近鉄名古屋'),undefined,true)
 assert.equal(fallback.door,18);assert.match(fallback.liftNote,/駅の案内で確認/)
 assert.match(board(route('栄','名鉄名古屋')).reason,/名鉄/)
})

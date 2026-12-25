import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {annotate,annual,prioritize,specialDay} from '../js/special.js'
import {schedule,tokyo} from '../js/date.js'
import rules from '../data/special-days.json' with {type:'json'}

function assess(date,leg){
 const route={legs:[leg]}
 annotate(route,specialDay(date,rules))
 return route
}
test('年末の平日と土休日、収録済み東山線、年明け・翌年度',()=>{
 assert(!schedule('2026-12-28').holiday)
 assert(schedule('2026-12-30').holiday)
 for(const day of ['2026-12-28','2026-12-30','2027-01-04'])
  assert(!assess(day,{symbol:'H'}).legs[0].notice)
 for(const day of ['2026-12-31','2027-01-01','2027-01-02','2027-01-03']){
  const route=assess(day,{symbol:'H'})
  assert(!route.approx&&!route.legs[0].notice)
  assert.equal(route.legs[0].url,undefined)
  for(const symbol of 'SMETK')assert(!assess(day,{symbol}).legs[0].notice)
 }
 assert.equal(assess('2027-12-31',{symbol:'H'}).legs[0].notice,annual)
 assert(!specialDay('2028-01-01',rules).confirmed)
 assert(!specialDay('2026-12-31',{...rules,confirmed:false}).confirmed)
})
test('1月1日の市バス4系統、全角数字、神宮東門の臨時乗り場',()=>{
 const bus=line=>({line,kind:'bus',from:{name:'栄'},intermediate:[],to:{name:'金山'}})
 for(const name of ['幹神宮１','幹神宮2','栄２１','金山１９']){
  const r=assess('2027-01-01',bus(name))
  assert(r.approx&&r.legs[0].notice.includes('正月ダイヤ'))
  assert.equal(r.legs[0].url,rules.holidayUrl)
  assert(!assess('2026-12-31',bus(name)).approx)
  assert(!assess('2027-01-04',bus(name)).approx)
 }
 assert(!assess('2027-01-01',bus('栄２２')).legs[0].notice)
 const x=assess('2027-01-01',{...bus('栄２１'),intermediate:['神宮東門']})
 assert(x.legs[0].notice.includes('臨時'))
})
test('同程度なら東山線を使わない案を優先',()=>{
 const a={legs:[{symbol:'H'}],arrive:600,changes:0,walking:5}
 const b={...a,legs:[{symbol:'S'}],arrive:605,changes:1}
 assert.deepEqual(prioritize([a],b),[b,a])
 assert.deepEqual(prioritize([a,b]),[b,a])
 assert.deepEqual(prioritize([a],{...b,arrive:630}),[a])
})
test('Workerで12/31 23:50、1/1 02:00、4時以降、終電検索を確認',async t=>{
 const original={self:globalThis.self,postMessage:globalThis.postMessage,fetch:globalThis.fetch}
 t.after(()=>Object.assign(globalThis,original))
 let result
 globalThis.self={}
 globalThis.postMessage=value=>result=value
 globalThis.fetch=async url=>{
  assert.equal(url.protocol,'file:')
  return new Response(readFileSync(url))
 }
 await import('../js/worker.js?special')
 assert(result.guide.platforms.H10)
 const query=(date,kind='plan',from='名古屋',to='栄')=>{
  const o=tokyo(Date.parse(date+'+09:00'))
  self.onmessage({data:{...o,kind,from,to}})
  assert(!result.error)
  return result
 }
 assert(query('2026-12-31T23:50').night)
 const late=query('2027-01-01T02:00')
 assert.equal(late.o.serviceDate,'2026-12-31')
 assert(late.night&&!late.reason&&late.routes.length)
 assert(query('2026-12-31T23:50','last').reason.includes('終夜運転'))
 const mixed=query('2026-12-31T23:50','last','栄','上飯田')
 assert(!mixed.night&&mixed.routes.length)
 assert(!query('2026-12-31T23:50','last').routes.length)
 assert(!query('2026-12-31T23:50','last','上飯田','平安通').night)
 assert(query('2027-01-01T04:00').dawn)
 assert(!query('2027-01-01T09:00').night)
 assert(!query('2027-12-31T23:50').day.confirmed)
})

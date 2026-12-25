import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {events} from '../tools/rail.mjs'
import {schedule,tokyo,holidays,iso} from '../js/date.js'
import {places,suggest} from '../js/places.js'
import stations from '../data/stations.json' with {type:'json'}
import data from '../data/trips.json' with {type:'json'}
import meta from '../data/meta.json' with {type:'json'}

test('駅・えき付きでも鉄道駅を優先し、バス停の正式名も残す',()=>{
 const groups=places(stations)
 const near=groups.find(g=>g.name==='名和駅前')
 for(const [query,name,op] of [
  ['名和駅','名和','名鉄'],['名鉄名和駅','名和','名鉄'],['なわえき','名和','名鉄'],
  ['JR刈谷駅','刈谷','JR'],['地下鉄栄駅','栄','地下鉄'],['近鉄四日市駅','近鉄四日市','近鉄']
 ]){
  const [first]=suggest(groups,query,near)
  assert.equal(first.name,name)
  assert(first.operators.includes(op))
 }
 assert(suggest(groups,'名和駅').includes(near))
 assert(suggest(groups,'熱田駅').some(g=>g.bus&&g.name==='熱田駅'))
})

test('元時刻表と圧縮後の全発車が一対一。周回と両方向の直通を含む',()=>{
 const expected=events().map(x=>[x.day,x.c,x.up,x.t,x.n].join())
 const actual=[]
 let loop=false,inbound=false,outbound=false
 for(const [day,p,t,starts] of data.runs){
  const {ids,notes}=data.patterns[p],times=data.profiles[t]
  if(!notes)continue
  const path=ids.map(i=>stations.stops[i].code).join()
  loop||=/M01,.*M28,M01/.test(path)
  inbound||=path.includes('E02,M01,M02')
  outbound||=path.includes('M02,M01,E02')
  for(const start of starts)ids.forEach((id,i)=>{
   const {code,up}=stations.stops[id]
   if(i){
    const wait=stations.stops[ids[i-1]].code==='M14'&&code==='M13'&&
     (day==='1231'&&start+times[i-1]===1772||day==='0101'&&start+times[i-1]===332)
    assert(times[i]-times[i-1]>=1&&times[i]-times[i-1]<=(wait?8:7))
   }
   if(notes[i]!==null)actual.push([day,code,up,start+times[i],notes[i]].join())
  })
 }
 assert(loop&&inbound&&outbound)
 assert.deepEqual(actual.sort(),expected.sort())
})
test('日本時間・朝4時の境界・特別ダイヤ・市バスの例外',()=>{
 assert.equal(schedule('2026-12-25',meta).holiday,false)
 for(const d of ['2026-12-29','2027-01-11','2026-08-13']){
  const s=schedule(d,meta)
  assert(s.holiday&&s.services.has('city:日休')&&!s.services.has('city:平日'))
 }
 for(const d of ['2026-12-31','2027-01-01','2027-01-02','2027-01-03'])assert(schedule(d).special)
 assert(!schedule('2027-01-04').special)
 assert(schedule('2028-10-09',meta).expired)
 for(const d of holidays)assert(schedule(iso(d)).holiday)
 const d=tokyo(Date.parse('2026-12-25T16:00:00Z'))
 assert.equal(d.serviceDate,'2026-12-25');assert.equal(d.departAt,1500)
 assert.equal(tokyo(Date.parse('2026-12-25T19:00:00Z')).serviceDate,'2026-12-26')
})
test('候補の統合・別名・かな・異体字・名鉄',()=>{
 const groups=places(stations)
 for(const [q,n] of Object.entries({なごや:'名古屋',名駅:'名古屋',バンテリンドーム:'ナゴヤドーム前矢田',さかえ:'栄',めいてつなごや:'名鉄名古屋',高辻:'高辻'}))
  assert.equal(suggest(groups,q)[0].name,n)
 assert(groups.find(g=>g.name==='栄').ids.length>4)
 assert(groups.filter(x=>x.name==='吹上').length>1)
 assert(!/[\u{E0100}-\u{E01EF}]/u.test(JSON.stringify([data,stations])))
 assert(stations.railStations.length===1071&&stations.railStations.every(s=>s.kana))
})
test('データサイズ・オフライン資産・アイコン',()=>{
 const size=fs.readdirSync('data').reduce((v,k)=>v+gzipSync(fs.readFileSync('data/'+k)).length,0)
 console.log('gzip 合計',size);assert(size<3000000)
 for(const [,f] of fs.readFileSync('sw.js','utf8').matchAll(/'\.\/([^']+)'/g))assert(fs.existsSync(f))
 for(const n of [192,512]){
  const b=fs.readFileSync('icons/sign-'+n+'.png')
  assert.equal(b.readUInt32BE(16),n);assert.equal(b.readUInt32BE(20),n)
 }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {underground} from '../js/underground.js'
import {places,suggest} from '../js/places.js'
import data from '../data/underground.json' with {type:'json'}
import stations from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}

const graph=underground(data,guide)
const groups=places({...stations,underground:data})
const destination=name=>suggest(groups,name)[0]
const day='2026-12-28'
const malls=['ダイナード','メイチカ','ルーセントアベニュー','サンロード','キタチカ','ミヤコ地下街','ゲートウォーク','イートイン・ストリート']
for(const code of ['H08','S02']){
 const stop={name:'名古屋',code}
 const route=name=>graph.lookup(stop,destination(name),720,day)
 const options=(time,date=day)=>graph.outdoor(stop,{},time,date)
 test(code+' 地下街とビル直結の案内は改札から目的の分岐まで続く',()=>{
  for(const name of malls){
   const target=destination(name)
   const path=route(name).path
   assert(target.center,name)
   assert.equal(path.at(-1).id,target.center,name)
   if(code==='S02')assert.equal(path[0].floor,'B2')
  }
  for(const name of ['大名古屋ビルヂング','ミッドランドスクエア','JRゲートタワー','名古屋ルーセントタワー','KITTE']){
   const way=route(name)
   assert(way.direct,name)
   assert.equal(way.path.at(-1).id,destination(name).enter[0].node)
   assert.notEqual(data.nodes[way.path.at(-1).id].type,'gate')
  }
  const toMiyako=route('ミヤコ地下街').path.map(p=>p.id)
  assert.deepEqual(toMiyako.slice(-4),['SR南端','KT中','MY西','MY中'])
  const toTower=route('名古屋ルーセントタワー').path
  const stairs=toTower.findIndex(p=>p.id==='LA降口')
  assert(stairs>0)
  assert.equal(toTower[stairs].floor||'B1','B1')
  assert(toTower.slice(stairs+1).every(p=>p.floor==='B2'))
 })
 test(code+' 地上の出口と建物の接続口、閉鎖日、地下道の通行時間を区別する',()=>{
  const exits=options(720)
  for(const [id,p] of Object.entries(data.nodes)){
   if(p.type!=='exit'||!malls.includes(p.mall))continue
   const exit=exits.find(x=>x.mallExit===id)
   if(p.internal)assert(!exit,id)
   else assert.equal(exit?.way.path.at(-1).id,id)
  }
  assert(!exits.some(x=>x.mallExit==='出口サンロードS4'))
  assert(!options(720,'2027-01-12').some(x=>x.mallExit==='出口ダイナード4'))
  const count=time=>options(time).filter(x=>x.origin.mall==='ルーセントアベニュー').length
  assert.deepEqual([419,420,1364,1365].map(count),[0,4,4,0])
 })
}

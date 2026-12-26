import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import {network,choices} from '../js/lines.js'
import {places} from '../js/places.js'
import {localRoutes,transferStation} from '../js/local-routes.js'

const net=network(data,places(data))
const station=name=>net.stations.find(s=>s.name===name)
const search=(a,b,options)=>localRoutes(net,station(a),station(b),options)

test('名鉄と名城線の金山乗換、両回りと乗換回数優先',()=>{
 const options={order:'2',mode:'last'}
 const routes=search('聚楽園','自由ヶ丘',options)
 const atKanayama=routes.filter(r=>r.length===2&&r[0].to.name==='金山')
 assert.deepEqual(new Set(atKanayama.map(r=>r[1].dir)),new Set(['down','up']))
 assert.equal(routes[0][0].to.name,'金山')
 assert(routes.every((r,i)=>!i||r.length>=routes[i-1].length))
 assert(routes.flat().every(r=>!r.time&&!r.fare&&!r.arrival))
})

test('名古屋・栄などの駅名が変わる乗換を既存の経路指定に戻せる',()=>{
 const r=search('近鉄蟹江','伏見').find(r=>r.length===2&&r[0].to.name==='近鉄名古屋')
 assert(r)
 assert.equal(r[1].from.name,'名古屋')
 assert.equal(transferStation(net,r[0]),station('名古屋'))
 assert.equal(search('栄','大曽根').some(r=>r[0].from.name==='栄町'),true)
 assert.equal(search('河和','自由ヶ丘')[0].length,3)
})

test('環状線の一周近い迂回、重複区間での乗り直しを出さない',()=>{
 assert.deepEqual(search('金山','栄').map(r=>r[0].steps),[4])
 for(const [a,b] of [['名古屋港','栄'],['名古屋','中部国際空港'],['聚楽園','名古屋']]){
  const r=search(a,b)
  assert.equal(r.length,1)
  assert.equal(r[0].length,1)
 }
 assert(search('名古屋港','栄')[0][0].through)
})

test('同一拠点・不明な地点・バス停は乗車区間を作らない',()=>{
 assert.deepEqual(search('近鉄名古屋','名古屋'),[])
 assert.deepEqual(search('栄','栄町'),[])
 assert.deepEqual(search('池下','池下'),[])
 assert.deepEqual(localRoutes(net,undefined,station('栄')),[])
 assert.deepEqual(localRoutes(net,{...station('名古屋'),bus:true},station('栄')),[])
 assert.deepEqual(localRoutes(net,{name:'桜'},station('名古屋')),[])
 const [a,b]=net.stations.filter(g=>g.name==='桜')
 assert.notEqual(a,b)
 assert(localRoutes(net,a,b).every(r=>r.length>1))
})

test('収録全路線で、経由駅を含む候補は同じ駅を繰り返さず案内画面で再選択できる',()=>{
 function check(a,b){
  const candidates=localRoutes(net,a,b)
  assert(candidates.length>0&&candidates.length<=4,a.name+' → '+b.name)
  for(const route of candidates){
   assert(route.length>=1&&route.length<=3)
   let previous=a
   const visited=new Set([a])
   for(const r of route){
    const end=r===route.at(-1)?b:transferStation(net,r)
    assert(choices(net,previous,end).some(v=>v.id===r.id))
    const i=r.stops.findIndex(g=>g.name===r.from.name&&g.lat===r.from.lat)
    for(let j=1;j<=r.steps;j++){
     const g=r.stops[(i+j)%r.stops.length]
     assert(!visited.has(g),g.name)
     visited.add(g)
    }
    previous=end
   }
  }
 }
 for(const {stops} of net.routes)check(stops[0],stops.at(-1))
 for(const [a,b] of [['中部国際空港','高山'],['藤が丘','近鉄四日市'],['津','伏見'],
  ['上飯田','名古屋'],['栄','中部国際空港'],['聚楽園','自由ヶ丘']])check(station(a),station(b))
})

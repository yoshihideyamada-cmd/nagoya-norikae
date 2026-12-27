import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import areas from '../data/station-areas.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import marks from '../data/rail-landmarks.json' with {type:'json'}
import {network} from '../js/lines.js'
import {places} from '../js/places.js'
import {railGuide} from '../js/positions.js'
import {exitPlans} from '../js/exit-plans.js'
import {areaPlan} from '../js/exit-area.js'
import {floorMap} from '../js/floor-map.js'
import {railOrder,sequence} from '../js/indoor.js'

const net=network(data,places(data))
const local={...areas,landmarks:marks.stations}
test('名鉄とJRで到着方向・一般経路・EV優先・出口選択ごとに矢印、出口、駅周辺の目印を検査',t=>{
 const previous=globalThis.document
 t.after(()=>{globalThis.document=previous})
 globalThis.document={createElementNS:(_,tag)=>({tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}})}
 const audit={},named=new Set(),shown=new Set()
 let count=0,withOrder=0
 for(const route of net.routes){
  if(!['名鉄','JR'].includes(route.op))continue
  for(let i=1;i<route.stops.length;i++){
   const to=route.stops[i],ride={...route,to,previous:route.stops.at(i-1).name}
   const key=ride.op+':'+to.name
   const row=audit[key]??={yes:[0,0],total:[0,0],partial:[]}
   const landmarks=marks.stations[key]
   if(landmarks.length)named.add(key)
   for(const lift of [false,true]){
    const info=railGuide(data.positions,rail,ride,lift,null,to,null,720)
    for(const exit of info.exits){
     const choice=info.select(exit),id=[key,ride.previous,choice.label,lift].join('/')
     const plans=exitPlans(ride,choice,lift,local,guide,rail)
     assert.ok(plans.length,id)
     for(const plan of plans){
      assert.ok(!plan.sequence&&!plan.area,id)
      const svg=floorMap(plan)
      const type=plan.order?'order':'walk'
      assert.ok(svg.children.some(e=>e['data-route']===type),id)
      if(plan.order){
       assert.ok(plan.order.length>=2,id)
       assert.equal(svg['data-view'],'order')
       assert.ok(svg.children.some(e=>e.tag==='path'&&e.transform?.includes('rotate(')),id)
       for(const [floor,name] of plan.order){
        for(const text of [floor,name])assert.ok(text&&svg.children.some(n=>n.textContent===text),id)
       }
      }
     }
     if(!lift){
      const area=areaPlan(ride,choice,local,guide,rail)
      const map=floorMap(area)
      assert.ok(map.children.some(e=>e.textContent===area.pins[0].label),id)
      if(map.children.some(e=>e['data-landmark']))shown.add(key)
      assert.ok(map.children.every(e=>!e['data-route']),id)
     }
     row.total[+lift]++
     if(plans.some(p=>p.orientation)){
      withOrder++
      if(!row.partial.includes(choice.label))row.partial.push(choice.label)
     }else row.yes[+lift]++
     count++
    }
   }
  }
 }
 assert.equal(Object.keys(audit).length,578)
 assert.ok(count>=3160)
 assert.ok(named.size>=538&&shown.size>=530)
 t.diagnostic(count+'条件、平面図のみ '+(count-withOrder)+'、順路を含む '+withOrder+'、駅周辺の目印 '+shown.size+'/'+named.size+'駅')
})

test('階の移動、番線、条件ごとの経路を保ち、代替ルートへ矢印をつながない',()=>{
 const first=sequence([['地上','ホーム'],['橋上','跨線橋'],['地上','改札口'],['地上','西口']])
 const second=sequence([['地上','ホーム'],['地上','南口']])
 second[0].alternative='南口へ行く場合'
 const [a,b]=railOrder([...first,...second],{arrivalPlatform:'2番ホーム'},false)
 assert.equal(a.order[0][1],'2番ホーム')
 assert.deepEqual(a.order.map(row=>row[3]),['','上がる','下りる',''])
 assert.deepEqual([a.end,b.end],['西口','南口'])
 assert.equal(b.alternative,second[0].alternative)
})

test('名鉄とJRで同一駅内を乗り継ぐとき、降車ホームと乗車番線で通路を切り替える',()=>{
 for(const [op,name,previous,from,to,floors] of [
  ['JR','大府','共和',1,3,['1F','2F','1F']],['名鉄','新安城','牛田',5,1,['1F','2F']]]){
  const ride={op,to:{name},previous,arrivalPlatform:from+'番ホーム'}
  const next={op,from:{name},boardingPlatform:to+'番のりば'}
  const info=railGuide(data.positions,rail,ride,false,next,null,null,720)
  assert.deepEqual(info.way.steps,[])
  const plans=exitPlans(ride,info,false,local,guide,rail,next)
  assert.deepEqual(plans.map(p=>p.floor),floors)
  assert.ok(!plans.some(p=>p.area||p.order||p.title.includes('改札を出る')))
  assert.ok(plans.at(-1).end.includes(String(to)))
 }
})

test('構内通路が未収録の乗り継ぎで改札の外へ誘導しない。地下鉄や他社駅とは区別する',()=>{
 const ride={op:'名鉄',to:{name:'太田川'},arrivalPlatform:'3番ホーム'}
 const next={op:'名鉄',from:{name:'太田川'},line:'河和線',boardingPlatform:'4番のりば'}
 const info=railGuide(data.positions,rail,ride,false,next,null,null,720)
 const [p]=exitPlans(ride,info,false,local,guide,rail,next)
 assert.deepEqual(p.order.map(r=>r[1]),['3番ホーム','河和線','4番のりば'])
 assert.deepEqual(info.way.steps,[])
 const [other]=exitPlans(ride,{way:{gate:'南改札口'}},false,local,guide,rail,{op:'JR',from:{name:'別の駅'},line:'東海道線'})
 assert.ok(other.order.some(r=>r[1]==='南改札口'))
})

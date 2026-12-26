import test from 'node:test'
import assert from 'node:assert/strict'
import {floorChange} from '../js/concourse.js'
import d from '../data/stations.json' with {type:'json'}
import g from '../data/station-guide.json' with {type:'json'}
import a from '../data/station-areas.json' with {type:'json'}
import e from '../data/rail-exits.json' with {type:'json'}
import {exitPlans} from '../js/exit-plans.js'
import {railGuide} from '../js/positions.js'
import {subwayGuide} from '../js/guide.js'
import {places} from '../js/places.js'
import {network} from '../js/lines.js'
const net=network(d,places(d))
const empty={lookup:()=>null,outdoor:()=>[]}

test('全駅で降車方向と選択できる出口を組み合わせ、位置図だけに戻らないことを確認',t=>{
 const stations=new Set(),exits=new Set(),plans=new Set()
 let count=0
 for(const route of net.routes){
  for(let i=route.ring?0:1;i<route.stops.length;i++){
   const to=route.symbol?{...route.stops[i],code:route.codes[i]}:route.stops[i]
   const ride={...route,to,previous:route.stops.at(i-1).name}
   const station=ride.op+':'+to.name
   for(const lift of [false,true]){
    const info=ride.symbol?subwayGuide(g,empty,ride,null,to,720,lift):railGuide(d.positions,e,ride,lift,null,to,null,720)
    assert.ok(info.exits?.length,station)
    for(const x of info.exits){
     const sel=info.select(x)
     const id=[station,ride.previous,route.name,sel.label,lift].join('/')
     const cards=exitPlans(ride,sel,lift,a,g,e)
     assert.ok(cards.length,id)
     for(const [j,m] of cards.entries()){
      assert.ok(m.floor&&m.start&&m.end,id)
      assert.doesNotMatch([m.title,m.start,m.end].join(' '),/NaN|undefined|null/,id)
      if(j&&!m.alternative)assert.doesNotMatch(floorChange(cards[j-1],m),/NaN|undefined/,id)
      if(m.area){
       assert.ok(m.route?.length>=2,id)
       continue
      }
      assert.ok(m.points.length>=2,id)
      const [left,top,w,h]=m.focus||[0,0,m.w||340,m.h||210]
      for(const [x,y] of m.points)assert.ok(x>=left&&x<=left+w&&y>=top&&y<=top+h,id)
     }
     if(!cards.some(m=>m.sequence))plans.add(station+'/'+sel.label)
     count++
     stations.add(station)
     exits.add(station+'/'+sel.label)
    }
   }
  }
 }
 assert.deepEqual([...stations].sort(),Object.keys(a.stations).sort())
 assert.equal(stations.size,768)
 assert.ok(count>=5870)
 t.diagnostic(stations.size+'駅、'+exits.size+'出入口、'+count+'条件、平面図だけでつながる出入口 '+plans.size)
})

test('高蔵寺のホーム・改札・南北自由通路。到着番線により階段を絞り、北口は左、南口は右',()=>{
 for(const previous of ['神領','定光寺'])for(const lift of [false,true])for(const exit of ['北口','南口']){
  for(const [arrivalPlatform,x] of [['1番ホーム',263],['3番ホーム',165],['６番ホーム',67],[undefined,null]]){
   const ride={op:'JR',to:{name:'高蔵寺'},previous,arrivalPlatform}
   const cards=exitPlans(ride,{label:exit},lift,a,g,e)
   assert.deepEqual(cards.map(c=>c.floor),['ホーム','地下','地下'])
   const [platform,gate,hall]=cards
   assert.equal(platform.end,gate.start)
   assert.equal(gate.end,hall.start)
   assert.match(floorChange(platform,gate),/下りる/)
   assert.equal(gate.marks[0][2],lift?'lift':'stairs')
   if(x)assert.equal(gate.points[0][0],x)
   assert.equal(gate.branches.length,x?0:2)
   assert.equal(hall.end,exit)
   assert.equal(hall.points.at(-1)[0]<hall.points[0][0],exit==='北口')
   assert.match(hall.title,exit==='北口'?/左へ/:/右へ/)
  }
 }
})

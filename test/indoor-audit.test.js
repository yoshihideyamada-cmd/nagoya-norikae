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
     assert.ok(!cards.some(m=>m.sequence),id)
     if(ride.symbol)assert.ok(!cards.some(m=>m.orientation),id)
     if(!cards.some(m=>m.schematic||m.orientation&&!m.equipmentPointers))plans.add(station+'/'+sel.label)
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
 t.diagnostic(stations.size+'駅、'+exits.size+'出入口、'+count+'条件、少なくとも1条件で専用図のある出入口 '+plans.size)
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

function metroRoute(code,dir,n,lift=false){
 const to={...net.byCode.get(code),code}
 const ride={to,dir,symbol:code[0],op:'地下鉄'}
 const result=subwayGuide(g,empty,ride,null,to,720,lift)
 const info=result.select(result.exits.find(o=>o.number===n))
 return exitPlans(ride,info,lift,a,g,e)
}

test('平安通は南改札と北改札を分け、EVならB4から南改札階まで直通する',()=>{
 for(const n of ['3','4']){
  const steps=metroRoute('K02','down',n)
  assert.deepEqual(steps.map(s=>s.floor),['B4','B3','B2','B1','B1'])
  assert.equal(steps.at(-1).start,'南改札口')
  assert.equal(steps.at(-1).end,n+'番出口')
  const lift=metroRoute('K02','down',n,true)
  assert.deepEqual(lift.map(s=>s.floor),['B4','B1','B1'])
  assert.equal(lift[0].marks[0][2],'lift')
 }
 const north=metroRoute('K02','down','5')
 assert.deepEqual(north.map(s=>s.floor),['B4','B3','B3'])
 assert.equal(north.at(-1).start,'北改札口')
})

test('栄は到着ホームで南改札へ折り返す向きが逆、東山線とは地下街に入る向きも異なる',()=>{
 const four=metroRoute('M05','up','12'),three=metroRoute('M05','down','12')
 assert.match(four[1].title,/4番線.*左/)
 assert.match(three[1].title,/3番線.*右/)
 assert.ok(four[1].points[2][0]>four[1].points[1][0])
 assert.ok(three[1].points[2][0]<three[1].points[1][0])
 const east=metroRoute('H10','down','12')
 assert.equal(east.at(-1).start,'階段の下')
 assert.equal(four.at(-1).start,'階段の上')
 for(const steps of [four,three,east])assert.equal(steps.at(-1).end,'12番出口')
})

test('御器所のエスカレーターはB2経由。今池西改札は北端でB1まで直通',()=>{
 for(const d of ['up','down']){
  assert.deepEqual(metroRoute('S10',d,'6').map(s=>s.floor),['B4','B2','B1','B1'])
  assert.deepEqual(metroRoute('S08',d,'1').map(s=>s.floor),['B3','B1'])
 }
})

test('名城公園は地下横断歩道を渡った先で4番出口へ。23時以降は対象外',()=>{
 const to={...net.byCode.get('M08'),code:'M08'}
 const ride={to,dir:'up',symbol:'M',op:'地下鉄'}
 assert.match(metroRoute('M08','up','4').at(-1).title,/横断歩道/)
 for(const t of [1379,1380,1450]){
  const result=subwayGuide(g,empty,ride,null,to,t,false)
  assert.equal(result.exits.some(x=>x.number==='4'),t<1380)
 }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import areas from '../data/station-areas.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import data from '../data/stations.json' with {type:'json'}
import {areaPlan} from '../js/exit-area.js'
import {exitPlans} from '../js/exit-plans.js'
import {floorMap} from '../js/floor-map.js'
import {railGuide} from '../js/positions.js'
import {gateApproach,subwayGuide,exitLabel} from '../js/guide.js'
import {platformExit} from '../js/platform-exit.js'
import {floorChange} from '../js/concourse.js'
import {network} from '../js/lines.js'
import {places} from '../js/places.js'

function dom(t){
 const original=globalThis.document
 t.after(()=>{globalThis.document=original})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
}
const net=network(data,places(data))
test('名鉄の金山駅で降りる。西改札から南口への矢印と出口を変えたときの経路を照合',t=>{
 dom(t)
 const s=rail.stations.find(s=>s.operator==='名鉄'&&s.name==='金山')
 const ride={op:'名鉄',to:{name:'金山'},previous:'神宮前'}
 const info=railGuide(data.positions,rail,ride,false,null,s.exits.find(e=>e.name==='南口'),null,720)
 const plans=exitPlans(ride,info,false,areas,guide,rail)
 assert.deepEqual(plans.map(p=>p.floor),['B1','1F'])
 assert.equal(floorChange(...plans),'階段で1Fへ上がる')
 assert.match(plans[0].start,/1・2番ホーム/)
 assert.match(plans[1].title,/西改札を出て右へ.*南口/)
 assert.equal(plans[1].file,'kanayama-1f.svg')
 const north=exitPlans(ride,info.select(info.exits.find(o=>o.label==='北口')),false,areas,guide,rail)
 assert.equal(north.at(-1).end,'北口')
 assert.notDeepEqual(north.at(-1).points,plans.at(-1).points)
 for(const map of [...plans,...north])assert(floorMap(map).children.some(n=>n['data-route']==='walk'))
})
test('全駅の位置図を描画し、出口の選択、経路線の有無と地下通路の始終点を検査',t=>{
 dom(t)
 let count=0,lines=0
 const stations=Object.entries(areas.stations)
 assert.equal(stations.length,768)
 for(const [key,s] of stations){
  const [op,name]=key.split(':')
  const metro=op==='地下鉄'
  const ride={op,to:{name},symbol:metro?'M':undefined}
  assert(s.rail?.length,key)
  const station=rail.stations.find(e=>e.name===name&&e.operator===op)
  const options=metro?Object.entries(guide.exits[name]).map(([number,origin])=>({origin,number,label:exitLabel(number)})):
   [...station.exits,...station.gates].map(origin=>({origin,label:origin.name.split('・')[0]}))
  assert(options.length,key)
  for(const info of [{},...options]){
   const plan=areaPlan(ride,info,areas,guide,rail)
   const svg=floorMap(plan)
   assert(svg.children.some(e=>e.tag==='polyline'),key)
   assert(svg.children.some(e=>e.tag==='text'&&e.textContent.includes('OpenStreetMap')),key)
   assert(!svg.children.some(e=>e['data-route']),key)
   if(info.origin){
    const focus=plan.pins[0]
    assert.equal(focus.kind,info.origin.approximate?'area':'target',key)
    assert(svg.children.some(e=>e.tag==='text'&&e.textContent===focus.label),key+' '+info.label)
    count++
   }
  }
  for(const [gate,paths] of Object.entries(s.routes||{}))for(const [number,coords] of Object.entries(paths)){
   const info={origin:guide.exits[name][number],number,way:{gate}}
   const plan=areaPlan(ride,info,areas,guide,rail)
   assert.deepEqual(plan.route?.flat(),coords,key+' '+number)
   const svg=floorMap(plan)
   assert(svg.children.some(e=>e['data-route']==='walk'))
   for(const pin of plan.pins)assert(svg.children.some(e=>e.textContent===pin.label),key+' '+pin.label)
   assert(!areaPlan(ride,info,areas,guide,rail,null,true).route)
   lines++
  }
 }
 t.diagnostic(stations.length+'駅、改札・出入口'+count+'件、地下通路'+lines+'経路')
 assert(lines>=18)
})
test('地下鉄の改札と出口ごとに該当する平面図・降車時の左右・階の連続性を照合',t=>{
 dom(t)
 const paths=new Set(),platforms=new Set(),seen=new Set()
 const empty={lookup:()=>null,outdoor:()=>[]}
 for(const {code} of data.stops){
  const to={...net.byCode.get(code),code},platform=guide.platforms[code]
  for(const dir of ['up','down'])for(const lift of [false,true]){
   const ride={to,dir,symbol:code[0],op:'地下鉄'}
   const result=subwayGuide(guide,empty,ride,null,to,720,lift)
   for(const x of result.exits||[]){
    const info=result.select(x)
    const maps=exitPlans(ride,info,lift,areas,guide,rail)
    const id=to.name+' '+info.label
    if(maps.some(m=>m.route||!m.area&&!m.sequence&&m.start.includes("改札")))paths.add(id)
    if(!maps[0].area){
     for(const [i,map] of maps.entries()){
      if(i)assert.doesNotMatch(floorChange(maps[i-1],map),/NaN|undefined/)
      const svg=floorMap(map)
      assert(svg.children.some(e=>e['data-route']==='walk'),id)
      if(map.area){
       assert(map.route.length>=2)
       assert.equal(map.start,info.way.gate)
       assert.equal(map.end,info.label)
       continue
      }
      const [l,t,w,h]=svg.viewBox.split(' ').map(Number)
      for(const [x,y] of map.points)assert(x>=l&&y>=t&&x<=l+w&&y<=t+h,id)
      if(!map.sequence)seen.add(JSON.stringify(map))
      if(i===0&&!map.sequence&&map.step)platforms.add(code)
     }
    }else{
     const a=gateApproach(platform,dir,info.way.gate,info.board)
     const p=platformExit(ride,info,platform,a)
     if(!p)continue
     assert(p.title.startsWith('電車を背に'))
     if(a.title.includes('右'))assert(p.points.at(-1)[0]>p.points[0][0],id)
     if(a.title.includes('左'))assert(p.points.at(-1)[0]<p.points[0][0],id)
     assert(floorMap(p).children.some(e=>e['data-route']==='walk'),id)
     platforms.add(code)
    }
   }
  }
 }
 t.diagnostic('地下鉄の専用図'+seen.size+'枚、通路の案内'+paths.size+'出口、ホーム案内'+platforms.size+'駅コード')
 assert(paths.size>=54)
})

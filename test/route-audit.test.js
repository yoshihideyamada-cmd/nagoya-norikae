import test from 'node:test'
import assert from 'node:assert/strict'
import areas from '../data/station-areas.json' with {type:'json'}
import {exitPlans} from '../js/exit-plans.js'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import railExits from '../data/rail-exits.json' with {type:'json'}
import mall from '../data/underground.json' with {type:'json'}
import {places,distance} from '../js/places.js'
import {network} from '../js/lines.js'
import {exitLabel,subwayGuide,isOpen,walkingStart} from '../js/guide.js'
import {railGuide} from '../js/positions.js'
import {underground,passable} from '../js/underground.js'

// 実際の配布データと経路選択を使い、外部 API なしで毎回同じ条件を検査する。
const net=network(data,places(data))
const graph=underground(mall,guide)
const located=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)
const offsets=[[.003,0],[-.003,0],[0,.004],[0,-.004]]
const times=[12*60,24*60+30]

function checkPath({way,origin,label},ride,time,id){
 const gate=mall.nodes[way.start]
 assert.equal(gate.station,ride.to.name,id)
 assert.equal(gate.line||gate.operator,ride.symbol||ride.op,id)
 assert.equal(gate.gate,way.gate,id)
 let from=way.start
 for(const step of way.path){
  const edge=mall.edges.find(({a,b})=>a===from&&b===step.id||b===from&&a===step.id)
  assert(edge&&passable(mall.areas[edge.area],time,'2026-12-28'),id+' '+from+'→'+step.id)
  from=step.id
 }
 assert.equal(mall.nodes[from],origin,id)
 assert.equal(way.exit,origin,id)
 assert(label.includes(origin.mall)&&label.includes(origin.ref),id)
}

function checkGuide(info,ride,time,lift,id){
 const {board,way,origin,label,number}=info
 const maps=exitPlans(ride,info,lift,areas,guide,railExits)
 if(!way?.path?.length){
  assert(maps.length,id+' 地図がない')
  for(const p of maps){
   assert(p.start&&p.end&&p.floor&&p.title,id+' 地図見出し')
   if(p.area){
    assert(located(p.area),id+' 駅形状がない')
    assert(p.pins.some(pin=>['target','area'].includes(pin.kind)),id+' 選択した出口がない')
   }else assert(p.points.length>=2,id+' 通路なし')
  }
 }
 const platform=guide.platforms[ride.to.code]
 if(board?.door!=null){
  assert.equal(board.doorsPerTrain,platform.doorsPerTrain,id)
  assert.equal(board.doorsPerCar,platform.doorsPerCar,id)
  assert.equal(board.car,Math.ceil(board.door/platform.doorsPerCar),id)
  for(const door of [board.door,board.second].filter(n=>n!=null)){
   assert(Number.isInteger(door)&&door>0&&door<=platform.doorsPerTrain,id)
   const equipment=platform[ride.dir].find(d=>d.door===door)
   assert(equipment,id)
   if(way?.gate&&!board.approximate){
    const gate=platform.gates.find(g=>g.name===way.gate)
    const soleLift=lift&&platform.gates.length===1&&equipment.by.includes('ev')
    assert(gate&&(gate[ride.dir].includes(door)||soleLift),id)
    if(lift&&platform.gates.length===1&&platform[ride.dir].some(d=>d.by.includes('ev')))assert(soleLift,id)
   }
  }
 }
 if(board?.spot)assert(board.spot.pos>=0&&board.spot.pos<=1,id)
 if(way?.gate)assert(way.steps[0].includes(way.gate),id)
 assert(origin,id+' 出口・改札・駅前の座標なし')
 if(origin.from)assert(origin.from.includes(ride.previous),id+' 反対ホームの出口')
 assert(located(origin)&&distance(origin,ride.to)<=2000,id)
 assert(isOpen(origin,time),id+' 閉鎖中の出口')
 assert(label&&way.steps.at(-1).includes(way.exit?.ref||label),id)
 if(way.exit)checkPath(info,ride,time,id)
 else if(platform){
  assert.equal(label,exitLabel(number),id)
  assert.equal(guide.exits[ride.to.name][number],origin,id)
  assert(platform.gates.some(g=>g.name===way.gate&&g.exits.includes(number)),id)
 }else{
  const station=railExits.stations.find(s=>s.name===ride.to.name&&s.operator===ride.op)
  assert((info.outside?station.exits:station.gates).includes(origin),id)
  const gate=info.outside?(lift&&origin.liftGate||origin.gate):origin.name
  assert.equal(way.gate,gate?.split('・')[0],id)
 }
}

// 乗車位置が到着直前の駅で変わるため、分岐駅は全ての進入方向から確認する。
function arrivals(op,to){
 if(to.code)return ['up','down'].map(dir=>({op,to,dir,symbol:to.code[0]}))
 const incoming=new Map()
 for(const route of net.routes)if(route.op===op){
  const previous=route.stops[route.stops.indexOf(to)-1]?.name
  if(previous)incoming.set(previous,{op,to,previous,dir:route.dir})
 }
 // 在来線に含まれない駅も駅座標からの徒歩開始を検査する。
 return incoming.size?[...incoming.values()]:[{op,to}]
}

test('地下直結の施設・地下街に着いたら地上からの徒歩を付け足さない',()=>{
 const to={...net.byCode.get('H10'),code:'H10'}
 const targets=[mall.landmarks.find(g=>g.name.includes('三越')),{...mall.nodes.Phenix,center:'Phenix',name:'サカエチカ'}]
 for(const target of targets){
  const info=subwayGuide(guide,graph,{to,dir:'up'},null,target,720,false)
  assert(info.way.direct||info.way.center)
  assert.equal(walkingStart(info,to),info)
  assert(!info.origin)
 }
})

// 出口・改札・駅前の座標が駅代表点に退行した場合は、補完で隠さず失敗させる。
for(const [op,minStations] of [['地下鉄',99],['JR',302],['名鉄',276],['近鉄',103]]){
 test(op+' 全駅の降車位置から出口・徒歩開始までを昼夜・通常/エレベーター・東西南北で監査',t=>{
  const metro=op==='地下鉄'
  const stops=metro?data.stops.map(({code})=>({...net.byCode.get(code),code})):
   net.stations.filter(s=>s.trains.includes(op))
  const served=new Set(),missing=[]
  let total=0,estimated=0,boards=0
  if(metro)assert.deepEqual(new Set(stops.map(s=>s.code)),new Set(Object.keys(guide.platforms)))
  else for(const rail of data.railStations.filter(s=>s.op===op))
   assert(stops.some(s=>s.name===rail.name&&distance(s,rail)<=500),op+' '+rail.name)
  for(const to of stops){
   if(!located(to)){
    missing.push(to.name)
    assert(!walkingStart({},to).origin,op+' '+to.name)
    continue
   }
   for(const ride of arrivals(op,to))for(const time of times)for(const lift of [false,true])
    for(const [lat,lon] of offsets){
     const id=[op,to.code,to.name,ride.previous,ride.dir,time,lift,lat,lon].join('/')
     const target={lat:to.lat+lat,lon:to.lon+lon}
     const info=metro?subwayGuide(guide,graph,ride,null,target,time,lift,undefined,'2026-12-28'):
      railGuide(data.positions,railExits,ride,lift,null,target,graph,time)
     checkGuide(info,ride,time,lift,id)
     if(info.board)boards++
     const options=info.exits||[]
     assert.equal(new Set(options.map(x=>x.label)).size,options.length,id)
     if(metro){
      const gates=guide.platforms[to.code].gates
      for(const [number,exit] of Object.entries(guide.exits[to.name])){
       if(located(exit)&&isOpen(exit,time)&&gates.some(g=>g.exits.includes(number)))
        assert(options.some(x=>x.number===number||x.way?.exit?.station===to.name&&x.way.exit.ref===number),id+' '+number+'番出口が候補にない')
      }
      if(lift&&options.some(x=>x.lift))assert(info.lift,id)
     }
     for(const option of options){
      const selected=info.select(option)
      assert.equal(selected.origin,option.origin,id)
      assert.equal(selected.label,option.label,id)
      checkGuide(selected,ride,time,lift,id+' '+option.label)
     }
     const start=walkingStart(info,to)
     assert(located(start.origin)&&start.label,id)
     if(info.origin){
      served.add(to.code||to.name)
      assert.equal(start.origin,info.origin,id)
      assert.equal(start.label,info.label,id)
      assert(!start.estimated,id)
     }else{
      estimated++
      assert.equal(start.estimated,true,id)
      assert.equal(distance(start.origin,to),0,id)
      assert.equal(start.label,to.name+'駅付近',id)
     }
     total++
    }
  }
  const unit=metro?'駅コード':'駅'
  t.diagnostic(op+' '+stops.length+unit+' 計'+total+'条件、乗車位置あり'+boards+
   '、徒歩開始地点あり'+served.size+unit+'（'+(total-estimated)+'条件）、駅代表点で補完'+estimated+
   '条件、座標未収録'+missing.length+'駅'+missing.join('・'))
  assert(stops.length>=minStations)
  assert.equal(estimated,0)
  assert.equal(served.size,stops.length)
  assert.deepEqual(missing,[],op+' 駅の座標が不足')
  if(metro)assert.equal(total,stops.length*2*times.length*2*offsets.length)
 })
}

test('地下鉄の全出口に位置があり、各改札と双方向に対応する',()=>{
 const stations=Object.keys(guide.exits)
 assert.equal(stations.length,87)
 assert(Object.values(guide.exits).flatMap(Object.keys).length>=388)
 for(const name of stations){
  const gates=data.stops.filter(s=>net.byCode.get(s.code).name===name).flatMap(({code})=>guide.platforms[code].gates)
  const entries=guide.exits[name]
  for(const g of gates)for(const ref of g.exits)assert(located(entries[ref]),name+' '+ref)
  for(const [ref,e] of Object.entries(entries)){
   assert(located(e)&&gates.some(g=>g.exits.includes(ref)),name+' '+ref)
  }
 }
})
test('出口の時間帯・臨時閉鎖を日本時間で判定。名前の出口に番号を付けない',()=>{
 const e={closedDates:['2027-01-18','2027-01-22']}
 const day=Date.parse('2027-01-17T21:00:00+09:00')
 assert(isOpen(e,1380,day))
 assert(!isOpen(e,1450,day))
 assert(!isOpen(e,720,day+86400000*5))
 assert(isOpen(e,720,day+86400000*6))
 assert.equal(exitLabel('北口'),'北口')
 assert.equal(exitLabel('3'),'3番出口')
})

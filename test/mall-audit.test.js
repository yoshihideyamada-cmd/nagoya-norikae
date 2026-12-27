import test from 'node:test'
import assert from 'node:assert/strict'
import mall from '../data/underground.json' with {type:'json'}
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import rail from '../data/rail-exits.json' with {type:'json'}
import {places,suggest} from '../js/places.js'
import {underground,passable} from '../js/underground.js'
import {railGuide} from '../js/positions.js'
import {subwayGuide} from '../js/guide.js'
import {exitPlans} from '../js/exit-plans.js'
import {mallPlans} from '../js/mall-routes.js'
import {fushimiMallPlan} from '../js/mall-plan.js'

const graph=underground(mall,guide)
const groups=places({...data,underground:mall})
const day='2026-12-28'
const centers=groups.filter(g=>g.center)
const endpoints=groups.filter(g=>g.mallExit)
const routeGroups={
 栄:['H10','M05'],久屋大通:['M06','S05'],伏見:['H09','T07'],金山:['M01'],
 名古屋:['H08','S02','JR'],国際センター:['S03']
}
const expected={
 栄:['サカエチカ','セントラルパーク','森の地下街'],久屋大通:['セントラルパーク'],
 名古屋:['ユニモール','サンロード','ミヤコ地下街','イートイン・ストリート','ゲートウォーク','ダイナード','キタチカ','ルーセントアベニュー','メイチカ','エスカ'],
 金山:['金山地下街'],伏見:['伏見地下街'],国際センター:['ユニモール']
}
const railStops=[
 ['名鉄名古屋','名鉄','山王'],['近鉄名古屋','近鉄','米野'],['金山','名鉄','神宮前'],['金山','JR','熱田'],['栄町','名鉄','東大手']
].map(([name,operator,previous])=>({name,operator,previous,code:operator}))
expected.名鉄名古屋=expected.近鉄名古屋=expected.名古屋
expected.栄町=expected.久屋大通
const reachable=(stop,g)=>expected[stop.name].includes(g.center?g.name:mall.nodes[g.mallExit]?.mall)
const routes=Object.entries(routeGroups).flatMap(([name,list])=>list.map(code=>
 code==='JR'?{name,code,operator:'JR'}:data.stops.find(p=>p.code===code)))
routes.push(...railStops)
const search=(stop,dir,lift,goal)=>{
 const ride={to:stop,dir,previous:stop.previous||'金山',...(stop.operator?{op:stop.operator,line:stop.operator==='JR'?'東海道本線':''}:{op:'地下鉄',symbol:stop.code[0]})}
 const info=ride.symbol?subwayGuide(guide,graph,ride,null,goal,720,lift,null,day):
  railGuide(data.positions,rail,ride,lift,null,goal,graph,720,null,day)
 return {ride,info}
}

test('地下街15か所の検索と地上97地点・屋内接続口の取り違えを防ぐ',()=>{
 assert.deepEqual(centers.map(g=>g.name).sort(),[...new Set(Object.values(expected).flat())].sort())
 assert.equal(endpoints.length,98)
 assert.deepEqual(endpoints.filter(g=>mall.nodes[g.mallExit].internal).map(g=>g.name),['サンロード S4接続口'])
 for(const g of [...centers,...endpoints])assert.equal(suggest(groups,g.name)[0],g,g.name)
 assert(suggest(groups,'国際センター駅U15').some(g=>g.mallExit))
 assert(suggest(groups,'久屋大通駅10A').some(g=>g.mallExit))
})

test('全起点から地下街・接続施設・各出口へ。経路の連続性、図の範囲、方向矢印を監査',t=>{
 let cases=0,count=0,variants=0
 for(const stop of routes){
  const landmarks=groups.filter(g=>g.enter&&graph.lookup(stop,g,720,day)?.direct)
  const goals=[...centers,...endpoints].filter(g=>reachable(stop,g)).concat(landmarks)
  assert.equal(goals.length,({栄:48,久屋大通:21,名古屋:74,金山:1,伏見:6,国際センター:28,栄町:21,名鉄名古屋:74,近鉄名古屋:74})[stop.name],stop.code)
  for(const goal of goals){
   const id=stop.code+'/'+goal.name
   const way=graph.outdoor(stop,goal,720,day).find(x=>x.mallExit===goal.mallExit)?.way||graph.lookup(stop,goal,720,day)
   assert(way?.path?.length,id)
   const ids=[way.start,...way.path.map(p=>p.id)]
   assert.equal(ids.length,new Set(ids).size,id)
   assert.equal(mall.nodes[way.start].station,stop.name,id)
   if(!way.connection)assert.equal(ids.at(-1),goal.mallExit||goal.center||goal.enter[0].node,id)
   const plans=stop.name==='伏見'?[fushimiMallPlan(way)]:mallPlans(mall,way)
   assert(plans.length,id)
   cases++
   for(const [i,p] of plans.entries()){
    count++
    if(i)assert.equal(plans[i-1].end,p.start,id)
    assert(p.start&&p.end&&p.title&&p.floor,id)
    assert.doesNotMatch([p.start,p.end,p.title].join(),/undefined|NaN/,id)
    assert(p.points.every(([x,y])=>x>=0&&x<=340&&y>=0&&y<=(p.h||210)),id)
    const spans=p.points.slice(1).map(([x,y],j)=>Math.hypot(x-p.points[j][0],y-p.points[j][1]))
    assert(spans.some(x=>x>=23),id+' 矢印なし')
    if(p.corridors)assert(spans.at(-1)>=19,id+' 終点と分岐が重なる')
   }
   for(const dir of ['up','down'])for(const lift of [false,true]){
    const {ride,info}=search(stop,dir,lift,goal)
    const label=[id,dir,lift].join('/')
    if(goal.mallExit)assert(info.mallExit===goal.mallExit||info.way.connection,label)
    else assert(info.way?.center||info.way?.direct,label)
    const before=exitPlans(ride,info,lift,null,guide,rail)
    assert(before.length,label)
    if(ride.symbol)assert(info.board?.door,label)
    if(info.way?.path?.length&&stop.name!=='伏見')assert(mallPlans(mall,info.way).length,label)
    variants++
   }
  }
 }
 t.diagnostic(cases+'経路、地下街の図'+count+'枚、乗車方向・EV優先を含む'+variants+'条件')
})

test('時間帯・日曜・年末年始・工事で閉まる通路はキャッシュ再利用時も選ばない',()=>{
 for(const stop of routes)for(const [time,date] of [[720,day],[720,'2027-01-12'],[720,'2026-12-30'],[720,'2026-12-27'],[366,day],[1321,day],[1465,day],[720,day]]){
  for(const x of graph.outdoor(stop,{},time,date)){
   assert(!x.origin.internal)
   assert(!(date==='2027-01-12'&&x.origin.mall==='ダイナード'))
   let a=x.way.start
   for(const p of x.way.path){
    const edge=mall.edges.find(e=>((e.a===a&&e.b===p.id)||(e.b===a&&e.a===p.id))&&
     (mall.areas[e.area].name||e.area)===p.area&&passable(mall.areas[e.area],time,date))
    assert(edge,[stop.code,time,date,a,p.id].join('/'))
    a=p.id
   }
  }
 }
 assert(!passable({closedDates:['2027-01-11','2027-01-15']},1441,'2027-01-10'))
})

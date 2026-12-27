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
import gaps from './fixtures/rail-gaps-142.json' with {type:'json'}
import {profiles} from '../js/rail-profiles.js'
import {railFloorPlans} from '../js/rail-floor-guide.js'
import {sequence} from '../js/indoor.js'

const net=network(data,places(data))
const local={...areas,landmarks:marks.stations}
// 標準文字幅で駅名・目印の重なりを検出。地図の拡大前にも読める範囲に収める。
function checkLabels(plan,id){
 const placed=[]
 for(const [x,y,text,size=13] of plan.labels||[]){
  const half=[...text].reduce((n,c)=>n+size*(c.charCodeAt(0)<128?.58:1)/2,0)
  const row=id+' '+text
  assert.ok(x-half>=-2&&x+half<=(plan.w||340)+2&&y>=size/2-2&&y+size/2<=(plan.h||210)+2,row)
  for(const [a,b] of plan.marks||[])assert.ok(Math.abs(x-a)>=half+10||Math.abs(y-b)>=size/2+10,row)
  for(const [a,b,w,h] of placed)assert.ok(Math.abs(x-a)>=w+half-1||Math.abs(y-b)>=(h+size)/2-1,row)
  placed.push([x,y,half,size])
 }
}
test('名鉄とJRで到着方向・一般経路・EV優先・出口選択ごとに矢印、出口、駅周辺の目印を検査',t=>{
 const previous=globalThis.document
 t.after(()=>{globalThis.document=previous})
 globalThis.document={createElementNS:(_,tag)=>({tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}})}
 const audit={},named=new Set(),shown=new Set()
 // 1=通常、2=EV優先、3=両方。訂正した出入口名のみ新しい表記にそろえる。
 const pending=new Set()
 for(const [key,group] of Object.entries(gaps))for(const [line,prev,exit,modes] of group){
  assert.ok(profiles[key],key)
  for(const bit of [1,2])if(modes&bit)pending.add([key,line,prev,exit,bit===2].join('/'))
 }
 assert.equal(pending.size,1656)
 assert.equal(Object.keys(gaps).length,373)
 let count=0,withSchematic=0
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
     const choice=info.select(exit),id=[key,ride.name,ride.previous,choice.label,lift].join('/')
     const plans=exitPlans(ride,choice,lift,local,guide,rail)
     assert.ok(plans.some(p=>!p.orientation),id)
     if(pending.delete(id)){
      assert.match(plans[0].start,/ホーム|番|降車|のりば|乗り場|各務原線/,id)
      assert.ok(plans.some(p=>p.points.length>1&&!p.orientation),id)
     }
     for(const plan of plans){
      assert.ok(!plan.sequence&&!plan.area&&!plan.order,id)
      checkLabels(plan,id)
      const svg=floorMap(plan)
      if(plan.equipmentPointers){
       const pointers=svg.children.filter(e=>e['data-pointer']==='location')
       assert.ok(pointers.length>0&&pointers.length===plan.marks.length,id)
       for(const [x,y] of plan.marks)assert.ok(pointers.some(e=>e.transform.startsWith('translate('+x+' '+y+')')),id)
       continue
      }
      assert.ok(svg.children.some(e=>e['data-route']==='walk'),id)
      assert.ok(svg.children.some(e=>e.tag==='path'&&e.transform?.includes('rotate(')),id)
      if(plan.schematic){
       assert.equal(svg['data-view'],'schematic')
       assert.ok(plan.areas.length>0&&plan.points.length>=2,id)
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
     if(plans.some(p=>p.schematic)){
      withSchematic++
      if(!row.partial.includes(choice.label))row.partial.push(choice.label)
     }else row.yes[+lift]++
     count++
    }
   }
  }
 }
 assert.deepEqual([...pending],[])
 assert.equal(Object.keys(audit).length,578)
 assert.ok(count>=3160)
 assert.ok(named.size>=538&&shown.size>=530)
 t.diagnostic(count+'条件、専用図のみ '+(count-withSchematic)+'、模式図を含む '+withSchematic+'、駅周辺の目印 '+shown.size+'/'+named.size+'駅')
})

test('階の移動、番線、条件ごとの経路を保ち、代替ルートへ矢印をつながない',()=>{
 const first=sequence([['地上','ホーム'],['橋上','跨線橋'],['地上','改札口'],['地上','西口']])
 const second=sequence([['地上','ホーム'],['地上','南口']])
 second[0].alternative='南口へ行く場合'
 const maps=railFloorPlans([...first,...second],{op:'JR',to:{name:'試験駅'},arrivalPlatform:'2番ホーム'},{},false,local)
 assert.equal(maps[0].start,'2番ホーム')
 assert.match(maps[0].link,/上がる/)
 assert.match(maps[1].link,/下りる/)
 assert.deepEqual(maps.map(p=>p.floor),[...first,...second].map(p=>p.floor))
 assert.deepEqual(maps.slice(-2).map(p=>p.end),['西口','南口'])
 assert.ok(!maps.at(-2).link)
 assert.equal(maps.at(-1).alternative,second[0].alternative)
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

test('エレベーターが別改札へ通じるときは、EVの近くの車両を勧めない',()=>{
 for(const [op,name,label] of [
  ['JR','千種','地下改札口'],['JR','大曽根','南改札'],['JR','裾野','東口'],
  ['名鉄','上小田井','北口（西側）'],['名鉄','東岡崎','中央改札口'],['名鉄','名鉄名古屋','北改札']
 ]){
  const route=net.routes.find(r=>r.op===op&&r.stops.slice(1).some(s=>s.name===name))
  const i=route.stops.findIndex((s,i)=>i&&s.name===name)
  const to=route.stops[i],ride={...route,to,previous:route.stops[i-1].name}
  const info=railGuide(data.positions,rail,ride,true,null,to,null,720)
  const exit=info.exits.find(e=>e.label===label)
  assert.ok(exit,name)
  assert.ok(!info.select(exit).board?.liftNote,name)
 }
})

test('朝日では降りた側の階段へ。新居町北口は臨時改札と案内する',()=>{
 for(const lift of [false,true]){
  for(const [arrivalPlatform,label] of [['1番ホーム','東側の階段下'],['2番ホーム','西側の階段下']]){
   const s=exitPlans({op:'JR',to:{name:'朝日'},arrivalPlatform},{label},lift,local,guide,rail)
   assert.deepEqual(s.map(p=>p.floor),['ホーム階','地上'])
   assert.equal(s.at(-1).end,label)
   if(lift)assert.match(s[0].caution,/階段/)
  }
  const maps=exitPlans({op:'JR',to:{name:'新居町'}},{label:'北口改札口'},lift,local,guide,rail)
  assert.deepEqual(maps.map(p=>p.floor),['ホーム階','橋上','地上'])
  assert.match(maps[0].caution,/臨時改札/)
  assert.equal(maps[1].marks.at(-1)[2],lift?'lift':'stairs')
 }
})

test('上飯田は名鉄から1番ホーム着。地上行きEVと階段の踊り場が別経路になる',()=>{
 const ride={op:'名鉄',to:{name:'上飯田'},previous:'味鋺'}
 for(const lift of [false,true])for(const n of ['1','2','3']){
  const maps=exitPlans(ride,{label:n+'番出口'},lift,local,guide,rail)
  assert.equal(maps[0].start,lift?'1番ホーム・9番乗降口':'1番ホーム・13番乗降口')
  assert.equal(maps[1].end,'改札口')
  assert.equal(maps[2].start,'改札口')
  if(lift&&n==='1')assert.match(maps[2].caution,/階段/)
  if(lift&&n==='3')assert.equal(maps.at(-1).end,'3番出口EV')
  if(n==='2')assert.equal(maps.at(-1).floor,'地下中1階')
 }
})

test('富士のEV優先は南口から徒歩を開始。北口を指定しても南口を出口と誤表示しない',()=>{
 const route=net.routes.find(r=>r.op==='JR'&&r.stops.some(s=>s.name==='富士'))
 const i=route.stops.findIndex(s=>s.name==='富士')
 const ride={...route,to:route.stops[i],previous:route.stops[i-1].name}
 const info=railGuide(data.positions,rail,ride,true,null,{lat:35.152,lon:138.651},null,720)
 assert.equal(info.origin.name,'南口')
 const north=info.select(info.exits.find(x=>x.label==='北口'))
 assert.equal(north.origin.name,'北口')
 const plans=exitPlans(ride,north,true,local,guide,rail)
 assert.match(plans.at(-1).end,/北口方面/)
 assert.match(plans.at(-1).hint,/撤去/)
})

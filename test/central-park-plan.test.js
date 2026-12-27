import test from 'node:test'
import assert from 'node:assert/strict'
import mall from '../data/underground.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import stations from '../data/stations.json' with {type:'json'}
import areas from '../data/station-areas.json' with {type:'json'}
import {subwayGuide} from '../js/guide.js'
import {exitPlans} from '../js/exit-plans.js'
import {underground} from '../js/underground.js'
import {centralParkPlan} from '../js/mall-plan.js'
import {floorMap} from '../js/floor-map.js'

const graph=underground(mall,guide)
const stops=[
 {name:'栄',code:'M05'},{name:'栄',code:'H10'},
 {name:'久屋大通',code:'S05'},{name:'久屋大通',code:'M06'},
 {name:'栄町',code:'ST01',operator:'名鉄'}
]
const park='セントラルパーク'
const refs=Array.from({length:10},(_,i)=>[i+1+'A',i+1+'B']).flat().sort()
const exits=stop=>graph.outdoor(stop,{},720).map(p=>p.way).filter(w=>w.exit.mall===park)

test('名城線栄駅では北改札を出て右・左、メディアヒロバで左、10Aは10Bの反対側',()=>{
 const way=exits(stops[0]).find(w=>w.exit.ref==='10A')
 const plan=centralParkPlan(way)
 assert.equal(plan.start,'北改札口')
 assert.deepEqual(Object.values(way.turns).map(c=>c.turn),['right','left','left','right'])
 assert.match(way.steps.join(' → '),/北改札口.*右.*左.*メディアヒロバ.*左.*丸亀製麺.*右.*10A/)
 assert.deepEqual(plan.stands.map(s=>s.slice(2)),[['10A',true],['10B',false]])
 assert.equal(plan.stands[0][1],plan.points.at(-1)[1])
 assert.deepEqual(plan.labels.filter(l=>['メディアヒロバ','丸亀製麺'].includes(l[2])).map(l=>l[2]).sort(),
  ['メディアヒロバ','丸亀製麺'])
})

test('名鉄栄町駅では改札を出てすぐ右。地下鉄栄駅の改札は経由しない',()=>{
 for(const way of exits(stops.at(-1))){
  assert.equal(way.start,'栄町名鉄')
  assert.equal(way.gate,'改札口')
  assert.equal(way.path[0].id,'CP栄町前')
  assert.equal(Object.values(way.turns)[0].turn,'right')
  assert.match(way.steps.join(' '),/改札を出てすぐ右/)
  assert(!way.path.some(p=>/栄北|栄中/.test(p.id)))
 }
})

test('栄・久屋大通・栄町の各線から全収録出口まで、文章・分岐・案内図の矢印が一致する',t=>{
 const original=globalThis.document
 t.after(()=>{globalThis.document=original})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
 for(const stop of stops){
  const ways=exits(stop)
  assert.deepEqual(ways.map(w=>w.exit.ref).sort(),refs)
  for(const way of ways){
   const {ref}=way.exit
   const plan=centralParkPlan(way)
   assert.equal(plan.floor,'B1')
   assert.equal(new Set(way.path.map(p=>p.id)).size,way.path.length)
   assert(plan.points.every(([x,y])=>x>0&&x<340&&y>0&&y<plan.h))
   assert.equal(plan.stands.find(s=>s[3])[2],ref)
   assert.equal(plan.start,way.gate)
   assert.equal(plan.end,park+' '+ref+'出口')
   assert.deepEqual(plan.stands.filter(s=>s[3]).map(s=>s[2]),[ref])
   assert.equal(plan.points.length,way.path.length+1)
   assert(plan.marks.some(([x,y,type])=>type==='stairs'&&x===plan.points.at(-1)[0]&&y===plan.points.at(-1)[1]))
   const svg=floorMap(plan)
   assert.equal(svg.children.find(el=>el['data-route']==='walk').points,plan.points.map(p=>p.join(',')).join(' '))
   assert(svg.children.filter(el=>el.tag==='path'&&el.transform.includes('rotate(')).length>=2*way.path.length)
   for(const cue of Object.values(way.turns)){
    for(const shop of cue.shops)assert(plan.labels.some(l=>l[2]===shop),shop)
    const i=way.path.findIndex(p=>p.id===cue.to)
    const [[x,y],[a,b],[u,v]]=plan.points.slice(i-1,i+2)
    const cross=(a-x)*(v-b)-(b-y)*(u-a)
    assert.equal(cue.turn,cross>0?'right':cross<0?'left':'straight',stop.code+' '+cue.text)
   }
  }
 }
})

test('地下街中央では階段へ誘導せず、他の改札・地下街や未確認の経路では専用図を使わない',()=>{
 for(const stop of stops){
  const way=graph.lookup(stop,{name:park,center:'CP中'},720)
  const plan=centralParkPlan(way)
  assert.equal(plan.end,park+'中央')
  assert(!plan.stands.some(s=>s[3]))
  assert(!plan.marks.some(([x,y])=>x===plan.points.at(-1)[0]&&y===plan.points.at(-1)[1]))
  assert.equal(centralParkPlan({...way,start:'栄南'}),undefined)
  assert.equal(centralParkPlan({...way,path:[{id:'未確認'},...way.path]}),undefined)
 }
 assert.equal(centralParkPlan(graph.outdoor(stops[0],{},720).find(p=>p.way.exit.ref==='S8').way),undefined)
})

test('店舗の営業時間外でも通れる時刻は案内し、閉鎖前15分からは通路を選ばない',()=>{
 for(const stop of stops)for(const [time,available] of [
  [419,false],[420,true],[8*60+20,true],[21*60,true],[22*60+14,true],
  [22*60+15,false],[22*60+30,false],[1440+30,false]
 ]){
  const options=graph.outdoor(stop,{},time).filter(x=>x.way.exit.mall===park)
  assert.equal(options.length,available?refs.length:0,stop.code+' '+time)
 }
})

test('久屋大通駅と共用の1A〜4Bは地上の同じ場所、北側2組だけ桜通の下を経由する',()=>{
 for(const stop of stops)for(const way of exits(stop)){
  const {ref,lat,lon}=way.exit
  if(/^[1-4][AB]$/.test(ref)){
   assert.equal(way.exit.station,'久屋大通')
   assert.equal(lat,guide.exits.久屋大通[ref].lat)
   assert.equal(lon,guide.exits.久屋大通[ref].lon)
  }
  const underpass=/^[12][AB]$/.test(ref)
  assert.equal(way.path.some(p=>p.id.endsWith('下り')),underpass)
  assert.equal(way.path.some(p=>p.id.endsWith('上り')),underpass)
  assert.equal(way.steps.some(s=>s.includes('桜通の下')),underpass)
  const plan=centralParkPlan(way)
  assert.equal(!!plan.hint,underpass)
  assert.deepEqual(plan.marks.map(m=>m[3]).filter(Boolean),underpass?['down','up']:[])
 }
})

test('名城線久屋大通から北側4出口は北改札を経由し、階段・EVどちらもB2から地上の階段までつながる',()=>{
 const to=stations.stops.find(s=>s.code==='M06')
 for(const dir of ['up','down'])for(const lift of [false,true]){
  const ride={to,dir,op:'地下鉄',symbol:'M'}
  const options=subwayGuide(guide,graph,ride,null,to,720,lift)
  for(const n of ['1A','1B','2A','2B']){
   const info=options.select(options.exits.find(p=>p.number===n))
   const cards=exitPlans(ride,info,lift,areas,guide)
   assert.deepEqual(cards.map(c=>c.floor),['B2','B1','B1'])
   const [platform,gate,hall]=cards
   assert.equal(platform.end,lift?'北端EV':'北端階段')
   assert.equal(platform.end,gate.start)
   assert.equal(gate.end,'北改札口')
   assert.equal(gate.end,hall.start)
   assert.equal(hall.end,n+'番出口')
   assert.equal(hall.points.at(-1)[0]>hall.points[3][0],n[0]==='1')
   assert.equal(hall.points.at(-1)[1]<hall.points[3][1],n[1]==='A')
   if(lift)assert.match(hall.hint,/地上行きEV/)
  }
 }
})

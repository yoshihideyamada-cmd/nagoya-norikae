import test from 'node:test'
import assert from 'node:assert/strict'
import mall from '../data/underground.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import {underground} from '../js/underground.js'
import {centralParkPlan} from '../js/mall-plan.js'
import {floorMap} from '../js/floor-map.js'

const graph=underground(mall,guide)
const stops=[
 {name:'栄',code:'M05'},{name:'栄',code:'H10'},
 {name:'久屋大通',code:'S05'},{name:'久屋大通',code:'M06'}
]
const park='セントラルパーク'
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

test('栄と久屋大通の各線から全収録出口まで、文章・分岐・案内図の矢印が一致する',t=>{
 const original=globalThis.document
 t.after(()=>{globalThis.document=original})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
 for(const stop of stops){
  const ways=exits(stop)
  assert.deepEqual(ways.map(w=>w.exit.ref).sort(),['10A','5A','5B','8A','8B'])
  for(const way of ways){
   const {ref}=way.exit
   const plan=centralParkPlan(way)
   assert.equal(plan.floor,'B1')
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
  assert.equal(options.length,available?5:0,stop.code+' '+time)
 }
})

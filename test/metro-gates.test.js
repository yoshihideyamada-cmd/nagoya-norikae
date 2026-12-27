import test from 'node:test'
import assert from 'node:assert/strict'
import guide from '../data/station-guide.json' with {type:'json'}
import data from '../data/stations.json' with {type:'json'}
import mall from '../data/underground.json' with {type:'json'}
import {subwayGuide} from '../js/guide.js'
import {exitPlans} from '../js/exit-plans.js'
import {floorChange} from '../js/concourse.js'
import {floorMap} from '../js/floor-map.js'
import {underground} from '../js/underground.js'

const graph=underground(mall,guide)
const ride=(code,dir)=>({symbol:code[0],dir,to:data.stops.find(s=>s.code===code)})
const search=(r,target,lift)=>subwayGuide(guide,graph,r,null,target,720,lift,null,'2026-12-28')
const maps=(r,info,lift)=>exitPlans(r,info,lift,null,guide,null)
const exit='出口セントラルパーク10A',cp={...mall.nodes[exit],mallExit:exit}

test('金山から栄4番ホーム→北端階段→北改札→10A。3番ホームからは曲がる方向も距離も変わる',()=>{
 for(const dir of ['up','down']){
  const r=ride('M05',dir),four=dir==='up'
  const info=search(r,cp,false)
  assert.equal(info.way.gate,'北改札口')
  assert.equal(info.way.path.at(-1).id,exit)
  const cards=maps(r,info,false)
  assert.deepEqual(cards.map(p=>p.floor),['B3','B1'])
  const [a,b]=cards
  assert.equal(a.gatePlan,true)
  assert.equal(a.start,four?'4番ホーム 1番ドア':'3番ホーム 18番ドア')
  assert.match(a.title,four?/10m.*右へ.*左の分岐/:/11m.*左へ.*18m/)
  assert.equal(a.points[1][0]<a.points[0][0],four)
  assert(a.points.at(-1)[1]<a.points[0][1])
  assert.equal(a.end,'北端階段')
  assert.equal(b.start,a.end)
  assert.equal(floorChange(a,b),'階段でB1へ上がる')
  assert.match(b.title,four?/8m.*右へ.*16m.*左へ/:/8m.*左へ.*14m.*右へ/)
  assert.equal(b.points[2][0]>b.points[1][0],four)
  assert.equal(b.end,info.way.gate)
  assert.equal(b.marks.at(-1)[2],'gate')
 }
})

test('出口再選択で南西改札へ変更。階段はB2で乗り継ぎ、4番ホームのEVはB1へ直通',()=>{
 for(const dir of ['up','down'])for(const lift of [false,true]){
  const r=ride('M05',dir),info=search(r,cp,lift)
  const selected=info.select(info.exits.find(x=>x.way.start==='栄南西'))
  const cards=maps(r,selected,lift),ev=lift&&dir==='up'
  assert.equal(cards[0].gatePlan,true)
  assert.deepEqual(cards.map(p=>p.floor),ev?['B3','B1']:['B3','B2','B1'])
  assert.equal(cards[0].marks.at(-1)[2],ev?'lift':'stairs')
  assert.equal(cards.at(-1).end,'南西改札口')
  const back=maps(r,info.select(info.exits.find(x=>x.mallExit===exit)),lift)
  assert.equal(back.at(-1).end,'北改札口')
  assert.equal(back[0].marks.at(-1)[2],'stairs')
 }
})

test('久屋大通の桜通線→名城線2番ホーム→南改札。EVはB3を通過しB2で乗り継ぐ',()=>{
 for(const dir of ['up','down'])for(const lift of [false,true]){
  const r=ride('S05',dir),info=search(r,cp,lift)
  const cards=maps(r,info,lift)
  assert.deepEqual(cards.map(p=>p.floor),lift?['B4','B2','B1']:['B4','B3','B2','B1'])
  assert.equal(cards.at(-1).end,'南改札口')
  assert(cards.at(-2).labels.some(([, ,name])=>name.includes('名城線2番線')))
  for(const [i,p] of cards.entries()){
   if(i)assert.equal(p.start,cards[i-1].end)
   if(i!==cards.length-1)assert.equal(p.marks.at(-1)[2],lift?'lift':'stairs')
  }
 }
})

test('地下街に接続する地下鉄の全改札・全出口を両方向、通常・EV優先で描画する',t=>{
 const original=globalThis.document
 t.after(()=>{globalThis.document=original})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
 const covered=new Set()
 let count=0
 for(const [code,station] of Object.entries(guide.indoor)){
  if(!graph.has(station.station))continue
  for(const dir of ['up','down'])for(const lift of [false,true]){
   const r=ride(code,dir),all=search(r,r.to,lift)
   const options=(all.exits||[]).filter(x=>x.way.path?.length)
   // 地下街の出口が別の改札から近い場合でも、この改札自体への経路を検証する。
   const starts=Object.entries(mall.nodes).filter(([,n])=>n.type==='gate'&&n.station===r.to.name&&n.line===r.symbol)
   for(const [start] of starts)if(!options.some(x=>x.way.start===start)){
    options.push(search(r,{center:start,name:start},lift))
   }
   for(const option of options){
    const info=option.way.center?option:all.select(option)
    const id=[code,dir,lift,info.way.start,info.label].join('/')
    const cards=maps(r,info,lift)
    assert(cards.length,id)
    assert.equal(cards[0].floor,station.platform,id)
    assert(cards[0].tracks?.length,id)
    const last=cards.find(p=>p.end===info.way.gate)
    assert.equal(last?.floor,station.gates[info.way.gate],id)
    for(const p of cards){
     const svg=floorMap(p)
     assert.equal(svg['data-view'],'plan',id)
     assert(svg.children.some(x=>x['data-route']==='walk'),id)
     assert(svg.children.some(x=>x.tag==='path'&&x.transform.includes('rotate(')),id)
     for(const [x,y] of p.points)assert(x>=0&&x<=340&&y>=0&&y<=(p.h||210),id)
    }
    covered.add(info.way.start)
    count++
   }
  }
 }
 assert.deepEqual(covered,new Set(Object.keys(mall.nodes).filter(id=>mall.nodes[id].type==='gate'&&mall.nodes[id].line)))
 t.diagnostic(covered.size+'か所の地下鉄改札、'+count+'条件')
})

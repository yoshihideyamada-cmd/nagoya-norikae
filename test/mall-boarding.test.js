import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/stations.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import mall from '../data/underground.json' with {type:'json'}
import {places,suggest} from '../js/places.js'
import {network} from '../js/lines.js'
import {underground} from '../js/underground.js'
import {boarding,exitGate,gateApproach,subwayGuide} from '../js/guide.js'

const groups=places({...data,underground:mall}),net=network(data,groups)
const graph=underground(mall,guide)
const stop=code=>data.stops.find(p=>p.code===code)
const plan=(r,query,lift=false)=>subwayGuide(guide,graph,r,null,suggest(groups,query)[0],720,lift,null,'2026-12-28')
const arrival=(code,dir)=>({to:stop(code),dir,symbol:code[0],op:'地下鉄'})

// 名古屋市交通局の栄駅「ホーム」「ホームから改札口へ」625・711、改札から出口713。
test('金山・久屋大通から栄の北改札へ。駅10番とセントラルパーク10Aを切り替える',()=>{
 const platform=guide.platforms.M05
 for(const [from,dir,car,door,turn,south] of [
  ['M01','up',1,1,/10m.*右.*北端/,18],['M06','down',6,18,/11m.*左.*北端/,1]
 ]){
  const ride=net.direct(net.byCode.get(from),net.byCode.get('M05')).find(r=>r.dir===dir&&r.symbol==='M')
  for(const lift of [false,true]){
   const info=plan(ride,'センパ10A',lift)
   assert.equal(info.way.gate,'北改札口')
   assert.equal(info.way.exit.ref,'10A')
   assert.deepEqual([info.board.car,info.board.door],[car,door])
   assert.equal(info.board.liftNote,undefined)
   const approach=gateApproach(platform,dir,info.way.gate,info.board)
   assert.equal(approach.title,'正面の通路へ')
   assert.match(approach.detail,turn)
   const station={...info,...info.select(info.exits.find(x=>x.number==='10'))}
   const southwest=lift&&dir==='up'
   assert.equal(station.mallExit,undefined)
   assert.equal(station.way.gate,southwest?'南西改札口':'南改札口')
   assert.equal(station.board.door,southwest?9:south)
   const back={...station,...station.select(info.exits.find(x=>x.mallExit===info.mallExit))}
   assert.equal(back.number,undefined)
   assert.deepEqual(back.board,info.board)
  }
  const southwest=plan(ride,'サカエチカS1')
  assert.equal(southwest.way.gate,'南西改札口')
  assert.equal(southwest.board.door,9)
  assert.match(gateApproach(platform,dir,'南西改札口',southwest.board).detail,/中央階段/)
  assert.equal(exitGate(platform,dir,'11').name,'南西改札口')
  assert.equal(boarding(platform,dir,{exit:'4A',target:guide.exits.栄['4A']}),undefined)
 }
})

test('地下街の各改札に両方向の乗車位置と改札階があり、EV専用の位置は設備と一致する',()=>{
 for(const [id,node] of Object.entries(mall.nodes)){
  if(node.type!=='gate'||!node.line)continue
  const {code}=data.stops.find(s=>s.code[0]===node.line&&s.name===node.station)
  const p=guide.platforms[code],g=p.gates.find(g=>g.name===node.gate)
  assert(g&&guide.indoor[code].gates[g.name],id)
  for(const dir of ['up','down']){
   for(const n of g.liftDoors?.[dir]||[]){
    assert(g[dir].includes(n),id)
    assert(p[dir].some(d=>d.door===n&&d.by.includes('ev')),id)
   }
   for(const elevator of [false,true]){
    const b=boarding(p,dir,{gateName:g.name,elevator})
    const soleLift=elevator&&p.gates.length===1&&p[dir].some(d=>d.door===b?.door&&d.by.includes('ev'))
    assert(b?.door&&!b.approximate&&(g[dir].includes(b.door)||soleLift),id+'/'+dir)
    if(g.liftDoors)assert.equal(!!b.liftNote,!!(elevator&&g.liftDoors[dir]?.length),id)
   }
  }
 }
})

test('全地下鉄駅の到着方向ごとに地下街を含む全候補を選び直して乗車位置を確認',t=>{
 let count=0,malls=0
 for(const line of Object.values(data.lines))for(const dir of ['up','down']){
  for(const code of line[dir].slice(1))for(const lift of [false,true]){
   const r=arrival(code,dir)
   const info=subwayGuide(guide,graph,r,null,r.to,720,lift,null,'2026-12-28')
   assert(info.exits?.length,code)
   for(const x of info.exits){
    const s=info.select(x)
    const gate=guide.platforms[code].gates.find(g=>g.name===s.way.gate)
    const id=[code,dir,lift,x.label].join('/')
    assert(gate&&s.board?.door&&!s.board.approximate,id)
    assert.equal(s.board.car,Math.ceil(s.board.door/s.board.doorsPerCar),id)
    if(x.mallExit&&x.number){
     assert.equal(mall.nodes[x.mallExit].station,r.to.name,id)
     assert.equal(mall.nodes[x.mallExit].ref,x.number,id)
     assert.equal(s.origin,guide.exits[r.to.name][x.number],id)
    }else if(x.mallExit){
     assert.equal(mall.nodes[s.way.start].gate,gate.name,id)
     assert.equal(s.origin,mall.nodes[x.mallExit],id)
     malls++
    }
    count++
   }
  }
 }
 assert(malls>0)
 t.diagnostic(count+'件、うち地下街出口 '+malls+'件')
})

test('名古屋駅の西改札と西中改札、久屋大通駅の南改札で階段とEVを区別する',()=>{
 // 市交通局4207・4208、1101・1102
 for(const [dir,west,westLift,central,stairs,lift] of [['up',4,8,10,5,15],['down',20,19,19,16,8]]){
  const nagoya=arrival('S02',dir),hisaya=arrival('S05',dir)
  const esca=plan(nagoya,'エスカ')
  assert.equal(esca.way.gate,'西改札口')
  assert.equal(esca.board.door,west)
  assert.equal(plan(nagoya,'エスカ',true).board.door,westLift)
  assert.equal(boarding(guide.platforms.S02,dir,{gateName:'西中改札口'}).door,central)
  assert.equal(plan(hisaya,'センパ').board.door,stairs)
  const accessible=plan(hisaya,'センパ',true)
  assert.equal(accessible.board.door,lift)
  assert.match(accessible.board.liftNote,/名城線2番.*乗り継/)
  assert.doesNotMatch(accessible.way.steps.join(''),/階段/)
 }
})

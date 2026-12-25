import test from 'node:test'
import assert from 'node:assert/strict'
import guide from '../data/station-guide.json' with {type:'json'}
import {boarding,gateApproach,exitGate} from '../js/guide.js'
import {gateDiagram} from '../js/diagram.js'
import {railGuide} from '../js/positions.js'

const p=guide.platforms
function mockSvg(t){
 const previous=globalThis.document
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...nodes){this.children.push(...nodes)}
 })}
 t.after(()=>previous?globalThis.document=previous:delete globalThis.document)
}
test('全改札で設備、降車方向、図のホームと矢印が一致する',t=>{
 mockSvg(t)
 const turns={left:{front:'右',rear:'左'},right:{front:'左',rear:'右'}}
 const seen=new Set()
 for(const [code,platform] of Object.entries(p))for(const gate of platform.gates)
 for(const [dir,doors] of Object.entries(gate.out||{}))for(const [number,out] of Object.entries(doors)){
  const door=Number(number),id=[code,gate.name,dir,door].join('/')
  const {doorsPerCar,doorsPerTrain,doorSide}=platform
  const by=platform[dir].find(x=>x.door===door)?.by
  assert.ok(by,id)
  const board={door,doorsPerCar,doorsPerTrain,car:Math.ceil(door/doorsPerCar)}
  const a=gateApproach(platform,dir,gate.name,board)
  assert.equal(a.out,out,id)
  const svg=gateDiagram(board,a),nodes=svg.children
  const mark=nodes.find(n=>n.tag==='circle'),gateLabel=nodes.at(-1)
  const cars=nodes.filter(n=>n.tag==='path'&&n.fill)
  assert.equal(cars.length,doorsPerTrain/doorsPerCar,id)
  assert.equal(cars[board.car-1].fill,'var(--accent)',id)
  assert.equal(+mark.cx,52+216*(door-.5)/doorsPerTrain,id)
  assert.equal(+gateLabel.y<+mark.cy,doorSide==='right',id)
  assert.ok(svg['aria-label'].includes(a.title),id)
  if(out==='level'){
   assert.equal(a.title,'すぐ横に改札')
   assert.equal(a.detail,'階段は使いません')
   assert.equal(mark.cx,gateLabel.x)
   continue
  }
  const via=gate.via?.[dir]?.[number]
  const action=via||[by.includes('es')&&'エスカレーター',by.includes('st')&&'階段'].filter(Boolean).join('か')+
   (platform.move==='up'?'を上がる':'を下りる')
  assert.ok(a.detail.endsWith(action),id)
  if(out==='across'){
   assert.equal(a.title,via?'正面の通路へ':by.includes('st')?'正面の階段へ':'正面のエスカレーターへ',id)
   assert.equal(a.detail,action,id)
   assert.equal(mark.cx,gateLabel.x,id)
   assert.ok(nodes.find(n=>n.stroke&&n.tag==='path').d.includes(doorSide==='right'?'v-16':'v16'),id)
   continue
  }
  const front=out==='front',toward=front?'電車の前のほう':'電車の後ろのほう'
  if(doorSide)seen.add(doorSide+out)
  assert.equal(a.title,doorSide?'降りたら'+turns[doorSide][out]+'へ':toward+'へ',id)
  assert.ok((a.title+a.detail).includes(toward),id)
  assert.equal(+gateLabel.x<+mark.cx,front,id)
  const arrow=nodes.find(n=>n.tag==='path'&&n.stroke)
  const [,tip,head]=arrow.d.match(/H([\d.]+)m-?6 -6l(-?6) 6/)
  assert.equal(+tip<+mark.cx,front,id)
  assert.equal(+head<0,front,id)
 }
 assert.equal(seen.size,4)
})

test('上社は下りる。上小田井は左右を断定せず、八事の未登録ドアは従来の案内',()=>{
 const show=(platform,gateName)=>gateApproach(platform,'up',gateName,boarding(platform,'up',{gateName}))
 assert.equal(show(p.H20,'西改札口').detail,'電車の後ろのほう。エスカレーターか階段を下りる')
 assert.equal(show(p.T01,'北改札口').title,'電車の前のほうへ')
 assert.equal(show(p.M20,'南改札口').detail,'電車の後ろのほう。階段を上がる')
 assert.equal(gateApproach(p.M20,'up','北改札口',{door:13}),undefined)
 assert.equal(gateApproach(p.T01,'up','北改札口',boarding(p.T01,'up',{gateName:'北改札口'}),'左').title,'降りたら右へ')
 assert.equal(exitGate(p.H04,'up','1').name,'東改札口')
 assert.equal(exitGate(p.H04,'down','1').name,'西改札口')
})

test('鉄道の降車案内は選んだ乗車位置と一致し、改札名は補わない',t=>{
 mockSvg(t)
 for(const [doorSide,out,step,reported,title,detail] of [
  ['left','front','up',null,'降りたら右へ','電車の前のほう。階段を上がる'],
  ['left','rear','down',null,'降りたら左へ','電車の後ろのほう。階段を下りる'],
  ['right','front','down',null,'降りたら左へ','電車の前のほう。階段を下りる'],
  ['right','rear','up',null,'降りたら右へ','電車の後ろのほう。階段を上がる'],
  ['left','across','up',null,'正面の階段へ','階段を上がる'],
  ['right','level','flat',null,'すぐ横に改札','階段は使いません'],
  ['right','rear','flat','左','降りたら左へ','電車の後ろのほう。階段は使いません'],
  [undefined,'front','up','右','降りたら左へ','電車の前のほう。階段を上がる']
 ]){
  const spot={pos:.7,out,step}
  for(const op of ['名鉄','JR','近鉄']){
   const entry={operator:op,name:'着',from:'前',doorSide,spots:[{pos:.1,out:'level',step:'flat'},spot],elevators:[.2]}
   const lookup=(lift,next)=>railGuide({stations:[entry]},{stations:[]},{op,to:{name:'着'},previous:'前'},lift,next)
   const {board,way}=lookup()
   assert.equal(board.text,'後ろより')
   assert.equal(board.spot,spot)
   assert.deepEqual(way.steps,[])
   const a=gateApproach(null,null,null,board,reported)
   assert.equal(a.title,title)
   assert.equal(a.detail,detail)
   const svg=gateDiagram(board,a)
   assert.equal(+svg.children.find(n=>n.tag==='circle').cx,52+216*spot.pos)
   assert.doesNotMatch(svg['aria-label'],/undefined|両目/)
   assert.equal(lookup(true).board.spot,undefined)
   assert.equal(lookup(false,{op:'地下鉄'}).board.spot,undefined)
  }
 }
})

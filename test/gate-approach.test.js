import test from 'node:test'
import assert from 'node:assert/strict'
import guide from '../data/station-guide.json' with {type:'json'}
import {boarding,gateApproach,exitGate} from '../js/guide.js'
import {gateDiagram} from '../js/diagram.js'

const p=guide.platforms
test('全改札で設備、降車方向、図のホームと矢印が一致する',t=>{
 const previous=globalThis.document
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...nodes){this.children.push(...nodes)}
 })}
 t.after(()=>previous?globalThis.document=previous:delete globalThis.document)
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
  const front=out==='front',toward=front?'電車の前のほう':'電車の後ろのほう'
  if(doorSide)seen.add(doorSide+out)
  assert.equal(a.title,doorSide?'降りたら'+turns[doorSide][out]+'へ':toward+'へ',id)
  assert.ok((a.title+a.detail).includes(toward),id)
  assert.equal(a.detail.includes('階段'),by.includes('st'),id)
  assert.equal(a.detail.includes('エスカレーター'),by.includes('es'),id)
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
 assert.equal(show(p.M20,'南改札口'),undefined)
 assert.equal(exitGate(p.H04,'up','1').name,'東改札口')
 assert.equal(exitGate(p.H04,'down','1').name,'西改札口')
})

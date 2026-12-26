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
  const up=code==='H15'&&gate.name==='東改札口'?false:platform.move==='up'
  const action=via||[by.includes('es')&&'エスカレーター',by.includes('st')&&'階段'].filter(Boolean).join('か')+
   (up?'を上がる':'を下りる')
  const icons=nodes.filter(n=>n.fill==='var(--button)')
  assert.equal(icons.length,by.filter(t=>t==='es'||t==='st').length,id)
  assert.equal(gateLabel.textContent,via?'改札へ':up?'上の階の改札へ':'下の階の改札へ',id)
  assert.ok(!nodes.some(n=>n.textContent==='改札'),id)
  assert.ok(svg['aria-label'].includes(gateLabel.textContent),id)
  if(via||a.walk)assert.ok(a.detail.endsWith(action),id)
  if(out==='across'){
   assert.equal(a.title,via?'正面の通路へ':by.includes('st')?'正面の階段へ':'正面のエスカレーターへ',id)
   assert.equal(a.detail,action,id)
   assert.equal(+mark.cx,+icons[0].x+17+(icons.length-1)*19,id)
   assert.ok(nodes.find(n=>n.stroke&&n.tag==='path').d.includes(doorSide==='right'?'v-32':'v32'),id)
   continue
  }
  const front=out==='front',toward=front?'電車の前のほう':'電車の後ろのほう'
  if(doorSide)seen.add(doorSide+out)
  assert.equal(a.title,doorSide?'降りたら'+turns[doorSide][out]+'へ':toward+'へ',id)
  assert.ok((a.title+a.detail).includes(toward),id)
  if(!via&&!a.walk)assert.equal(a.detail,'すぐ近くの'+action.replace('を','を'+(doorSide?'、'+toward+'へ':'')),id)
  const arrow=nodes.find(n=>n.tag==='path'&&n.stroke)
  const [,tip]=arrow.d.match(/H([\d.]+)/)
  assert.equal(+tip<+mark.cx,front,id)
  if(a.walk)assert.equal(front?+icons[0].x:320-icons.at(-1).x-34,4,id)
 }
 assert.equal(seen.size,4)
})

test('上社は下りる。上小田井は左右を断定せず、八事の未登録ドアは従来の案内',()=>{
 const show=(platform,gateName)=>gateApproach(platform,'up',gateName,boarding(platform,'up',{gateName}))
 assert.equal(show(p.H20,'西改札口').detail,'すぐ近くのエスカレーターか階段を、電車の後ろのほうへ下りる')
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
  ['left','front','up',null,'降りたら右へ','すぐ近くの階段を、電車の前のほうへ上がる'],
  ['left','rear','down',null,'降りたら左へ','すぐ近くの階段を、電車の後ろのほうへ下りる'],
  ['right','front','down',null,'降りたら左へ','すぐ近くの階段を、電車の前のほうへ下りる'],
  ['right','rear','up',null,'降りたら右へ','すぐ近くの階段を、電車の後ろのほうへ上がる'],
  ['left','across','flat',null,'正面の通路へ','階段は使いません'],
  ['left','across','up',null,'正面の階段へ','階段を上がる'],
  ['right','level','flat',null,'すぐ横に改札','階段は使いません'],
  ['right','rear','flat','左','降りたら左へ','電車の後ろのほう。階段は使いません'],
  [undefined,'front','up','右','降りたら左へ','すぐ近くの階段を、電車の前のほうへ上がる']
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
   if(step==='flat')assert.equal(svg.children.at(-1).textContent,out==='across'?'通路':'改札')
   else assert.equal(svg.children.at(-3).textContent,'階段')
   assert.doesNotMatch(svg['aria-label'],/undefined|両目/)
   assert.equal(lookup(true).board.spot,undefined)
   assert.equal(lookup(false,{op:'地下鉄'}).board.spot,undefined)
  }
 }
})

test('全18ドアの前後・左右・上下で設備と文字が図に収まり、重ならない',t=>{
 mockSvg(t)
 const shapes=new Map()
 for(let door=1;door<=18;door++)for(const out of ['front','rear','across'])
 for(const side of ['left','right'])for(const step of ['up','down'])
 for(const by of [['es'],['st'],['es','st']]){
  const board={door,car:Math.ceil(door/3),doorsPerCar:3,doorsPerTrain:18}
  const map=gateDiagram(board,{out,side,step,by,title:'案内',detail:'設備'})
  const [, ,width,height]=map.viewBox.split(' ').map(Number)
  const dot=map.children.find(n=>n.tag==='circle')
  const icons=map.children.filter(n=>n.fill==='var(--button)')
  const groups=map.children.filter(n=>n.tag==='g')
  const notes=map.children.filter(n=>n.tag==='text')
  assert.equal(icons.length,by.length)
  assert.equal(notes.at(-2).textContent,by.map(type=>type==='st'?'階段':'エスカレーター').join('・'))
  const center=(+icons[0].x + +icons.at(-1).x+34)/2
  assert.equal(Math.sign(center-dot.cx),{front:-1,rear:1,across:0}[out])
  assert.ok(Math.abs(center-dot.cx)<=48)
  const boxes=[]
  function check(x,y,w,h){
   assert.ok(x>=0&&y>=0&&x+w<=width&&y+h<=height)
   for(const [l,top,r,b] of boxes)assert.ok(x>=r||x+w<=l||y>=b||y+h<=top)
   boxes.push([x,y,x+w,y+h])
  }
  icons.forEach((icon,i)=>{
   assert.ok(icon.width>=30&&icon.height>=30)
   check(+icon.x,+icon.y,+icon.width,+icon.height)
   const group=groups[i]
   const mirror=(out==='front'?-1:1)*(step==='up'?1:-1)
   assert.equal(group.transform,'translate('+(+icon.x+17)+' '+(+icon.y+17)+') scale('+mirror+' 1)')
   assert.equal(group.children.at(-1).transform.includes('rotate'),step==='down')
   shapes.set(by[i],group.children[0].d)
  })
  for(const n of notes){
   const size=Number(n['font-size']||15),w=size*n.textContent.length
   const align={start:0,end:1}[n['text-anchor']]??.5
   check(n.x-align*w,n.y-size,w,size*1.25)
  }
 }
 assert.notEqual(shapes.get('es'),shapes.get('st'))
})

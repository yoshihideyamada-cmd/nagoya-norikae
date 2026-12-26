import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/transfers.json' with {type:'json'}
import {cityBusSteps,concourseMap} from '../js/concourse.js'
import {terminalStand} from '../js/guide.js'

function setup(t){
 const before=globalThis.document
 t.after(()=>{globalThis.document=before})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
}
function check(map){
 const description=map['aria-label']
 assert.equal(map.role,'img')
 const [,,w,h]=map.viewBox.split(' ').map(Number)
 assert(w===320&&h>=120,description)
 assert.doesNotMatch(JSON.stringify(map),/NaN|undefined|Infinity|null/)
 const paths=map.children.filter(n=>n.tag==='polyline'&&n.stroke==='var(--trail)')
 assert(paths.length>0,description)
 for(const p of paths){
  const points=p.points.split(' ').map(x=>x.split(',').map(Number))
  assert(points.length>=2)
  for(const [i,[x,y]] of points.entries()){
   assert(x>=0&&x<=w&&y>=0&&y<=h,description)
   if(i)assert.notDeepEqual([x,y],points[i-1],description)
  }
 }
 assert(map.children.some(n=>n.tag==='path'),description)
 assert(map.children.some(n=>n.tag==='circle'&&n.fill==='#ffc400'),description)
}
test('全乗換の通常・エレベーター経路の構内図に、出発点・進行方向・到着点がある',t=>{
 setup(t)
 assert(data.transfers.length>=54)
 for(const r of data.transfers)for(const lift of [false,true]){
  const map=concourseMap(r,null,null,lift,'4番のりば')
  check(map)
  const content=map.children.map(n=>n.textContent).join(' ')
  if(r.gate===false)assert.match(content,/B[1-4]/)
  if(r.station==='本山'&&r.from==='M*'&&r.to==='Hdown'&&lift){
   assert.match(map['aria-label'],/B4.*B3.*B2 高畑方面.*B1 西改札.*B2 東山/)
   assert.match(content,/スロープ/)
  }
  if(r.station==='丸の内')assert.match(map['aria-label'],/B1 連絡通路.*B2 連絡通路|B2 連絡通路.*B1 連絡通路/)
 }
 for(const terminal of data.terminals)for(const r of terminal.ways)for(const lift of [false,true])
  check(concourseMap(r,terminal,undefined,lift))
})
test('市バスは出発改札・のりば・利用設備に応じて経路を切り替え、未確定時は入口まで',t=>{
 setup(t)
 const terminal=data.terminals.find(t=>t.name==='名古屋駅 市バスターミナル')
 for(const r of terminal.ways)for(const lift of [false,true]){
  const routes=new Set()
  for(let n=1;n<=12;n++){
   const stand=terminalStand(terminal,{busFrom:'名古屋駅',platform:n+'番のりば'})
   const map=concourseMap(r,terminal,stand,lift)
   check(map)
   const label=map['aria-label']
   assert(label.includes((lift&&r.liftGate||r.gate)))
   assert(label.includes(n+'番のりば'))
   assert(label.includes(n<=6?'東側レーン南寄り入口':'南側レーン中央入口'))
   if(r.line==='H')assert(label.includes(lift?'地上行きEV':n<=6?'KITTE連絡口':'9番出口'))
   const line=map.children.find(n=>n.tag==='polyline'&&n.stroke==='var(--trail)')
   routes.add(line.points)
   const sign=map.children.find(x=>x.tag==='text'&&x.textContent===stand)
   const [x,y]=line.points.split(' ').at(-1).split(',').map(Number)
   const marker=map.children.find(n=>n.tag==='rect'&&n.fill==='#ffc400')
   assert(marker&&x>=Number(marker.x)-12&&x<=+marker.x+Number(marker.width)+12,label)
   assert(Math.abs(y-marker.y-marker.height/2)<19,label)
   assert.equal(map.children.filter(n=>n.tag==='text'&&n.textContent==='番のりば').length,1)
   assert.equal(sign['font-size'],'16')
   assert.match(cityBusSteps(stand).join(''),n<=2?/T字を左/:n<=6?/T字を右/:/左へ約57m.*右へ/)
  }
  assert.equal(routes.size,12)
  assert.doesNotMatch(concourseMap(r,terminal,undefined,lift)['aria-label'],/番のりば/)
 }
 assert.equal(terminalStand(terminal,{busFrom:'名古屋駅',bus:{code:'基幹２',bound:'猪高車庫行'}}),'10')
 assert.equal(terminalStand(terminal,{busFrom:'名古屋駅',platform:'13番のりば'}),undefined)
})

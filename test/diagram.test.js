import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/underground.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import {underground} from '../js/underground.js'
import {diagram,walkingDiagram} from '../js/diagram.js'

test('地下街の図の矢印は、どの方角でも進む向きを指す',()=>{
 const made=[]
 globalThis.document={createElementNS:(_,tag)=>{
  const attrs={}
  const node={tag,attrs,setAttribute:(k,v)=>attrs[k]=v,append(){}}
  made.push(node)
  return node
 }}
 try{
  // 図では右が0度、下が90度、左が180度、上が-90度。
  for(const [lat,lon,angle] of [[0,.001,0],[0,-.001,180],[.001,0,-90],[-.001,0,90],[-.001,-.001/Math.cos(35*Math.PI/180),135]]){
   made.length=0
   diagram({nodes:{a:{lat:35,lon:137,type:'gate'},b:{lat:35+lat,lon:137+lon,type:'exit',ref:'1'}},edges:[]},
    {start:'a',gate:'改札',path:[{id:'b'}],steps:[]})
   const got=Number(made.find(n=>n.attrs.class==='arrow').attrs.transform.match(/rotate\((.*)\)/)[1])
   assert.ok(Math.abs(got-angle)<1,`${angle}度のはずが${got}度`)
  }
 }finally{delete globalThis.document}
})

function mockSvg(t){
 const original=globalThis.document
 t.after(()=>{globalThis.document=original})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
}

function walkMap(points){
 const steps=points.slice(1).map((end,i)=>({start:points[i],end,m:10,path:[points[i],end]}))
 return walkingDiagram(steps,steps,'出口','目的地')
}

test('東西南北の一直線の道でも出発と到着を離し、進行方向を示す',t=>{
 mockSvg(t)
 for(const [lat,lon,angle] of [[0,.001,0],[0,-.001,180],[.001,0,-90],[-.001,0,90]]){
  const items=walkMap([{lat:35,lon:137},{lat:35+lat,lon:137+lon}]).children
  const trace=items.find(n=>n.class==='walkingTrace')
  const [x1,y1,x2,y2]=trace.points.split(/[ ,]/).map(Number)
  assert(Math.hypot(x2-x1,y2-y1)>=139)
  const arrow=items.find(n=>n.class==='walkingArrow')
  assert.equal(Number(arrow.transform.match(/rotate\(([^)]+)\)/)[1]),angle)
  assert.equal(items.find(n=>n.class==='walkingFinish').d,'M'+x2+' '+y2+'v-15l10 3-10 4')
 }
})

test('近接する曲がり角は実際の各区間の始点に置き、番号や旗の重なりを避ける',t=>{
 mockSvg(t)
 const east=lon=>({lat:35,lon:137+lon})
 // 約1.4m間隔でも図上では十分に離れる短い経路。②を①の位置へ戻さない。
 const short=walkMap([east(0),east(.000015),east(.0001)]).children
 const marks=short.filter(n=>n.class==='walkingPoint')
 const traces=short.filter(n=>n.class==='walkingTrace')
 assert.equal(marks.length,2)
 for(const [i,mark] of marks.entries())assert.equal(mark.cx+','+mark.cy,traces[i].points.split(' ')[0])
 // 長い経路上では②が①に、④が旗に重なる。線はそのままで③を残す。
 const south=lat=>({lat:35-lat,lon:137})
 const long=walkMap([0,.00001,.0006,.00086,.001].map(south)).children
 assert.deepEqual(long.filter(n=>n.class==='walkingNumber').map(n=>n.textContent),['1','3'])
 assert.equal(long.filter(n=>n.class==='walkingTrace').length,4)
 assert.equal(walkMap([east(0),east(.001),east(0)]),undefined)
})

test('南改札口からS8・S6bへ向かう図は広場を通る経路と正式名の道順を保つ',t=>{
 mockSvg(t)
 const routes=underground(data,guide).outdoor({name:'栄',code:'M05'},{},720)
 for(const ref of ['S8','S6b']){
  const {way}=routes.find(r=>r.way.exit.ref===ref)
  assert.equal(way.gate,'南改札口')
  assert(way.path.some(p=>p.id==='Phenix'))
  const steps=way.steps.join(' → ')
  assert.match(steps,/大同特殊鋼 Phenixスクエア/)
  for(const large of [false,true]){
   const svg=diagram(data,way,large),items=svg.children
   assert.equal(svg['aria-label'],steps)
   assert.equal(way.steps.join(' → '),steps)
   const texts=items.filter(n=>n.tag==='text')
   assert.doesNotMatch(texts.map(n=>n.textContent).join(''),/大同特殊鋼|Phenix|クリスタル/)
   const labels=texts.filter(n=>n.textContent==='広場')
   assert.equal(labels.length,1)
   const index=cls=>items.findIndex(n=>n.class===cls)
   const ring=items[index('plaza')]
   assert.equal(ring.tag,'circle')
   assert(index('roads')>=0&&index('branches')>=0)
   assert(Math.max(index('roads'),index('branches'))<index('plaza'))
   assert(index('plaza')<index('routeLine'))
   const distance=(x,y)=>Math.hypot(x-ring.cx,y-ring.cy)
   assert(distance(labels[0].x,labels[0].y)<ring.r&&+labels[0].y<+ring.cy-3)
   for(const n of texts)if(n!==labels[0])assert(distance(n.x,n.y)>+ring.r+2.5,n.textContent)
   const shops=items.filter(n=>n.class==='shopMark')
   assert(shops.length)
   assert.equal(items[index('leaders')].children.length,shops.length)
   for(const n of shops)assert(distance(...n.transform.slice(10,-1).split(' '))>+ring.r+6)
   for(const n of items.filter(n=>n.class==='mark'))assert(distance(n.cx,n.cy)>+ring.r)
  }
 }
})

test('広場のない名古屋駅の図では銀の時計を従来の丸印と名前で示す',t=>{
 mockSvg(t)
 const way={start:'JR中央',gate:'中央口',path:[{id:'銀の時計'},{id:'エスカ東'}],steps:[]}
 for(const large of [false,true]){
  const items=diagram(data,way,large).children
  assert(!items.some(n=>['plaza','plazaLabel','branches'].includes(n.class)))
  assert(items.some(n=>n.textContent==='銀の時計'))
  assert.equal(items.filter(n=>n.class==='mark').length,3)
 }
})

test('地下街の小図は経路の店だけ、拡大図では全店を表示',t=>{
 mockSvg(t)
 const graph=underground(data,guide)
 const routes=graph.outdoor({name:'栄',code:'H10'},{},720)
 for(const {way,label} of routes){
  const shops=new Set(Object.values(way.turns).flatMap(c=>c.shops))
  for(const large of [false,true]){
   const svg=diagram(data,way,large)
   const marks=svg.children.filter(n=>n.class==='shopMark')
   const names=svg.children.filter(n=>n.class==='shopName').map(n=>n.textContent).join('')
   if(!shops.size||large)assert.equal(marks.length,shops.size,label)
   if(large)for(const shop of shops)assert(names.includes(shop),shop)
   if(['S8','S9'].includes(way.exit.ref)){
    assert(marks.length)
    assert(!names.includes(way.exit.ref==='S8'?'トラベレックス':'#C-pla'))
   }
  }
 }
})

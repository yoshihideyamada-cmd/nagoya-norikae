import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/underground.json' with {type:'json'}
import guide from '../data/station-guide.json' with {type:'json'}
import {underground} from '../js/underground.js'
import {diagram} from '../js/diagram.js'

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

test('地下街の小図は経路の店だけ、拡大図では全店を表示',t=>{
 const original=globalThis.document
 t.after(()=>{globalThis.document=original})
 globalThis.document={createElementNS:()=>({
  children:[],setAttribute(k,v){this[k]=v},append(...items){this.children.push(...items)}
 })}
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

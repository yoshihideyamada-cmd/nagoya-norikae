import test from 'node:test'
import assert from 'node:assert/strict'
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

import test from 'node:test'
import assert from 'node:assert/strict'
import {walkingSections,walkingPhoto} from '../js/walking.js'
import {indoorExitRoute} from '../js/underground.js'
import {walkingDiagram} from '../js/diagram.js'

const point=(lat,lon=136.9)=>({lat,lon})
const step=(start,end,maneuver,m,text='')=>({start,end,maneuver,m,text})

test('S8の概略図は1→2→3を実際の道順に置き、矢印も到着方向を向く',t=>{
 const a=point(35.1687204,136.905942),b=point(35.1687098,136.9057884)
 const c=point(35.1676758,136.9058796),d=point(35.167635,136.90554)
 const steps=[step(a,b,'DEPART',17),step(b,c,'TURN_LEFT',119),step(c,d,'TURN_RIGHT',30)]
 for(const leg of steps)leg.path=[leg.start,leg.end]
 const previous=globalThis.document
 t.after(()=>{globalThis.document=previous})
 globalThis.document={createElementNS:(_,tag)=>({
  tag,attrs:{},children:[],
  setAttribute(k,v){this.attrs[k]=v},
  append(...children){this.children.push(...children)}
 })}
 const map=walkingDiagram(steps,steps,'S8出口','名古屋平和ビル')
 const traces=map.children.filter(node=>node.tag==='polyline')
 const markers=map.children.filter(node=>node.tag==='circle')
 assert.equal(markers.length,3)
 for(const [i,marker] of markers.entries()){
  assert.equal(marker.attrs.cx+','+marker.attrs.cy,traces[i].attrs.points.split(' ')[0])
  if(i)assert.equal(traces[i-1].attrs.points.split(' ')[1],traces[i].attrs.points.split(' ')[0])
 }
 const arrows=map.children.filter(node=>node.attrs.class==='walkingArrow')
 assert.equal(arrows.length,3)
 const angle=arrow=>Number(arrow.attrs.transform.match(/rotate\(([^)]+)\)/)[1])
 assert(angle(arrows[0])>165&&angle(arrows[0])<180)
 assert(angle(arrows[1])>80&&angle(arrows[1])<90)
 assert(angle(arrows[2])>165&&angle(arrows[2])<180)
})

test('同じ向きの区間をまとめ、横断や番号付き道路への移行を残す',()=>{
 const a=point(35.1),b=point(35.101),c=point(35.102),d=point(35.103),e=point(35.104)
 const route=[step(a,b,'DEPART',100),step(b,c,'NAME_CHANGE',100,'通りを進む'),
  step(c,d,'STRAIGHT',100,'交差点を渡る'),step(d,e,'NAME_CHANGE',100,'県道115号を進む')]
 const sections=walkingSections(route)
 assert.deepEqual(sections.map(x=>x.m),[200,100,100])
 assert.deepEqual(sections[0].photoEnd,b)
 assert.deepEqual(sections[0].tailStart,b)
})

test('S8出口の地上と左折後は別の写真を使い、逆向きや未確認地点は表示しない',()=>{
 const a=point(35.1687204,136.905942),b=point(35.1687098,136.9057884),c=point(35.1676758,136.9058796)
 const departure=step(a,b,'DEPART',17),turn=step(b,c,'TURN_LEFT',119)
 const used=new Set()
 const first=walkingPhoto(departure,used),second=walkingPhoto(turn,used)
 assert.equal(first.heading,270)
 assert.equal(second.heading,180)
 assert.equal(second.afterTurn,'伊勢町通をまっすぐ進む')
 assert.notEqual(first.pano,second.pano)
 assert.equal(walkingPhoto(departure,used),undefined)
 assert.equal(walkingPhoto({...turn,end:a},new Set()),undefined)
 assert.equal(walkingPhoto({...turn,start:point(35.18),end:point(35.179)},new Set()),undefined)
 const final=step(c,point(35.167635,136.90554),'TURN_RIGHT',30)
 const third=walkingPhoto(final,used)
 assert.equal(third.afterTurn,'入江町通を進む')
 assert.equal(third.heading,270)
 assert.equal(used.size,3)
})

test('金山南口は確認済みの道順のみをまとめ、右折後の進行方向を示す',()=>{
 const a=point(35.1),b=point(35.0998),c=point(35.0996),d=point(35.0994),e=point(35.0994,136.898)
 const route=[step(a,b,'DEPART',20,'南へ'),step(b,c,'TURN_SLIGHT_RIGHT',25,'金山町第7号線へ'),
  step(c,d,'TURN_RIGHT',20,'金山町第7号線に入る'),step(d,e,'TURN_RIGHT',170,'新尾頭金山線に入る')]
 assert.equal(walkingSections(route).length,4)
 const [first,next]=walkingSections(route,{walkHint:'kanayamaSouth'})
 assert.equal(first.action,'南口を出て南へ')
 assert.equal(first.m,65)
 assert.equal(next.action,'国道19号方面へ直進')
 assert.equal(next.before,'新尾頭金山線で右折したら')
})

test('踏査済みの改札と出口・進行方向にだけ地下通路の写真を使う',()=>{
 const south={gate:'南改札口'}
 const route=indoorExitRoute('金山','M',south,'4',false)
 assert.deepEqual(route.steps.map(x=>x.heading),[110,135])
 assert.deepEqual(indoorExitRoute('金山','E',south,'4',false),route)
 assert.equal(indoorExitRoute('金山','M',south,'4',true),undefined)
 assert.equal(indoorExitRoute('金山','M',south,'3',false),undefined)
 assert.equal(indoorExitRoute('金山','M',{gate:'中改札口'},'4',false),undefined)
 const sakae={gate:'西改札口',start:'栄西',path:[{id:'錦大津'}]}
 assert.equal(indoorExitRoute('栄','H',sakae,undefined,false).afterGate,true)
 assert.equal(indoorExitRoute('栄','M',sakae,undefined,false),undefined)
 assert.equal(indoorExitRoute('栄','H',{...sakae,path:[{id:'別の通路'}]},undefined,false),undefined)
})

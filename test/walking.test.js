import {turnProjection} from '../js/street-arrow.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {walkingSections,walkingPhoto,walkingPhotos} from '../js/walking.js'
import {indoorExitRoute} from '../js/underground.js'
import {walkingDiagram} from '../js/diagram.js'

const point=(lat,lon=136.9)=>({lat,lon})
const step=(start,end,maneuver,m,text='')=>({start,end,maneuver,m,text})
const outline=path=>[...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([,x,y])=>({x:+x,y:+y}))
const width=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

function checkArrow({line,head,tip}){
 const edge=outline(line),[left,apex,right]=outline(head)
 assert.match(line,/ Z$/)
 assert.equal(edge.length,10)
 assert(edge.every(p=>p.x>0&&p.x<246&&p.y>72&&p.y<200))
 const neck=width(edge[4],edge[5])
 assert(width(edge[0],edge[9])>neck&&width(left,right)>neck)
 assert(width(apex,tip)<.08)
 // カーブの制御点を含めて輪郭が折り返し、反対側の辺を突き抜けていないか。
 const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
 for(let i=0;i<edge.length;i++)for(let j=i+2;j<edge.length;j++){
  const a=edge[i],b=edge[i+1],c=edge[j],d=edge[(j+1)%edge.length]
  assert(side(a,b,c)*side(a,b,d)>=0||side(c,d,a)*side(c,d,b)>=0)
 }
}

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

test('S8出口の直後は地上から左折前、続いて入江町通へ右折する手前を選ぶ',()=>{
 const a=point(35.1687204,136.905942),b=point(35.1687098,136.9057884),c=point(35.1676758,136.9058796)
 const departure=step(a,b,'DEPART',17),turn=step(b,c,'TURN_LEFT',119)
 const used=new Set()
 const first=walkingPhoto(departure,used),second=walkingPhoto(turn,used,departure)
 assert.equal(first.heading,270)
 assert.equal(second.heading,228)
 assert.equal(second.turn,'TURN_LEFT')
 assert.notEqual(first.pano,second.pano)
 assert.equal(walkingPhoto(departure,used),undefined)
 assert.equal(walkingPhoto({...turn,end:a},new Set(),departure)?.pano,undefined)
 assert.equal(walkingPhoto(turn,new Set(),step(point(b.lat-.001,b.lon),b,'DEPART',100))?.pano,undefined)
 assert.equal(walkingPhoto(turn,new Set()),undefined)
 const final=step(c,point(35.167635,136.90554),'TURN_RIGHT',30)
 const third=walkingPhoto(final,used,turn)
 assert.equal(third.turn,'TURN_RIGHT')
 assert.equal(third.heading,204)
 assert(second.arrow.tip.x<second.arrow.bend.x)
 assert(third.arrow.tip.x>third.arrow.bend.x)
 assert.equal(used.size,3)
})

test('金山南口は確認済みの道順のみをまとめ、右折の指示と道の名前を残す',()=>{
 const a=point(35.1),b=point(35.0998),c=point(35.0996),d=point(35.0994),e=point(35.0994,136.898)
 const route=[step(a,b,'DEPART',20,'南へ'),step(b,c,'TURN_SLIGHT_RIGHT',25,'金山町第7号線へ'),
  step(c,d,'TURN_RIGHT',20,'金山町第7号線に入る'),step(d,e,'TURN_RIGHT',170,'新尾頭金山線に入る')]
 assert.equal(walkingSections(route).length,4)
 const [first,next]=walkingSections(route,{walkHint:'kanayamaSouth'})
 assert.equal(first.action,'南口を出て南へ')
 assert.equal(first.m,65)
 assert.equal(next.action,'ここを右折')
 assert.equal(next.maneuver,'TURN_RIGHT')
 assert.match(next.text,/新尾頭金山線.*国道19号/)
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

test('金山から中部菱成は、歩道の3mの折れを分けて手前から見える横断歩道の角に合わせる',()=>{
 const a=point(35.1425173,136.9009433),b=point(35.1423,136.90093),c=point(35.1421,136.90098)
 const d=point(35.1419952,136.9009412),e=point(35.14256,136.89934),f=point(35.14250,136.89829)
 const g=point(35.14162,136.89826),h=point(35.14167,136.89761)
 const bend=point(35.1425821,136.8982956)
 const route=[step(a,b,'DEPART',29),step(b,c,'TURN_SLIGHT_RIGHT',32,'金山町第7号線へ'),
  step(c,d,'TURN_RIGHT',16,'金山町第7号線に入る'),step(d,e,'TURN_RIGHT',169,'新尾頭金山線に入る'),
  {...step(e,f,'NAME_CHANGE',91,'県道115号を進む'),path:[e,point(35.14256,136.89881),point(35.142589,136.898497),bend,f]},
  step(f,f,'',3),{...step(f,g,'TURN_RIGHT',98,'右折して正木町第20号線に入る'),path:[f,point(f.lat,g.lon),g]},
  step(g,h,'TURN_RIGHT',61,'右折して金山線支線第1号に入る\n目的地は前方左側です')]
 const used=new Set()
 const sections=walkingSections(route,{walkHint:'kanayamaSouth'})
 const photos=sections.map((s,i)=>walkingPhoto(s,used,sections[i-1]))
 assert.equal(photos.length,5)
 assert(photos.every(Boolean))
 assert.deepEqual(photos.map(v=>v.turn),[undefined,'TURN_RIGHT',undefined,'TURN_LEFT','TURN_RIGHT'])
 assert.deepEqual(sections.map(s=>s.maneuver),['DEPART','TURN_RIGHT','NAME_CHANGE','TURN_LEFT','TURN_RIGHT'])
 assert.equal(route[6].maneuver,'TURN_RIGHT')
 const left=photos[3].arrow,right=photos[4].arrow
 checkArrow(left)
 checkArrow(right)
 assert(left.tip.x<left.bend.x&&left.tip.y<left.bend.y)
 assert(right.tip.x>right.bend.x&&right.tip.y<right.bend.y)
 // 角の手前の写真。横断歩道から、ビルと右の柵の間の道路に先端を置く。
 assert(right.bend.x<100&&right.tip.x>=192&&right.tip.x<=224)
 assert(right.tip.y>=96&&right.tip.y<=116)
 assert.equal(sections[3].start,bend)
 assert.equal(sections[2].end,bend)
 assert.equal(sections[3].path[0],bend)
 assert.equal(sections[3].text,'左折して正木町第20号線に入る')
 assert.equal(sections.reduce((sum,s)=>sum+s.m,0),route.reduce((sum,s)=>sum+s.m,0))
 assert(new Set(photos.filter(v=>v.pano).map(v=>v.pano)).size===4)
 assert(photos[3].heading>180&&photos[3].heading<270)
 assert(photos[4].heading>180&&photos[4].heading<270)
 assert.equal(walkingSections(route.map(s=>({...s,path:undefined}))).at(-2).maneuver,'TURN_RIGHT')
})

test('登録外の道でも曲線に沿って向きを決め、同じ写真の検索範囲や階段・地下への誤誘導を避ける',()=>{
 const a=point(35.2),b=point(35.1996),c=point(35.1996,136.902)
 const used=new Set(),road={...step(a,c,'DEPART',225),path:[a,b,c]}
 const first=walkingPhoto(road,used)
 assert.equal(first.heading,180)
 assert.equal(first.location.lon,a.lon)
 assert.equal(walkingPhoto(road,used),undefined)
 for(const word of ['地下通路','歩道橋','階段','改札口','エレベーター']){
  assert.equal(walkingPhoto({...road,text:word+'を進む'},new Set()),undefined)
 }
 assert.equal(walkingPhoto(step(a,a,'DEPART',0),new Set()),undefined)
 assert.equal(walkingPhoto(step(a,null,'DEPART',23),new Set()),undefined)
 const second=walkingPhoto(step(b,c,'TURN_LEFT',180,'左折して桜通に入る'),new Set(),step(a,b,'DEPART',45))
 assert.equal(second.heading,160)
 assert.equal(second.turn,'TURN_LEFT')
 assert(second.location.lat>b.lat&&second.location.lat<a.lat)
 assert.equal(second.location.lon,b.lon)
})

test('短い区間では直前の道から分岐を見せ、統合した区間の前半の写真を繰り返さない',()=>{
 const a=point(35.2),b=point(35.201),c=point(35.202),d=point(35.202,136.9001)
 const [first,corner]=walkingSections([step(a,b,'DEPART',111),
  {...step(b,c,'STRAIGHT',111),path:[b,c]},step(c,d,'TURN_RIGHT',9,'右折')])
 const used=new Set()
 const start=walkingPhoto(first,used),view=walkingPhoto(corner,used,first)
 assert(start.location.lat<b.lat&&view.location.lat>b.lat&&view.location.lat<c.lat)
 assert.equal(view.heading,15)
 assert.equal(view.turn,'TURN_RIGHT')
 assert.match(view.caption,/曲がる手前/)
 const after=walkingPhoto(step(c,point(35.202,136.901),'TURN_RIGHT',90,'右折する'),new Set(),first)
 // 同じ撮影地点でも短い区間では次の角までに視野と矢印を合わせる。
 assert.deepEqual(after.location,view.location)
 assert.equal(after.heading,20)
 assert(after.arrow.bend.x<view.arrow.bend.x)
 assert(after.arrow.tip.x-after.arrow.bend.x>view.arrow.tip.x-view.arrow.bend.x)
})

test('各種の分岐で曲がった後の道路を使わず、案内直前の折れ線と接続を調べる',()=>{
 const a=point(35.2,136.899),b=point(35.2),c=point(35.201),d=point(35.201,136.901)
 const prev={...step(a,c,'DEPART',200),path:[a,b,c]}
 for(const maneuver of ['TURN_SHARP_RIGHT','TURN_SLIGHT_RIGHT','TURN_RIGHT','UTURN_RIGHT','FORK_RIGHT','KEEP_RIGHT','RAMP_RIGHT']){
  const turn=step(c,d,maneuver,90)
  const view=walkingPhoto(turn,new Set(),prev)
  assert.equal(view.turn,maneuver)
  assert(view.location.lat<c.lat&&view.location.lat>b.lat)
  assert.equal(view.location.lon,c.lon)
  assert(view.heading>0&&view.heading<=20)
  assert.equal(walkingPhoto(turn,new Set(),{...prev,text:'地下道を通る'}),undefined)
  assert.equal(walkingPhoto(turn,new Set(),{...prev,end:a}),undefined)
  assert.equal(walkingPhoto(turn,new Set(),step(c,c,'DEPART',2)),undefined)
 }
})

test('短い間隔で別方向へ曲がるときは、どの写真もそれぞれの手前から表示する',()=>{
 const a=point(35.20),b=point(35.201),c=point(35.201,136.90011),d=point(35.202,136.90011)
 const route=[step(a,b,'DEPART',110),step(b,c,'TURN_RIGHT',10,'右折する'),step(c,d,'TURN_LEFT',110,'左折する')]
 const [start,first,second]=walkingPhotos(route)
 assert(start.location.lat<first.location.lat)
 assert(first.location.lat<b.lat)
 assert.equal(first.turn,'TURN_RIGHT')
 assert.equal(second.turn,'TURN_LEFT')
 assert.equal(second.location.lat,b.lat)
 assert(second.location.lon>b.lon&&second.location.lon<c.lon)
})

test('登録外の角でも撮影点・画角内の向き・曲がった先の経路で矢印の位置と傾きが変わる',()=>{
 const a=point(35.31),b=point(35.311),c=point(35.311,136.901)
 const view=walkingPhoto(step(b,c,'TURN_RIGHT',90),new Set(),step(a,b,'DEPART',110))
 const original=view.arrow
 assert(original.tail.y>original.bend.y&&original.tip.x>original.bend.x)
 const rotated=turnProjection({...view,heading:28},[a,b],[b,c])
 const close=turnProjection({...view,location:point(35.31091)},[a,b],[b,c])
 const tilted=turnProjection({...view,pitch:-11},[a,b],[b,c])
 const curved=turnProjection(view,[a,b],[b,point(35.31108,136.90011),c])
 const angle=({bend,tip})=>Math.atan2(tip.y-bend.y,tip.x-bend.x)
 assert(rotated.bend.x<original.bend.x)
 assert(close.bend.y>original.bend.y)
 assert(tilted.bend.y<original.bend.y)
 assert(Math.abs(angle(curved)-angle(original))>.04)
 assert.notEqual(curved.head,original.head)
 const reversed=turnProjection({...view,turn:'TURN_LEFT'},[a,b],[b,c])
 assert.equal(reversed,undefined)
 assert.equal(turnProjection({...view,heading:200},[a,b],[b,c]),undefined)
 assert.equal(turnProjection(view,[a,b],[b,point(35.312)]),undefined)
 assert.equal(turnProjection(view,[a,b],[b,b]),undefined)
 assert.equal(turnProjection({...view,heading:NaN},[a,b],[b,c]),undefined)
})

test('全方位の左折・右折で写真内に収まり、進んできた側から曲がる先を指す',()=>{
 const b=point(35.3)
 const at=(deg,m)=>point(b.lat+Math.cos(deg*Math.PI/180)*m/111195,b.lon+Math.sin(deg*Math.PI/180)*m/91000)
 for(let d=0;d<360;d+=5)for(const sign of [-1,1])for(const delta of [45,70,90,115]){
  const a=at(d+180,45),c=at(d+delta*sign,65)
  const turn=(delta<50?'TURN_SLIGHT_':'TURN_')+(sign<0?'LEFT':'RIGHT')
  const {arrow}=walkingPhoto(step(b,c,turn,65),new Set(),step(a,b,'DEPART',45))
  assert(arrow,turn+' '+d+' '+delta)
  checkArrow(arrow)
  const {tail,bend,tip}=arrow
  assert((tip.x-bend.x)*sign>0&&tail.y>bend.y)
  for(const q of [tail,bend,tip])assert(q.x>12&&q.x<235&&q.y>80&&q.y<181)
 }
})

test('斜めから見た鋭角の右折でも路面に沿って曲げ、内側の輪郭を交差させない',()=>{
 const b=point(35.3)
 const at=(deg,m)=>point(b.lat+Math.cos(deg*Math.PI/180)*m/111195,b.lon+Math.sin(deg*Math.PI/180)*m/91000)
 const camera=at(155,8)
 const arrow=turnProjection({camera,pitch:-18,heading:0,turn:'TURN_SHARP_RIGHT'},[at(180,50),b],[b,at(150,45)])
 assert(arrow)
 checkArrow(arrow)
})

test('白川公園から科学館の近接した2つの分岐は撮影地点の間隔を使い、どちらの写真も残す',()=>{
 const a=point(35.1644758,136.8991053),b=point(35.1645295,136.9001859)
 const c=point(35.1646181,136.9001649),d=point(35.165284,136.9001366)
 const [,left,right]=walkingPhotos([step(a,b,'DEPART',99),step(b,c,'TURN_LEFT',10),step(c,d,'TURN_SLIGHT_RIGHT',74)])
 assert(left.camera&&left.arrow.tip.x<left.arrow.bend.x)
 assert(right.location&&right.radius>=4)
 assert(right.location.lat>b.lat&&right.location.lat<c.lat)
})

test('撮影方位を再現できない園路は投稿写真を残し、草地を指す矢印は重ねない',()=>{
 const a=point(35.163057,136.898608),b=point(35.163285,136.898831),c=point(35.164476,136.899105)
 const view=walkingPhoto(step(b,c,'TURN_LEFT',140),new Set(),step(a,b,'DEPART',32))
 assert(view.location&&view.caption.includes('園内'))
 assert.equal(view.arrow,undefined)
})

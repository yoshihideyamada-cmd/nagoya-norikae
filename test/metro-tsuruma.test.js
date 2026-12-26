import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {metroTsuruma} from '../js/metro-tsuruma.js'

const {platforms,indoor}=JSON.parse(readFileSync(new URL('../data/station-guide.json',import.meta.url)))
const get=(code,number,gate='改札口',ev=false)=>metroTsuruma({to:{code}},{way:{gate},number},ev)

test('鶴舞線 T02〜T19 各改札の番号付き出口で改札と階段を結び、別改札やEVへ流用しない',()=>{
 let count=0
 for(let i=2;i<=19;i++){
  const code='T'+String(i).padStart(2,'0')
  for(const {name,exits} of platforms[code].gates)for(const n of exits){
   if(!/^\d+$/.test(n))continue
   const p=get(code,n,name)
   const key=[code,name,n].join(' ')
   assert.ok(p,key)
   assert.equal(p.start,name,key)
   assert.equal(p.floor,indoor[code].gates[name],key)
   assert.ok(p.end.startsWith(n+'番出口'),key)
   assert.deepEqual(p.marks[0],[...p.points[0],'gate'],key)
   assert.ok(p.marks.some(([x,y,type])=>type==='stairs'&&x===p.points.at(-1)[0]&&y===p.points.at(-1)[1]),key)
   for(const [x,y,w,h] of p.areas)assert.ok(x>=0&&y>=0&&x+w<=340&&y+h<=p.h,key)
   for(const [x,y,label,size=13] of p.labels){
    const half=size*label.length/2
    for(const [a,b] of p.marks)assert.ok(Math.abs(x-a)>=half+13||Math.abs(y-b)>=size/2+13,key+' '+label)
    for(let j=1;j<p.points.length;j++){
     const [a,b]=p.points[j-1],[c,d]=p.points[j]
     for(let k=0;k<=100;k++){
      assert.ok(Math.abs(a+(c-a)*k/100-x)>=half+6||Math.abs(b+(d-b)*k/100-y)>=size/2+6,key+' '+label)
     }
    }
   }
   assert.equal(get(code,n,name,true),undefined)
   assert.equal(get(code,n,'別改札'),undefined)
   count++
  }
 }
 assert.equal(count,77)
})

test('大須観音の階段での分岐、鶴舞の十字路、上前津の下り階段',()=>{
 const a=get('T08',3),b=get('T08',4)
 assert.deepEqual(a.points,b.points)
 assert.match(a.title,/踊り場で左/)
 assert.match(b.title,/踊り場で右/)
 assert.ok(get('T10',1).points.at(-1)[1]<get('T10',6).points.at(-1)[1])
 assert.equal(get('T09',3,'南改札口').step,'down')
 assert.equal(get('T09',4,'南改札口').step,'down')
 assert.equal(get('T09',2,'南改札口').step,'up')
})

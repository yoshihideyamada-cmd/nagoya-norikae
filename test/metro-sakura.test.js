import test from 'node:test'
import assert from 'node:assert/strict'
import guide from '../data/station-guide.json' with { type:'json' }
import {metroSakura} from '../js/metro-sakura.js'

test('桜通線の各出口は該当階の改札を出発し、選択した階段まで通路上をつなぐ',()=>{
 let count=0
 const stations=new Set()
 for(const code of Object.keys(guide.indoor).filter(k=>k.startsWith('S'))){
  const ride={to:{code}}
  for(const g of guide.platforms[code].gates)for(const number of g.exits){
   const info={way:{gate:g.name},number}
   const p=metroSakura(ride,info)
   if(!p)continue
   stations.add(code)
   count++
   assert.equal(p.start,g.name)
   assert.equal(p.end,number+'番出口')
   assert.equal(p.floor,guide.indoor[code].gates[g.name])
   assert.deepEqual([...p.points[0],'gate'],p.marks[0])
   const [x,y]=p.points.at(-1)
   assert.ok(p.marks.some(([a,b,k])=>a===x&&b===y&&k==='stairs'))
   assert.ok(p.labels.some(([a,b,name])=>name===p.end&&Math.hypot(a-x,b-y)<85))
   for(let i=1;i<p.points.length;i++){
    const [sx,sy]=p.points[i-1], [tx,ty]=p.points[i]
    for(let j=0;j<=100;j++){
     const x=sx+(tx-sx)*j/100, y=sy+(ty-sy)*j/100
     assert.ok(p.areas.some(([a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h),code+' '+number)
    }
   }
   assert.equal(metroSakura(ride,info,true),undefined)
   assert.equal(metroSakura(ride,{number,way:{gate:'別の改札口'}}),undefined)
  }
 }
 assert.ok(stations.size>=17)
 assert.ok(count>=73)
})

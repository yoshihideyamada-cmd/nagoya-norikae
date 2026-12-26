import test from 'node:test'
import assert from 'node:assert/strict'
import {metroEast} from '../js/metro-east.js'
import data from '../data/station-guide.json' with {type:'json'}

const codes='H01 H02 H03 H04 H05 H06 H07 H11 H12 H13 H14 H15 H16 H18 H19'.split(' ')
test('東山線の改札外通路図は収録した改札と出口に一致し、線や記号にラベルが重ならない',()=>{
 let count=0
 for(const code of codes){
  for(const {name:gate,exits} of data.platforms[code].gates){
   for(const number of exits){
    const ride={to:{code}},info={way:{gate},number}
    const p=metroEast(ride,info),id=[code,gate,number].join(' ')
    assert.ok(p,id)
    assert.equal(p.floor,data.indoor[code].gates[gate],id)
    assert.equal(p.start,gate,id)
    assert.equal(p.end,number+'番出口',id)
    assert.equal(metroEast(ride,info,true),undefined,id)
    assert.ok(p.points.length>=2,id)
    for(const [a,b] of p.points){
     assert.ok(a>=15&&a<=325&&b>=15&&b<=p.h-15,id)
    }
    for(const [x,y,text] of p.labels){
     const w=text.length*6,msg=id+' '+text
     assert.ok(x-w>=3&&x+w<=337&&y>=9&&y<=p.h-9,msg)
     for(const [a,b] of p.marks)assert.ok(Math.abs(x-a)>=w+12||Math.abs(y-b)>=19,msg)
     for(let j=1;j<p.points.length;j++){
      const [a,b]=p.points[j-1],[u,v]=p.points[j]
      for(let k=0;k<=40;k++){
       assert.ok(Math.abs(a+(u-a)*k/40-x)>=w+5||Math.abs(b+(v-b)*k/40-y)>=12,msg)
      }
     }
    }
    count++
   }
  }
 }
 assert.equal(count,74)
})
test('改札が違う場合や出口番号が未確定の場合に通路図を流用しない',()=>{
 const ride={to:{code:'H16'}}
 assert.equal(metroEast(ride,{way:{gate:'東改札口'},number:'4'}),undefined)
 assert.equal(metroEast(ride,{way:{gate:'西改札口'}}),undefined)
 assert.equal(metroEast(ride,{number:'4'}),undefined)
})

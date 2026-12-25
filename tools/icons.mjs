import {crc32,deflateSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
function word(x){const b=Buffer.alloc(4);b.writeUInt32BE(x);return b}
function chunk(type,data){
 const bytes=Buffer.concat([Buffer.from(type),data])
 return Buffer.concat([word(data.length),bytes,word(crc32(bytes))])
}
for(const n of [180,192,512]){
 const pixels=Buffer.alloc(n*(n*3+1))
 let pos=0
 for(let row=0;row<n;row++){
  pos++
  for(let col=0;col<n;col++){
   const x=Math.abs((col+.5)*64/n-32),y=Math.abs((row+.5)*64/n-32),r=Math.hypot(x,y)
   const color=r<10.5?0xffffff:r<15.5?0x102539:x<4.5&&y<27?0x0098d8:y<4.5&&x<27?0xf2b700:0x102539
   pixels.writeUIntBE(color,pos,3);pos+=3
  }
 }
 writeFileSync('icons/sign-'+n+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([word(n),word(n),Buffer.from([8,2,0,0,0])])),
  chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]))
}
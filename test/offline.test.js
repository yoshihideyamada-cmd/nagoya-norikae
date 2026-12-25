import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import fs from 'node:fs'

test('サブディレクトリへの設置・旧版削除・オフライン時の画面とデータ',async()=>{
 const scope='https://example.invalid/nagoya-norikae/',events={},stored=new Map()
 const key=r=>new URL(r.url||r,scope).href
 const cache={
  async addAll(reqs){
   for(const r of reqs){
    assert(r.url.startsWith(scope))
    stored.set(r.url,fs.readFileSync('./'+(r.url.slice(scope.length)||'index.html'),'utf8'))
   }
  },
  async match(r){return stored.get(key(r))},
  async put(r,res){stored.set(key(r),await res.text())}
 }
 const deleted=[]
 const context={
  URL,Request,
  self:{location:{href:scope+'sw.js'},registration:{scope},skipWaiting(){},clients:{claim(){}},addEventListener(k,f){events[k]=f}},
  caches:{open:async()=>cache,keys:async()=>['nagoya-norikae-old','other'],delete:async k=>deleted.push(k)},
  fetch:async()=>{throw Error('オフライン')}
 }
 runInNewContext(fs.readFileSync('sw.js','utf8'),context)
 for(const name of ['install','activate'])await new Promise(resolve=>events[name]({waitUntil:resolve}))
 assert.deepEqual(deleted,['nagoya-norikae-old'])
 const get=(path,mode='cors')=>new Promise(resolve=>events.fetch({request:{method:'GET',url:scope+path,mode},respondWith:resolve}))
 assert.match(await get('about.html?test','navigate'),/HeartRails Express/)
 assert.match(await get('js/underground.js'),/passable/)
 assert(JSON.parse(await get('data/underground.json')).nodes.Phenix)
 assert.match(await get('?test','navigate'),/なごや乗りかえ/)
 assert(JSON.parse(await get('data/trips.json')).runs.length)
 assert.match(await get('js/worker.js'),/createRouter/)
 assert.match(await get('js/navigation.js'),/walkingUrl/)
 context.fetch=async()=>new Response('更新画面')
 assert.equal(await (await get('about.html','navigate')).text(),'更新画面')
 context.fetch=async()=>{throw Error()}
 assert.equal(await get('about.html','navigate'),'更新画面')
 assert.match(await get('','navigate'),/なごや乗りかえ/)
 context.fetch=async()=>new Response('更新画面')
 assert.equal(await (await get('','navigate')).text(),'更新画面')
 context.fetch=async()=>{throw Error()}
 assert.equal(await get('','navigate'),'更新画面')
})

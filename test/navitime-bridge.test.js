import test from 'node:test'
import assert from 'node:assert/strict'
import {scriptUpdate,bridgeVersion,readingRules} from '../js/navitime-bridge.js'

const current={nagoyaTabCleanup:'ready',nagoyaBridgeVersion:bridgeVersion}
function page(storage=new Map(),data={},canReload=true){
 const status={}
 const doc=Object.assign(new EventTarget(),{documentElement:{dataset:data},getElementById:()=>status})
 const calls=[]
 const win=Object.assign(new EventTarget(),{location:{reload:()=>calls.push('reload')},sessionStorage:{
  getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
 }})
 const bind=scriptUpdate({doc,win,save:()=>calls.push('saved'),canReload:()=>canReload})
 const link={}
 bind(link,true)
 const change=hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'))}
 return {link,doc,win,calls,status,change}
}
test('スクリプトの更新を開いた場合だけ戻った時に一度チェックし、成功は検出後にだけ知らせる',()=>{
 const session=new Map()
 const {link,calls,change}=page(session,{nagoyaTabCleanup:'ready'})
 assert.equal(link.href,'./js/navitime.user.js?v='+bridgeVersion)
 assert.equal(link.target,'_blank')
 assert.equal(link.rel,'noopener')
 change(true);change(false)
 assert.deepEqual(calls,[])
 link.onclick()
 change(false)
 assert.deepEqual(calls,['saved'])
 change(true);change(false);change(true);change(false)
 assert.deepEqual(calls,['saved','reload'])
 const again=page(session)
 assert(!again.status.textContent)
 Object.assign(again.doc.documentElement.dataset,current)
 again.win.dispatchEvent(new Event('nagoya-navitime-extension'))
 assert.match(again.status.textContent,/更新しました/)
 assert.equal(session.size,0)
 assert(!page(session,current).status.textContent)
})
test('更新を見送っても再読込ループしない。入力中の未保存データがあれば再読込しない',()=>{
 const session=new Map()
 for(const safe of [false,true]){
  const {change,link,calls}=page(session,{},safe)
  link.onclick()
  change(true);change(false)
  assert.deepEqual(calls,safe?['saved','reload']:['saved'])
  const p=page(session)
  p.change(true);p.change(false)
  assert(!p.status.textContent)
  assert.deepEqual(p.calls,[])
 }
 assert.equal(JSON.parse(readingRules).v,1)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setupIntro,bridgeVersion} from '../js/navitime-bridge.js'

const base='https://example.org/nagoya/'
function storage(){
 const entries=new Map()
 return {getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v)}
}

function page({local=storage(),session=storage(),data={},referrer='',busy=false,ua='iPhone Safari'}={}){
 const dialog={open:false,showModal(){this.open=true},close(){this.open=false;this.onclose()}}
 const els={navitimeIntro:dialog,introSetup:{},introLater:{},introBrowser:{}}
 const doc={documentElement:{dataset:data},referrer,getElementById:id=>els[id],querySelector:()=>busy}
 const win=Object.assign(new EventTarget(),{
  location:{href:base},navigator:{userAgent:ua},localStorage:local,sessionStorage:session
 })
 setupIntro(doc,win)
 return {dialog,els,local,emit:name=>win.dispatchEvent(new Event(name))}
}

test('初回はNAVITIME連携を優先し、設定を後回しにもできる。どちらでも次の起動で再表示しない',()=>{
 const html=readFileSync('index.html','utf8')
 assert.match(html,/<a id="introSetup"[^>]*href="\.\/safari\.html"/)
 assert.match(html,/<a id="introSetup"[^>]*class="primary">NAVITIMEの連携を設定する/)
 assert.match(html,/<button id="introLater"[^>]*>あとで設定する/)
 assert.ok(html.indexOf('id="introSetup"')<html.indexOf('id="introLater"'))
 for(const id of ['introSetup','introLater']){
  const {dialog,els,local}=page()
  assert.ok(dialog.open)
  els[id].onclick()
  assert.equal(dialog.open,false)
  assert.equal(page({local}).dialog.open,false)
 }
})

test('既存の連携・設定手順からの復帰・他の操作中には割り込まない',()=>{
 for(const data of [{nagoyaBridgeVersion:bridgeVersion},{nagoyaNavitime:'ready'},{nagoyaTabCleanup:'ready'}]){
  const {dialog,local}=page({data})
  assert.equal(dialog.open,false)
  assert.equal(page({local}).dialog.open,false)
 }
 assert.equal(page({referrer:base+'safari.html#script'}).dialog.open,false)
 assert.equal(page({referrer:'https://example.net/safari.html'}).dialog.open,true)
 const {dialog,local}=page({busy:true})
 assert.equal(dialog.open,false)
 assert.equal(page({local}).dialog.open,true)
})

test('遅れて届いた拡張の通知や共有経路への遷移で案内を閉じる',()=>{
 for(const event of ['nagoya-navitime-extension','hashchange','pagehide']){
  const {dialog,emit}=page()
  assert.ok(dialog.open)
  emit(event)
  assert.equal(dialog.open,false)
 }
})

test('LINEの案内と、端末に保存できない場合の同じタブでの再表示防止',()=>{
 const local=null,session=storage()
 const {els,dialog}=page({ua:'iPhone Line/15.0.0',local,session})
 assert.ok(dialog.open)
 assert.match(els.introBrowser.textContent,/LINE.*Safari/)
 els.introLater.onclick()
 assert.equal(page({local,session}).dialog.open,false)
 assert.ok(page({local,session:null}).dialog.open)
})

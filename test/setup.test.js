import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {takeShare} from '../js/shortcut.js'

const base='https://yoshihideyamada-cmd.github.io/nagoya-norikae/'
function page(standalone=false,display=false,localStorage){
 const html=readFileSync('setup.html','utf8')
 const elements=Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(([,id])=>[id,{}]))
 elements.shortcutName.textContent=html.match(/id="shortcutName">([^<]+)/)[1]
 const checks=[{},{},{}],status={},input={focus(){},select(){this.selected=true}}
 for(const id of ['copyLink','copyName','copyText']){
  elements[id].parentElement={querySelector:s=>s==='input'?input:status}
 }
 const document={getElementById:id=>elements[id],querySelectorAll:()=>checks}
 const navigator={standalone,clipboard:{writeText:value=>navigator.copied=value}}
 const matchMedia=query=>({matches:display&&query==='(display-mode: standalone)'})
 vm.runInNewContext(readFileSync('js/setup.js','utf8'),{
  document,navigator,matchMedia,localStorage,URL,location:{href:base+'setup.html'}
 })
 return {elements,navigator,checks,status,input}
}

test('共有用の文をコピーし、改行や記号を含む日本語を受け取る',async t=>{
 const {elements,navigator,status,input}=page()
 await elements.copyText.onclick()
 assert.equal(navigator.copied,base+'#t=')
 assert.equal(elements.prefix.textContent,navigator.copied)
 assert.equal(status.textContent,'コピーしました')
 const text='金山→自由ヶ丘\n2番出口 &#'
 t.after(()=>{delete globalThis.location;delete globalThis.history})
 globalThis.location=new URL(navigator.copied+encodeURIComponent(text))
 globalThis.history={replaceState(){}}
 assert.equal(takeShare(),text)
 await elements.copyName.onclick()
 assert.equal(navigator.copied,'なごや乗りかえ')
 delete navigator.clipboard
 await elements.copyText.onclick()
 assert.equal(input.hidden,false)
 assert.equal(input.value,base+'#t=')
 assert(input.selected)
})

test('独立表示だけにSafariへの案内を出す',async()=>{
 assert.equal(page().elements.standalone.hidden,true)
 for(const {elements,navigator} of [page(true),page(false,true)]){
  assert.equal(elements.standalone.hidden,false)
  await elements.copyLink.onclick()
  assert.equal(navigator.copied,base+'setup.html')
 }
})

test('見本を共有できないときは本番へ案内し、取消時は何も出さない',async()=>{
 const {elements:{sample,shareResult},navigator}=page()
 await sample.onclick()
 assert.match(shareResult.textContent,/本番/)
 let sent
 navigator.share=async data=>{sent=data.text;throw new DOMException('','AbortError')}
 await sample.onclick()
 assert.equal(sent,'金山→名城線左回り→自由ヶ丘 2番出口')
 assert.equal(shareResult.textContent,'')
})

test('できたの保存と復元、保存できないときも操作できる',()=>{
 const storage={getItem(k){return this[k]??null},setItem(k,v){this[k]=v}}
 for(const store of [storage,undefined]){
  const {checks}=page(false,false,store)
  checks[1].checked=true
  checks[1].onchange()
 }
 assert.equal(storage['nagoya-setup'],'[false,true,false]')
 assert.equal(page(false,false,storage).checks[1].checked,true)
})


async function test(width,scale=100,dark=false){
const mall=await (await fetch('../data/underground.json')).json()
localStorage.setItem('nagoya-fav',JSON.stringify(['S8','S9'].map(name=>({place:{name,...mall.nodes['出口サカエチカ東西'+name]}}))))
localStorage.removeItem('nagoya-app-start')
const frame=document.createElement('iframe')
frame.width=width;frame.height=760
document.body.append(frame)
frame.src="../index.html"
await new Promise(r=>frame.onload=r)
const d=frame.contentDocument,$=id=>d.getElementById(id)
for(let i=0;i<60&&$('paste').disabled;i++)await new Promise(r=>setTimeout(r,50))
for(const rule of d.styleSheets[0].cssRules){
 if(rule.media?.mediaText.includes('prefers-color-scheme'))rule.media.mediaText=dark?'all':'not all'
}
d.documentElement.style.fontSize=scale+'%'
if($('paste').disabled)throw Error('読み込み失敗')
$('clear').click()
function report(){
 const small=[...d.querySelectorAll('button,input:not([type=checkbox]),.check,select,a,summary')].filter(x=>x.offsetWidth&&(x.offsetHeight<44||x.offsetWidth<44)).map(x=>x.outerHTML.slice(0,60))
 if(small.length||d.documentElement.scrollWidth>width||[...d.querySelectorAll('dialog[open],.shortcuts')].some(x=>x.scrollWidth>x.clientWidth))throw Error(width+'px: '+JSON.stringify(small))
 document.querySelector('#log').textContent+=JSON.stringify([width,d.documentElement.scrollWidth,small,$('status').textContent,$('result').innerText])+'\n'
}
report()
if(width===375){
 for(const text of ['金山→名城線左回り→自由ヶ丘','金山→名城線右回り→栄','栄→東山線→名古屋 6番出口','名古屋→東山線→伏見 8番出口','星ヶ丘→東山線→一社 2番出口','栄→名城線右回り→久屋大通 3A番出口']){
  $('source').value=text
  $('read').click()
  const map=d.querySelector('.gateDiagram')
  if(!map||!map.clientWidth||map.clientHeight>130||map.getBoundingClientRect().right>width)throw Error('改札の図 '+text)
  const detail=map.previousElementSibling
  if(scale===100&&detail.offsetHeight>2*parseFloat(frame.contentWindow.getComputedStyle(detail).lineHeight))
   throw Error('降車案内が3行以上 '+text+' '+detail.clientWidth+'px '+detail.offsetHeight+'px')
  report()
 }
 $('clear').click()
 for(const text of ['名古屋→東山線→栄→名城線右回り→大曽根','栄→東山線→名古屋→徒歩→名鉄バスセンター 4番のりば→名鉄バス 長島温泉行']){
  $('source').value=text
  $('read').click()
  if(!d.querySelector('.transfer')||!$('result').textContent.includes('駅の案内板も見てください'))throw Error('乗り換え案内 '+text)
  report()
 }
 for(const next of ['桜通線→太閤通','名鉄名古屋本線→名鉄岐阜']){
  $('source').value='栄→東山線→名古屋→'+next
  $('read').click()
  if(!d.querySelector('.transfer'))throw Error('乗り換え見出し')
  report()
 }
 $('source').value='名古屋 11:00 東山線 栄 11:05'
 $('read').click()
 for(const item of $('favorites').querySelectorAll('button')){
  item.click()
  const preview=d.querySelector('.mapPreview')
  if(!preview?.querySelector('.shopName')||!d.querySelector('.turn strong'))throw Error('目印 '+item.textContent)
  report()
  preview.click()
  if($('largeMap').querySelectorAll('.shopMark').length!==(item.textContent==='S8'?8:9))throw Error('拡大図 '+item.textContent)
  report()
  $('largeMap').querySelector('.close').click()
 }
 $('clear').click()
}
const home=$('home'),work=$('work')
if(Math.abs(home.offsetWidth-work.offsetWidth)>1||home.offsetHeight<64||home.offsetHeight!==work.offsetHeight)throw Error('登録ボタンの寸法')
work.click()
report()
$('placeInput').value='三越'
$('placeInput').dispatchEvent(new Event('input'))
report()
$('placeChoices').querySelector('button').click()
report()
const stops=$('placeChoices').firstChild
stops.firstChild.click()
stops.children[2].click()
stops.children[3].children[2].click()
report()
if(width===375&&scale===100){
 frame.height=330
 $('placeChoices').children[1].click()
 await new Promise(r=>setTimeout(r,100))
 const save=$('placeSave').getBoundingClientRect()
 if(save.bottom>330||save.top<0||!save.height)throw Error('保存が画面外')
 report()
 frame.height=760
}
$('placeSave').click()
work.click()
if($('placeTitle').textContent!=='どの駅で降りる？')throw Error('駅の選択')
report()
$('personalPlace').querySelector('.close').click()
report()
$('workMore').click()
report()
$('personalPlace').querySelector('.close').click()
$('goal').value='三越'
$('goal').dispatchEvent(new Event('input'))
$('suggestions').firstChild.click()
report()
$('from').value='名古屋'
$('from').dispatchEvent(new Event('input'))
$('departure').querySelector('button').click()
report()
if(width===375){
 if($('hint').offsetTop<$('navitime').offsetTop)throw Error('到着欄の説明の位置')
 $('navitime').addEventListener('click',e=>e.preventDefault(),{once:true})
 Object.defineProperty(frame.contentWindow.navigator,'clipboard',{value:{writeText:async()=>{}}})
 $('navitime').click()
 if($('openDeparture').hidden)throw Error('出発のコピー')
 report()
 const web='08:10 発 名古屋 名古屋市営東山線 １番ホーム ２番ホームに到着 08:15 着 栄'
 $('source').value=web+' '+web.replaceAll('08:','09:')
 $('read').click()
 if(!$('routePicker').open)throw Error('経路選択')
 report()
 $('routeList').lastChild.click()
 report()
 $('clear').click()
}
$('menu').click()
$('manual').open=true
report()
$('clear').click()
$('source').value='名古屋 08:05 東山線 栄 08:10 名城線右回り 大曽根'
$('read').click()
report()
$('source').value='名古屋 11:00 東山線 栄 11:05'
$('read').click()
$('goal').value='三越'
$('goal').dispatchEvent(new Event('input'))
$('suggestions').firstChild.click()
report()
$('clear').click()
$('goal').value='東海市役所'
$('goal').dispatchEvent(new Event('input'))
$('findGoal').click()
report()
$('source').value='金山 12:45 →名鉄常滑線→ 太田川 12:58'
$('read').click()
if($('result').hidden||!$('afterTrip').contains($('goal'))||$('afterTrip').getBoundingClientRect().top<$('result').getBoundingClientRect().bottom||!$('result').textContent.includes('太田川で降りる'))throw Error('未選択での案内')
report()
$('suggestions').firstChild.click()
if(!$('result').textContent.includes('改札口を出る'))throw Error('改札なし')
report()
if(width===375){
 await new Promise(resolve=>{
  frame.onload=resolve
  frame.src='../setup.html'
 })
 const setup=frame.contentDocument
 for(const rule of setup.styleSheets[0].cssRules){
  if(rule.media?.mediaText.includes('prefers-color-scheme'))rule.media.mediaText=dark?'all':'not all'
 }
 setup.documentElement.style.fontSize=scale+'%'
 setup.getElementById('standalone').hidden=false
 setup.querySelectorAll('details').forEach(item=>item.open=true)
 const targets=setup.querySelectorAll('button,a,summary,.check')
 if(setup.documentElement.scrollWidth>width||[...targets].some(x=>x.offsetHeight<44||x.offsetWidth<44))
  throw Error('共有ボタンの設定 '+scale+'%')
}
frame.remove()
}
const keys=['nagoya-app-start','nagoya-last','nagoya-recent','nagoya-fav']
const saved=keys.map(k=>localStorage.getItem(k))
try{
 await test(320)
 await test(375)
 await test(375,100,true)
 await test(375,200)
 await test(480)
 document.querySelector('#log').textContent+='OK'
}catch(e){document.querySelector('#log').textContent+=e.stack}
finally{
 keys.forEach((key,i)=>saved[i]===null?localStorage.removeItem(key):localStorage.setItem(key,saved[i]))
}


async function test(width){
const frame=document.createElement('iframe')
frame.width=width;frame.height=760
document.body.append(frame)
frame.src="../index.html"
await new Promise(r=>frame.onload=r)
const d=frame.contentDocument,$=id=>d.getElementById(id)
for(let i=0;i<60&&$('paste').disabled;i++)await new Promise(r=>setTimeout(r,50))
if($('paste').disabled)throw Error('読み込み失敗')
$('clear').click()
function report(){
 const small=[...d.querySelectorAll('button,input:not([type=checkbox]),.check,select,a,summary')].filter(x=>x.offsetWidth&&(x.offsetHeight<44||x.offsetWidth<44)).map(x=>x.outerHTML.slice(0,60))
 if(small.length||d.documentElement.scrollWidth>width)throw Error(width+'px: '+JSON.stringify(small))
 document.querySelector('#log').textContent+=JSON.stringify([width,d.documentElement.scrollWidth,small,$('status').textContent,$('result').innerText])+'\n'
}
report()
$('source').value='名古屋 08:05 東山線 栄 08:10 名城線右回り 大曽根'
$('read').click()
report()
$('source').value='名古屋 11:00 東山線 栄 11:05'
$('read').click()
$('goal').value='三越'
$('goal').dispatchEvent(new Event('input'))
$('suggestions').firstChild.click()
report()
frame.remove()
}
const saved=localStorage.getItem('nagoya-last')
try{
 await test(320)
 await test(375)
 document.querySelector('#log').textContent+='OK'
}catch(e){document.querySelector('#log').textContent+=e.stack}
finally{
 if(saved===null)localStorage.removeItem('nagoya-last')
 else localStorage.setItem('nagoya-last',saved)
}

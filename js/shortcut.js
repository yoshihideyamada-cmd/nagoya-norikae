export function takeShare(){
 const hash=location.hash
 if(!hash.startsWith('#t='))return
 history.replaceState(history.state,'',location.href.split('#')[0])
 // 日本語1文字は encodeURIComponent で最大9文字になる。
 if(hash.length<=3+20000*9){
  try{
   const text=decodeURIComponent(hash.slice(3))
   if(text.length<=20000&&text.trim())return text
  }catch{}
 }
 return ''
}

export function shortcutURL(url){
 if(typeof url!=='string'||!url.startsWith('https://www.icloud.com/shortcuts/'))return
 const link=new URL(url)
 if(link.pathname.startsWith('/shortcuts/'))return link.href
}

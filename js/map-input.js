// Google マップの共有文から、検索に使う施設名や住所だけを取り出す。
// 短縮リンク先はこのページから読み取れない。URL自体を検索APIへ渡さない。
const links=/https?:\/\/[^\s<>"「」『』]+/gi
const urlLike=/(?:[a-z][\w.+-]{0,32}:\s*[/\\]|(?:javascript|vbscript|data|file|blob|intent|geo|mailto|tel):|\/\/|(?:^|\s)(?:www\.|(?:[\w-]+\.)+(?:com|jp|net|org|gl|dev|io|app|co|test|example|invalid)(?=[/?:#\s]|$)))/i
const coordinates=/[+-]?\d{1,3}(?:\.\d+)?\s*[,，]\s*[+-]?\d{1,3}(?:\.\d+)?(?:\D|$)|[+-]?\d+\.\d+\s+[+-]?\d+\.\d+|[°º]\s*\d+['′]|^(?:loc|latlng|place_id):/i
const routeKeys=['origin','destination','waypoints','saddr','daddr','dirflg','travelmode','navigation']

function keyword(name){
 const text=name?.trim()||''
 const value=text.normalize('NFKC')
 // 二重エンコードされた引数・制御文字・地図中心や経路の座標を候補にしない。
 if(urlLike.test(value)||coordinates.test(value)||/[%][\da-f]{2}|[\x00-\x1f\x7f\ufffd<>\\]/i.test(value))return ''
 return text
}

function placeName(url){
 const maps=/^maps\.google\.(?:com|co\.jp)$/.test(url.hostname)
 if(!maps&&!/^(?:www\.)?google\.(?:com|co\.jp)$/.test(url.hostname))return ''
 if(routeKeys.some(k=>url.searchParams.has(k)))return ''
 const place=url.pathname.match(/^\/maps\/(?:place|search)\/([^/]+)/)
 if(place){
  try{return keyword(decodeURIComponent(place[1].replace(/\+/g,' ')))}catch{return ''}
 }
 if(!/^\/maps(?:\/search)?\/?$/.test(url.pathname)&&!(maps&&url.pathname==='/'))return ''
 return keyword(url.searchParams.get('query')||url.searchParams.get('q'))
}

export function mapInput(text){
 const raw=text.trim()
 const matches=raw.match(links)
 if(!matches)return {query:urlLike.test(raw.normalize('NFKC'))?'':raw}
 if(matches.length!==1)return {query:''}
 const address=matches[0].replace(/[。、】]+$/u,'')
 if(!/^https:\/\//i.test(address)||/[\\\x00-\x1f]/.test(address))return {query:''}
 let url
 try{url=new URL(address)}catch{return {query:''}}
 if(url.username||url.password||url.port)return {query:''}
 const short=url.hostname==='maps.app.goo.gl'&&/^\/[\w-]+\/?$/.test(url.pathname)||
  url.hostname==='goo.gl'&&/^\/maps\/[\w-]+\/?$/.test(url.pathname)
 const place=short?'':placeName(url)
 if(!short&&!place)return {query:''}
 const title=raw.replace(matches[0],'').trim().split(/[\r\n]/)[0]
  .replace(/[\s・·|｜\-–—]*Google\s*(?:Maps|マップ)(?:で(?:見る|開く))?$/i,'')
  .replace(/^[「『【\s]+|[」』】:：\s]+$/g,'')
 const query=keyword(title)||place
 return query?{query}:{query:'',link:url.origin+url.pathname}
}

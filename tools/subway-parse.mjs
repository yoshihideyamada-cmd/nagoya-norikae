import fs from 'fs';import{unzip,xlsx}from'./xlsx.mjs';
const col=a=>[...a].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
export function all(){const out=[];
const latest=new Map()
for(const file of fs.readdirSync('data-src').sort())if(/subway-timetable-.*zip$/.test(file))latest.set(file.split('timetable-')[1].split('line')[0],file)
for(const d of latest.values()){const z=unzip(fs.readFileSync(`data-src/${d}`));
 for(const f of Object.keys(z).filter(k=>k.endsWith('.xlsx')))for(const sh of xlsx(z[f])){
  const g={};for(const[k,c]of Object.entries(sh.cells)){const[,a,n]=/([A-Z]+)(\d+)/.exec(k);(g[+n]??={})[col(a)]=c.v.trim()}
  const title=g[1]?.[12]||JSON.stringify(g[1]);const legend=Object.values(g).flatMap(r=>Object.values(r)).filter(v=>/…/.test(v)).join(' ');
  const T={wd:[],hd:[]};const hr={wd:null,hd:null};const odd=[];
  for(const n of Object.keys(g).map(Number).sort((a,b)=>a-b)){if(n<4)continue;if(/備考/.test(g[n][2]||''))break;
   for(const[key,b,e]of[['wd',2,49],['hd',50,200]]){if(/^\d+$/.test(g[n][b]||''))hr[key]=+g[n][b];
    for(const cs of Object.keys(g[n]).map(Number).sort((a,b)=>a-b)){if(cs<=b||cs>=e)continue;const v=g[n][cs];if(/^\d+$/.test(v)){const h=hr[key]<4?hr[key]+24:hr[key];const nt=g[n][cs-1];T[key].push([h*60+ +v,nt&&!/^\d+$/.test(nt)?nt:''])}else if(!/^\d+$/.test(g[n][cs+1]||''))odd.push(n+':'+cs+v)}}}
  out.push({line:d.split('timetable-')[1],f:f.split('/').pop(),sheet:sh.name,head:g[1]?.[2],title,legend,T,odd})}}
return out}

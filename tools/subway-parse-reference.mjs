import fs from 'fs';import{unzip,xlsx}from'./xlsx.mjs';
const col=a=>[...a].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
export function all(){const out=[];
for(const d of fs.readdirSync('dl').filter(d=>/subway/.test(d))){const z=unzip(fs.readFileSync(`dl/${d}/${d}.zip`));
 for(const f of Object.keys(z).filter(k=>k.endsWith('.xlsx')))for(const sh of xlsx(z[f])){
  const g={};for(const[k,c]of Object.entries(sh.cells)){const[,a,n]=/([A-Z]+)(\d+)/.exec(k);(g[+n]??={})[col(a)]=c.v.trim()}
  const title=g[1]?.[12]||JSON.stringify(g[1]);const legend=Object.values(g).flatMap(r=>Object.values(r)).filter(v=>/…/.test(v)).join(' ');
  const T={wd:[],hd:[]};const hr={wd:null,hd:null};const odd=[];
  for(const n of Object.keys(g).map(Number).sort((a,b)=>a-b)){if(n<4)continue;if(/備考/.test(g[n][2]||''))break;
   for(const[key,b,e]of[['wd',2,49],['hd',50,200]]){if(/^\d+$/.test(g[n][b]||''))hr[key]=+g[n][b];
    for(const cs of Object.keys(g[n]).map(Number).sort((a,b)=>a-b)){if(cs<=b||cs>=e)continue;const v=g[n][cs];if(/^\d+$/.test(v)){const h=hr[key]<4?hr[key]+24:hr[key];const nt=g[n][cs-1];T[key].push([h*60+ +v,nt&&!/^\d+$/.test(nt)?nt:''])}else if(!/^\d+$/.test(g[n][cs+1]||''))odd.push(n+':'+cs+v)}}}
  out.push({line:d.split('timetable-')[1],f:f.split('/').pop(),sheet:sh.name,head:g[1]?.[2],title,legend,T,odd})}}
return out}
if(process.argv[1].endsWith('parse.mjs'))for(const r of all()){const mono=['wd','hd'].every(k=>r.T[k].every((x,i,a)=>!i||x[0]>=a[i-1][0]));console.log(r.line.slice(0,8),r.f.replace(/.*土休日/,'').replace('.xlsx',''),r.sheet,'|',r.title.replace(/\s+/g,' '),'|',r.T.wd.length,r.T.hd.length,mono?'':'NONMONO',r.odd.join(','),'|',r.legend.replace(/\s+/g,' '),'|',[...new Set([...r.T.wd,...r.T.hd].map(x=>x[1]))].join(','))}

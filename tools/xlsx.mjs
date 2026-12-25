import fs from 'fs';import zlib from 'zlib';
export function unzip(buf){let e=buf.length-22;while(buf.readUInt32LE(e)!==0x06054b50)e--;let n=buf.readUInt16LE(e+10),p=buf.readUInt32LE(e+16);const o=Object.create(null);let remaining=192*1024*1024;
 for(let i=0;i<n;i++){const m=buf.readUInt16LE(p+10),cs=buf.readUInt32LE(p+20),nl=buf.readUInt16LE(p+28),xl=buf.readUInt16LE(p+30),cl=buf.readUInt16LE(p+32),lo=buf.readUInt32LE(p+42);const raw=buf.subarray(p+46,p+46+nl);let name;name=(buf.readUInt16LE(p+8)&0x800)?raw.toString('utf8'):new TextDecoder('shift_jis').decode(raw);
 const s=lo+30+buf.readUInt16LE(lo+26)+buf.readUInt16LE(lo+28);const d=buf.subarray(s,s+cs);if(Object.hasOwn(o,name)||![0,8].includes(m)||cs!==d.length||remaining<1)throw Error('ZIP形式不正');o[name]=m?zlib.inflateRawSync(d,{maxOutputLength:remaining}):d;remaining-=o[name].length;if(remaining<0)throw Error('ZIP過大');p+=46+nl+xl+cl}return o}
const un=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(d)).replace(/&amp;/g,'&');
const txt=x=>[...x.replace(/<rPh[\s\S]*?<\/rPh>/g,'').matchAll(/<t(?: [^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>un(m[1])).join('');
export function xlsx(buf){const z=unzip(buf);const ss=z['xl/sharedStrings.xml']?[...z['xl/sharedStrings.xml'].toString().matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>txt(m[1])):[];
 const rel=Object.fromEntries([...z['xl/_rels/workbook.xml.rels'].toString().matchAll(/<Relationship [^>]*>/g)].map(m=>[/ Id="([^"]+)/.exec(m[0])[1],/Target="([^"]+)/.exec(m[0])[1]]));
 return [...z['xl/workbook.xml'].toString().matchAll(/<sheet [^>]*>/g)].map(m=>{const name=un(/name="([^"]+)/.exec(m[0])[1]);const t=rel[/r:id="([^"]+)/.exec(m[0])[1]];const x=z[t.startsWith('/')?t.slice(1):'xl/'+t].toString();const cells={};
 for(const c of x.matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){if(!c[3])continue;const v=/<v>([\s\S]*?)<\/v>/.exec(c[3]);let val=/t="s"/.test(c[2])?ss[+v[1]]:/inlineStr/.test(c[2])?txt(c[3]):v?un(v[1]):'';if(val!=='')cells[c[1]]={v:val,s:/s="(\d+)"/.exec(c[2])?.[1]}}
 return{name,cells,state:/state="([^"]+)/.exec(m[0])?.[1]}})}
export const dump=(sh)=>{const rows={};for(const[k,c]of Object.entries(sh.cells)){const[,a,n]=/([A-Z]+)(\d+)/.exec(k);(rows[n]??=[]).push(a+':'+c.v.replace(/\s+/g,'_'))}for(const n in rows)console.log(n,rows[n].join(' '))};

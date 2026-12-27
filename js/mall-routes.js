import {moriPlan} from './mori-plan.js'
import {centralParkPlan} from './mall-plan.js'

// 交通局の改札別ガイドと森の地下街の通路配置に合わせ、階段・スロープで図をつなぐ。
function sakae(way,ids){
 const gate=way.gate
 const stop=ids.at(-1)==='南一番街'
 const at=stop?1:ids.indexOf('SC東口'),south=way.start==='栄南',mid=way.start==='栄中'
 if(at>0&&at<=2&&(mid||south||way.start==='栄南西')){
  const cards=[]
  if(south)cards.push({floor:'B2',start:gate,end:'上り階段',h:160,
   title:'改札を出て正面の階段でB1へ。左隣に上りエスカレーター',
   areas:[[114,15,110,132,'hall']],points:[[170,125],[170,36]],
   marks:[[170,125,'gate'],[170,36,'stairs'],[130,36,'escalator']],labels:[[241,125,gate],[237,36,'B1へ']]})
  const cross=ids[at+1]==='南三番街',straight=ids[at+1]==='南四番街'
  const end=stop?'南一番街':cross||straight?'南三番街との分岐':'サカエチカ入口'
  const approach=mid?[[159,28],[213,28],[213,80],[145,80],[145,128],[124,128],[124,201]]:
   south?[[80,146],[80,90],[155,90]]:[[49,29],[49,90],[155,90]]
  const x=mid?124:155
  cards.push({floor:'B1',start:south?'上り階段':gate,end,h:mid?383:275,
   title:(mid?'改札を出て右へ。約8m先を右、左手の階段を下り、11番出口との分岐を直進':
    south?'上がって約8m先の突き当たりを右、すぐ右へ':'約18m先の突き当たりを左へ。南改札口からの階段を過ぎて右へ')+'。スロープを下りて約8m先を右へ',
   points:[...approach,[x,mid?324:218],[43,mid?324:218]],
   corridors:[approach,[[x,mid?201:90],[x,mid?365:261]],[[x,mid?324:218],[26,mid?324:218]],
    mid?[[124,201],[279,201]]:[[155,90],[276,90]]],
   marks:[[...approach[0],south?'stairs':'gate'],...(mid?[[145,113,'stairs','down']]:[])],
   labels:mid?[[93,28,gate],[84,110,'下り階段'],[235,177,'11番出口へ',12],[204,263,'南一番街'],[214,297,'下りスロープ',12],[67,349,'地下街へ']]:
    [[south?38:117,south?146:29,south?'階段':gate],[240,64,'11番出口へ',12],[226,138,'南一番街'],[235,177,'下りスロープ',12],[66,244,'地下街へ']]})
  if(stop||cross||straight){
   const p=cards.at(-1)
   p.points.pop()
   p.labels.pop()
   if(stop){
    p.points.pop()
    p.points.push([x,mid?267:160])
    p.title=p.title.split('。スロープ')[0]+'。南一番街へ'
   }else p.title=p.title.replace('先を右へ','先の分岐を'+(cross?'左へ':'直進'))
  }
  return {cards,at,end}
 }
 if(ids.includes('錦大津')){
  const west=way.start==='栄西',via=way.start==='栄南西'
  const points=west?[[165,90],[61,90]]:via?[[269,164],[269,90],[61,90]]:[[271,90],[61,90]]
  const at=ids.indexOf('錦大津'),next=ids[at+1]==='栄広場口'
  const end=next?'広場への階段':'森の地下街'
  if(next)points.push([61,159])
  const cards=[{floor:'B1',start:gate,end,h:208,points,
   title:(via?'中央一番街へ進み、西改札口の先へ':west?'1・2・7・8番出口方面へ直進':'中央一番街を西改札口方面へ')+(next?'。左の広場への階段を下りる':''),
   areas:[[11,66,307,49,'hall'],[40,111,42,68,'hall'],[248,104,44,79,'hall']],
   marks:[[...points[0],'gate'],...(next?[[61,159,'stairs','down']]:[])],
   labels:[[west?165:269,via?190:51,gate],[94,41,'1・2・7・8番方面',12],[154,130,'中央一番街',12],...(next?[[132,166,'広場へ']]:[])]}]
  return {cards,at,end}
 }
}

const names={
 '金山地下街中':'金山地下街',錦大津:'広場への階段',栄広場口:'S1分岐',Phenix:'広場',SC西:'西通路',
 SC東1:'S3・S5分岐',SC東2:'S4分岐',SC東口:'サカエチカ入口',MC桜階段:'上り階段',LA降口:'下り階段',
 名駅9階段:'9番の上り階段',桜通連絡西:'エスカへの階段',桜通口外:'桜通口前',銀の時計:'銀の時計',JR8階段:'8番入口',
 国際スロープ:'上りスロープ',国際西:'4番出口分岐',国際分岐:'1番出口方面',GW北:'9番出口分岐',
 GW中:'ゲートウォーク中央',GW南:'8番入口前',エスカ北西:'北通路の西端',エスカ東:'エスカ入口',エスカ中:'中央通り',
 UM西:'ウエストプラザ',UM887:'センタープラザ',UM8886:'イーストプラザ',EI中:'飲食店街',KT中:'キタチカ',
 SR南端:'笹島交差点',LA分岐:'ルーセント方面',LAゲート前:'ゲートタワー前',LA郵便局前:'KITTE前'
}
const umJunctions={西北:1,'8851北':2,'8851南':3,'8856北':4,'8856南':5,'8862北':6,'8862南':7,
 '8867北':8,'8867南':9,'887北':10,'887南':11,'8878北':12,'8878南':13,'8886北':14,'8886南':15}
function name(nodes,id){
 const n=nodes[id]
 const u=/^UM(\d{1,2})階段/.exec(id)
 const num=id.startsWith('UM')&&umJunctions[id.slice(2)]
 const esca=/^エスカ(\d+)/.exec(id)
 return names[id]||(num?'U'+num+'分岐':esca?'E'+esca[1]+'方面':'')||n.gate||n.ref||n.mapLabel||n.label||(u?'U'+u[1]+'階段':/番街$/.test(id)?id:'')
}
const floor=p=>p.floor||({'JR中央コンコース':'1F','桜通線の連絡通路':'B2'})[p.area]||'B1'
const compact=s=>s.replace('の分岐','').replace('地下入口','').replace('の表示','')
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
// 測地座標を局所平面に投影。案内線の位置は変えず、文字だけを線から離す。
function sheet({nodes,edges,areas},ids,part,start,end,way,last,change){
 const [a,b]=[ids[0],ids.at(-1)],base=nodes[a],level=floor(part)
 const local=p=>[(p.lon-base.lon)*91000,(base.lat-p.lat)*111000]
 const route=ids.map(id=>local(nodes[id]))
 const x=route.map(p=>p[0]),y=route.map(p=>p[1])
 const west=Math.min(...x),north=Math.min(...y),dx=Math.max(...x)-west,dy=Math.max(...y)-north
 const scale=Math.min(228/dx,255/dy,35),h=Math.round(Math.max(180,dy*scale+110))
 const project=([x,y])=>[Math.round(170+(x-west-dx/2)*scale),Math.round(h/2+(y-north-dy/2)*scale)]
 const points=route.map(project)
 const corridors=[points],labels=[[306,18,'↑北',12]],areasOnMap=[],marks=[],other=[]
 // 同じ階で実際に接続している枝のみを描く。別フロアの交差を曲がり角に見せない。
 for(const {a,b,area,floor:f} of edges){
  if(floor({area:areas[area].name||area,floor:f})!==level)continue
  const [from,to]=ids.includes(a)?[a,b]:[b,a]
  if(!ids.includes(from)||ids.includes(to))continue
  const u=points[ids.indexOf(from)],v=project(local(nodes[to])),s=Math.min(1,66/length(u,v))
  const branch=u.map((p,i)=>clamp(Math.round(p+(v[i]-p)*s),13,(i?h:340)-13))
  if(length(u,branch)<12)continue
  corridors.push([u,branch])
  if(nodes[to].ref&&!nodes[to].internal&&nodes[to].ref!==way.exit?.ref&&from!=='Phenix'&&!ids.includes('名駅9階段'))other.push([branch,nodes[to].ref])
 }
 const busy=[[306,18,23,12]]
 for(let i=0;i<points.length;i++){
  const [x,y]=points[i],next=points[i+1]
  if(!i||!next)busy.push([x,y,15,15])
  if(nodes[ids[i]].plaza||/プラザ|広場/.test(name(nodes,ids[i])))areasOnMap.push([x-22,y-22,44,44,'hall'])
  if(next){
   const count=Math.ceil(length(points[i],next)/6)
   for(let j=0;j<=count;j++)busy.push([x+(next[0]-x)*j/count,y+(next[1]-y)*j/count,8,8])
  }
 }
 function label([cx,cy],t,size=12,color='#314760'){
  if(!t||t.length>17||labels.some(l=>l[2]===t))return
  const w=Math.ceil([...t].reduce((n,c)=>n+(c.charCodeAt(0)<128 ? 0.63 : 1),0)*size/2)+4
  for(const d of [29,49,68])for(const [i,j] of [[0,-d],[0,d],[d+w-8,0],[8-d-w,0],[-w,-d],[w,d],[w,-d],[-w,d]]){
   const x=clamp(cx+i,w+4,336-w),y=cy+j
   if(y<12||y>h-12||busy.some(([a,b,m,n])=>Math.abs(x-a)<w+m&&Math.abs(y-b)<10+n))continue
   busy.push([x,y,w,10])
   labels.push([x,y,t,size,color])
   return
  }
 }
 const goal=points.at(-1)
 const exit=last&&way.exit
 const device=change||last&&way.connection&&!nodes[b].internal?'stairs':
  exit?(exit.elevator?'lift':'stairs'):last?'shop':'walk'
 const downStart=['名駅中地下','LA降口','JR8階段','銀の時計','錦大津'].includes(a)
 const downEnd=change==='B2'||level==='1F'&&change==='B1'
 marks.push([...points[0],nodes[a].gate?'gate':downStart||start.includes('階段')?'stairs':'walk',downStart?'down':'up'],
  [...goal,device,downEnd?'down':'up'])
 label(goal,exit?exit.ref+(way.side||''):compact(end),15,'#0058aa')
 label(points[0],compact(start),13)
 for(let i=1;i<ids.length-1;i++)label(points[i],compact(name(nodes,ids[i])))
 for(const [p,ref] of other)label(p,ref,11,'#49637b')
 const via=ids.slice(1,-1).map(id=>name(nodes,id)).filter(Boolean)
 const toward=exit?.toward?'（'+exit.toward+'方面）':''
 const passage=part.area===way.destination||end.startsWith(part.area)?'通路':part.area
 let title=(via.length?via.slice(0,2).join('、')+'を通って':passage+'を進んで')+end+toward+'へ'
 if(exit&&via.length&&via.every(v=>v.startsWith(exit.ref))){
  title=exit.ref+'の表示を目印に、'+(way.side?way.side.replace(/[（）]/g,'')+'の':'')+'階段を上がる'
 }
 if(a==='名駅中地下'&&ids[2]==='GW南')title='階段を下りて左へ。'+end+'へ進む'
 if(a==='名駅中地下'&&ids[2]==='名南')title='階段を下りて右へ。東山線南改札口の前を通り、'+end+'へ'
 if(ids.includes('時計分岐'))title='高島屋の間を進み、JR桜通改札の手前を左へ。金の時計側で右折し、太閤通口へ直進'
 if(b==='名駅9階段'&&a==='名中')title='中改札北口を出て十字路を左へ。8番への分岐を過ぎ、9番の階段で1階へ'
 if(a==='銀の時計'&&level==='B1')title='太閤通口の正面の階段を下り、'+(end==='エスカ'?'エスカの中央へ':end+'へ')
 if(a==='国際中')title='正面の突き当たりを左へ。1番出口を過ぎ、4番の分岐を右、すぐ左へ。スロープを上がる'
 if(part.area==='ユニモール'){
  const branches=ids.map(id=>id.startsWith('UM')&&umJunctions[id.slice(2)]).filter(Boolean)
  const dir=nodes[b].lon>nodes[a].lon?'国際センター':'名古屋駅'
  const turn=branches.length>1?'U'+branches[0]+'から、'+dir+'方面へU'+branches.at(-1)+'の表示まで進む':''
  if(turn)title=(a==='国際中'?'スロープを上がり、':'')+turn+(exit?'。'+end+'へ':'')
 }
 if(last&&way.connection&&b==='太閤通口前')title='銀の時計を過ぎて太閤通口の正面、エスカE9の階段前へ'
 if(last&&way.center&&end===way.destination&&via.at(-1)===end)title=end+'に到着'
 if(last&&way.destination?.startsWith('森の地下街 '))title=way.destination.split(' ')[1]+'の表示へ。'+(via.length?via.join('、')+'を通る':'改札から青い線に沿って進む')
 return {floor:level,start,end,h,title,corridors,points,areas:areasOnMap,marks,labels}
}

// 金山総合駅の南北自由通路。北口の手前で地下へ。南改札の外を通り、3番出口側から中改札前へ。
function kanayama(way){
 const jr=way.start==='金山JR',down='地下鉄へ下るエスカレーター'
 return [{floor:'1F',start:way.gate,end:down,h:257,
  title:way.gate+'を出て'+(jr?'左':'右')+'へ。北口の手前、左手のエスカレーターを下りる',
  areas:[[138,12,65,235,'hall'],[46,106,116,49,'hall'],[184,174,125,49,'hall'],[73,50,88,39,'hall'],[18,29,91,53,'room']],
  points:[...(jr?[[47,130],[171,130]]:[[303,199],[171,199]]),[171,70],[91,70],[91,38]],
  marks:[[47,130,'gate'],[303,199,'gate'],[91,38,'escalator']],
  labels:[[50,161,'JR改札'],[278,166,'名鉄中央改札'],[171,26,'北口'],[246,77,'地下鉄へ'],[238,131,'自由通路',12]]},
 {floor:'B1',start:down,end:'金山地下街',h:318,
  title:'南改札口の手前を右へ。3番出口方面へ約24m進んで左へ。中改札口の先が金山地下街',
  areas:[[41,195,57,102,'hall'],[42,196,282,47,'hall'],[196,69,48,159,'hall'],[75,48,248,49,'hall'],[79,13,107,46,'room']],
  points:[[69,279],[69,220],[220,220],[220,72],[153,72]],
  marks:[[69,279,'escalator'],[69,188,'gate'],[153,102,'gate'],[153,72,'shop']],
  labels:[[143,282,'JR・名鉄側',12],[68,158,'南改札口'],[144,202,'約24m',12],[284,249,'4番方面',12],[284,146,'券売機',12],[286,41,'3番方面',12],[153,132,'中改札口'],[121,32,'金山地下街']]}]
}

function nagoya(way){
 const k=way.start==='近鉄地下'
 const up='特急券売場横の階段',down='ゲートウォークへの階段'
 const cards=[]
 if(k)cards.push({floor:'B1',start:way.gate,end:up,h:204,
  title:'正面の特急券売場を左へ。階段またはエスカレーターで中地下階へ上がる',
  areas:[[54,24,55,120,'hall'],[55,87,221,57,'hall'],[162,120,59,72,'hall'],[116,26,142,55,'room']],
  points:[[191,172],[191,115],[81,115],[81,42]],marks:[[191,172,'gate'],[81,42,'stairs']],
  labels:[[262,172,way.gate],[185,52,'特急券売場'],[85,165,'左へ'] ]})
 const path=k?[[164,161],[164,46]]:[[55,141],[164,141],[164,46]]
 cards.push({floor:k?'中地下階':'B1',start:k?up:way.gate,end:down,h:207,
  title:(k?'上がったら直進':'改札を出て突き当たりを左へ')+'。正面の階段を下りる',
  areas:[[139,17,50,167,'hall'],[26,118,145,45,'hall']],
  points:path,marks:[[...path[0],k?'stairs':'gate'],[164,46,'stairs','down']],
  labels:[[265,46,'地下街へ下りる'],[k?248:64,k?160:93,k?'近鉄側の階段':'北改札']]})
 return {cards,at:k?2:1,end:down}
}

export function mallPlans(data,way,lift=false){
 if(!way?.path?.length||way.start.startsWith('伏見東'))return []
 const mori=moriPlan(way,lift)
 if(mori)return [mori]
 const park=centralParkPlan(way)
 if(park)return [park]
 if(way.start==='金山北M')return [{floor:'B1',start:way.gate,end:'金山地下街',h:213,
  title:'改札から約4m直進。正面のクリニックと右手の喫茶店が目印',
  points:[[170,40],[170,103]],marks:[[170,40,'gate'],[170,103,'shop']],
  areas:[[121,8,98,61,'paid'],[25,70,291,59,'hall'],[25,111,43,91,'hall'],[224,111,92,91,'hall'],
   [71,132,46,69,'room'],[139,132,82,69,'room']],
  labels:[[234,41,way.gate],[65,53,'6番方面',12],[284,76,'1・2番方面',12],[94,163,'喫茶店',12],[180,163,'クリニック',12],[268,170,'中改札方面',12]]}]
 const ids=[way.start,...way.path.map(p=>p.id)]
 if(['金山名鉄','金山JR'].includes(way.start))return kanayama(way)
 const first=['名鉄名古屋北','近鉄地下'].includes(way.start)?nagoya(way):sakae(way,ids)
 const cards=first?.cards||[]
 let start=first?.end||way.gate
 for(let i=first?.at||0;i<way.path.length;){
  const p=way.path[i]
  let j=i+1
  while(j<way.path.length&&floor(way.path[j])===floor(p)&&j-i<8)j++
  // 長い区間は次の広場や番号の分岐で切る。通路の途中の無名点で分割しない。
  if(j-i===8&&way.path[j]&&floor(way.path[j])===floor(p)){
   if(way.path.length-j===1)j-=1
   for(let k=j;k>i+2;k--)if(name(data.nodes,ids[k])){j=k;break}
  }
  // 間近な分岐が階段のマークの下に入る場合、その手前から拡大して案内。
  if(j-i>=3){
   const pt=k=>data.nodes[ids[k]]
   const dist=(u,v)=>Math.hypot((u.lat-v.lat)*111000,(u.lon-v.lon)*91000)
   const final=dist(pt(j),pt(j-1))
   if(final*7<dist(pt(i),pt(j))){
    for(let k=j-2;k>i;k--)if(name(data.nodes,ids[k])&&dist(pt(k-1),pt(k))*9>dist(pt(i),pt(k))){
     j=k
     break
    }
   }
  }
  const last=j===way.path.length,change=!last&&floor(way.path[j])!==floor(p)&&floor(way.path[j])
  const end=last?(way.exit?way.exit.ref+'出口'+(way.side||''):way.destination||name(data.nodes,ids[j])):
   name(data.nodes,ids[j])||p.area+'の通路'
  const plan=sheet(data,ids.slice(i,j+1),p,start,end,way,last,change)
  if(ids[i]==='名駅中地下')cards.at(-1).link='正面の階段を下りて地下街へ'
  cards.push(plan)
  start=end
  i=j
 }
 return cards
}

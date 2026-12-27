// JR東海の駅別構内図。新幹線の出口と乗換口を区別する。ホームの左右は
// 各駅の掲載図に合わせ、階段とEVは別に記録。docs/jr-express-plans.md
const layouts={
 熱海:[[[7],[6]],[225,225],[201,201],'駅前広場側'],
 三河安城:[[[2],[1]],[143,143],[185,185],'北口（在来線）/南側（在来線）'],
 名古屋:[[[14,15],[16,17]],[118,118],[157,157],'桜通口/太閤通口'],
 豊橋:[[[11,12],[13]],[213,213],[151,173],'東口/西口'],
 三島:[[[6,5]],[221],[188],'北口/南口'],
 掛川:[[[5],[4]],[209,209],[160,214],'南口/北口']
}
const kind=lift=>lift?'lift':'stairs'
const equipment=lift=>lift?'EV':'階段'
function deck(name,rows,active,lift){
 const [,stair,ev]=layouts[name]
 const up=name==='豊橋',flip=name==='掛川'
 const base=up?'ホーム階':'高架',to=up?'2F':name==='熱海'?'連絡階':['名古屋','三河安城'].includes(name)?'1F':'地上'
 const areas=[],marks=[],tracks=[]
 const labels=[[59,16,'← '+(flip?'東京':'新大阪'),12],[281,16,(flip?'新大阪':'東京')+' →',12]]
 for(const [i,row] of rows.entries()){
  const y=65+87*i
  areas.push([12,y-25,316,50,'platform'])
  labels.push([stair[i]<170?264:69,y,row.join('・')+'番',13])
  if(row.length===2||!i)tracks.push([[13,y-33],[327,y-33]])
  if(row.length===2||i)tracks.push([[13,y+33],[327,y+33]])
  if(active.includes(i))marks.push([lift?ev[i]:stair[i],y,kind(lift),up?'up':'down'])
 }
 const h=rows.length*87+62
 labels.push([170,h-19,(name==='名古屋'?'新幹線北口の':'')+equipment(lift)+'の位置',12])
 const [x,y]=marks[0]
 const points=marks.length===1?[[x+(x<170?-52:52),y],[x,y]]:[[28,h-19],[92,h-19]]
 const link=to+'へ'+(up?'上がる':'下りる')
 const start=active.length===1?rows[active[0]].join('・')+'番ホーム':'新幹線ホーム'
 const end=(name==='名古屋'?'新幹線北口側の':'')+equipment(lift)
 return {floor:base,h,start,end,areas,marks,tracks,labels,points,link,orientation:true,equipmentPointers:true,
  title:end+'で'+link,hint:(name==='名古屋'&&lift?'8号車付近のEVが目印。':'')+'黒い矢印は設備の位置を示します。'}
}

// 新幹線北口の改札から中央コンコースを横断する。左手に在来線中央口、
// 右手にJR案内所。新幹線北乗換口を通ると在来線の改札内に入ってしまう。
function nagoya(exit,active,lift){
 const sakura=exit==='桜通口'
 const gate=[178,206],x=lift?141:63
 const rows=[70,139]
 const paths=active.map(i=>[[x,rows[i]],[178,rows[i]],gate,[241,206],[241,sakura?34:346]])
 const marks=active.map(i=>[x,rows[i],kind(lift),'down'])
 const labels=[[79,18,'在来線のりかえ',12],[79,36,'北乗換口',12],
  [196,29,'桜通口'],[295,51,'金の時計',12],[98,97,'14・15番',11],[98,165,'16・17番',11],
  [120,208,'新幹線北口',12],[289,115,'JR案内所',12],
  [283,250,'新幹線',11],[283,265,'南口',11],[179,311,'銀の時計',12],[187,349,'太閤通口']]
 marks.push([...gate,'gate'],[290,133,'info'],[241,sakura?34:346,'exit'])
 const title='新幹線北口を出て'+(sakura?'左。中央コンコースを金の時計の先まで直進':'右。銀の時計の先が太閤通口')
 return {floor:'1F',h:374,start:equipment(lift),end:exit,title,
  hint:'「新幹線北乗換口」は在来線への乗り換え専用です。',
  points:paths[0],branches:paths.slice(1),marks,labels,
  areas:[[29,49,165,135,'paid'],[157,178,42,34,'paid'],[215,10,53,356,'hall'],
   [156,204,108,26,'hall'],[265,87,61,67,'room'],[266,195,60,85,'paid'],[134,291,86,70,'hall']]}
}
function toyohashi(exit,active,lift){
 const east=exit==='東口',x=lift?258:296
 const ends=[137,239],y=east?32:302
 const paths=active.map(i=>[[x,ends[i]],[202,ends[i]],[202,176],[141,176],[83,176],[83,y]])
 const marks=active.map(i=>[x,ends[i],kind(lift)])
 const last=lift?[east?175:45,y]:[83,y]
 if(lift)for(const p of paths)p.push(last)
 marks.push([141,176,'gate'],[141,92,'gate'],[202,92,'gate'],[...last,lift?'lift':'exit'])
 const goal=exit+(lift?'の地上行きEV':'')
 return {floor:'2F',h:341,start:equipment(lift),end:goal,
  title:'新幹線改札口を出て'+(east?'右。JR・名鉄線改札口を過ぎて東口へ':'左。自由通路を西口へ'),
  hint:lift?'出口のEVで地上へ下ります。':'在来線の乗換口には入らず、自由通路へ出ます。',
  points:paths[0],branches:paths.slice(1),marks,
  areas:[[58,14,49,309,'hall'],[90,151,53,50,'hall'],[141,109,178,158,'paid'],
   [108,53,202,42,'paid'],[183,91,43,36,'paid'],[81,18,115,29,'hall'],[27,286,73,32,'hall']],
  labels:[[37,30,'東口'],[47,121,'自由通路',11],[167,65,'JR・名鉄線',11],[228,66,'乗換口',11],
   [147,145,'新幹線',12],[143,211,'改札口',12],[268,164,'11・12番',12],[273,263,'13番',12],
   [113,326,'西口']]}
}

// 三島は北口が新幹線側。反対側の南口までは乗換口の先の地下道を通る。
// 北口側から地下道への接続にEVが確認できないのでEV優先時には描かない。
function mishima(exit,lift){
 const north=exit==='北口'
 if(!north&&lift)return
 const start=equipment(lift),from=[lift?118:76,110]
 const path=north?[from,[187,110],[187,61],[187,25]]:[from,[187,110],[187,153],[264,153],[264,199]]
 const first={floor:'地上',h:230,start,end:north?exit:'地下道の階段',
  points:path,marks:[[...from,kind(lift),'down'],[187,61,'gate'],[187,153,'gate'],
   [264,199,'stairs','down'],...(north?[[187,25,'exit']]:[])],
  title:north?'北口改札を出て、駅前広場へ':'北口から出ずに新幹線乗換口を通り、南口方面の地下道へ下りる',
  labels:[[112,55,'北口改札'],[245,26,'北口'],[104,157,'新幹線乗換口',12],[202,199,'地下道へ',12]],
  areas:[[40,81,179,66,'paid'],[162,15,50,75,'hall'],[163,131,122,45,'paid'],[244,134,41,80,'paid']]}
 if(north)return [first]
 first.link='地下道へ下りる'
 return [first,{floor:'地下',h:272,start:'北口側の階段',end:'南口側の階段',
  title:'在来線ホームへの分岐を通り過ぎ、南口側の階段を上がる',link:'地上へ上がる',
  points:[[193,36],[193,230],[121,230]],marks:[[193,36,'stairs','down'],[121,230,'stairs']],
  labels:[[102,36,'新幹線乗換口から',12],[94,91,'3・4番へ'],[94,150,'1・2番へ'],[246,229,'南口側']],
  areas:[[170,14,46,236,'paid'],[97,208,115,43,'paid'],[129,77,51,30,'paid'],[129,135,51,30,'paid']]},
  {floor:'地上',h:176,start:'階段',end:'南口',title:'伊豆箱根鉄道の乗換口を通り過ぎ、JR南口改札を出る',
   points:[[121,63],[239,63],[239,104],[239,148]],marks:[[121,63,'stairs'],[239,104,'gate'],[239,148,'exit']],
   labels:[[89,111,'伊豆箱根鉄道',12],[90,128,'乗換口',12],[197,23,'南口改札方面'],[292,147,'南口']],
   areas:[[43,40,217,48,'paid'],[218,64,43,45,'paid'],[218,104,43,62,'hall']]}]
}

function kakegawa(exit,active,lift){
 const south=exit==='南口'
 const xs=lift?[156,258]:[208,208],ys=[39,144]
 const tail=south?[[103,95],[52,95]]:[[156,151],[103,151],[103,202]]
 const paths=active.map(i=>[[xs[i],ys[i]],[xs[i],95],...(xs[i]===156?[]:[[156,95]]),...tail])
 const marks=active.map(i=>[xs[i],ys[i],kind(lift),'down'])
 marks.push([103,95,'gate'],[156,151,'gate'])
 if(!south)marks.push([103,202,kind(lift),'down'])
 const card={floor:'地上',h:235,start:equipment(lift),end:south?'南口':'地下道への'+equipment(lift),
  title:south?'新幹線改札を出て、南口の表示へ':'南口から出ずに乗換口を通り、北口へ続く地下通路へ',
  points:paths[0],branches:paths.slice(1),marks,
  labels:[[211,16,'5番ホーム',12],[256,177,'4番ホーム',12],[91,63,'新幹線改札'],[51,128,'南口'],[170,194,'乗換口',12]],
  areas:[[124,21,159,140,'paid'],[43,74,99,42,'hall'],[85,132,89,36,'paid'],[85,146,36,73,'paid']]}
 if(south)return [card]
 card.link='地下道へ下りる'
 return [card,{floor:'地下',h:257,start:'南口側の'+equipment(lift),end:'北口側の'+equipment(lift),link:'地上へ上がる',
  title:'在来線の各ホームへの分岐を過ぎ、北口の表示に沿って上がる',
  points:[[170,32],[170,226]],marks:[[170,32,kind(lift),'down'],[170,226,kind(lift)]],
  labels:[[86,32,'乗換口から'],[251,89,'2・3番へ'],[251,153,'1番へ'],[105,225,'北口へ']],
  areas:[[146,12,48,233,'paid'],[186,74,32,32,'paid'],[186,138,32,32,'paid']]},
  {floor:'地上',h:175,start:equipment(lift),end:'北口',title:'北口改札を出て駅前へ',
   points:[[145,32],[145,92],[145,146]],marks:[[145,32,kind(lift)],[145,92,'gate'],[145,146,'exit']],
   areas:[[119,12,52,81,'paid'],[119,92,52,73,'hall']],labels:[[225,92,'北口改札'],[215,145,'北口']]}]
}

function atami(exit,active,lift){
 const x=lift?210:258,y=[36,97],a=lift?98:177
 const routes=active.map(i=>[[x,y[i]],[148,y[i]],[148,139],[148,194],[a,194]])
 return [{floor:'連絡階',h:239,start:equipment(lift),end:lift?'連絡通路へのEV':'連絡通路への階段',
  title:'新幹線改札口を通り、在来線側の連絡通路へ下りる',link:'連絡通路へ下りる',
  points:routes[0],branches:routes.slice(1),marks:[...active.map(i=>[x,y[i],kind(lift),'down']),
   [148,139,'gate'],[a,194,kind(lift),'down']],
  labels:[[79,36,'7番から'],[79,97,'6番から'],[235,140,'新幹線改札口'],[238,195,'在来線へ',12]],
  areas:[[123,12,162,113,'paid'],[125,115,46,105,'paid'],[68,168,140,52,'paid']]},
  {floor:'連絡通路',h:336,start:equipment(lift),end:exit,
   title:'4・5番、2・3番、1番の順に通り過ぎ、改札口から駅前広場へ',
   points:[[169,30],[169,256],[169,306]],marks:[[169,30,kind(lift),'down'],[169,256,'gate'],[169,306,'exit']],
   areas:[[144,10,50,245,'paid'],[143,254,52,73,'hall'],...[72,127,182].map(v=>[110,v,121,30,'paid'])],
   labels:[[95,30,'新幹線から',12],[64,87,'4・5番へ'],[64,142,'2・3番へ'],[64,197,'1番へ'],
    [262,196,'伊東線',12],[242,256,'改札口'],[252,306,'駅前広場']]}]
}
function mikawa(exit,active,lift){
 const x=lift?238:185,y=[58,194]
 const routes=active.map(i=>[[x,y[i]],[x,127],[125,127],[69,127],[69,35]])
 return [{floor:'1F',h:244,start:equipment(lift),end:'新幹線北口',
  title:'新幹線改札口を出て右の北口から、在来線への自由通路へ',
  hint:'案内線は新幹線北口まで。自由通路を進み、在来線の駅舎で「'+exit+'」の方向を確認します。',
  points:routes[0],branches:routes.slice(1),marks:[...active.map(i=>[x,y[i],kind(lift),'down']),
   [125,127,'gate'],[69,35,'exit']],
  labels:[[121,34,'北口'],[144,81,'新幹線',12],[144,97,'改札口',12],[69,216,'南口'],
   [287,58,'2番から',12],[287,194,'1番から',12]],
  areas:[[46,16,46,210,'hall'],[81,106,56,42,'hall'],[125,104,131,46,'paid'],[166,37,92,176,'paid']]}]
}

export function jrExpressPlans(ride,info,lift,areas,railExits){
 const name=ride?.to?.name,exit=info?.origin?.name||info?.label
 if(ride?.op!=='JR'||!Object.hasOwn(layouts,name)||info?.estimated||info?.way?.path?.length)return
 if(![ride.line,ride.name].some(line=>/^(?:JR|ＪＲ)?東海道新幹線$/.test(line)))return
 const [rows,,,exits]=layouts[name]
 if(!exits.split('/').includes(exit))return
 const value=String(ride.arrivalPlatform??'').normalize('NFKC').trim()
 if(value&&!/^\d+(?:・\d+)*(?:番(?:ホーム|線|のりば)?)?$/.test(value))return
 const nos=value.match(/\d+/g)?.map(Number)||[]
 if(nos.some(n=>!rows.flat().includes(n)))return
 const active=rows.map((row,i)=>!nos.length||row.some(n=>nos.includes(n))?i:-1).filter(i=>i>=0)
 const rest=name==='名古屋'?[nagoya(exit,active,lift)]:name==='豊橋'?[toyohashi(exit,active,lift)]:
  name==='熱海'?atami(exit,active,lift):name==='三河安城'?mikawa(exit,active,lift):
  name==='三島'?mishima(exit,lift):kakegawa(exit,active,lift)
 if(rest)return [deck(name,rows,active,lift),...rest]
}

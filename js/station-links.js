// 金山総合駅・地下鉄南改札口の誘導路。ホームの東西は交通局の番線案内順。
function subwayKanayama(r,lift){
 const no=Number(r.platform?.match(/^([1-4])番/)?.[1])
 const west=no?no>=3:r.nextSymbol!=='E'&&r.nextDir==='up'
 const x=west?123:274
 const equipment=lift?'lift':'stairs'
 const name=(west?'3・4':'1・2')+'番線への'+(lift?'EV':'階段')
 const side=no===2||no===4?'右':'左'
 const goal=no?no+'番のりば':(r.nextSymbol==='E'?'名港線':'名城線')+'ホーム'
 const exitX=west?248:99
 const destX=side==='右'?99:248
 const direct=exitX===destX
 const finish=lift?[[174,53],[exitX,53],...(!no||direct?[]:[[exitX,119],[destX,119]])]:
  [[174,53],[174,119],[no?destX:174,no?119:146]]
 const entry=lift?'地下鉄行きEV':'地下鉄へ下るエスカレーター'
 const y=lift?43:92
 const approach=lift?[[39,225],[39,207],[103,207],[103,222],[151,222]]:[[151,262],[151,222]]
 const points=[...approach,[151,175],[180,146],[205,116],[205,y],[x,y]]
 return [{floor:'B1',title:'南改札口を入って'+(west?'左':'右')+'の「'+(west?'3・4':'1・2')+'」へ',h:295,
  start:entry,end:name,points,areas:[[22,187,167,61,'hall'],[133,134,56,153,'hall'],[90,17,224,132,'paid'],
   [170,119,37,37,'paid'],[18,125,91,50,'room'],[231,156,89,75,'room']],
  marks:[[39,225,'lift'],[151,262,'escalator'],[180,146,'gate'],[123,43,'lift'],[274,43,'lift'],[123,92,'stairs'],[274,92,'stairs']],
  labels:[[128,18,'3・4番線'],[270,18,'1・2番線'],[61,151,'券売機'],[245,142,'南改札口',14],
   [280,196,'店舗'],[50,251,'地上EV',12],[151,283,'JR・名鉄側',11],[310,266,'↑ 北']]},
 {floor:'B2',title:!no?'行き先と番線を確認':lift?(direct?'EVを出た側が':'EVの反対側へ回って')+goal:'下りたら'+side+'手が'+goal,start:name,end:goal,h:191,
  points:finish,
  tracks:[[[54,8],[54,183]],[[289,8],[289,183]]],areas:[[80,9,183,174,'platform']],
  marks:[[174,53,equipment]],labels:[[174,23,'南改札口側から',12],[119,80,(west?4:2)+'番',16],[223,80,(west?3:1)+'番',16],
    [111,154,west?'栄方面':'名古屋港',12],[232,154,west?'栄方面':'新瑞橋',12],[315,23,'↑ 北',11]]}]
}

// 銀河の広場を経由。西側出入口は7番と8番の間、9・10は同一扉。
function oasis(r,lift){
 const n=Number(r.stand),south=n>=8
 const steps=[]
 if(r.line){
  steps.push({floor:'B1',title:'東改札口を出てオアシス21へ',start:'東改札口',end:lift?'広場へのEV':'広場への階段',h:167,
   points:lift?[[47,102],[88,102],[88,116],[145,116],[145,54]]:[[47,102],[88,102],[88,116],[236,116],[236,44]],
   areas:[[10,56,36,83,'paid'],[47,87,277,53,'hall'],[124,29,51,61,'hall'],[207,20,65,70,'hall']],
   marks:[[47,102,'gate'],[145,54,'lift'],[236,44,'stairs'],[265,44,'escalator']],
   labels:[[56,73,'東改札口'],[146,29,'EV'],[241,17,'銀河の広場へ'],[145,151,'券売機',11],[305,55,'↑ 北']]})
 }
 const a=r.line?lift?'広場へのEV':'広場への階段':'栄町駅方面'
 steps.push({floor:'B2',start:a,end:lift?'ターミナル行きEV':'広場の上り階段',h:240,
  title:r.line?'広場の西側をまっすぐ進み、右へ':'銀河の広場の北側をバスターミナル方面へ',
  points:[...(r.line?[[58,213],[58,46]]:[[28,46]]),...(lift?[[269,46],[269,26]]:[[196,46],[196,82]])],
  areas:[[14,18,305,206,'hall'],[92,78,75,115,'room'],[255,97,50,96,'room']],
  marks:[[196,82,'stairs'],[230,82,'escalator'],[269,26,'lift'],[101,123,'info'],...(r.line?[[58,213,lift?'lift':'stairs']]:[])],
  labels:[[105,21,'栄町駅方面'],[208,128,'銀河の広場',14],[130,151,'案内所',11],[146,211,'栄駅方面'],[302,64,'↑ 北']]})
 const points=lift?[[28,116],[28,149],[74,149],[74,178],[163,178]]:
  [[36,256],[36,244],[86,195],[86,178],[163,178]]
 // 入口を7番の少し南に揃える。
 const ys=[0,21,49,99,128,181,210,265,315,358,358]
 const dest=n?ys[n]:271
 const path=points.map(([x,y])=>[x,y+93])
 if(n)path.push([163,dest],[196,dest])
 steps.push({floor:'B1',start:steps.at(-1).end,end:n?n+'番のりば':'西側入口',title:!n?'西側入口で案内板を確認':south?'西側入口で右へ':'西側入口で左へ',h:391,
  points:path,areas:[[110,5,101,379,'hall'],[13,188,104,190,'hall'],[211,5,119,377,'bus'],[108,72,32,25,'room']],
  labels:[[278,173,'バス車路'],[276,270,'オアシス21'],[56,249,'西側入口'],[121,144,'店舗'],[268,370,'南側入口',11],[291,28,'↑ 北']],
  marks:[[122,85,'wc'],[121,338,'wc'],[28,209,'lift'],[36,349,'stairs']],
  stands:ys.slice(1,10).map((y,i)=>[224,y,i===8?'9/10':i+1,n===i+1||i===8&&n===10])})
 return steps
}

function meitetsuBus(r){
 const n=Number(r.stand),fourth=n>=21
 const start=r.operator==='JR'?'JR広小路口':'名駅通り側の出口'
 const maps=[{floor:'1F',title:'ナナちゃん人形の横から3階へ',start,end:'3階へ上がる',h:186,
  points:r.operator==='JR'?[[22,41],[274,41],[274,138],[207,138]]:[[274,47],[274,138],[207,138]],
  areas:[[12,12,223,155,'room'],[11,24,289,39,'hall'],[249,26,56,153,'hall'],[190,111,62,56,'hall'],[306,0,34,186,'road']],
  marks:[[207,138,'escalator'],[207,167,'stairs']],
  labels:[[61,18,'広小路口',11],[91,82,'名鉄名古屋駅'],[98,128,'名鉄バスセンター'],[220,89,'ナナちゃん',12],[315,15,'↑ 北',11]]}]
 // 公式のフロアマップに揃え、上を建物奥、下を名駅通り側に統一。
 const x=31+36*(n-1)
 const points=[[126,196],[126,114]]
 if(n&&!fourth)points.push([x,114],[x,90])
 if(fourth)points.push([193,114],[193,143])
 maps.push({floor:'3F',title:fourth?'待合室の横から4階へ':n?'発車案内で'+n+'番を確認':'きっぷうりば前でのりばを確認',
  start:'3階の降り口',end:fourth?'4階へ上がる':n?n+'番のりば':'きっぷうりば前',h:226,points,
  areas:[[7,8,299,65,'bus'],[8,74,320,58,'hall'],[101,116,105,100,'hall'],[58,133,52,49,'room'],[207,137,115,54,'room']],
  marks:[[126,196,'escalator'],[193,143,'escalator'],[306,162,'wc']],
  labels:[[148,28,'バス車路'],[67,155,'きっぷうりば',11],[250,161,'待合室'],[245,206,'名駅通り側',11]],
  stands:Array.from({length:8},(_,i)=>[31+36*i,68,i+1,n===i+1])})
 if(fourth){
  const stop=33+(n-21)*53
  maps.push({floor:'4F',title:'上がったら'+n+'番の表示へ',h:180,start:'4階の降り口',end:n+'番のりば',
   points:[[277,146],[277,104],[stop,104],[stop,77]],marks:[[277,146,'escalator'],[125,146,'wc']],
   areas:[[9,5,298,59,'bus'],[8,66,319,55,'hall'],[213,106,114,64,'hall']],
   labels:[[149,23,'バス車路'],[188,146,'待合室',11]],stands:[21,22,23,24].map((k,i)=>[33+i*53,56,k,n===k])})
 }
 return maps
}
export {subwayKanayama,oasis,meitetsuBus}

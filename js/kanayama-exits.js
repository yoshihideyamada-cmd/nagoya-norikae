// 金山総合駅。各社の構内図と交通局の誘導ブロック案内に基づく略図。
// https://www.meitetsu.co.jp/train/station_info/line01/station/1171.html
// https://railway.jr-central.co.jp/station-guide/tokai/kanayama/map.html
// https://www.kaigo-wel.city.nagoya.jp/view/wel/docs/2020030200032/file_contents/map_kanayama.pdf
// https://www.kotsu.city.nagoya.jp/rp/reader/trp0001060.htm ホームの配置
// https://www.kotsu.city.nagoya.jp/rp/reader/trp0001061.htm ホームから改札
// https://www.kotsu.city.nagoya.jp/rp/reader/trp0001063.htm 各出口
// https://www.kotsu.city.nagoya.jp/rp/reader/trp0001065.htm 南北自由通路

// station-kanayama.js と同じ北口原点の駅軸座標。1階図上では北が上。
function onMap([x,y]){
 return [Math.round(960+8.94*x-4.48*y),Math.round(210+4.48*x+8.94*y)]
}
function passage(start,gate,end,points){
 const south=end==='南口'
 const left=(gate==='中央改札')===south
 const title=gate+'を出て'+(left?'左':'右')+'へ。南北自由通路を'+end+'まで直進'
 const focus=south?(gate==='JR改札'?[245,355,737,1080]:[14,461,1002,974]):
  gate==='中央改札'?[320,54,796,1020]:gate==='JR改札'?[255,54,850,679]:[14,54,1092,858]
 // 南口側の通路名が読めるよう、同じ通路内で案内線を少し西へ寄せる。
 const axis=south?-3:0
 return {file:'kanayama-1f.svg',w:1470,h:1450,floor:'1F',source:'meitetsu',
  start,end,title,points:[...points,[axis,points.at(-1)[1]],[axis,south?120:0]].map(onMap),focus}
}

// ホームは駅の軸に合わせて左が名古屋側。矢印は設備に向かう向きで、
// 個々の列車の停車位置や車両の長さを表していない。
function platform(start,end,title,east,device,left,right){
 const x=east?251:89
 return {floor:'B1',start,end,title,h:160,
  areas:[[8,34,324,92,'platform']],tracks:[[[8,20],[332,20]],[[8,140],[332,140]]],
  points:[[east?102:238,82],[x,82]],marks:[[x,82,device]],
  labels:[[70,50,left,12],[270,50,right,12],[170,111,start]]}
}
function meitetsu(ride,info,lift,exit){
 const gate=info.way?.gate||info.gate||(lift||exit==='南口'?'西改札':'中央改札')
 if(!['西改札','中央改札'].includes(gate)||lift&&gate!=='西改札')return
 const west=gate==='西改札'
 const path=west?[[-21,72]]:[[11,73]]
 if(!['神宮前','山王'].includes(ride.previous))return [passage('名鉄 '+gate,gate,exit,path)]
 const south=ride.previous==='神宮前'
 const start='名鉄 '+(south?'1・2':'3・4')+'番ホーム'
 const end=gate+'への'+(lift?'EV':'階段')
 const title=(west?'名鉄名古屋':'神宮前')+'側の「'+gate+'」の'+(lift?'エレベーター':'階段')+'へ'
 // 西改札行きの階段は名古屋側、中央改札行きは神宮前側に上がる。
 // JRのりかえ口は西改札の内側。改札外へ抜ける経路には使用しない。
 const landing=lift?(south?[-43,77]:[-42,67]):
  west?(south?[-37,80]:[-38,66.5]):[22,south?77:64.5]
 return [platform(start,end,title,!west,lift?'lift':'stairs','名鉄名古屋側','神宮前側'),
  passage(end,gate,exit,[landing,[landing[0],path[0][1]],...path])]
}

// 東口への通路は1階の中央改札南側を回り、東改札の前で広がる。
// 背景SVGは東口までを収録していないため、ここは市の図に基づき別描画。
function jrEast(){
 return {floor:'1F',start:'JR改札',end:'東口',h:238,
  title:'JR改札を出て右へ。名鉄の中央改札を過ぎて左へ入り、東口まで直進',
  areas:[[8,31,54,41,'paid'],[62,31,77,41,'hall'],[99,8,40,220,'hall'],
   [14,84,73,60,'paid'],[87,100,24,31,'hall'],[148,84,102,56,'paid'],
   [139,100,9,31,'hall'],[132,149,86,35,'hall'],[194,143,133,35,'hall'],[250,102,77,65,'hall']],
  points:[[62,52],[119,52],[119,167],[206,167],[206,153],[310,153]],
  marks:[[62,52,'gate'],[87,115,'gate'],[148,115,'gate'],[250,115,'gate']],
  labels:[[45,17,'JR改札'],[51,94,'名鉄',12],[49,119,'西改札',12],
   [199,107,'中央改札',13],[293,115,'東改札',12],[119,210,'南口'],[306,195,'東口']]}
}
function jr(ride,lift,exit){
 const last=exit==='東口'?jrEast():passage('JR改札','JR改札',exit,[[-40,46]])
 const chuo=['名古屋','鶴舞'].includes(ride.previous)
 if(!chuo&&!['尾頭橋','熱田'].includes(ride.previous))return [last]
 const start=chuo?'中央本線 1・2番ホーム':'東海道本線 3・4番ホーム'
 const end=lift?'ホームのEV':'上りエスカレーター'
 const device=lift?'lift':'escalator'
 const first=platform(start,end,end+'で1階のJR改札へ',!lift,device,'名古屋側',chuo?'鶴舞側':'熱田側')
 const y=chuo?40:166
 const hall={floor:'1F',start:end,end:'JR改札',title:'「JR改札」の表示へ。名鉄のりかえ口は通らない',
  areas:[[22,17,155,46,'paid'],[113,17,97,173,'paid'],[22,143,155,47,'paid'],
   [153,51,71,48,'paid'],[224,51,104,48,'hall'],[210,120,118,70,'room']],
  points:[[lift?96:53,y],[154,y],[154,75],[224,75]],
  marks:[[lift?96:53,y,device],[224,75,'gate'],[210,145,'gate']],
  labels:[[65,87,'中央本線側'],[66,120,'東海道本線側'],[276,75,'JR改札'],[272,144,'名鉄',12],[272,164,'のりかえ口',12]]}
 return [first,hall,last]
}

// 1・2番線は東、3・4番線は西。階段と併走する上りエスカレーターを選ぶ。
// 北改札口は独立した改札内で、ホーム中央のEVからは入れない。
function subwayInside(ride,gate,lift){
 const east=ride.dir==='down'
 const north=gate==='北改札口',south=gate==='南改札口'
 const ev=lift&&!north
 const start=(east?'1・2':'3・4')+'番ホーム'
 const at=north?'北端':south?'中央南寄り':'中央'
 const end=ev?'中央のEV':at+'のエスカレーター'
 const device=ev?'lift':'escalator'
 const x=ev?(east?216:124):170,y=ev?104:north?48:south?85:131
 const home={floor:'B2',start,end,
  title:ev?'ホーム中央のエレベーターで地下1階へ':at+'の階段横にある上りエスカレーターへ',
  areas:[[101,8,138,194,'platform']],tracks:[[[88,8],[88,202]],[[252,8],[252,202]]],
  points:[ev?[340-x,y]:[170,y+(north||south?62:-62)],[x,y]],marks:[[x,y,device]],
  labels:[[170,21,'東別院側',12],[170,186,'新瑞橋・名古屋港側',12],[47,105,(east?'2':'4')+'番線'],[294,105,(east?'1':'3')+'番線']]}
 // 改札内を上から見た図。矢印の折れは誘導ブロックの分岐に対応。
 const a=east?260:73,dx=east?'左':'右'
 const title=ev?'EVを出て'+(east===south?'左':'右')+'へ。'+gate+'の表示に沿って進む':
  '上がって'+(north||south?dx:east?'右':'左')+'へ。'+gate+'に向かう'
 const points=ev?[[a,108],[150,108],...(south?[[150,139],[109,177]]:[[150,78],[196,78],[196,25]])]:
  south?[[a,94],[a,59],[150,59],[150,139],[109,177]]:
  north?[[a,79],[a,38],[196,38],[196,175]]:[[a,137],[a,172],[196,172],[196,35]]
 const g=points.at(-1)
 const paid={floor:'B1',start:end,end:gate,title,points,
  areas:ev?[[46,84,240,48,'paid'],[126,54,47,110,'paid'],[126,54,93,48,'paid'],
    [173,15,46,74,'paid'],[82,118,90,74,'paid']]:
   north?[[48,15,235,79,'paid'],[170,37,50,149,'paid']]:
   south?[[48,34,235,79,'paid'],[126,55,47,111,'paid'],[82,118,90,74,'paid']]:
    [[48,113,235,81,'paid'],[170,22,50,148,'paid']],
  marks:[[...points[0],device],[...g,'gate']],
  labels:[[g[0]+57,g[1],gate,13],[a,points[0][1]+(ev||north||south?25:-24),start,12]]}
 return [home,paid]
}

// 北改札口の1・2番出口は共通の階段を上がった所で初めて分かれる。
function northExits(n){
 const six=n==='6'
 const hall={floor:'B1',start:'北改札口',end:six?'6番出口':'1・2番出口の階段',
  title:six?'改札を出て右へ。通路の突き当たりを右へ進み、6番出口の階段へ':
   '改札を出て左へ。突き当たりを左へ進み、右手の階段を上がる',
  areas:[[98,12,107,103,'paid'],[59,115,208,48,'hall'],[219,30,48,122,'hall'],
   [238,30,85,46,'hall'],[59,81,46,63,'hall'],[19,81,74,44,'hall'],[19,11,42,104,'hall']],
  points:six?[[158,115],[158,139],[82,139],[82,103],[40,103],[40,32]]:
   [[158,115],[158,139],[243,139],[243,53],[301,53]],
  marks:[[158,115,'gate'],[40,32,'stairs'],[301,53,'stairs']],
  labels:[[158,90,'北改札口'],[78,32,'6番',12],[300,21,'1・2番',12]]}
 if(six)return [hall]
 const split={floor:'踊り場',start:hall.end,end:n+'番出口',h:158,
  title:n==='1'?'階段を上がって左へ。1番出口の階段で地上へ':'階段を上がってそのまま直進。2番出口で地上へ',
  areas:[[24,77,292,48,'hall'],[145,9,50,96,'hall']],
  points:n==='1'?[[49,101],[170,101],[170,33]]:[[49,101],[291,101]],
  marks:[[49,101,'stairs'],[170,33,'stairs'],[291,101,'stairs']],
  labels:[[52,61,'北改札口側'],[219,32,'1番出口'],[290,61,'2番出口']]}
 return [hall,split]
}
function middleExits(n){
 const three=n==='3'
 return [{floor:'B1',start:'中改札口',end:n+'番出口',h:243,
  title:three?'改札を出て右へ。角を右に曲がり、左手の3番出口の階段へ':
   '改札を出て左へ。角を左に曲がり、右手の通路から5番出口の階段へ',
  areas:[[81,12,195,46,'hall'],[82,43,43,115,'hall'],[230,43,46,115,'hall'],
   [125,58,105,125,'paid'],[228,129,98,47,'hall'],[43,120,82,44,'hall'],
   [34,143,55,44,'hall'],[10,165,53,59,'hall']],
  points:three?[[186,71],[186,35],[253,35],[253,152],[302,152]]:
   [[186,71],[186,35],[103,35],[103,142],[70,142],[31,193]],
  marks:[[186,71,'gate'],[302,152,'stairs'],[31,193,'stairs']],
  labels:[[186,99,'中改札口'],[293,191,'3番出口'],[83,203,'5番出口']]}]
}
function southExit(){
 return [{floor:'B1',start:'南改札口',end:'4番出口',
  title:'改札を出てT字路を左へ。約40m先で右に曲がり、4番出口の階段を上がる',
  areas:[[89,8,82,49,'paid'],[68,27,55,59,'hall'],[53,46,46,130,'hall'],
   [11,94,294,45,'hall'],[263,94,42,87,'hall'],[185,31,42,82,'hall']],
  points:[[110,38],[76,72],[76,117],[284,117],[284,160]],
  marks:[[110,38,'gate'],[76,165,'escalator'],[284,160,'stairs']],
  labels:[[154,39,'南改札口'],[238,19,'3番出口方面',12],[175,96,'約40m'],[76,194,'JR・名鉄方面',12],[284,191,'4番出口']]}]
}

export function kanayamaExitPlans(ride,info,lift=false){
 if(ride?.to?.name!=='金山'||!info||info.estimated)return
 if(ride.symbol==='M'||ride.symbol==='E'){
  if(info.way?.start==='金山北M'&&['up','down'].includes(ride.dir))return subwayInside(ride,'北改札口',false)
  const n=String(info.number)
  if(!/^[1-6]$/.test(n))return
  const gate=['1','2','6'].includes(n)?'北改札口':n==='4'?'南改札口':'中改札口'
  const requested=info.way?.gate||info.gate
  if(requested&&requested!==gate)return
  const outside=gate==='北改札口'?northExits(n):gate==='中改札口'?middleExits(n):southExit()
  if(lift)outside[0].hint='この出口では地上までに階段があります。'
  return ['up','down'].includes(ride.dir)?[...subwayInside(ride,gate,lift),...outside]:outside
 }
 if(info.way?.start==='金山JR')return jr(ride,lift,'北口').slice(0,-1)
 if(info.way?.start==='金山名鉄'){
  const cards=meitetsu(ride,info,false,'北口')
  if(!cards?.length)return
  const last=cards.at(-1)
  last.points=last.points.slice(0,-2)
  last.end='中央改札'
  last.title='中央改札を出て、南北自由通路へ'
  if(lift)cards[0].hint='中央改札へは階段を使います。ホームのEVは西改札側です。'
  return cards.length>1?cards:undefined
 }
 const exit=info.label||info.origin?.name
 if(ride.op==='JR'&&['東口','北口','南口'].includes(exit))return jr(ride,lift,exit)
 if(ride.op==='名鉄'&&['北口','南口'].includes(exit))return meitetsu(ride,info,lift,exit)
}

// 地下街・地下の直結施設は駅の出口番号を持たない。降りたホームと改札で
// 経路を選び、改札外の地図に接続する。北が上。距離は分岐ごとに縮尺を調整。
// 名古屋市交通局「ホーム」「ホームから改札口へ」。出典番号は
// https://www.kotsu.city.nagoya.jp/rp/reader/trp0000711.htm などの下4桁。
import {paint} from './metro-halls.js'
import {metroConnection} from './metro-landings.js'
import {nagoyaGate} from './subway-exit-plans.js'
import {nagoyaH,nagoyaS} from './station-plans-a.js'

function corridor(floor,start,end,title,path,from='stairs',to='gate'){
 const plan=paint(floor,start,end,title,path,[],from,to)
 for(const area of plan.areas)area[4]='paid'
 return plan
}
function platform(floor,start,end,title,points,areas,labels,tracks,device='stairs'){
 return {floor,start,end,title,points,areas,labels,tracks,marks:[[...points.at(-1),device]]}
}

// 栄 0625・0711。北端階段は東山線に通じる「北寄り階段」と別。
// 北端階段からはB1へ直接上がる。B2で乗り継ぐのは南西改札の中央階段。
function sakaeNorth(four,gate){
 const x=four?51:289,door=four?'1番ドア':'18番ドア'
 const entry=platform('B3',(four?'4':'3')+'番ホーム '+door,'北端階段',
  four?'降りて約10m直進し、右へ。左の分岐には入らず、そのまま北端階段へ':
   '降りて約11m直進。Y字の分岐を左へ約18m進み、北端階段へ',
  four?[[281,166],[165,166],[165,39]]:[[59,166],[188,166],[188,39]],
  four?[[223,9,78,189,'platform'],[146,147,93,38,'paid'],[146,19,38,166,'paid'],[25,104,140,38,'paid']]:
   [[39,9,78,189,'platform'],[96,147,112,38,'paid'],[169,19,38,166,'paid'],
    [193,155,30,30,'paid'],[202,164,30,30,'paid'],[211,173,30,30,'paid']],
  four?[[262,31,'4番線'],[261,139,door],[221,192,'約10m'],[91,123,'西寄り階段',12],[119,79,'約16m'],[109,39,'北端階段']]:
   [[78,31,'3番線'],[79,139,door],[128,192,'約11m'],[232,96,'約18m'],[284,181,'中央階段へ',12],[245,39,'北端階段']],
  [[[four?315:25,9],[four?315:25,198]]])
 if(!four)entry.hint='右側は中央階段・東山線へのエレベーター方面です。'
 const turn=four?'右':'左',last=four?'左':'右',distance=four?'約16m':'約14m'
 const exit={floor:'B1',start:entry.end,end:gate,title:'階段の先を約8m直進して'+turn+'へ。'+distance+'先を'+last+'へ曲がる',
  points:[[x,178],[x,96],[177,96],[177,42]],
  areas:[[30,76,280,40,'paid'],[30,96,42,100,'paid'],[268,96,42,100,'paid'],
   [156,42,42,54,'paid'],[124,6,106,36,'hall']],
  marks:[[51,178,'stairs'],[289,178,'stairs'],[177,42,'gate']],
  labels:[[177,20,gate],[51,200,'4番線から'],[289,200,'3番線から'],[four?96:244,143,'約8m'],
   [four?110:241,72,distance],[four?214:142,65,'約3m']]}
 return [entry,exit]
}

function sakaeSouthwest(four,ev,gate){
 const device=ev?'lift':'stairs',link=ev?'中央北寄りEV':'中央階段'
 const path=four?[[285,84],[248,84],[214,118],...(ev?[[135,118],[135,58],[176,58]]:[[55,118],[55,177]])]:
  [[56,138],[94,138],[129,103],[238,103],[238,174]]
 const cards=[platform('B3',(four?'4':'3')+'番ホーム 9番ドア',link,
  ev?'左斜めに進み、右手の通路に入ってすぐ右のEVへ':four?
   '左斜めに進み、EVの分岐を直進。突き当たりを左へ':'右手の誘導ブロックに沿って左斜めに進み、分岐を右へ',
  path,four?[[216,12,88,185,'platform'],[36,99,196,38,'paid'],[36,118,38,77,'paid'],[116,39,38,79,'paid'],[135,39,62,38,'paid']]:
   [[36,12,92,185,'platform'],[109,84,202,38,'paid'],[219,103,38,90,'paid']],
  four?[[261,31,'4番線'],[84,58,'EV'],[129,177,'中央階段']]:[[82,31,'3番線'],[228,58,'北端階段方面'],[164,174,'中央階段']],
  [[[four?317:23,12],[four?317:23,197]]],device)]
 if(!ev)cards.push(corridor('B2',link,'改札階への階段',
  four?'左へ約8m進み、もう一度左へ。奥の階段を上がる':
   'トイレの手前を右、さらに右へ。左に曲がって長い通路を進み、分岐を右へ',
  four?[62,52,62,166,245,166,245,31]:[301,91,301,175,229,175,229,65,123,65,82,106,42,106,42,14],
  'stairs','stairs'))
 cards.push(corridor('B1',cards.at(-1).end,gate,
  ev?'EVを降りて約3m先を左へ。通路の曲がりに沿って南西改札口へ':
   '階段を上がり右へ。約5m先を右に曲がり、通路に沿って南西改札口へ',
  ev?[270,37,130,37,130,95,187,152,187,211]:[62,114,62,37,163,37,163,95,220,152,220,211],device))
 return cards
}

// 既存の改札階の図に、同じ階段・EVにつながるホームの地図をつなぐ。
function sakae(code,dir,gate,ev){
 const up=dir==='up',meijo=code==='M05'
 const exit=metroConnection(code,meijo?'B2':'B1',gate,ev,[],dir)
 if(!exit)return
 const east=gate==='東改札口',west=gate==='西改札口'
 const device=ev?'東端のEV A':meijo?'南端階段':(east?'東端':west?'西端':'中央')+'階段'
 const x=up?112:228
 const y=up?152:55
 const path=ev?[...(up?[[101,y],[101,113],[144,113]]:[[78,y]]),[144,55],[241,55],[241,145],[292,145]]:
  east?(up?[[141,y],[141,119],[194,119],[194,74],[287,74]]:[[158,y],[158,87],[287,87]]):
  [[west?195:135,y],[west?195:135,103],[west?44:202,103]]
 const entry=meijo?platform('B3',up?'名城線4番ホーム':'名城線3番ホーム',device,
  (up?'左':'右')+'へ約12m。ホーム南端の階段を上がる',
  [[x,58],[up?49:291,58],[up?49:291,170]],
  [[14,35,120,157,'platform'],[206,35,120,157,'platform']],
  [[76,16,'4番 大曽根方面'],[264,16,'3番 金山方面'],[up?93:247,118,'約12m']],
  [[[150,35],[150,192]],[[190,35],[190,192]]]):
  platform('B2',up?'東山線2番ホーム':'東山線1番ホーム',device,
   ev?'東端階段の手前で1番線側へ。「東改札口」のEV Aへ':
    (up!==west?'右':'左')+'へ進み、'+device+'を上がる',path,
   [[13,37,314,136,'platform']],[[170,15,'1番 藤が丘方面'],[170,195,'2番 高畑方面']],
   [[[15,28],[325,28]],[[15,182],[325,182]]],ev?'lift':'stairs')
 exit.start=device
 return [entry,exit]
}

// 東西の島式ホーム。線路と改札階へ上がる設備を同じ図に載せる。
function island(floor,start,end,title,points,device){
 return platform(floor,start,end,title,points,[[13,37,314,136,'platform']],
  [[170,15,floor==='B4'?'3番 徳重方面':'1番 徳重方面'],[170,195,floor==='B4'?'4番 太閤通方面':'2番 太閤通方面']],
  [[[15,28],[325,28]],[[15,182],[325,182]]],device)
}

// 久屋大通 1101・1102。2番線は交通局の誘導ブロックの起点（3番ドア）を図示。
// 名城線から桜通の北側へは南改札から地下街を迂回せず北改札を使う。
function hisayaNorth(up,ev,gate){
 const link=ev?'北端EV':'北端階段'
 const start=up?'2番ホーム 3番ドア':'1番ホーム 18番ドア'
 const path=up?(ev?[[269,164],[172,164],[172,97],[148,73],[148,39]]:[[269,164],[100,164],[100,39]]):
  [[62,164],[229,164],[229,ev?90:39],[157,ev?90:39]]
 const entry=platform('B2',start,link,up?(ev?
  '3番ドア前から約4m進んで右へ。通路に沿って北端EVへ':
  '3番ドア前から約10m進んで右へ。左の下り階段を過ぎて北端階段へ'):
  '18番ドア前から約15m進んで左へ。約'+(ev?'4':'7')+'m先でもう一度左へ',
  path,up?[[205,10,94,185,'platform'],[80,145,152,38,'paid'],[80,21,40,144,'paid'],[9,86,90,36,'paid'],
   [129,20,62,105,'paid'],[153,105,38,62,'paid']]:
   [[39,10,85,185,'platform'],[107,145,142,38,'paid'],[210,20,39,145,'paid'],[139,20,91,38,'paid'],[139,71,91,38,'paid']],
  up?[[249,31,'2番線'],[250,130,'3番ドア'],[47,103,'下り階段',11],[52,39,'北端階段'],[190,39,'EV']]:
   [[79,31,'1番線'],[80,130,'18番ドア'],[301,39,'北端階段'],[284,90,'EV']],
  [[[up?315:25,9],[up?315:25,197]]],ev?'lift':'stairs')
 if(up)entry.hint='1番ドアから降りたら、ホームを電車の後ろの方へ歩いて3番ドア前の誘導ブロックへ。'
 const concourse=corridor('B1',link,gate,(ev?(up?'EVを降りてすぐ左へ。':'EVを降りて左へ進み、突き当たりを左へ。'):
  (up?'踊り場を右へ。上がった先を右に曲がり、':'階段の先を左に曲がり、')+'約7m先を左へ。')+'スロープを下りて左斜め前の改札へ',
  [...(ev&&up?[49,34,49,147]:[up?37:196,34,112,34,112,147]),252,147,296,103],ev?'lift':'stairs')
 concourse.labels.push([202,188,'下りスロープ',12])
 return [entry,concourse]
}

// 久屋大通 1101・1102。桜通線からは名城線2番ホームを経由。
// 中央東寄りEVはB3を通過し、B2で別のEVに乗り継ぐ。
function hisaya(sakura,up,ev,gate){
 const cards=[],device=ev?'lift':'stairs',second=sakura||up
 const end=ev?'中央北寄りEV':'中央北寄り階段'
 if(sakura){
  const link=ev?'中央東寄りEV':'中央西寄り階段'
  cards.push(island('B4',up?'桜通線4番ホーム':'桜通線3番ホーム',link,
   ev?'名城線2番ホームへ向かうEVに乗る':(up?'右':'左')+'に曲がって中央西寄り階段を上がる',
   ev?(up?[[249,156],[249,109],[187,109]]:[[49,51],[49,126],[118,126],[162,82],[258,82],[258,145],[201,145]]):
    [[71,up?158:52],[71,105],[169,105]],device))
  if(!ev)cards.push(corridor('B3',link,'名城線への階段',
   '左に曲がり、西改札口への分岐を右へ。約11m先を右、次を左へ',
   [42,up?182:135,106,up?182:135,106,41,218,41,218,99,292,99],'stairs','stairs'))
 }
 const path=sakura?(ev?[[96,57],[184,57],[184,130],[96,130]]:
  [[94,36],[207,36],[207,105],[62,105],[62,171],[126,171]]):
  up?(ev?[[265,166],[112,166],[112,59],[49,59]]:[[265,166],[112,166],[112,99],[175,99]]):
   ev?[[73,101],[260,101]]:[[73,169],[166,169],[250,85],[250,37],[194,37]]
 const entry=platform('B2',sakura?cards.at(-1).end:up?'名城線2番ホーム':'名城線1番ホーム',end,
  sakura?(ev?'EVを降りて右、もう一度右へ。南改札口へのEVに乗り継ぐ':
   '2番ホームで電車には乗らず、正面の突き当たりを右へ。約10m進み、右、左、左の順に曲がる'):
   up?(ev?'約14m先を右。階段の分岐を過ぎて左のEVへ':'約14m先を右へ。約3m先でもう一度右へ'):
    ev?'約10m直進し、中央北寄りEVへ':'通路の先で左斜めに進み、左の階段へ',
  path,[[26,12,264,186,'platform']],[[second?225:146,second?(sakura&&ev?166:136):60,second?'名城線2番線':'名城線1番線',12]],
  [[[second?306:13,12],[second?306:13,198]]],device)
 if(sakura)entry.marks.unshift([...path[0],device])
 cards.push(entry)
 const last=[124,156,124,101,40,101]
 const exit=ev?(second?[161,46,260,46,260,156,40,156]:[301,156,...last]):
  [...(second?[145,45,172,45,196,21,255,21]:[308,45,284,45,260,21,205,21]),second?255:205,156,...last]
 cards.push(corridor('B1',end,gate,ev&&second?'EVを降りて右、突き当たりを右。約7m先が南改札口':
  (ev?'約34m直進':(second?'右':'左')+'へ曲がり、突き当たりを右に約22m')+'。右、左の順に曲がり、南改札口へ',exit,device))
 return cards
}

// 国際センター 1170・1172。中央西寄りのエスカレーター・EVは改札階直通。
function kokusai(up,ev,gate){
 const start=ev?'ホームのEV':'上りエスカレーター',device=ev?'lift':'escalator'
 const x=ev?197:68
 return [island('B3',up?'桜通線2番ホーム':'桜通線1番ホーム',start,start+'で改札階へ',
  [[x,up?154:52],[x,105],[x+65,105]],device),
 corridor('B1',start,gate,(ev?'約2m先を左':'約8m先を右')+'へ。突き当たりを左、約13m先を左へ',
  [ev?162:37,56,101,56,101,162,270,162,270,56],device)]
}

// 名古屋 4207・4208。乗り換え案内と共通のホーム図から、目的の改札へ。
function nagoya(sakura,dir,info,gate){
 const {board}=info
 const ev=!!board?.liftNote,device=ev?'lift':'stairs'
 if(!sakura){
  if(gate==='北改札口'||gate==='中改札口'){
   const cards=nagoyaGate(dir,board,gate)
   if(gate==='中改札口'&&(String(info.number)==='4'||['DN中','GW北'].includes(info.way.path?.[0]?.id))){
    const first=dir==='up'&&!ev
    const path=first?[278,20,278,74]:ev?[292,118,292,144,252,144,252,184,171,184,171,74]:
     [252,218,252,184,171,184,171,74]
    cards[1]=corridor('B1',cards[0].end,gate,'桜通線への階段を過ぎて右へ。中改札北口から出る',
     [...path,61,74,61,20],device)
   }
   return cards
  }
  if(gate!=='南改札口')return
  const entry=nagoyaH(dir,'南','stairs','南端の階段','ホームの南端まで進み、階段を上がる')
  return [entry,corridor('B1',entry.end,gate,'階段を上がり、正面へ約13m。南改札南口を出る',[170,36,170,155])]
 }
 const east=gate==='東改札口'
 if(!east&&gate!=='西改札口')return
 const side=east?'東端':'西寄り'
 const entry=nagoyaS(dir,east?'東':'西',device,side+(ev?'のEV':'の階段'),side+'の「'+gate+'」の表示へ')
 const path=east?(ev?[35,160,125,160,125,101,168,101]:[45,101,168,101]):
  ev?[292,153,238,153,199,114,153,114]:[164,114,238,114]
 if(east)path.push(168,39,253,39,300,86)
 else path.push(path.at(-2),39,42,39)
 return [entry,corridor('B2',entry.end,gate,east?
  (ev?'EVを出て左、右と進み、もう一度左へ。':'約11m先を左へ。')+'すぐ右に曲がり、右斜め前の改札へ':
  (ev?'EVを出て右斜めに進み、分岐を右へ。':'階段の先を左へ。')+'すぐ左に曲がり、約14m直進',path,device)]
}

export function metroGatePlans(ride,info,lift){
 const {dir,to:{code}}=ride,gate=info.way?.gate
 if(!gate||!['up','down'].includes(dir))return
 const up=dir==='up',ev=!!info.board?.liftNote
 let cards
 if(code==='M05'&&gate==='北改札口')cards=sakaeNorth(up,gate)
 if(code==='M05'&&gate==='南西改札口')cards=sakaeSouthwest(up,up&&ev,gate)
 if(code==='H10'||code==='M05'&&gate==='南改札口')cards=sakae(code,dir,gate,ev)
 if(code==='S03'&&gate==='改札口')cards=kokusai(up,ev,gate)
 if(code==='M06'&&gate==='北改札口')cards=hisayaNorth(up,ev,gate)
 if((code==='M06'||code==='S05')&&gate==='南改札口')cards=hisaya(code==='S05',up,ev,gate)
 if(code==='H08'||code==='S02')cards=nagoya(code==='S02',dir,info,gate)
 if(!cards)return
 // 曲がり角がある場合は、乗降口からの動線と距離を図の説明にまとめる。
 if(code==='M06'||code==='M05'&&gate!=='南改札口')cards[0].gatePlan=true
 if(lift&&!ev)cards[0].hint=['階段を使う経路です。',cards[0].hint].filter(Boolean).join(' ')
 return cards
}

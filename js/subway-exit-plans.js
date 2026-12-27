// 名古屋市交通局「音声読み上げ対応アクセスガイド」の駅別ホーム・改札口・出入り口案内。
// 各コメントの数字は https://www.kotsu.city.nagoya.jp/rp/reader/trp0001212.htm 等の下4桁。
// 矢印は通路と分岐を上から見た略図。北が上。地上に出た後の向きとは分けて示す。
import {exitLabel} from './exits.js'
const stairs='stairs',lift='lift',es='escalator',gate='gate'
const paid=(x,y,w,h)=>[x,y,w,h,'paid']
const hall=(x,y,w,h)=>[x,y,w,h,'hall']
const out=(x,y,w,h)=>[x,y,w,h,'outside']
const room=(x,y,w,h)=>[x,y,w,h,'room']
function sheet(floor,start,end,title,points,areas,labels,marks=[],first=gate,last=stairs,h=206,hint){
 return {floor,start,end,title,h,hint,points,areas,labels,marks:[
  ...(first?[[...points[0],first]]:[]),...marks,...(last?[[...points.at(-1),last]]:[])
 ]}
}

// 自由ヶ丘 1207,1210,1212。相対式ホーム。階段経路ではB2で進む方向が逆になる。
function jiyugaoka(dir,number,ev,board){
 const maps=[]
 const west=dir==='down',north=west?board?.door!==13:board?.door!==6
 const label=west?'1番 大曽根方面':'2番 本山方面'
 const k=ev?lift:north?es:stairs
 const link=ev?'ホーム北寄りのEV':north?'上りエスカレーター':'中央南寄り階段'
 const known=dir==='up'||dir==='down'
 if(known){
  const x=west?57:283,y=ev||!north?70:157
  maps.push({...sheet('B3',label,link,ev?'ホーム北寄りのEVで改札階へ':north?'中央北寄りから地下2階へ':'中央南寄りから地下2階へ',
   [[west?116:224,ev||!north?146:68],[x,ev||!north?146:68],[x,y]],
   [[15,36,115,150,'platform'],[210,36,115,150,'platform']],
   [[74,17,'1番 大曽根方面'],[267,17,'2番 本山方面']],[],null,k),
   tracks:[[[151,36],[151,186]],[[189,36],[189,186]]]})
  if(!ev)maps.push(sheet('B2',link,'改札階へのエスカレーター',
   (west===north?'左':'右')+'へ進み、'+(west?'左':'右')+'の上りへ',
   [[x,north?56:166],[x,110],[151,110],[151,42]],
   [paid(30,24,54,169),paid(256,24,54,169),paid(45,85,244,50),paid(101,14,107,96)],
   [[148,157,'改札階へ'],[264,17,'2番線側',11],[61,17,'1番線側',11]],
   [[117,42,stairs],[184,42,es]],k,es))
  const bp=ev?west?[[46,142],[46,178],[98,178],[98,126],[153,126],[153,80],[183,50],[269,50]]:
   [[288,123],[288,171],[220,171],[220,106],[107,106],[107,73],[130,50],[269,50]]
   :[[114,168],[114,83],[147,50],[269,50]]
  maps.push(sheet('B1',ev?link:'改札階へのエスカレーター','改札口','改札口の表示に沿って進む',bp,
   [paid(23,22,246,174),paid(186,92,126,104),hall(269,21,54,59)],
   [[243,16,'改札口']],[],ev?lift:es,gate))
 }
 if(number==='1'){
  maps.push(sheet('B1','改札口','1番出口','改札を出て左。券売機の先を左へ',
   [[205,178],[273,178],[273,51],[127,51],[127,151],[36,151]],
   [paid(161,149,44,53),hall(205,151,96,51),hall(250,27,50,171),hall(104,28,170,46),
    hall(104,47,45,124),hall(15,129,105,44),room(174,86,72,35)],
   [[215,102,'券売機'],[68,69,'約40m'],[63,181,'1番出口'],[156,16,'トイレ',11]],[[206,14,'wc']],gate,stairs))
 }else{
  maps.push(sheet('B1','改札口',ev?'2番出口側の地上行きEV':'2番出口',
   ev?'改札を出て右、通路の奥のEVへ':'改札を出て右。角を2回左に曲がる',
   [[55,105],[120,105],[120,165],[201,165],[201,80],...(ev?[[201,31]]:[[244,80],[277,47]])],
   [paid(10,79,45,56),hall(55,82,88,47),hall(94,20,48,166),hall(96,143,130,46),
    hall(177,11,49,165),hall(202,57,78,46),hall(252,22,75,80)],
   [[64,32,'1番出口へ',11],[148,29,'地上EV',11],[287,14,'2番出口'],[267,148,'駅前広場へ']],
   [[303,61,es],ev?[277,47,stairs]:[201,31,lift]],gate,ev?lift:stairs,206,
   ev?'階段への右分岐を通り過ぎて直進。':'通路を約12m進んで右へ。階段の右隣は上りエスカレーター。'))
 }
 return maps
}

// 吹上 1181,1184。神沢 1216,1219。堀田 1277,1279。熱田神宮西 1285,1287。
function passages(code,n,ev){
 if(code==='S09'&&n==='5')return sheet('B1','南改札口','5番出口','改札を出て右へ約60m。突き当たりを左へ',
  [[287,165],[238,165],[238,88],[157,88],[124,55],[37,55]],
  [paid(287,140,43,51),hall(213,64,74,126),hall(124,65,112,47),hall(14,30,150,57)],
  [[194,149,'約60m'],[88,98,'上りスロープ',11],[68,14,'5番出口'],[280,121,'南改札口',12]],
  [],gate,stairs,206,'スロープから階段を上がる。吹上ホールは出口から約370m先の左側。')
 if(code==='S20'&&n==='1')return sheet('B1','改札口',ev?'1番出口側のEV':'1番出口',
  '改札を出て右へ。トイレの先で道なりに右へ',
  [[286,76],[286,154],[148,154],[90,96],[90,59],ev?[36,59]:[90,27]],
  [paid(263,23,47,53),hall(263,76,47,100),hall(127,130,168,46),hall(66,11,47,115),
   hall(67,75,99,81),hall(13,35,88,46)],[[152,27,'1番出口'],[40,99,'EV'],[219,183,'約70m'],[223,111,'トイレ',11]],
  [[180,112,'wc']],gate,ev?lift:stairs)
 if(code==='S20'&&n==='2')return sheet('B1','改札口',ev?'2番出口側のEV':'2番出口',
  '改札を出て左。券売機の先を右へ',
  [[63,55],[63,98],[223,98],[223,150],ev?[289,150]:[223,187]],
  [paid(35,10,56,45),hall(36,55,51,64),hall(51,76,196,45),hall(201,76,46,129),hall(223,127,90,46),room(124,23,66,41)],
  [[153,43,'券売機'],[288,111,'EV'],[161,184,'2番出口']],[],gate,ev?lift:stairs)
 if(code==='M25'&&n==='2')return sheet('B1','改札口','2番出口','改札の先を右へ。トイレを過ぎたら左へ',
  [[85,152],[85,110],[261,110],[261,37]],
  [paid(58,152,55,48),hall(64,89,44,63),hall(19,87,264,46),hall(238,14,46,164)],
  [[250,193,'3番出口へ',11],[292,15,'2番出口',11],[130,66,'トイレ']],[[184,66,'wc']])
 if(code==='M27'&&n==='2')return sheet('B1','改札口','2番出口','改札の先を左へ。トイレの先の十字路を直進',
  [[63,61],[63,135],[237,135],[300,72]],
  [paid(37,10,52,51),hall(39,61,49,95),hall(50,112,211,47),hall(185,36,47,150),hall(226,51,96,87)],
  [[117,90,'トイレ'],[201,20,'1番出口へ',11],[284,38,'2番出口'],[88,180,'熱田神宮方面']],[[165,90,'wc']])
 // 大須観音 1095,1098
 if(code==='T08'&&n==='エレベーター出口')return sheet('B1','改札口',n,'券売機を過ぎて約20m直進し、左へ',
  [[136,47],[136,72],[113,95],[113,166],[260,166],[260,125]],
  [paid(110,8,54,39),hall(91,47,68,79),hall(90,77,46,124),hall(106,143,176,48),hall(236,103,48,64),room(13,84,67,43)],
  [[49,107,'券売機'],[251,82,'地上行きEV']],[],gate,lift)
}


// 上小田井 5489,5491。地上の南北両改札はいずれも南向きに出場。
function kamiotai(n){
 const west=n.endsWith('（西側）')
 if(['北口（西側）','北口（南側）'].includes(n))return sheet('1F','北改札口',n,
  west?'改札の先の十字路を右へ':'十字路を直進してスロープを下りる',
  [[177,48],[177,99],west?[42,99]:[177,182]],
  [paid(152,9,50,39),hall(154,48,46,145),hall(25,76,254,47),room(235,26,72,38)],
  [[76,61,'平田通学線'],[271,45,'券売機'],[264,150,'スロープ'],[267,185,'国道302号側']],[],gate,null)
 if(['南口（西側）','南口（東側）'].includes(n))return sheet('1F','南改札口',n,
  west?'突き当たりを右へ。市バスターミナル側へ':'突き当たりを左へ。券売機の前を通る',
  [[150,55],[150,138],[west?37:303,138]],
  [paid(123,9,54,46),hall(128,55,44,102),hall(18,115,305,47),room(187,67,90,38)],
  [[231,86,'券売機'],[76,181,'市バス方面'],[266,181,'南口 東側']],[],gate,null)
}

// 赤池 1156,1159。2番出口は一度下り、地下通路から上る。
function akaike(n,ev){
 if(n==='1')return [sheet('B1','西改札口',ev?'1番出口側のEV':'1番出口',
  '券売機の前で左へ。トイレの手前で右へ',
  [[57,139],[137,139],[137,72],...(ev?[[218,72],[218,25]]:[[278,72],[278,143]])],
  [paid(11,115,46,46),hall(57,116,101,47),hall(114,50,47,104),hall(89,50,212,46),
   hall(195,9,47,68),hall(255,68,46,98),room(98,166,78,33)],
  [[135,182,'券売機'],[58,37,'トイレ'],[269,28,'EV'],[277,185,'1番出口']],
  [[65,72,'wc'],ev?[278,143,stairs]:[218,25,lift]],gate,ev?lift:stairs)]
 if(n==='2')return [
  sheet('B1','東改札口','2番出口への下り階段','改札の先を左へ。奥の右側の階段を下りる',
   [[57,153],[181,153],[181,109],[151,79],[151,42],[271,42]],
   [paid(9,128,48,50),hall(57,129,148,47),hall(158,82,47,74),hall(128,18,48,99),hall(149,19,143,46)],
   [[105,110,'案内板',11],[256,86,'下り階段']],[[140,109,'info']]),
  sheet('地下通路','2番出口への下り階段','2番出口','約18m直進し、正面の階段を上がる',
   [[45,79],[295,79]],[hall(18,45,301,68)],[[170,25,'約18m'],[49,137,'改札から'],[292,137,'地上へ']],[],stairs,stairs,160)]
 if(n==='3')return [sheet('B1','東改札口','3番出口','改札の先を右へ。券売機を過ぎ、右手の階段へ',
  [[60,51],[248,51],[248,164],[139,164]],
  [paid(12,28,48,46),hall(60,27,211,47),hall(226,35,45,150),hall(119,143,147,45),room(133,83,72,46)],
  [[170,106,'券売機'],[75,163,'3番出口']])]
}

// 東山公園 0872,0885
function higashiyama(n,ev){
 if(n==='1'||n==='4')return sheet('B1','西改札口',exitLabel(n),
  '改札の先を右、次も右。「1・4」の通路の突き当たりを'+(n==='1'?'右':'左')+'へ',
  [[203,44],[266,44],[266,114],[83,114],...(n==='1'?[[83,62],[51,30]]:[[83,181]])],
  [paid(153,21,50,48),hall(203,20,87,49),hall(244,36,45,101),hall(62,91,251,45),
   hall(61,40,46,161),hall(27,9,68,67)],
  [[108,19,'1番出口',11],[136,179,'4番出口'],[173,145,'約36m',12]],[[n==='1'?83:51,n==='1'?181:30,stairs]])
 if(n==='2')return sheet('B1','東改札口','2番出口','トイレの手前を左へ。券売機の先を右へ',
  [[55,130],[163,130],[163,64],[241,64],[270,35],[305,35]],
  [paid(11,107,44,46),hall(55,108,130,45),hall(141,41,45,146),hall(160,42,112,45),
   hall(240,12,86,58),room(51,44,73,46)],
  [[87,67,'券売機'],[215,176,'トイレ'],[268,108,'2番出口']],[[163,177,'wc']])
 if(n==='3')return sheet('B1','東改札口',ev?'東山動植物園側のEV':'3番出口',
  ev?'改札の先で右、次も右。左手のEV通路へ':'改札の先で右、次も右。券売機の先を左へ',
  [[190,37],[277,37],[277,105],[216,105],[196,85],[159,85],...(ev?[[159,132],[208,181]]:[[63,85],[63,179]])],
  [paid(147,14,43,46),hall(190,14,110,47),hall(254,33,46,94),hall(174,64,106,63),
   hall(41,63,150,45),hall(41,91,44,111),hall(137,93,44,68),hall(144,121,85,81)],
  [[89,37,'券売機'],[111,174,'3番出口',11],[279,181,'地上EV']], [ev?[63,179,stairs]:[208,181,lift]],gate,ev?lift:stairs)
}

// 上社 0920,0917。本郷 0898,0915
function kamiyashiro(n){
 const one=n==='1',two=n==='2'
 if(one||n==='4')return sheet('1F','西改札口',exitLabel(n),
  one?'券売機を過ぎ、4番出口の先を右へ':'券売機を過ぎて左へ。階段を下りる',
  [[286,83],[252,83],[219,116],[132,116],...(one?[[73,116],[73,59],[48,34]]:[[132,182]])],
  [paid(286,57,45,51),hall(201,60,85,77),hall(51,94,169,45),
   hall(51,36,45,74),hall(24,13,59,57),hall(110,112,45,90),room(151,47,66,40)],
  [[185,67,'券売機'],[107,21,'1番出口'],[201,183,'4番出口']],one?[[132,182,stairs]]:[],gate,one?null:stairs)
 if(two||n==='3')return sheet('1F','東改札口',exitLabel(n),
  two?'券売機とトイレの先で左へ':'トイレを過ぎたら右へ。スロープは階段の右側',
  [[52,73],[83,73],[119,109],[276,109],[276,two?32:182]],
  [paid(9,50,43,45),hall(52,49,63,53),hall(79,64,63,64),hall(96,86,202,46),
   hall(254,9,46,193),room(117,19,72,43)],
  [[153,41,'券売機'],[145,155,'トイレ'],[219,32,'2番出口'],[219,186,'3番出口']],[[196,155,'wc']],gate,two?null:stairs)
}
function hongo(n){
 const west=n==='1'
 if(!west&&n!=='2')return
 return sheet('1F',west?'西改札口':'東改札口',exitLabel(n),
  west?'正面の階段を下り、名東区役所方面へ':'正面の階段を下りたら左が市バスターミナル',
  west?[[282,85],[242,85],[207,115],[122,115],[90,84],[40,84]]:
   [[53,114],[117,114],[148,86],[299,86]],
  [paid(west?282:8,west?61:90,45,48),hall(west?15:53,60,268,80),room(133,west?12:145,82,45)],
  [[173,west?34:167,'券売機'],[west?58:279,149,exitLabel(n),12]])
}


// 藤が丘 0925,0929,0931。駅の改札階は屋外より少し高い同一の地上1階。
// 北改札の方位は1番降車専用ホームからの案内で確認。2番より先は目的地で分岐する。
function fujigaoka(n,ev){
 if(n==='2')return sheet('1F','北改札口','2番出口','北改札口を出て、正面の2番出口へ',
  [[165,148],[165,46]],[paid(121,148,88,49),hall(120,26,90,122),out(12,12,316,38)],
  [[170,14,'2番出口'],[62,78,'市バス方面'],[277,78,'リニモ方面'],[65,163,'北改札口']],[],gate,null)
 if(n!=='1'&&n!=='3')return
 const west=n==='1'
 if(ev&&!west)return sheet('1F','南改札口','3番出口側のEV','券売機の先を左へ。EVで地上へ',
  [[54,49],[54,85],[84,115],[130,115],[130,154],[264,154],[264,187]],
  [paid(31,7,46,42),hall(31,49,46,68),hall(45,76,63,60),hall(71,92,82,46),hall(107,110,46,85),
   hall(118,133,169,43),hall(241,143,46,62),room(171,75,64,54)],
  [[202,101,'券売機'],[262,45,'地上EV']],[],gate,lift)
 return sheet('1F','南改札口',exitLabel(n),
  '南改札の先の階段を下り、'+(west?'右':'左')+'のスロープへ',
  [[104,44],[104,71],[134,101],[175,101],[175,137],[175,181],...(west?[[42,181]]:[[210,199],[285,199]])],
  [paid(81,6,46,38),hall(81,44,46,54),hall(83,60,74,62),hall(111,78,86,44),
   hall(153,100,46,102),hall(22,159,198,44),hall(188,177,123,44),room(216,76,67,50)],
  [[249,101,'券売機'],[54,133,'1番出口'],[271,155,'3番出口']],[[175,137,stairs]],gate,null,234)
}

// 名古屋 4208,4209。中改札口からは中改札南口の経路を使う。
function nagoya(n){
 if(n==='8')return sheet('B1','中改札南口','8番出口','改札の先を左、すぐ右へ。約60m進んで右へ',
  [[127,44],[127,87],[220,87],[220,174],[48,174]],
  [paid(104,8,46,36),hall(103,44,47,62),hall(107,65,134,45),hall(198,29,45,174),hall(26,152,284,46)],
  [[175,127,'約60m',12],[268,13,'券売機',11],[277,138,'5・6番へ',11],[45,140,'8番出口',11]])
 if(n==='9')return sheet('B1','北改札口','9番出口','改札の先の突き当たりを左、約27m先で右へ',
  [[270,61],[180,61],[180,162],[42,162]],
  [paid(270,38,55,46),hall(158,39,112,45),hall(158,10,46,182),hall(17,140,246,46),room(223,91,74,35)],
  [[260,109,'券売機'],[101,110,'約27m'],[47,194,'9番出口',11]])
}


// 上社 0920,0921／本郷 0898,0923。東西に延びる相対式の高架ホーム。
// 上社の西階段は東向き、本郷の西階段は西向き。本郷の中央階段は東改札側に下りる。
function elevatedH(code,dir,board,end){
 const north=dir==='down',east=end==='東改札口',hongo=code==='H21'
 const central=hongo&&east&&board?.door===(north?10:7)
 const ev=!!board?.liftNote
 if(ev&&hongo&&!east)return []
 const link=ev?'中央のEV':central?'中央階段':east?'東寄り階段':'西寄り階段'
 const label=north?'1番 藤が丘方面':'2番 高畑方面'
 const y=north?41:165
 const equipment=ev?lift:stairs
 const x=ev||central?170:east?244:96
 const goingEast=central||!hongo&&!east
 const p=ev&&!hongo?[[170,north?72:134],[170,y]]:[
  [x+(goingEast?-55:55),north?72:134],[x+(goingEast?-55:55),y],[x,y]]
 const plat={...sheet('2F',label,link,link+'から1階へ',p,
  [[14,12,312,73,'platform'],[14,121,312,73,'platform']],
  [[north?230:101,north?172:35,label]],
  [],null,equipment),tracks:[[[15,95],[325,95]],[[15,111],[325,111]]]}
 const fork=east?208:132,gy=north?156:50
 const path=ev?(hongo?[[35,y],[98,y],[98,gy+20],[186,gy+20],[206,gy]]:[[170,y],[170,north?83:123],[fork,north?83:123],[fork,gy]])
  :[[fork+(goingEast?-65:65),y],[fork,y],[fork,gy]]
 path.push([east?292:48,gy])
 const deck=sheet('1F',link,end,end+'の表示に沿って進む',path,
  [paid(27,15,286,184),hall(east?292:8,gy-24,40,48)],
  [[east?260:80,gy+(north?-39:39),end]],[],equipment,gate)
 return [plat,deck]
}

// 藤が丘 0925,0929。1番線のみ降車可能。中央階段と南寄り階段は1階で向かい合う。
function fujigaokaGate(board,end){
 const north=end==='北改札口',ev=!!board?.liftNote
 const link=ev?'ホーム中央南寄りのEV':north?'中央階段':'南寄り階段'
 const equipment=ev?lift:stairs
 const pt=ev?[[147,75],[74,75],[46,103],[46,142]]:
  north?[[147,52],[88,52],[88,100]]:[[147,159],[88,159],[88,111]]
 const plat={...sheet('2F','1番 降車専用',link,link+'から1階へ',pt,
  [[15,27,145,157,'platform'],[217,27,108,157,'platform']],
  [[84,13,'1番 降車専用'],[269,13,'2番 乗車専用']],north&&!ev?[[50,100,es]]:[],null,equipment),
  tracks:[[[178,27],[178,184]],[[199,27],[199,184]]]}
 const path=ev?[[34,176],[52,158],[85,158],[85,103]]:[[85,north?45:165],[85,103]]
 path.push(...(north?[[241,103],[241,34]]:[[164,103],[164,170]]))
 const deck=sheet('1F',link,end,north?'階段を下りて左、奥の分岐を左へ':ev?'EVを出て右斜めへ。南改札口の表示へ':'階段を下りて右、次の分岐も右へ',path,
  [paid(11,31,285,166),hall(218,8,46,26),hall(141,170,46,34)],
  [[188,35,'北改札口'],[225,172,'南改札口']],[],equipment,gate)
 return [plat,deck]
}


// 東山公園 0872,0876／堀田 1277,1278。島式ホームの上段が1番線。
function islandH(code,dir,board,end){
 const hotta=code==='M25',north=dir==='down',ev=!!board?.liftNote
 const east=hotta||end==='東改札口'
 if(ev&&!hotta&&east)return []
 const link=ev?'ホーム中央のEV':hotta?'中央東寄り階段':east?'東端階段':'中央西寄り階段'
 const label=hotta?['1番 新瑞橋方面','2番 金山方面']:['1番 藤が丘方面','2番 高畑方面']
 const x=ev?170:hotta?207:east?262:106
 const y=north?59:148
 const path=ev?(hotta?[[214,y],[214,89],[170,89],[170,124]]:[[247,y],[247,102],[170,102]]):
  [[x+(hotta?69:-69),y],[x+(hotta?69:-69),119],[x,119]]
 const k=ev?lift:stairs
 const plat={...sheet('B2',label[north?0:1],link,link+'で改札階へ',path,
  [[13,44,314,120,'platform']],[[170,14,label[0]],[170,193,label[1]]],
  ev?[]:[[x,84,es]],null,k),tracks:[[[14,33],[326,33]],[[14,175],[326,175]]]}
 if(hotta)return [plat,sheet('B1',link,end,ev?'EVを出て左へ。続いて右へ':'階段を上がり、EVの先で右へ',
  [...(ev?[[207,176]]:[[286,127]]),[207,127],[109,127],[109,44]],
  [paid(28,44,282,151),hall(86,7,46,37)],
  [[173,44,'改札口'],[250,175,'EV']],ev?[]:[[207,175,lift]],k,gate)]
 return [plat,sheet('B1',link,end,east?'左斜めに曲がる通路の先が東改札口':'西改札口の表示に沿って進む',
  east?[[39,145],[116,145],[183,78],[281,78]]:
   ev?[[109,93],[180,93],[180,151],[281,151]]:[[39,93],[89,93],[89,47],[180,47],[180,151],[281,151]],
  [paid(14,18,267,163),hall(281,east?54:127,46,48)],
  [[264,east?39:112,end]],ev||east?[]:[[139,93,lift]],k,gate)]
}

// 大須観音 1095,1097／熱田神宮西 1285,1286。相対式。階段はホームによって向きが違う。
// 熱田神宮西の番線表記は交通局の案内に揺れがあるため、行先で示す。
function sideM(code,dir,board,end){
 const osu=code==='T08',east=dir==='down',ev=!!board?.liftNote
 const label=osu?['2番 伏見方面','1番 赤池方面']:['金山・栄方面','新瑞橋・八事方面']
 const north=osu&&east
 const link=ev?'ホームのEV':north?'中央北寄り階段':'中央南寄り階段'
 const x=east?260:80
 const south=ev?osu:north
 const p=ev&&!osu?[[east?295:45,108],[east?242:98,108]]:
  [[east?224:116,south?70:152],[x,south?70:152],[x,south?143:79]]
 const k=ev?lift:stairs
 const plat={...sheet('B2',label[east?1:0],link,link+'で地下1階へ',p,
  [[15,36,115,150,'platform'],[210,36,115,150,'platform']],
  [[74,17,label[0]],[267,17,label[1]]],ev?[]:[[east?297:43,p.at(-1)[1],es]],null,k),
  tracks:[[[151,36],[151,186]],[[189,36],[189,186]]]}
 const mid=osu?201:130
 const path=ev?osu?(east?[[270,131],[270,79]]:[[40,135],[85,135],[141,79]]):
  (east?[[284,99],[254,99],[234,79]]:[[49,79]]):
  [[east?276:54,north?32:140],[east?276:54,79]]
 path.push([mid,79],[mid,172])
 return [plat,sheet('B1',link,end,'改札口の表示に沿って進む',path,
  [paid(17,10,305,162),hall(mid-24,172,48,32)],[[mid+(osu?-61:61),173,'改札口']],[],k,gate)]
}

// 上小田井 5489,5490。鶴舞線の2番線または3番線から両改札へ。
function kamiotaiGate(dir,board,end){
 const west=dir==='up',north=end==='北改札口',ev=!!board?.liftNote
 if(north&&ev)return []
 const link=ev?'南寄りのEV':north?'北寄り階段':'南寄り階段'
 const x=west?90:250,edge=west?135:205
 const y=north?59:157
 const k=ev?lift:stairs
 const p=ev?[[edge,37],[edge,108],[x,108],[x,171]]:[[edge,107],[x,107],[x,y]]
 const plat={...sheet('2F',west?'2番線':'3番線',link,link+'から1階へ',p,
  [[39,27,112,165,'platform'],[189,27,112,165,'platform']],
  [[92,14,'1・2番線'],[248,14,'3・4番線']],[],null,k),
  tracks:[[[22,27],[22,192]],[[163,27],[163,192]],[[177,27],[177,192]],[[318,27],[318,192]]]}
 const gx=west?51:272,gy=north?41:97
 return [plat,sheet('1F',link,end,end+'の表示に沿って進む',
  [[gx,north?104:ev?155:39],[gx,gy],[186,gy],[186,172]],
  [paid(23,12,290,160),hall(162,172,48,34)],[[west?247:118,172,end]],[],k,gate)]
}

// 赤池 1156,1157。1・2番線は同じ島式ホーム。東改札への階段はホーム東端。
function akaikeGate(dir,board,end){
 const north=dir==='down',east=end==='東改札口',ev=!!board?.liftNote
 if(ev&&east)return []
 const link=ev?'中央西寄りのEV':east?'東端階段':'中央階段'
 const k=ev?lift:stairs
 const y=north?61:145
 const start=north?'1・2番線':'3・4番線'
 const plat={...sheet('B2',start,link,east?'東改札口の表示に沿ってホームの端へ':link+'で地下1階へ',
  east?[[131,y],[287,y]]:[[240,y],[ev?102:167,y]],
  [[15,26,310,69,'platform'],[15,111,310,69,'platform']],
  [[72,12,'1・2番線'],[72,196,'3・4番線']],[],null,k),
  tracks:[[[15,22],[325,22]],[[15,103],[325,103]],[[15,184],[325,184]]]}
 const path=east?[[44,north?41:165],[162,north?41:165],[162,103],[290,103]]:
  [...(ev?[[163,north?80:126]]:[[237,north?67:140],[173,north?67:140],[173,north?32:174]]),
   [68,ev?north?80:126:north?32:174],[68,north?138:59],[217,north?138:59],[240,north?161:82],[290,north?161:82]]
 return [plat,sheet('B1',link,end,end+'の表示に沿って進む',path,
  [paid(14,10,276,184),hall(290,path.at(-1)[1]-23,45,46)],
  [[274,north?33:173,end]],[],k,gate)]
}


// 名古屋 4207,4208。1・2番線の停車位置は南北にずれている。9番は北端、8番は中改札へ。
export function nagoyaGate(dir,board,end){
 const up=dir==='up',ev=!!board?.liftNote,north=end==='北改札口'
 const link=north?ev?'北端のEV':'北端寄り階段':ev?'中央のEV':up?'中央北寄り階段':'中央階段'
 const k=ev?lift:stairs
 const p=north?(up?[[108,78],[165,78],[165,32]]:[[232,162],[119,162],[119,78],[165,78],[165,32]]):
  ev?(up?[[108,114],[190,114],[190,78]]:[[232,162],[119,162],[119,114],[190,114],[190,78]]):
  up?[[108,67],[165,67],[165,113]]:[[232,162],[165,162],[165,117]]
 const plat={...sheet('B2',up?'2番 高畑方面':'1番 藤が丘方面',link,link+'で地下1階へ',p,
  [[92,10,156,186,'platform']],[[41,42,'2番'],[41,66,'高畑方面'],[298,135,'1番'],[298,159,'藤が丘方面',12]],
  [],null,k),tracks:[[[79,16],[79,115]],[[261,119],[261,193]]]}
 const path=north?(ev?[[268,34],[268,64],[247,85],[247,109],[170,109],[170,165],[69,165]]:
   [[250,98],[250,35],[170,35],[170,165],[69,165]]):
  ev?[[269,33],[269,70],[220,70],[220,111],[130,111],[130,170]]:
  up?[[242,36],[242,82],[130,82],[130,170]]:[[242,162],[242,82],[130,82],[130,170]]
 return [plat,sheet('B1',link,end,north?'北改札口の表示に沿って進む':'中改札口の南側から出る',path,
  [paid(north?69:24,11,north?242:278,north?180:159),north?hall(14,142,55,46):hall(107,170,46,35)],
  [[north?65:66,north?126:174,end]],[],k,gate)]
}

// 吹上 1181,1183。南端階段のみ地下2階の踊り場を通る。EVは地下1階へ直通。
// 南寄りエスカレーターの降り口は別位置なので南端階段の図は使わない。
function fukiageGate(dir,board,end){
 const east=dir==='down',ev=!!board?.liftNote
 if(!ev&&board?.door!==(east?3:20))return []
 const link=ev?'ホーム中央のEV':'南端階段',link2=ev?link:'改札階への階段'
 const k=ev?lift:stairs
 const x=east?226:114
 const p=ev?[[x,124],[170,124],[170,70]]:[[x,137],[x,178],[170,178],[170,130]]
 const plat={...sheet('B3',east?'1番 徳重方面':'2番 太閤通方面',link,link+'へ',p,
  [[96,12,148,184,'platform']],[[42,55,'2番'],[42,78,'太閤通方面'],[299,126,'1番'],[299,148,'徳重方面']],
  [],null,k),tracks:[[[82,12],[82,152]],[[258,58],[258,196]]]}
 const maps=[plat]
 if(!ev)maps.push(sheet('B2',link,link2,'踊り場を右へ。もう一度右へ曲がって上る',
  [[84,148],[84,45],[258,45],[258,148]],
  [paid(58,20,51,150),paid(84,20,174,52),paid(232,20,51,150)],
  [[84,187,'ホームから'],[258,187,'改札階へ']],[],stairs,stairs))
 const path=ev?[[122,27],[122,57],[206,57],[206,114],[162,114],[162,150],[250,150],[250,211],[77,211]]:
  [[247,31],[247,73],[184,73],[184,160],[77,160]]
 maps.push(sheet('B1',link2,end,'南改札口の表示に沿って進む',path,
  [paid(77,8,224,ev?225:179),hall(21,ev?188:137,56,46)],[[58,ev?169:120,'南改札口'],[ev?257:232,ev?88:117,ev?'約40m':'約23m']],[],k,gate,ev?249:206))
 return maps
}

// 神沢 1216,1217。中央エスカレーターは両階段のどちらとも着地点が異なる。
function kamisawaGate(dir,board,end){
 const north=dir==='down',ev=!!board?.liftNote
 const west=board?.door===(north?20:4),east=board?.door===(north?8:17)
 if(!ev&&!west&&!east)return []
 const link=ev?'西寄りのEV':west?'西寄り階段':'東寄り階段'
 const k=ev?lift:stairs,x=ev?142:west?102:228
 const a=x+(west?-65:67)
 const plat={...sheet('B2',north?'1番 徳重方面':'2番 太閤通方面',link,link+'で改札階へ',
  [[a,north?59:148],[a,103],[x,103]],[[13,44,314,120,'platform']],
  [[170,14,'1番 徳重方面'],[170,193,'2番 太閤通方面']],[],null,k),
  tracks:[[[14,33],[326,33]],[[14,175],[326,175]]]}
 const path=[[east?172:42,114],[106,114],[106,53],[273,53],[273,166]]
 return [plat,sheet('B1',link,end,'改札口の表示に沿って、通路の奥を右へ',path,
  [paid(13,27,286,139),hall(250,166,46,38)],[[186,20,east?'約17m':ev?'約42m':'約48m'],[211,170,'改札口']],[],k,gate)]
}

export function subwayExitPlans(ride,info,lift=false){
 if(!ride?.to||!info?.number)return
 const code=ride.to.code,n=String(info.number)
 const ev=!!lift
 const selectedGate=info.way?.gate
 let p
 switch(code){
  case 'M16':
   if(selectedGate&&selectedGate!=='改札口')return
   if(n==='1'||n==='2')return jiyugaoka(ride.dir,n,ev,info.board)
   return
  case 'T20':p=akaike(n,ev);break
  case 'T01':p=kamiotai(n);break
  case 'H17':p=higashiyama(n,ev);break
  case 'H20':p=kamiyashiro(n);break
  case 'H21':p=hongo(n);break
  case 'H22':p=fujigaoka(n,ev);break
  case 'H08':p=nagoya(n);break
  default:p=passages(code,n,ev)
 }
 if(!p)return
 const exits=Array.isArray(p)?p:[p]
 const end=exits[0].start
 if(selectedGate&&selectedGate!==end&&!(end==='中改札南口'&&selectedGate==='中改札口'))return
 const {dir}=ride
 const {board}=info
 let before=[]
 if(dir==='up'||dir==='down'){
  if(code==='H08')before=nagoyaGate(dir,board,end)
  if(code==='S09')before=fukiageGate(dir,board,end)
  if(code==='S20')before=kamisawaGate(dir,board,end)
  if(code==='H20'||code==='H21')before=elevatedH(code,dir,board,end)
  if(code==='H22'&&dir==='down')before=fujigaokaGate(board,end)
  if(code==='H17'||code==='M25')before=islandH(code,dir,board,end)
  if(code==='T08'||code==='M27')before=sideM(code,dir,board,end)
  if(code==='T01')before=kamiotaiGate(dir,board,end)
  if(code==='T20')before=akaikeGate(dir,board,end)
 }
 return [...before,...exits]
}

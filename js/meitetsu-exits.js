// 名鉄の平面図で確認した階と改札を使用。ホームでの矢印は列車の停止位置ではなく、
// 案内設備に向かう向きを表す。到着番線と直前の停車区間が食い違うときは決めつけない。
function tracks(ride){
 const value=ride.arrivalPlatform?.normalize('NFKC')
 if(!value)return []
 const match=value.match(/^(\d+(?:・\d+)*)番(?:線|ホーム|のりば)$/)
 return match?match[1].split('・').map(Number):[NaN]
}
function group(ride,sets,previous){
 const numbers=tracks(ride)
 const from=previous.indexOf(ride.previous)
 if(!numbers.length)return from
 const i=sets.findIndex(s=>numbers.every(n=>s.includes(n)))
 return from<0||i===from?i:-1
}

// https://www.meitetsu.co.jp/train/station_info/line01/station/1201.html
// 平面図の「B2Fホーム」「B1F改札口」の階表記・階段記号に合わせる。
// 1・4番線は乗車側。一般車の降車は中央の島。北改札は階段のみ。
function nagoya(ride,gate,lift){
 const north=gate==='北改札'
 if(!north&&gate!=='中央改札'||lift&&north)return
 const numbers=tracks(ride)
 if(numbers.some(x=>![1,2,3,4].includes(x)))return
 const from=ride.previous
 if(!['山王','栄生'].includes(from))return
 if(numbers.some(x=>from==='山王'?x>2:x<3))return
 const end=north?'北改札の階段':lift?'中央のEV':'中央改札の階段'
 const device=lift?'lift':'stairs'
 const x=north?298:lift?151:209
 const platform={
  floor:'B2',start:'降車ホーム',end,h:210,
  title:north?'降車ホームの岐阜・犬山寄りへ。「北改札口」の階段を上がる':
   lift?'降車ホーム中央のエレベーターで地下1階へ':'降車ホームの「中央改札口」の階段を上がる',
  areas:[[9,7,322,28,'platform'],[9,62,322,86,'platform'],[9,175,322,28,'platform']],
  tracks:[[[9,48],[331,48]],[[9,162],[331,162]]],
  points:[[lift?63:north?209:274,105],[x,105]],marks:[[x,105,device]],
  labels:[[170,21,'1番　乗車側',12],[62,79,'金山側',12],[264,79,'岐阜・犬山側',12],
   [170,133,'降車ホーム（2・3番側）'],[170,189,'4番　乗車側',12]]
 }
 if(north)return [platform,{
  floor:'B1',start:end,end:gate,h:230,title:'階段を上がったら正面の「北改札口」を出る',
  areas:[[10,8,181,214,'paid'],[191,8,139,214,'hall'],[205,44,52,29,'room'],[205,157,52,29,'room']],
  points:[[69,115],[191,115],[270,115]],marks:[[69,115,'stairs'],[191,115,'gate'],
   [69,39,'stairs'],[69,191,'stairs'],[231,59,'info']],
  labels:[[119,39,'1番側',12],[119,191,'4番側',12],[105,87,'降車ホームから',12],
   [188,142,'北改札口'],[293,57,'券売機',12],[277,141,'改札の外',12]]
 }]
 const start=lift?[101,127]:[136,79]
 return [platform,{
  floor:'B1',start:end,end:gate,h:239,title:'「中央改札口（出口専用）」を出る',
  hint:'西改札口と南改札口は別の場所です。',
  areas:[[8,39,73,156,'hall'],[81,39,170,156,'paid'],[236,39,94,83,'paid'],
   [224,120,106,110,'hall'],[224,119,30,76,'paid']],
  points:[start,[190,start[1]],[190,166],[254,166],[303,166]],
  marks:[[...start,device],[254,166,'gate'],[80,92,'gate'],[299,120,'gate']],
  labels:[[44,93,'南改札',12],[168,19,'中央コンコース'],[299,91,'西改札',12],
   [253,211,'中央改札口（出口専用）',13],[143,177,'改札内',12]]
 }]
}

// https://www.meitetsu.co.jp/train/station_info/line07/station/2121.html
// 1・2と3・4番線は別々の島。河和線の5・6番線からは1階直通EVを選び、
// 他方面への乗換用の中3階や2階を経由させない。左は名古屋側、右は常滑側。
function otagawa(ride,gate,lift){
 const north=gate==='北改札口'
 if(!north&&gate!=='南改札口')return
 const index=group(ride,[[1,2],[3,4],[5,6]],['新日鉄前','尾張横須賀','高横須賀'])
 if(index<0)return
 const top=index===2,ev=lift||top
 const level=top?'3F':'2F'
 const start=['1・2番ホーム','3・4番ホーム','5・6番ホーム'][index]
 const end=ev?'1階直通のEV':(north?'北':'南')+'改札口への階段'
 const type=ev?'lift':'stairs'
 const x=ev?167:north?98:246
 // 1・2番ホームは左（名古屋側）から右へ到着。前寄りで降りた人は
 // 少し後ろの南改札階段へ、後ろ寄りなら少し前の北改札階段へ。
 const startX=ev?72:index===0?(north?34:306):(north?180:161)
 const side=index===0?(north?'少し前':'少し後ろ'):(north?'名古屋側':'常滑・河和側')
 const platform={
  floor:level,h:161,start,end,step:'down',
  title:ev?'ホーム中央のエレベーターで1階の改札階へ':side+'の「'+gate+'」への階段を下りる',
  hint:top?'中3階は乗り換え用の通路です。':null,
  areas:[[8,32,324,97,'platform']],tracks:[[[8,19],[332,19]],[[8,142],[332,142]]],
  points:[[startX,81],[x,81]],marks:[[x,81,type]],
  labels:[[67,48,'名古屋側',12],[263,48,'常滑・河和側',12],[170,112,start]]
 }
 const source=[ev?170:north?104:235,index===0?64:157]
 const out=north?68:272
 const hall={
  floor:'1F',start:end,end:gate,h:222,
  title:'「'+gate+'」の表示に沿って改札を出る',
  areas:[[8,41,60,138,'hall'],[68,41,204,138,'paid'],[272,41,60,138,'hall']],
  points:[source,[source[0],111],[out,111],[north?30:310,111]],
  marks:[[...source,type],[out,111,'gate']],
  labels:[[170,20,'1・2番ホーム側'],[170,201,'3・4番ホーム側'],
   [north?48:292,79,gate,12],[48,139,'名古屋側',11],[291,139,'常滑側',11]]
 }
 return [platform,hall]
}

// 聚楽園。1番ホームの南端はスロープで駅舎へ。3・4番ホームの出口は
// 常滑方の跨線橋。介助用の専用通路は一般の出入口として使わない。
// https://ameblo.jp/s-limited-express/entry-12640031484.html
function shurakuen(ride,lift){
 const index=group(ride,[[1],[3,4]],['名和','新日鉄前'])
 if(index<0||index===1&&lift)return
 const cross=index===1
 const approach='1番側の階段'
 const exit={
  floor:'1F',start:cross?approach:'1番ホーム',end:'駅の出入口',h:251,
  title:cross?'階段を下りたらスロープを通って改札へ':'1番ホームの太田川寄りからスロープで改札へ',
  areas:[[156,9,100,128,'platform'],[174,134,68,78,'paid'],
   [175,174,109,38,'paid'],[280,174,51,38,'hall'],[258,123,70,45,'room']],
  tracks:[[[143,9],[143,239]],[[114,9],[114,239]]],
  points:[cross?[176,121]:[219,40],[219,121],[219,192],[280,192],[311,192]],
  marks:[[176,121,'stairs'],[280,192,'gate'],[294,146,'wc']],
  labels:[[54,31,'↑ 名古屋側',12],[54,219,'↓ 太田川側',12],[289,66,'1番線',12],
   [59,121,'跨線橋の階段',12],[171,156,'スロープ',11],[277,231,'改札口'],[315,231,'出口',11]]
 }
 if(!cross)return [exit]
 const over='跨線橋の階段'
 return [{
  floor:'1F',start:'3・4番ホーム',end:over,h:185,title:'太田川寄りの端にある跨線橋の階段を上がる',
  areas:[[114,8,105,169,'platform']],tracks:[[[101,8],[101,177]],[[232,8],[232,177]]],
  points:[[167,35],[167,144]],marks:[[167,144,'stairs']],
  labels:[[50,36,'↑ 名古屋側',12],[51,154,'↓ 太田川側',12],[285,88,'3・4番線']]
 },{
  floor:'橋上',start:over,end:approach,h:134,
  title:'跨線橋を渡り、1番ホーム側へ下りる',
  areas:[[18,35,304,60,'paid']],points:[[53,65],[283,65]],marks:[[53,65,'stairs'],[283,65,'stairs']],
  labels:[[64,18,'3・4番側'],[276,18,'1番側'],[170,113,'跨線橋']]
 },exit]
}

export function meitetsuPlans(ride,info,lift=false){
 if(ride?.op!=='名鉄'||info?.estimated)return
 const gate=(info?.way?.gate||info?.gate||info?.label||'').split('・')[0]
 switch(ride.to?.name){
  case '名鉄名古屋':return nagoya(ride,gate,lift)
  case '太田川':return otagawa(ride,gate,lift)
  case '聚楽園':if(!gate||gate==='駅の出入口')return shurakuen(ride,lift)
 }
}

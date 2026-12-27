import {subwayExitPlans} from './subway-exit-plans.js'
import {subwayHalls} from './metro-halls.js'
import {meitetsuFloors} from './plan-meitetsu.js'

// 表の左右は隣駅で示す。資料にホーム長方向の情報がない場合はその部分を省き、
// 左右方向に誘導せず、降りたホームから改札に出る側だけを描く。
const pairs={
 // 1番線に来る側、2番線に来る側、両ホームの出口、改札の寄り（左 -1、右 1）
 大里:['新清洲','奥田','西側の改札','東側の改札'],
 黒田:['新木曽川','木曽川堤','西側の改札','東側の改札',1],
 木曽川堤:['黒田','笠松','南側の改札','北側の改札',1],
 白沢:['巽ヶ丘','坂部','河和方面の改札','太田川方面の改札',-1],
 坂部:['白沢','阿久比','東側の改札','西側の改札',1],
 町方:['津島','六輪','西側の改札','東側の改札',1],
 六輪:['町方','渕高','西側の改札','東側の改札'],
 渕高:['六輪','丸渕','西側の改札','東側の改札'],
 上丸渕:['丸渕','森上','西側の改札','東側の改札',1],
 南宿:['柳津','須賀','新羽島方面の改札','ホーム上の改札',1],
 木津用水:['扶桑','犬山口','北側の改札','南側の改札',1],
 甚目寺:['須ヶ口','七宝','南改札口','北改札口'],
 三河鳥羽:['吉良吉田','西幡豆','北側の出入口','南側の出入口'],
 形原:['西浦','三河鹿島','北側の出入口','南側の駅舎'],
 水野:['三郷','新瀬戸','北改札口',null],
 旭前:['印場','尾張旭',null,'南改札口',1],
 加木屋中ノ池:['高横須賀','南加木屋','北改札口','北改札口',-1],
 萩原:['玉野','二子','改札口','改札口',-1]
}
const track=y=>[[8,y],[332,y]]
const platform=(x,y,w,h)=>[x,y,w,h,'platform']
const hall=(x,y,w,h)=>[x,y,w,h,'hall']
const ends=(a,b)=>[[80,13,'← '+a+'側',12],[260,13,b+'側 →',12]]
function doubleSide(name,prev,nums,origin,lift){
 const [a,b,top,bottom,near]=pairs[name]
 const unnumbered=name==='三河鳥羽'||name==='形原'
 let i=[a,b].indexOf(prev)
 if(nums.length){
  if(unnumbered||nums.length!==1||![1,2].includes(nums[0])||i>=0&&nums[0]!==i+1)return
  i=nums[0]-1
 }
 if(i<0||origin.from&&!origin.from.includes(i?b:a))return
 const end=i?bottom:top
 if(!end||name==='甚目寺'&&origin.name!==(i?'北':'南')+'側の出入口')return
 const low=name==='加木屋中ノ池',high=name==='木曽川堤',cross=i===1&&name==='萩原'
 const x=near===1?293:near===-1?47:170
 const y=i?180:84,gateY=i&&!cross?221:43
 const labels=ends(a,b)
 const each=(j,dir)=>unnumbered?dir+'方面':(j+1)+'番　'+dir+'方面'
 labels.push([170,104,each(0,b),12],[170,160,each(1,a),12],
  [x>170?x-83:x+83,gateY,end,12])
 const areas=[platform(12,26,316,90),platform(12,148,316,90)]
 if(cross){
  areas.push([32,72,30,126,'paid'])
  labels.push([112,132,'構内踏切',11])
 }
 const position=near?(near===1?b:a)+'寄りの':''
 const base={floor:low?'ホーム階':high?'築堤上':'1F',h:252,start:unnumbered?each(i,i?a:b)+'ホーム':(i+1)+'番ホーム',end,
  title:position+(cross?'構内踏切を渡って':'')+end+'へ',
  marks:[[x,gateY,unnumbered?'exit':'gate']],areas,labels,tracks:[122,142].map(track),
  points:near?[[170,y],[x,y],[x,gateY]]:[[x,y],[x,gateY]]}
 if(name==='南宿'&&i)base.hint='駅舎内の入出場兼用の改札機で出場します。'
 if(name==='大里'&&!i)base.hint='改札の外がロータリーです。'
 if(name==='町方')base.hint='駅の上を県道の橋が通っています。'
 if(name==='六輪')base.hint='構内踏切を渡らず、降りたホーム側から出ます。'
 if(high)base.hint='改札を出て地上へ下ります。'
 if(!low)return [base]
 // 高横須賀寄りに両ホーム別の改札と階段。上端で北口の連絡橋に接続。
 if(lift){
  base.title='太田川寄りの北改札口へ。改札を出たらエレベーターで上階の北口へ'
  return [base]
 }
 base.link='北改札口を出て、階段で上階へ'
 return [base,{floor:'上階',h:213,start:end,end:'北口',title:'階段を上がると北口。西側はロータリーです',
  points:[[200,i?161:52],[126,i?161:52]],areas:[hall(105,20,42,173),hall(126,32,97,40),hall(126,141,97,40)],
  marks:[[200,52,'stairs'],[200,161,'stairs']],labels:[[262,52,'1番側'],[262,161,'2番側'],[61,106,'北口'],[210,107,'連絡橋']]}]
}

// 単式ホームの出口と島式ホーム端の構内踏切。+1 は図の下、-1 は図の上。
// [左,右,出る側,寄り,到着点,目印]
const small={
 碧海古井:['南安城','堀内公園',-1,1,'改札口','改札の外にトイレがあります。'],
 堀内公園:['碧海古井','桜井',-1,1,'改札口'],
 三河鹿島:['形原','蒲郡競艇場前',1,0,'出入口','ホーム上の券売機が目印です。'],
 蒲郡競艇場前:['三河鹿島','蒲郡',1,1,'出入口','JR三河塩津駅が隣です。'],
 吉浜:['小垣江','三河高浜',-1,0,'改札口'],
 高浜港:['三河高浜','北新川',1,0,'改札口'],
 玉野:['山崎','萩原',-1,0,'改札口','ホームはカーブしています。'],
 観音寺:['苅安賀','名鉄一宮',-1,1,'北側の駅舎','ロータリーと駐輪場が目印です。'],
 柳津:['西笠松','南宿',-1,0,'改札口'],
 須賀:['南宿','不破一色',1,1,'改札口'],
 不破一色:['須賀','竹鼻',1,0,'改札口'],
 竹鼻:['不破一色','羽島市役所前',-1,0,'改札口','新羽島寄りにトイレがあります。'],
 明智:['新可児','顔戸',-1,-1,'駅舎','三角屋根の駅舎が目印です。'],
 顔戸:['明智','御嵩口',-1,0,'中央の出入口','御嵩寄りの端にも出入口があります。'],
 御嵩口:['顔戸','御嵩',-1,0,'出入口','出入口付近に券売機があります。'],
 御嵩:['御嵩口','終端',-1,1,'駅舎','線路の終わりにある三角屋根の駅舎へ。']
}
const crossings={
 西幡豆:['三河鳥羽','東幡豆',-1,-1,'出入口'],
 東幡豆:['西幡豆','こどもの国',-1,-1,'出入口'],
 西浦:['こどもの国','形原',1,-1,'出入口','西浦温泉方面のバス停は駅前です。'],
 丸渕:['渕高','上丸渕',-1,-1,'改札口','スロープを下りた先が踏切です。'],
 竹村:['若林','土橋',1,1,'改札口','スロープを下りて右へ。構内踏切の先が改札です。']
}
function smallPlan(name,nums){
 const cross=Object.hasOwn(crossings,name)
 if(nums.some(n=>n!==1&&!(cross&&n===2)))return
 const [a,b,side,near,end,hint]=cross?crossings[name]:small[name]
 const y=115+side*(cross?75:35)
 const x=near===1?290:near===-1?50:170
 const labels=[...ends(a,b),[x>=170?x-80:x+80,y,end,12],[170,115-side*25,name+'駅ホーム',12]]
 const areas=[platform(20,63,300,104)]
 if(cross){
  areas.push([x-15,Math.min(y,115)-15,30,105,'paid'])
  labels.push([x>170?x-70:x+70,115+side*50,'構内踏切',11])
 }
 const marks=[[x,y,end==='改札口'?'gate':'exit']]
 if(name==='顔戸')marks.push([294,y,'exit'])
 if(name==='竹鼻')marks.push([297,140,'wc'])
 const title=(near?(near===1?b:a)+'寄りの':'')+(cross?'構内踏切を渡って':'')+end+'へ'
 return [{floor:'1F',h:225,start:'ホーム',end,title,hint,areas,marks,labels,
  tracks:cross?[50,180].map(track):[track(115-side*67)],points:near?[[170,115],[x,115],[x,y]]:[[170,115],[170,y]]}]
}

// 1・2番と3番で改札が分かれる笠松。駅舎を出た後の道路横断は描かない。
function kasamatsu(prev,nums){
 const src=['西笠松','木曽川堤','岐南'].indexOf(prev)+1
 if(src&&nums.length&&!nums.includes(src))return
 const actual=src?[src]:nums
 const lower=actual.length&&actual.every(n=>n===3)
 if(!lower&&(!actual.length||actual.some(n=>n!==1&&n!==2)))return
 const end=lower?'東改札口':'中央改札口'
 const y=lower?187:69
 return [{floor:'1F',h:245,start:lower?'3番ホーム':'1・2番ホーム',end,
  title:'名鉄一宮寄りの'+end+'へ',hint:lower?undefined:'竹鼻線側が1番です。',
  points:[[205,y],[52,y]],marks:[[52,69,'gate'],[52,187,'gate']],
  areas:[platform(24,27,300,68),platform(24,148,300,68)],
  tracks:[17,110,134].map(track),
  labels:[[101,44,'中央改札口'],[231,43,'1・2番ホーム'],[100,163,'東改札口'],[231,163,'3番ホーム'],
    [92,232,'← 名鉄一宮・竹鼻側',12],[265,232,'岐阜側 →',12]]}]
}

function terminal(name,nums,prev){
 const kani=name==='新可児'
 if(nums.some(n=>n<1||n>(kani?3:4)))return
 if(kani&&prev==='明智'&&nums.some(n=>n!==1)||kani&&prev==='日本ライン今渡'&&nums.includes(1))return
 const mitake=kani&&(prev==='明智'||nums.includes(1))
 if(kani&&!mitake&&!nums.length&&prev!=='日本ライン今渡')return
 const separate=kani?mitake:nums.length&&nums.every(n=>n<3)
 const both=!kani&&!nums.length
 if(!kani&&!both&&!separate&&nums.some(n=>n<3))return
 const rows=kani?['1番 御嵩方面','2・3番 犬山方面']:['1・2番ホーム','3・4番ホーム']
 const y=separate?60:174
 const marks=[[283,117,'gate']]
 if(kani)marks.push([181,60,'gate'])
 return [{floor:'1F',h:237,start:both?'到着ホーム':rows[separate?0:1],end:'改札口',
  title:mitake?'御嵩方面の乗換改札を通り、駅の出口へ':'線路の終わりまで進み、改札口へ',
  hint:name==='河和'?'改札前の発車案内が目印です。':undefined,
  areas:[platform(kani?90:13,32,kani?112:189,56),platform(13,146,189,56),[180,32,126,170,'paid']],
  points:[[kani&&separate?113:55,y],[220,y],[220,117],[283,117]],
  branches:both?[[[55,60],[220,60],[220,117]]]:undefined,
  tracks:(kani?[98,133,212]:[20,98,133,212]).map(t=>[[8,t],[169,t]]),
  labels:[[kani?73:105,15,rows[0]],[104,221,rows[1]],[280,87,'改札口'],...(kani?[[185,15,'乗換改札',11]]:[])],marks}]
}

// 地下改札を出た後の実在の自由通路だけを図示。出発点は通路の駅接続部。
const passages={
 新清洲:{
  paths:{
   西側の出入口:[[218,115],[103,186],[181,239]],
   東側の出入口:[[218,115],[153,53],[160,26]]},
  labels:[[245,26,'東側出口'],[109,239,'西側出口'],[269,147,'地下改札側',11]],
  text:'ホームの名古屋寄りから地下へ。改札を出たら',name:'東西通路',h:268
 },
 印場:{
  paths:{
   北側の出入口:[[177,139],[155,83],[135,29]],
   南側の出入口:[[177,139],[195,192],[195,205],[185,221],[150,237]]},
  labels:[[202,29,'北側出口'],[81,237,'南側出口'],[97,140,'地下改札側',12]],
  text:'階段で地下の改札へ。改札を出たら',name:'南北連絡通路',h:263
 },
 岩倉:{
  paths:{
   西出口:[[192,137],[137,140],[49,144],[47,99]],
   中出口:[[192,137],[137,140],[139,201]],
   北出口:[[192,137],[245,134],[211,29]],
   東出口:[[192,137],[245,134],[259,134],[261,169],[302,169]]},
  labels:[[49,72,'西出口'],[137,228,'中出口'],[145,29,'北出口'],[298,196,'東出口'],[166,106,'地下改札側',11]],
  text:'石仏寄りの階段で地下へ。改札を出たら',name:'東西通路',h:255
 },
 小幡:{
  paths:{
   北側の出入口:[[162,124],[146,58],[159,54],[276,25]],
   南側の出入口:[[162,124],[184,197],[197,193],[296,166]]},
  labels:[[275,61,'北側出口'],[269,210,'南側出口'],[91,124,'改札側']],
  text:'橋上の改札を出たら',name:'南北自由通路',h:247,floor:'橋上階'
 }
}
function passage(name,exit){
 const m=passages[name],points=m.paths[exit]
 if(!Array.isArray(points))return
 const marks=[],corridors=[]
 for(const path of Object.values(m.paths)){
  corridors.push(path)
  marks.push([...path.at(-1),'stairs'])
 }
 const end=exit.replace('側の出入口','側出口')
 return [{afterGate:true,floor:m.floor||'B1',h:m.h,start:m.name,end,marks,points,step:name==='小幡'?'down':'up',
  title:m.text+end+'の階段へ',labels:m.labels,corridors}]
}

// 番線が確定しない場合、同一駅の確認済み平面図を乗り場のまとまりごとに出す。
function alternatives(ride,info,groups){
 const cards=[]
 for(const group of groups){
  const number=group+'番ホーム'
  const option=meitetsuFloors({...ride,arrivalPlatform:number},info,false)
  if(!option?.length)return
  option[0].alternative=number+'で降りた場合'
  cards.push(...option)
 }
 return cards
}

// 両ホームから同じ位置にある設備へ。左駅側から右駅側へ向かう列車が1番。
const high={
 山王:['金山','名鉄名古屋',292,'名鉄岐阜寄りの端','屋根がある側の改札へ。'],
 栄生:['名鉄名古屋','東枇杷島',48,'名鉄名古屋寄り','反対側の端は名鉄病院改札口です。'],
 梅坪:['豊田市','猿投・赤池',292,'猿投・赤池寄りの端','奥の階段を下りると正面に改札があります。'],
 新羽島:['江吉良','終端',291,'線路が終わる側','改札を出ると新幹線・岐阜羽島駅の北口広場です。'],
 中小田井:['下小田井','上小田井',250,'犬山寄り','改札の先でもう一度地上へ下ります。'],
 桜井:['南桜井','堀内公園',170,'ホーム中央付近','待合室のある中央部分に階段とEVがあります。'],
 りんくう常滑:['常滑','中部国際空港',170,'ホーム中央付近','北口がイオンモール常滑方面です。']
}
function raised(name,prev,nums,exit,lift){
 const [a,b,pos,location,detail]=high[name]
 if(nums.length>1||nums.some(n=>n!==1&&(n!==2||name==='新羽島')))return
 const pair=['中小田井','桜井','りんくう常滑'].includes(name)
 const i=nums.length?nums[0]-1:[a,b].indexOf(prev)
 if(pair&&(i<0||[a,b].includes(prev)&&prev!==[a,b][i]))return
 const nak=name==='中小田井',ume=name==='梅坪',single=name==='新羽島'
 if(single&&lift)return
 const device=lift?'EV':'階段',kind=lift?'lift':'stairs'
 const floor=nak?'2F':'1F'
 const x=lift&&ume?170:lift&&nak?294:pos
 const where=lift&&ume?'中央付近':location
 const y=pair?(i?178:62):111
 const marks=[[x,y,kind]]
 const labels=ends(a,b)
 if(pair){
  labels.push([101,42,'1番ホーム'],[101,158,'2番ホーム'])
  marks.push([x,i?62:178,kind])
 }else{
  labels.push([170,144,single?'新羽島駅ホーム':'1・2番ホーム'])
  if(ume&&!lift)marks.push([170,83,'lift'])
  if(name==='栄生')labels.push([263,83,'名鉄病院側',11])
 }
 const gate=name==='栄生'?'南改札口':'改札口'
 const link=floor+'への'+device
 const deck={floor:nak?'3F':'2F',h:230,start:pair?(i+1)+'番ホーム':single?'ホーム':'1・2番ホーム',end:link,
  title:where+'の'+device+'で'+floor+'へ',hint:ume&&lift?'ホーム中ほどの階段付近にEVがあります。':detail,
  points:[[x===170?67:170,y],[x,y]],branches:x===170?[[[274,y],[x,y]]]:undefined,
  areas:pair?[platform(14,25,312,62),platform(14,144,312,62)]:[platform(12,65,316,96)],
  tracks:(pair?[102,129]:single?[46]:[46,178]).map(track),labels,marks,step:'down'}
 if(name==='りんくう常滑'||name==='桜井'){
  deck.end=gate
  deck.title+='。改札を出て'+(name==='桜井'?'駅前広場':exit)+'へ'
  return [deck]
 }
 if(nak){
  const lower=lift?'地上へのEV':'地上への階段'
  return [deck,{floor,h:207,start:link,end:lower,title:'改札を出て'+(lift?'EV':'正面の階段')+'で1階へ',
   points:[[164,37],[164,105],...(lift?[[164,131],[105,131],[105,167]]:[[164,167]])],
   areas:[[50,14,228,91,'paid'],hall(50,105,228,89)],
   marks:[[164,37,kind],[164,105,'gate'],[164,167,'stairs'],[105,167,'lift']],
   labels:[[79,38,'ホームから',11],[219,105,'改札口'],[225,167,'地上へ']]}]
 }
 deck.end=gate
 deck.title+='。'+gate+'へ'
 return [deck]
}

// 高横須賀と豊田本町の共通階段は踊り場で合流。北を上に固定。
function splitStairs(name,prev,nums,exit,lift){
 const taka=name==='高横須賀'
 const valid=['西側の出入口','東側の出入口']
 const target=valid.indexOf(exit)
 if(target<0||nums.length>1||nums.some(n=>n<1||n>2))return
 const i=['太田川','加木屋中ノ池'].indexOf(prev)
 if(taka&&(i<0||nums.length&&nums[0]!==i+1))return
 const kind=lift?'lift':'stairs'
 const x=taka&&lift?(i?79:261):!taka&&lift?79:170
 const title=lift?'改札階のEVを降りて改札へ':'踊り場の自動販売機を過ぎて、階段をもう一度下りる'
 const end=target?'東口':'西口'
 const points=x===170?[[170,44],[170,150]]:[[x,44],[x,88],[170,88],[170,150]]
 points.push([170,198],[target?294:46,198])
 const marks=[[170,150,'gate'],[target?294:46,198,'exit']]
 if(taka&&lift)marks.push([79,44,kind],[261,44,kind])
 else marks.push([x,44,kind])
 return [{floor:'1F',h:231,start:lift?'ホームからのEV':'ホームからの階段',end,title:title+'。改札を出て'+end+'へ',
  hint:taka?'ホーム別にEVがあります。西口は車道に面しています。':'西口側には駅前広場があります。',
  areas:[[38,21,264,129,'paid'],hall(22,176,296,44),hall(144,150,52,39)],
  marks,points,labels:[[170,16,'↑ 北',11],[223,150,'改札口'],[46,158,'西口'],[294,158,'東口'],
    ...(taka&&lift?[[79,16,'2番側'],[260,16,'1番側']]:[])]}]
}

// 左端・右端の隣駅、ホームのまとまり、階段の位置、EVの位置。
// ホームの番号が異なっても、同じ島の同じ出口を使う場合は島ごとに案内。
const approaches={
 黒笹:['米野木','三好ヶ丘',2,[243,97],null,'ホーム','改札口','2F'],
 印場:['大森・金城学院前','旭前',2,248,null,'尾張瀬戸寄り','改札口','B1'],
 新清洲:['丸ノ内','大里',4,46,null,'名古屋寄りの端','地下改札口','B1'],
 岩倉:['大山寺','石仏',4,228,null,'犬山寄り','地下改札口','B1'],
 国府宮:['奥田','島氏永',4,104,104,'名古屋寄り','橋上改札口','橋上階'],
 新瀬戸:['水野','瀬戸市役所前',2,294,294,'尾張瀬戸寄りの端','改札口','橋上階'],
 新那加:['新加納','市民公園前',1,219,null,'中央やや新鵜沼寄りの屋根の下','改札口','B1'],
 道徳:['豊田本町','大江',2,[244,96],[244,96],'屋根の下','改札口','1F'],
 味岡:['小牧原','田県神社前',0,170,170,'ホーム中央の屋根の下','改札口','1F']
}
function platformAccess(name,prev,nums,exit,lift){
 const [a,b,type,steps,ev,where,gate,level]=approaches[name]
 const pos=lift?ev:steps
 if(!pos||nums.some(n=>n<1||n>Math.max(1,type===1?2:type)))return
 const pair=type>=2,wide=type===4
 const names=wide?['1・2番ホーム','3・4番ホーム']:['1番ホーム','2番ホーム']
 const i=pair?[a,b].indexOf(prev):0
 if(i<0||pair&&nums.some(n=>(wide?Number(n>2):n-1)!==i))return
 const y=pair?(i?173:61):110
 const xs=Array.isArray(pos)?pos:[pos,pos],x=xs[i]
 const kind=lift?'lift':'stairs',device=lift?'EV':'階段'
 const labels=ends(a,b)
 const marks=pair?[[xs[0],61,kind],[xs[1],173,kind]]:[[x,y,kind]]
 if(pair)labels.push([170,38,names[0]],[170,151,names[1]])
 else labels.push([170,145,type?'1・2番ホーム':'西側ホーム'])
 const up=level==='橋上階'
 const place=(name==='道徳'?(i?'神宮前':'常滑')+'寄りの':'')+where
 const deck={floor:level==='1F'?'2F':'1F',h:228,start:pair?names[i]:type?'1・2番ホーム':'西側ホーム',end:gate,
  title:place+'の'+device+'で'+level+'の'+gate+'へ',step:up?'up':'down',labels,marks,
  areas:pair?[platform(13,26,314,60),platform(13,138,314,60)]:[platform(13,62,314,101)],
  tracks:(wide?[19,97,126,211]:pair?[97,126]:type?[49,176]:[176]).map(track),
  points:[[x<160?266:72,y],[x,y]],branches:x===170?[[[270,y],[170,y]]]:undefined}
 if(name==='黒笹'){
  deck.floor='3F'
  deck.title=(i?'西側（米野木側）':'東側（三好ヶ丘側）')+'の階段から2階の改札へ'
  deck.hint='駅前広場は1階です。改札の外にもEVがあります。'
 }
 if(name==='国府宮')deck.hint='運賃の精算が必要なときは、地下改札口の案内を確認してください。'
 if(name==='新瀬戸')deck.hint='改札を出たら'+(exit.includes('北')?'北口の広場':'南口')+'へ。'
 if(name==='新那加')deck.hint='改札を出たら'+(exit.startsWith('JR')?'JR那加駅側':'駅の南側')+'へ。'
 if(name==='味岡'){
  const start='1Fへの'+device
  deck.end=start
  return [deck,{floor:'1F',h:225,start,end:gate,
   title:lift?'EVを降りて改札へ':'踊り場で右に曲がって階段を下りる。正面の改札へ',
   labels:[[168,18,'↑ 犬山側',12],[211,163,'改札口'],[78,78,'EV'],[236,49,'階段']],
   areas:[[43,28,254,137,'paid'],hall(43,165,254,50)],
   marks:[[78,103,'lift'],[168,49,'stairs'],[168,164,'gate']],
   points:lift?[[78,103],[168,103],[168,164]]:[[168,49],[168,164]]}]
 }
 if(name==='新清洲'||name==='岩倉'||name==='印場'){
  const [pass]=passage(name,exit)||[]
  if(!pass)return
  pass.start=gate
  const turn=name==='印場'?(exit.startsWith('北')?'左の':'右の'):''
  pass.title='改札を出て'+turn+pass.end+'の階段へ'
  if(name==='印場')pass.hint='駅前広場・バス乗り場と地上行きEVは南口側です。'
  delete pass.afterGate
  return [deck,pass]
 }
 return [deck]
}

// 改札内の踊り場から階段が合流する駅。出口に向かって図の下を正面とする。
// 朝倉は中2階経由を選んだときの経路。別途ホーム直結の階段あり。
function sharedLanding(name,prev,nums,exit,lift){
 const [a,b,right,left]={
  青山:['成岩','上ゲ','東','西'],
  尼ケ坂:['清水','森下','南','北'],
  柴田:['大同町','名和','西','東'],
  朝倉:['寺本','古見','東','西']
 }[name]
 const i=[a,b].indexOf(prev)
 if(i<0||nums.some(n=>n!==i+1))return
 const side=exit[0]
 if(name==='青山'){
  if(exit!=='駅前広場'||lift)return
  return [{floor:'1F',h:226,start:(i+1)+'番からの階段',end:'改札口',
   title:'南側の階段から中2階の踊り場を経て、1階の改札へ',
   hint:'改札を出て左が西口、右が東口です。',
   areas:[[40,26,260,96,'paid'],hall(30,122,280,80)],
   marks:[[170,42,'stairs'],[170,122,'gate'],[46,165,'exit'],[294,165,'exit']],
   points:[[170,42],[170,122]],labels:[[237,42,'共通階段'],[223,122,'改札口'],[46,190,'西口'],[294,190,'東口']]}]
 }
 if(side!==right&&side!==left)return
 const x=side===right?294:46
 const end=side+'口'
 const oneLeft=name!=='朝倉'
 const startX=lift?((i===0)===oneLeft?79:261):170
 const liftMarks=[[79,42,'lift'],[261,42,'lift']]
 const labels=[[224,122,'改札口'],[46,154,left+'口'],[294,154,right+'口']]
 if(lift)labels.push([79,17,oneLeft?'1番側':'2番側'],[261,17,oneLeft?'2番側':'1番側'])
 else labels.push([238,42,'共通階段'])
 const hint={朝倉:'中2階のトイレが目印です。別にホーム直結の階段もあります。',
  柴田:'北側の階段は踊り場で合流します。',尼ケ坂:'踊り場の飲料自販機が目印です。'}[name]
 return [{floor:'1F',start:(i+1)+'番からの'+(lift?'EV':'階段'),end,h:226,
  title:(lift?'EVを降りて':name==='柴田'?'北側の階段から踊り場を経て':'踊り場から共通の階段で')+'改札へ。出て'+(x===46?'左':'右')+'が'+end,
  hint:lift?undefined:hint,areas:[[40,26,260,96,'paid'],hall(141,122,58,76),hall(22,170,296,44)],
  labels,marks:[...(lift?liftMarks:[[170,42,'stairs']]),[170,122,'gate'],[46,192,'exit'],[294,192,'exit']],
  points:[[startX,42],...(lift?[[startX,84],[170,84]]:[]),[170,122],[170,192],[x,192]]}]
}

function higashiote(prev,nums,exit,lift){
 const i=['栄町','清水'].indexOf(prev)
 if(i<0||lift||nums.some(n=>n!==i+1)||!['南側の出入口','北側の出入口'].includes(exit))return
 const north=exit.startsWith('北'),end=north?'北口':'南口'
 const gate='改札口'
 const hallCard={floor:'B1',h:235,start:i?'2番ホーム':'地下通路からの階段',end,
  title:(i?'ホーム中ほどの改札':'階段を上がって栄町寄りの改札')+'を出て'+(north?'左':'右')+'の'+end+'へ',
  areas:[platform(20,30,121,188),hall(141,34,176,170)],
  tracks:[[[10,30],[10,218]]],marks:[[81,84,'stairs'],[141,136,'gate'],[267,49,'stairs'],[267,186,'stairs']],
  labels:[[84,19,'↑ 清水側'],[80,202,'2番ホーム'],[186,111,gate],[211,49,'北口'],[211,186,'南口']],
  points:[...(i?[[81,165]]:[[81,84]]),[81,136],[141,136],[267,136],[267,north?49:186]]}
 if(i)return [hallCard]
 return [{floor:'B1',h:210,start:'1番ホーム',end:'地下通路',step:'down',title:'1番ホームの中ほどから階段で地下通路へ',
  hint:'1番と2番を結ぶ地下通路には車いす用の階段昇降機があります。地上行きEVは改札の外です。',
  areas:[platform(15,44,310,115)],tracks:[track(176)],labels:[...ends('栄町','清水'),[170,133,'1番ホーム']],
  points:[[68,90],[170,90]],branches:[[[268,90],[170,90]]],marks:[[170,90,'stairs']]},
  {floor:'B2',h:155,start:'地下通路',end:hallCard.start,step:'up',title:'線路の下を通り、2番ホーム側の階段を上がる',
   areas:[[20,45,300,64,'paid']],points:[[55,77],[285,77]],marks:[[55,77,'stairs'],[285,77,'stairs']],
   labels:[[55,25,'1番側'],[285,25,'2番側'],[170,129,'地下通路']]},hallCard]
}


// 跨線橋は横断する順に各ホーム・改札への接続部を示す。
function overbridge(name,prev,nums,exit,lift){
 const ya=name==='矢作橋'
 const i=(ya?['岡崎公園前','宇頭']:['喜多山','印場']).indexOf(prev)
 const north=exit.includes('北')
 if(i<0||!north&&!exit.includes('南')||lift&&(!ya||!north))return
 if(nums.some(n=>ya?(i?n!==3:![1,2].includes(n)):n!==i+1))return
 if(!ya&&(north?!i:i))return // 同じ側に出る場合は跨線橋を渡らない
 const end=north?'北改札口':'南改札口'
 const kind=lift?'lift':'stairs',device=lift?'EV':'階段'
 if(ya&&i&&north){
  return [{floor:'1F',h:194,start:'3番ホーム',end,title:'3番ホームからスロープで北改札口へ',
   areas:[platform(18,87,304,69),[176,18,68,99,'paid']],tracks:[track(172)],
   points:[[210,116],[210,43]],marks:[[210,43,'gate']],labels:[[144,43,end],[111,116,'3番ホーム'],[262,76,'スロープ',11]]}]
 }
 const marks=ya?[[43,82,kind],[172,82,kind],[297,82,'stairs']]:[[62,82,kind],[278,82,kind]]
 const labels=ya?[[43,44,'3番側'],[172,44,'1・2番側'],[296,44,'南改札側',12],[51,120,'北改札側',12]]:
  [[62,44,'1番側'],[278,44,'2番側'],[62,120,'北改札側'],[278,120,'南改札側']]
 const start=ya?(i?'3番':'1・2番'):(i+1)+'番'
 const from=ya?i?43:172:i?278:62,to=ya?north?43:297:north?62:278
 return [{floor:'跨線橋',h:155,start:start+'ホーム',end,marks,labels,
  title:(ya?'中央やや名鉄岐阜寄り':'栄町寄り')+'の'+device+'で上がり、'+end+'側へ渡る',
  hint:ya?north?'3番側に下り、スロープで北改札口へ。':'南改札側は階段です。下りる途中の踊り場で右へ。':
   '反対のホーム側に下り、'+end+'へ。ホームと電車の隙間に注意してください。',
  points:[[from,82],[to,82]],areas:[[18,56,304,52,'paid']]}]
}

// 近くの出口ではなく、改札正面の共通階段を経由して地上へ。
function concourse(name,prev,nums,exit,lift){
 const [a,b,floor,side]={
  尾張横須賀:['太田川','寺本','2F','東西'],
  森下:['尼ケ坂','大曽根','2F','南北'],
  清水:['東大手','尼ケ坂','中2階','南北']
 }[name]
 const i=[a,b].indexOf(prev)
 if(i<0||nums.some(n=>n!==i+1)||!side.includes(exit[0])||lift)return
 const shimizu=name==='清水',mori=name==='森下',owari=!shimizu&&!mori
 const end=exit[0]+'口'
 const marks=[[170,82,'gate'],[170,174,'stairs']]
 const labels=[[170,32,'ホームから'],[225,82,'改札口'],[226,174,'地上へ']]
 const areas=[[101,13,138,69,'paid'],hall(101,82,138,116)]
 if(shimizu||mori){
  areas.push(hall(31,102,76,39))
  marks.push([46,121,'exit'])
  labels.push([48,158,'歩道橋側',11])
 }
 return [{floor,h:216,start:(i+1)+'番から',end,marks,labels,areas,points:[[170,55],[170,82],[170,174]],
  title:(owari||mori?'3階':'2階')+'のホームから'+floor+'へ。改札を出て正面の階段で地上の'+end+'へ',
  hint:owari?'西口側にはエスカレーターもあります。':(shimizu?'空港線':'国道19号')+'を渡る歩道橋は改札を出て左側です。'}]
}


// 県道の陸橋に接続する寺本。南口では通常設定でも必ず改札外EVを使う。
function teramoto(prev,nums,exit,lift){
 const i=['尾張横須賀','朝倉'].indexOf(prev)
 if(i<0||nums.some(n=>n!==i+1)||!['北側の出入口','南側の出入口'].includes(exit))return
 const north=exit.startsWith('北'),end=north?'北口':'南口'
 const inside=lift?'lift':'stairs',outside=!north||lift?'lift':'stairs'
 const src=i?252:88,dest=north?283:57
 return [{floor:'橋上階',h:274,start:(i+1)+'番ホームから',end,
  title:'改札を出て'+(north?'右の北口':'左の南口')+'へ。'+(outside==='lift'?'EV':'階段')+'で地上へ',
  hint:'南口はEVのみです。正面の西口は県道24号の陸橋に出ます。',
  areas:[[44,20,252,98,'paid'],hall(22,118,296,94),hall(143,187,54,71)],
  marks:[[88,50,inside],[252,50,inside],[170,118,'gate'],[57,172,'lift'],[283,172,outside],[170,240,'exit']],
  labels:[[88,14,'1番側'],[252,14,'2番側'],[226,118,'改札口'],[57,201,'南口'],[283,201,'北口'],[236,240,'西口・陸橋']],
  points:[[src,50],[src,83],[170,83],[170,118],[170,172],[dest,172]]}]
}

function sango(prev,nums,exit,lift){
 const i=['尾張旭','水野'].indexOf(prev)
 if(i<0||nums.some(n=>n!==i+1)||exit!=='駅前の道')return
 // 駅前の道は北側の概略点。南改札へ誘導したまま北側を徒歩の起点にしない。
 const end='北改札口',alt=i?'2番ホームの栄町寄りの端に南改札口':'1番ホームの中ほどに東改札口'
 const y=i?178:64
 const deck={floor:'1F',h:239,start:(i+1)+'番ホーム',end:i?'跨線橋':end,step:'up',
  title:'栄町寄りの階段を上がり、'+(i?'跨線橋を渡って':'')+end+'へ',
  hint:alt+'があります。北改札口へは階段です。',
  areas:[platform(19,28,302,65),platform(19,150,302,70)],tracks:[103,137].map(track),
  marks:[[76,64,'stairs'],[76,178,'stairs'],[174,40,'gate'],[34,201,'gate']],
  labels:[...ends('尾張旭','水野'),[232,40,'東改札口'],[95,201,'南改札口'],[232,84,'1番ホーム'],[232,160,'2番ホーム']],
  points:[[251,y],[76,y]]}
 if(lift)deck.caution='北改札口は階段のみ。段差を避ける場合は'+alt+'があります。駅外の地図は北側が起点です。'
 if(!i)return [deck]
 return [deck,{floor:'跨線橋',h:152,start:'跨線橋',end,title:'1番ホーム側へ渡り、2階の北改札口へ',
  areas:[[17,44,306,60,'paid']],marks:[[52,74,'stairs'],[287,74,'stairs']],
  points:[[52,74],[287,74]],labels:[[52,23,'2番側'],[287,23,'北改札側'],[165,124,'跨線橋']]}]
}

// 2階の西改札側。地上へ下りるEVは、ホームへ上がるのと共用の改札外側。
function narumi(prev,nums,exit,lift){
 const i=['左京山','本星崎'].indexOf(prev)
 if(i<0||nums.some(n=>i?![3,4].includes(n):![1,2].includes(n)))return
 const south=exit==='南側の出入口'
 if(!south&&exit!=='西口')return
 const end=south?'南側の出入口':'西口'
 const points=[[201,34],[201,96],[201,143]]
 if(lift)points.push([63,143],[63,80])
 else if(south)points.push([105,143],[105,222])
 else points.push([201,222])
 return [{floor:'2F',h:266,start:(i?'3・4':'1・2')+'番から',end,points,
  title:'西改札口を出て'+(lift?'左手の地上行きEVへ':south?'南側のデッキ方面から地上の階段へ':'正面の階段で地上へ'),
  hint:lift?'地上行きEVは改札の外です。東改札側は階段です。':'南側のデッキはリベスタ鳴海方面にもつながります。',
  areas:[[140,13,150,83,'paid'],hall(30,52,73,108),hall(30,96,264,145)],
  labels:[[263,96,'西改札口'],[63,44,'地上EV'],[104,249,'南側'],[202,249,'西口'],[262,35,'改札内']],
  marks:[[201,96,'gate'],[63,80,'lift'],[201,222,'stairs'],[105,222,'stairs']]}]
}

// 前後の南側は駅舎の出口から屋外のデッキ上の階段・EVまで。北を上とする。
function zengo(prev,nums,exit,lift){
 const i=['豊明','中京競馬場前'].indexOf(prev)
 if(i<0||nums.some(n=>i?![3,4].includes(n):![1,2].includes(n)))return
 if(exit!=='南側の出入口')return
 const stairs=[[123,32],[72,84],[88,100],[70,119],[106,158],[116,168],[167,223]]
 const ev=[[123,32],[72,84],[88,100],[200,215],[225,240],[205,260]]
 return [{afterGate:true,floor:'2F',h:288,start:'南口デッキ',end:'南口',step:'down',
  title:'南口のデッキへ出て'+(lift?'左の通路からEVで地上へ':'正面の階段で地上へ'),
  hint:'パルネスとバスロータリーは反対の北口です。',
  points:lift?ev:stairs,corridors:[stairs,ev],
  labels:[[182,32,'駅舎側'],[285,26,'↑ 北'],[53,175,'階段'],[113,224,'地上へ'],[260,259,'EV']],
  marks:[[90,141,'stairs'],[167,223,'stairs'],[205,260,'lift']]}]
}

// 岐阜の別路線側の出口。改札内通路を通り、先にある改札は通らない。
function gifuLink(prev,nums,exit,lift){
 const main=prev==='加納',local=prev==='田神'
 if(!(main&&exit==='各務原線側の駅前'||local&&exit==='名古屋本線側の駅前'))return
 if(nums.some(n=>main?n<1||n>4:n<5||n>6))return
 if(main&&nums.some(n=>n<=2)&&nums.some(n=>n>2))return
 const link='改札内の連絡'+(lift?'EV':'階段')
 const kind=lift?'lift':'stairs'
 const x=main&&nums.some(n=>n>2)?240:86
 const base=[[x,209],[x,117],[279,117]]
 const mainDeck={floor:'2F',h:255,start:main?'名古屋本線ホーム':link,end:main?link:'中央改札口',
  title:main?'中央改札を出ずに、右の「各務原線」連絡通路から1階へ':'連絡通路を進み、右の中央改札口から駅前へ',
  hint:main?lift?'連絡通路の突き当たりにEVがあります。':'連絡通路の突き当たり右に階段があります。':undefined,
  areas:[platform(55,120,62,116),platform(209,120,62,116),[36,67,266,81,'paid'],hall(116,16,94,51)],
  marks:[[163,67,'gate'],[279,117,kind]],labels:[[163,36,'中央改札口'],[271,85,'1階へ',12],[86,165,'1・2番',11],[240,165,'3・4番',11]],
  tracks:[40,132,194,286].map(t=>[[t,151],[t,236]]),
  points:main?base:[[279,117],[163,117],[163,67]],branches:main&&!nums.length?[[[240,209],[240,117]]]:undefined}
 mainDeck.labels[1][2]=main?'1階へ':'1階から'
 if(main)mainDeck.labels=mainDeck.labels.slice(0,2).concat([[86,245,'1・2番',11],[240,245,'3・4番',11]])
 const localDeck={floor:'1F',h:215,start:main?link:'5・6番ホーム',end:main?'東改札口':link,
  title:main?'連絡通路から東改札口へ':'東改札を出ずに左の連絡通路から本線のある2階へ',
  areas:[platform(135,51,194,71),[71,51,89,136,'paid'],hall(10,51,61,71)],
  marks:[[71,86,'gate'],[116,164,kind]],labels:[[63,27,'東改札口'],[220,106,'5・6番ホーム'],[211,164,'本線との連絡口']],
  tracks:[39,137].map(y=>[[164,y],[329,y]]),
  points:main?[[116,164],[116,86],[71,86]]:[[268,86],[116,86],[116,164]]}
 return main?[mainDeck,localDeck]:[localDeck,mainDeck]
}

function oe(prev,nums,lift){
 const i=['道徳','大同町','東名古屋港'].indexOf(prev)
 if(i<0||nums.some(n=>![[1,2],[3,4],[5]][i].includes(n)))return
 const kind=lift?'lift':'stairs',device=lift?'EV':'階段'
 const x=[233,149,27][i],from=['1・2番','3・4番','5番'][i]
 return [{floor:'跨線橋',h:198,start:from+'ホーム',end:'東側の改札',
  title:'ホーム中央の'+device+'で上がり、'+(i===2?'中間改札を通って':'')+'東側の出口へ',
  hint:i===2?'中間改札の先で常滑線の案内を通り過ぎ、東側の改札へ下ります。':'築港線の中間改札は通りません。出口側で1階へ下ります。',
  points:[[x,128],[x,66],[306,66],[306,128]],
  areas:[[12,48,311,36,'paid'],...[27,149,233,306].map(t=>[t-15,66,30,79,'paid'])],
  labels:[[27,162,'5番'],[149,162,'3・4番'],[233,162,'1・2番'],[306,162,'出口'],[83,25,'中間改札'],[271,25,'東側 →']],
  marks:[[83,66,'gate'],...[27,149,233,306].map(t=>[t,128,kind])]}]
}

// 西尾線も蒲郡線も同一階。4番は終端寄りの構内踏切を渡る。
function kira(prev,nums,lift){
 const port=prev==='三河鳥羽'
 if(!port&&prev!=='上横須賀'||nums.some(n=>port?n!==2:n!==3&&n!==4))return
 const both=!port&&(!nums.length||new Set(nums).size===2)
 const far=!port&&!both&&nums[0]===4
 const points=port?[[42,238],[230,238],[230,135],[171,135],[171,190]]:
  far?[[42,38],[285,38],[285,135],[171,135],[171,190]]:[[42,135],[171,135],[171,190]]
 const title=port?'2番ホームの乗換改札を通り、駅の改札口へ':
  both?'3番はホームから改札へ。4番は端の構内踏切を渡って改札へ':
  far?'ホーム端の構内踏切を渡り、3番側の改札口へ':'ホームの端まで進み、駅の改札口へ'
 return [{floor:'1F',h:279,start:port?'蒲郡線 2番':both?'西尾線 3・4番':far?'4番ホーム':'3番ホーム',end:'改札口',
  title,hint:lift?'段差がある所ではスロープの表示を確認してください。':undefined,
  areas:[platform(13,14,294,44),platform(13,106,293,55),platform(13,222,293,43),
   [209,135,38,116,'paid'],[270,27,30,128,'paid'],[156,135,35,69,'paid']],
  labels:[[86,256,'2番・蒲郡線'],[281,190,'乗換改札'],[87,114,'3番・西尾線',12],[87,19,'4番・西尾線',12],
   [115,190,'改札口'],[237,81,'構内踏切',11]],marks:[[230,190,'gate'],[171,190,'gate']],
  tracks:[66,96].map(y=>[[10,y],[267,y]]),points,
  branches:both?[[[42,38],[285,38],[285,135],[171,135]]]:undefined}]
}

function komaki(nums,lift){
 if(nums.some(n=>n<1||n>3))return
 return [{floor:'B1',h:206,start:'ホームから',end:'西口',
  title:'地下2階から改札へ上がり、改札を出て左の西口へ',
  hint:'西口には階段・エスカレーター・EVがあります。',
  areas:[[115,112,110,78,'paid'],hall(23,35,294,77)],
  points:[[170,168],[170,112],[170,73],[52,73]],
  labels:[[52,20,'西口'],[283,20,'東口'],[229,132,'改札口'],[170,192,'ホームから',11]],
  marks:[[170,112,'gate'],[52,73,lift?'lift':'stairs']]}]
}


const ramps=new Set([
 '大里','黒田','白沢','坂部','町方','六輪','渕高','上丸渕','南宿','木津用水',
 '水野','旭前','萩原','碧海古井','堀内公園','三河鹿島','蒲郡競艇場前','吉浜','高浜港','玉野','観音寺',
 '柳津','須賀','不破一色','竹鼻','明智','顔戸','西幡豆','東幡豆','西浦','丸渕','竹村','河和'
])

export function meitetsuLocalPlans(ride,info,lift,areas,railExits){
 const name=ride?.to?.name
 if(ride?.op!=='名鉄'||!name||!info||info.estimated)return
 const raw=ride.arrivalPlatform?.normalize('NFKC')
 if(raw&&!/^\d+(?:・\d+)*番(?:線|ホーム|のりば)$/.test(raw))return
 const nums=raw?.match(/\d+/g)?.map(Number)||[]
 const origin=info.origin||{name:info.label}
 if(!origin.name)return
 const station=railExits?.stations?.find(v=>v.operator==='名鉄'&&v.name===name)
 if(station&&![...station.exits||[],...station.gates||[]].some(v=>v.name===origin.name))return
 if(name==='名鉄岐阜')return gifuLink(ride.previous,nums,origin.name,lift)
 if(name==='大江')return oe(ride.previous,nums,lift)
 if(name==='吉良吉田')return kira(ride.previous,nums,lift)
 if(name==='小牧')return komaki(nums,lift)
 if(name==='寺本')return teramoto(ride.previous,nums,origin.name,lift)
 if(name==='三郷')return sango(ride.previous,nums,origin.name,lift)
 if(name==='鳴海')return narumi(ride.previous,nums,origin.name,lift)
 if(name==='前後')return zengo(ride.previous,nums,origin.name,lift)
 if(['大森・金城学院前','矢作橋'].includes(name))return overbridge(name,ride.previous,nums,origin.name,lift)
 if(['尾張横須賀','森下','清水'].includes(name))return concourse(name,ride.previous,nums,origin.name,lift)
 if(Object.hasOwn(approaches,name))return platformAccess(name,ride.previous,nums,origin.name,lift)
 if(['青山','尼ケ坂','柴田','朝倉'].includes(name))return sharedLanding(name,ride.previous,nums,origin.name,lift)
 if(name==='東大手')return higashiote(ride.previous,nums,origin.name,lift)
 if(Object.hasOwn(high,name))return raised(name,ride.previous,nums,origin.name,lift)
 if(name==='高横須賀'||name==='豊田本町')return splitStairs(name,ride.previous,nums,origin.name,lift)
 if(lift){
  if(name==='赤池'&&origin.name==='1番出口'&&ride.previous==='日進'&&nums.every(n=>n===4))
   return subwayExitPlans({to:{code:'T20'},dir:'up'},{number:'1',way:{gate:'西改札口'},board:{liftNote:'EV'}},true)
  if(name==='加木屋中ノ池')return doubleSide(name,ride.previous,nums,origin,true)
  // 公式の車いす対応スロープと、改札まで同じ階にあることの両方を確認した駅。
  if(!ramps.has(name))return
  const plans=meitetsuLocalPlans(ride,info,false,areas,railExits)
  if(!plans||plans.length!==1||plans[0].floor!=='1F')return
  plans[0].hint=['段差がある場所はスロープの表示を確認してください。',plans[0].hint].filter(Boolean).join(' ')
  return plans
 }
 if(name==='笠松')return kasamatsu(ride.previous,nums)
 if(name==='河和'||name==='新可児')return terminal(name,nums,ride.previous)
 if(name==='上飯田'||name==='赤池'){
  const number=origin.name.match(/^([123])番出口$/)?.[1]
  if(!number)return
  const choice={number,way:{gate:origin.gate||info.way?.gate}}
  if(name==='上飯田'){
   if(nums.some(n=>n!==1))return
   const cards=subwayHalls({to:{code:'K01'}},choice,'B1',false)
   if(cards?.length)cards[0].afterGate=true
   return cards
  }
  if(nums.some(n=>n!==4)||ride.previous!=='日進')return
  return subwayExitPlans({to:{code:'T20'},dir:'up'},choice,false)
 }
 if(Object.hasOwn(passages,name)){
  const max=name==='印場'||name==='小幡'?2:4
  if(nums.some(n=>n<1||n>max))return
  return passage(name,origin.name)
 }
 if(!nums.length){
  if(name==='新鵜沼'&&ride.previous==='犬山遊園')return alternatives(ride,info,['1','2・3','4・5'])
  if(name==='新安城'&&ride.previous==='北安城')return alternatives(ride,info,['1・2','3'])
 }
 if(Object.hasOwn(pairs,name))return doubleSide(name,ride.previous,nums,origin)
 if(Object.hasOwn(small,name)||Object.hasOwn(crossings,name))return smallPlan(name,nums)
}

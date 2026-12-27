import {subwayExitPlans} from './subway-exit-plans.js'
// 名鉄の地平駅。左右の駅名は地図の向き。上側のホームは左の駅から来る列車用。
// [左隣,右隣,上側の番線(0は表示なし),上の改札,下の改札,接続,連絡位置,両ホームの範囲]
// 深さや距離ではなく、調査図上の寄り・中央を表す作図位置。範囲指定はホーム端のずれ。
// b=跨線橋 c=構内踏切。後の0/1は使う改札の側、東西等は選べる改札の順。
// d=降りた側から出る経路のみ。反対側にも行けるとは限らない。
// 各駅の参照版・調査方法は docs/plan-meitetsu.md に記載。
const pairs={
 '小田渕':['伊奈','国府',1,5,2,'d',null,[7,100,0,98]],
 '名電山中':['本宿','藤川',1,98,93,'d',null,[1,100,0,89]],
 '藤川':['名電山中','美合',1,73,69,'d'],
 '男川':['美合','東岡崎',1,74,75,'d',null,[0,100,10,92]],
 '宇頭':['矢作橋','新安城',1,7,8,'d'],
 '牛田':['新安城','知立',1,1,1,'d'],
 '一ツ木':['知立','富士松',1,98,96,'d',null,[0,100,9,100]],
 '富士松':['一ツ木','豊明',1,3,2,'d'],
 '左京山':['有松','鳴海',1,98,99,'b南北',83],
 '桜':['本笠寺','呼続',1,86,null,'b0',93],
 '二ツ杁':['西枇杷島','新川橋',0,50,50,'wide'],
 '新川橋':['二ツ杁','須ヶ口',1,97,97,'d'],
 '丸ノ内':['須ヶ口','新清洲',0,94,94,'d'],
 '奥田':['大里','国府宮',0,90,98,'d'],
 '島氏永':['国府宮','妙興寺',1,100,0,'stagger'],
 '石刀':['今伊勢','新木曽川',1,5,null,'d'],
 '岐南':['笠松','茶所',1,92,92,'wide'],
 '茶所':['岐南','加納',1,98,99,'d'],
 '米津':['南桜井','桜町前',2,94,95,'d',null,[2,99,0,94]],
 '福地':['西尾','上横須賀',2,null,85,'c1',98],
 '上横須賀':['福地','吉良吉田',2,null,92,'c1',99],
 '重原':['知立','刈谷',2,3,3,'d',null,[0,96,1,100]],
 '新川町':['北新川','碧南中央',2,null,97,'c1',97],
 '三河知立':['知立','三河八橋',1,1,1,'d',null,[3,100,0,99]],
 '新日鉄前':['聚楽園','太田川',1,null,89,'b1',82],
 '古見':['朝倉','長浦',1,null,2,'c1',2,[0,100,0,100]],
 '長浦':['古見','日長',1,79,84,'d',null,[7,100,0,99]],
 '日長':['長浦','新舞子',1,91,52,'d',null,[0,96,6,85]],
 '大野町':['新舞子','西ノ口',1,null,30,'b1',69],
 '蒲池':['西ノ口','榎戸',1,2,null,'b0',24,[2,100,0,100]],
 '南加木屋':['加木屋中ノ池','八幡新田',1,92,92,'b東西',92],
 '八幡新田':['南加木屋','巽ヶ丘',1,3,3,'both'],
 '巽ヶ丘':['八幡新田','白沢',1,4,4,'c東西',3],
 '植大':['阿久比','半田口',1,null,93,'c1',97],
 '半田口':['植大','住吉町',1,95,95,'d'],
 '住吉町':['半田口','知多半田',1,86,86,'b東西',77,[8,100,0,100]],
 '成岩':['知多半田','青山',1,99,99,'d',null,[0,93,3,100]],
 '知多武豊':['上ゲ','富貴',1,null,21,'b1',14],
 '河和口':['富貴','河和',1,3,null,'c0',2],
 '七宝':['甚目寺','木田',1,null,4,'c1',3],
 '木田':['七宝','青塚',1,89,54,'b南北',99,[0,95,6,100]],
 '青塚':['木田','勝幡',1,5,5,'d'],
 '勝幡':['青塚','藤浪',1,91,91,'b南北',85],
 '苅安賀':['二子','観音寺',1,3,4,'d'],
 '西笠松':['笠松','柳津',1,5,5,'d'],
 '下小田井':['東枇杷島','中小田井',1,5,5,'b西東',12],
 '徳重・名古屋芸大':['西春','大山寺',1,98,99,'b西東',98],
 '大山寺':['徳重・名古屋芸大','岩倉',1,45,44,'d'],
 '石仏':['岩倉','布袋',1,95,95,'d'],
 '犬山口':['木津用水','犬山',1,5,5,'d'],
 '富岡前':['犬山','善師野',1,2,2,'d'],
 '善師野':['富岡前','西可児',1,2,2,'d'],
 '西可児':['善師野','可児川',1,null,94,'b1',85],
 '日本ライン今渡':['可児川','新可児',1,99,99,'d'],
 '楽田':['羽黒','田県神社前',2,2,2,'d',null,[0,75,11,100]],
 '田県神社前':['楽田','味岡',2,2,2,'d'],
 '間内':['小牧口','牛山',2,4,45,'b東西',15,[0,78,29,100]],
 '味美':['春日井','味鋺',2,4,4,'d'],
 '羽場':['鵜沼宿','苧ヶ瀬',2,1,1,'d'],
 '苧ヶ瀬':['羽場','名電各務原',2,94,94,'d'],
 '名電各務原':['苧ヶ瀬','二十軒',2,null,1,'c1',2],
 '二十軒':['名電各務原','三柿野',2,50,50,'d'],
 '六軒':['三柿野','各務原市役所前',2,null,4,'c1',2],
 '各務原市役所前':['六軒','市民公園前',2,2,1,'d',null,[2,93,0,100]],
 '市民公園前':['各務原市役所前','新那加',2,99,94,'d',null,[0,100,0,70]],
 '新加納':['新那加','高田橋',2,5,5,'d'],
 '高田橋':['新加納','手力',2,2,2,'d'],
 '手力':['高田橋','切通',2,5,4,'d'],
 '切通':['手力','細畑',2,4,4,'d'],
 '田神':['細畑','名鉄岐阜',2,null,1,'c1',2],
 '矢田':['大曽根','守山自衛隊前',1,1,2,'d',null,[0,85,11,100]],
 '瓢箪山':['守山自衛隊前','小幡',1,98,98,'d'],
 '瀬戸市役所前':['新瀬戸','尾張瀬戸',1,99,99,'d',null,[10,100,0,98]],
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const hall=(x,y,w,h)=>[x,y,w,h,'hall']
const paid=(x,y,w,h)=>[x,y,w,h,'paid']
const platform=(x,y,w,h)=>[x,y,w,h,'platform']
const track=y=>[[9,y],[331,y]]
const card=(floor,h,start,end,title,points,areas,marks,labels,tracks,other)=>({
 floor,h,start,end,title,points,areas,marks,labels,tracks,...other
})

function approach(ride,numbers,sides,groups){
 const from=sides.findIndex(names=>names.includes(ride.previous))
 if(!numbers.length)return from
 const actual=groups.findIndex(set=>numbers.every(n=>set.includes(n)))
 return from===-1||from===actual?actual:-1
}

function pairPlan(ride,info,numbers){
 const place=ride.to.name
 const [left,right,topNo,g0,g1,mode,join,span]=pairs[place]
 const side=approach(ride,numbers,[[left],[right]],topNo?[[topNo],[3-topNo]]:[[],[]])
 if(side<0||info.origin?.from&&!info.origin.from.includes(side?right:left))return
 const over=mode.startsWith('b')&&mode!=='both',flat=mode.startsWith('c')
 const choice=(over||flat)&&mode.length===3
 const out=info.origin?.name||info.label||''
 const towards=out.match(/[東西南北]/)?.[0]
 const target=choice?(towards?mode.indexOf(towards)-1:side):(flat||over)?Number(mode[1]):side
 const at=target?g1:g0
 if(target<0||at==null)return
 const across=target!==side
 const pos=across?join:at
 const range=span||(mode==='stagger'?[0,43,57,100]:[0,100,0,100])
 const x=(s,u)=>Math.round(32+2.76*(range[2*s]+(range[2*s+1]-range[2*s])*u/100))
 const y=s=>s?183:62
 const sign=s=>s?1:-1
 const heading=s=>s?left:right
 const number=s=>topNo?(s?3-topNo:topNo)+'番ホーム':heading(s)+'方面'
 const where=p=>p>36&&p<64?'ホーム中央':(p<50?left:right)+'寄り'
 const exit=choice?mode[target+1]+'側の改札':mode==='both'?'北改札口':place==='知多武豊'?'西改札口':'改札口'
 const floors=[0,1].map(s=>platform(x(s,0)-18,y(s)-31,x(s,100)-x(s,0)+36,62))
 const tracks=(mode==='wide'?[104,116,129,141]:[109,136]).map(track)
 const labels=[[77,14,'← '+left+'側',12],[261,14,right+'側 →',12]]
 // 到着地点は特定せず、ホームのどちらへ寄ればよいかを示す。
 const destX=x(target,at)
 const start=x(side,36<pos&&pos<64?16:50)
 const goalY=y(target)+sign(target)*24
 const moveX=x(side,pos)
 const gate=[destX,goalY,'gate']
 const align=n=>clamp(n,61,279)
 const src=number(side)
 const note=mode==='both'?'両端に改札があります。北改札口には精算機がありません。':undefined
 for(const s of [0,1]){
  const middle=(x(s,0)+x(s,100))/2
  const tag=(topNo?number(s)+'　':'')+heading(s)+'方面'
  const width=Math.min(12,Math.floor((x(s,100)-x(s,0)+24)/tag.length))
  labels.push([middle,y(s)-sign(s)*19,tag,width])
 }
 const linear=[[start,y(side)],[moveX,y(side)]]
 const branches=pos>36&&pos<64?[[[x(side,86),y(side)],[moveX,y(side)]]]:undefined
 if(!across){
  labels.push(target?[align(destX),233,exit,12]:[destX>170?destX-57:destX+57,40,exit,12])
  const marks=[gate]
  if(mode==='both')marks.push([x(target,97),goalY,'gate'])
  return [card('1F',250,src,exit,where(pos)+'の'+exit+'から外へ',
   [...linear,[destX,goalY]],floors,marks,labels,tracks,{branches,hint:note})]
 }
 // 他方のホームへ渡る場合だけ改札までの連絡線を描く。
 const tx=x(target,join)
 const dest=[tx,y(target)]
 const last=Math.abs(tx-destX)>23?[dest,[destX,y(target)],[destX,goalY]]:[dest,[destX,goalY]]
 const name=number(target)
 if(flat){
  const spanX=Math.max(moveX,tx)-Math.min(moveX,tx)
  const crossing=paid(Math.min(moveX,tx)-14,62,28+spanX,121)
  const lx=moveX>170?moveX-66:moveX+66
  const gLabel=target?[align(destX),233,exit]:[destX>170?destX-57:destX+57,40,exit,12]
  return [card('1F',250,src,exit,where(join)+'の構内踏切を渡り、'+name+'側の'+exit+'へ',
   [...linear,...last],[...floors,crossing],[gate],[...labels,gLabel,[lx,123,'構内踏切',12]],tracks)]
 }
 const up='跨線橋の階段',down=name+'側の階段'
 const exitX=destX>170?destX-60:destX+60
 const source=card('1F',250,src,up,where(join)+'の階段から跨線橋へ',
  linear,floors,[[moveX,y(side),'stairs']],labels,tracks,{branches})
 const bridge=card('橋上',228,up,down,'跨線橋を渡って、'+name+'側の階段を下りる',
  [[171,side?184:45],[171,target?184:45]],[paid(139,18,64,192)],
  [[171,45,'stairs'],[171,184,'stairs']],[[73,45,number(0),12],[73,184,number(1),12],[260,115,'跨線橋']])
 const end=card('1F',250,down,exit,'階段を下りて、'+exit+'から外へ',
  last,floors,[[...dest,'stairs'],gate],[...labels,[exitX,goalY,exit,12]],tracks,{step:'down'})
 return [source,bridge,end]
}

// 単式・島式。T/Bは線路の上／下に片面ホーム、Iは島式、Eは線路の終端。
// 最後の符号は構内踏切を経て改札へ進む側（−1=上、1=下）。
const single={
 '加納':['茶所','名鉄岐阜','I',3,'名鉄一宮寄り',1],
 '諏訪町':['八幡','稲荷口','T',97,'豊川稲荷寄りの東改札口'],
 '稲荷口':['諏訪町','豊川稲荷','I',3,'諏訪町寄り',-1],
 '豊川稲荷':['稲荷口','終端','E',98,'線路が終わる側'],
 '北安城':['新安城','南安城','B',54,'ホーム中央付近'],
 '桜町前':['米津','西尾口','B',48,'ホーム中央'],
 '小垣江':['刈谷市','吉浜','I',95,'碧南寄り'],
 '北新川':['高浜港','新川町','I',4,'高浜港寄り',-1],
 '碧南中央':['新川町','碧南','T',70,'碧南寄り'],
 '碧南':['碧南中央','南端','E',97,'ホーム南端'],
 '上挙母':['土橋','豊田市','I',97,'猿投寄り',-1],
 '平戸橋':['越戸','猿投','B',94,'猿投寄り'],
 '猿投':['平戸橋','北端','I',97,'ホーム北端',-1],
 '東名古屋港':['大江','出入口','B',98,'大江と反対の端'],
 '美浜緑苑':['上野間','知多奥田','T',50,'ホーム中央'],
 '日比野':['津島','佐屋','I',95,'弥富寄り',-1],
 '五ノ三':['佐屋','弥富','B',5,'佐屋寄り'],
 '山崎':['森上','玉野','T',95,'名鉄一宮寄り'],
 '二子':['萩原','苅安賀','B',91,'苅安賀寄り'],
 '開明':['西一宮','奥町','B',95,'玉ノ井寄り'],
 '奥町':['開明','玉ノ井','B',95,'玉ノ井寄り'],
 '玉ノ井':['奥町','終端','B',98,'線路が終わる側'],
 '江吉良':['羽島市役所前','新羽島','B',37,'ホーム中ほど'],
 '羽黒':['犬山','楽田','B',94,'上飯田寄り'],
 '牛山':['間内','春日井','I',98,'上飯田寄り'],
 '鵜沼宿':['新鵜沼','羽場','I',2,'新鵜沼寄り'],
 '尾張瀬戸':['瀬戸市役所前','東端','E',98,'線路が終わる側']
}

function singlePlan(place){
 const [left,right,kind,pos,side,cross]=single[place]
 const noGate=place==='東名古屋港',two=place==='諏訪町',road=place==='牛山'||place==='鵜沼宿'
 const gate=noGate?'出入口':two?'東改札口':'改札口'
 const x=Math.round(32+2.76*pos)
 const central=pos>=35&&pos<=65
 const y=cross?112:84
 const tracks=kind==='T'?[track(y+48)]:kind==='B'?[track(y-48)]:[track(y-48),track(y+48)]
 const labels=[[73,cross===-1?176:15,'← '+left,12],[256,cross===-1?176:15,right+' →',12]]
 const marks=[],areas=[platform(13,y-35,314,70)]
 const points=[[central?53:170,y],[x,y]]
 if(cross){
  areas.push(paid(x-16,Math.min(y,y+cross*86),32,86))
  points.push([x,y+cross*86])
  labels.push([x<170?x+76:x-76,y+cross*48,'構内踏切'])
 }else if(kind==='E'){
  for(const row of tracks)row[1][0]=x-19
  areas.push(hall(x-18,29,45,111))
 }
 marks.push([...points.at(-1),noGate?'exit':'gate'])
 if(two){
  marks.push([34,y,'gate'])
  labels.push([56,y+21,'西改札口',12])
 }
 const tip=clamp(x,54,286)
 labels.push(cross?[x<170?x+65:x-65,cross>0?201:26,gate,12]:[tip,y+22,gate,12])
 const title=noGate?'ホームの端から外へ。改札は大江駅にあります':two?side+'から外へ':
  side+'の'+(cross?'構内踏切を渡り、改札へ':'改札口から外へ')
 const common={branches:central?[[[282,y],[x,y]]]:undefined,
  hint:road?'改札の外は踏切です。遮断中は手前で待ってください。':undefined}
 return [card('1F',cross?240:157,'ホーム',gate,title,points,areas,marks,labels,tracks,common)]
}

// 名鉄各駅情報の構内図。図を回転させず、各ホームの乗換設備の並びを保つ。
// 降りるドアは断定しない。既存の乗車位置の表示があるときは同じ設備に合わせる。
function island(floor,start,end,title,left,right,x,a,kind='stairs',others=[],step='up'){
 const obj=card(floor,163,start,end,title,[[a,82],[x,82]],
  [platform(9,33,322,98)],[[x,82,kind],...others.map(([u,k])=>[u,49,k])],
  [[78,15,'← '+left,12],[257,15,right+' →',12],[170,114,start,13]],
  [track(23),track(141)],{step})
 return obj
}
const edge=(v,w)=>v?.includes(w)
function gateChoice(info){
 return info.way?.gate||info.gate||info.origin?.gate||info.label||''
}
function gateName(info){return info.origin?.name||info.label||gateChoice(info)}
function okSide(name,a,b){return edge(name,a)?0:edge(name,b)?1:-1}

// 1123。中央改札は地下、東改札は3階。中央改札の外で南北に分かれる。
function okazaki(ride,info,nums){
 const east=gateChoice(info)==='東改札口'
 if(!east&&gateChoice(info)!=='中央改札口')return
 const k=approach(ride,nums,[['岡崎公園前'],['男川']],[[3,4],[1,2]])
 if(k<0)return
 const title=east?'東改札口の表示を探して、3階へ上がる':'中央改札口の階段で、地下1階へ下りる'
 const link=east?'東改札の階段':'中央改札の階段'
 const deck=island('1F',k?'1・2番ホーム':'3・4番ホーム',link,title,'名古屋側','豊橋側',east?272:104,
  east?(k?309:194):45,'stairs',[[east?104:272,'stairs'],[235,'lift']],east?'up':'down')
 const y=k?155:53
 if(east)return [deck,card('3F',210,link,'東改札口','東改札口から連絡デッキへ',
  [[134,y],[134,104],[214,104],[286,104]],
  [paid(58,25,156,158),hall(214,9,99,192)],[[134,y,'stairs'],[214,104,'gate'],[86,y,'lift']],
  [[212,76,'東改札口'],[263,30,'連絡デッキ',12],[266,179,'駐車場側',12]])]
 return [deck,card('B1',221,link,'中央改札口','中央改札口を出て、北口・南口の表示を確認',
  [[249,y],[249,106],[150,106],[78,106]],
  [paid(150,26,131,155),hall(41,9,109,203)],[[249,y,'stairs'],[150,106,'gate'],[78,33,'stairs'],[78,186,'stairs']],
  [[158,78,'中央改札口'],[120,33,'北口'],[120,186,'南口']])]
}

// 1134、1161、2322、3114。ホームを横切る橋上改札と自由通路。
// stairs[i]はホーム側の階段位置と乗車位置。land[i]は階段の上端。
// 各図で改札の向き、改札内の折れ点、出口の階段位置が異なる。
const overhead={
 '新安城':{
  group:[[5,6],[3,4],[1,2]],from:[['牛田'],['宇頭'],[]],left:'名古屋側',right:'豊橋側',
  floor:'2F',stairs:[[230,168],[222,162],[227,165]],land:[[277,70],[270,132],[241,202]],
  gate:[127,75],bend:214,alley:75,edges:['北','南'],exit:[[156,26],[34,245]],h:274,
  features:[[174,151,'wc'],[103,110,'info']]
 },
 '神宮前':{
  group:[[3,4],[1,2]],from:[['金山'],['堀田','豊田本町']],left:'金山側',right:'堀田・常滑側',
  floor:'3F',stairs:[[147,196],[146,194]],land:[[201,78],[202,165]],
  gate:[118,120],bend:174,alley:66,edges:['東','西'],exit:[[70,28],[41,210]],h:244,
  features:[[288,167,'wc'],[288,78,'lift']],names:['μPLAT','あつたnagAya']
 },
 '知多半田':{
  group:[[1,2],[3]],from:[['住吉町'],['成岩']],left:'太田川側',right:'河和側',
  floor:'2F',stairs:[[181,242],[154,203]],land:[[268,88],[194,171]],
  gate:[133,113],bend:225,alley:79,edges:['東','西'],exit:[[38,29],[38,214]],h:246,
  features:[[261,150,'wc'],[152,48,'info']],names:['クラシティ側','西口']
 },
 '西春':{
  group:[[1,2],[3,4]],from:[['上小田井'],['徳重・名古屋芸大']],left:'名古屋側',right:'犬山側',
  floor:'2F',stairs:[[193,148],[193,246]],land:[[240,82],[254,177]],
  gate:[128,91],bend:200,alley:70,edges:['西','東'],exit:[[136,28],[48,230]],h:262,
  features:[[201,210,'wc'],[119,134,'info']]
 }
}

function bridgeStation(ride,info,nums){
 const v=overhead[ride.to.name]
 const k=approach(ride,nums,v.from,v.group)
 const target=okSide(gateName(info),...v.edges)
 if(k<0||target<0)return
 const [x,a]=v.stairs[k]
 const from=v.group[k].join('・')+'番ホーム',link='改札階への階段'
 const p=island('1F',from,link,'階段で'+v.floor+'の改札階へ',v.left,v.right,x,a)
 const [gx,gy]=v.gate,[sx,sy]=v.land[k],[ex,ey]=v.exit[target]
 const goal=v.edges[target]+'口'
 const points=[[sx,sy],[v.bend,sy],[v.bend,gy],[gx,gy],[v.alley,gy],[v.alley,ey]]
 if(Math.abs(v.alley-ex)>9)points.push([ex,ey])
 else points.at(-1)[0]=ex
 const areas=[paid(gx,Math.min(...v.land.map(a=>a[1]))-21,309-gx,
  Math.max(...v.land.map(a=>a[1]))-Math.min(...v.land.map(a=>a[1]))+42),
  hall(v.alley-21,10,42,v.h-20),hall(v.alley,gy-21,gx-v.alley,42)]
 const marks=[[gx,gy,'gate'],...v.features,...v.land.map(pt=>[...pt,'stairs'])]
 const labels=[[gx,gy-24,'改札口',12]]
 for(let i=0;i<2;i++){
  const [u,t]=v.exit[i]
  areas.push(hall(Math.min(u,v.alley)-17,t-17,Math.abs(u-v.alley)+34,34))
  marks.push([u,t,'stairs'])
  labels.push([Math.max(u,v.alley)+75,t,v.names?.[i]||v.edges[i]+'口',12])
 }
 const title='改札を出て'+(target?'左':'右')+'へ。'+goal+'の階段で地上へ'
 return [p,card(v.floor,v.h,link,goal+'の階段',title,points,areas,marks,labels,undefined,{step:'down'})]
}

// 2012。ミュースカイは1番ホーム。1・2番と3番から線路の終端で合流。
function centairport(ride,nums){
 const sky=nums.includes(1)||/ミュースカイ/.test(ride.trainType||ride.service||'')
 if(nums.some(n=>sky?n!==1:![2,3].includes(n)))return
 const both=!nums.length&&!sky||nums.includes(2)&&nums.includes(3)
 const upper=!both&&(sky||nums.includes(2))
 const y=upper?57:165
 return [card('2F',227,both?'到着ホーム':upper?'1・2番ホーム':'3番ホーム','アクセスプラザ',
  '線路の終わりまで進み、改札を出るとアクセスプラザです',
  [[41,y],[195,y],[195,111],[254,111],[307,111]],
  [platform(10,31,176,53),platform(10,138,176,54),paid(174,30,80,162),hall(254,6,76,214)],
  [[254,111,'gate'],[233,172,'info'],[232,53,'wc']],
  [[89,12,'1・2番ホーム',12],[87,209,'3番ホーム'],[270,79,'改札口'],
   [290,33,'第2方面',11],[290,192,'第1方面',11]],[[[9,105],[173,105]],[[9,120],[173,120]],[[9,24],[173,24]]],{branches:both?[[[41,57],[195,57],[195,111]]]:undefined})]
}

// 2517 津島。島式ホームの両階段は1階のトイレ手前で合流。
function tsushima(ride){
 const left=ride.previous==='日比野'
 const link='改札階への階段'
 const p=island('2F','1・2番ホーム',link,'階段で1階の改札へ','日比野側','藤浪・町方側',left?86:246,left?136:195,
  'stairs',[[left?246:86,'stairs'],[143,'lift']],'down')
 const x=left?70:266
 return [p,card('1F',215,link,'西口','改札を出て、正面の西口広場へ',
  [[x,155],[169,155],[169,78],[169,30]],
  [paid(36,78,266,107),hall(59,10,218,68)],
  [[x,155,'stairs'],[169,78,'gate'],[112,183,'wc'],[222,108,'info']],
  [[112,30,'西口'],[109,79,'改札口'],[226,183,'トイレ側',11]])]
}

// 1228 中2階には南改札口がある。中央改札口はさらに下の1階。
function ichinomiya(ride,info,nums,lift){
 const k=approach(ride,nums,[['今伊勢'],['妙興寺','観音寺','西一宮']],[[3,4],[1,2]])
 const dir=okSide(gateName(info),'東','西')
 if(k<0||dir<0)return
 const link=lift?'中2階へのEV':'中2階への階段'
 const next=lift?'1階へのEV':'1階への階段'
 const kind=lift?'lift':'stairs'
 const home=island('2F',k?'1・2番ホーム':'3・4番ホーム',link,link+'へ',
  '岐阜側','名古屋側',lift?185:232,lift?107:162,kind,[],'down')
 const y=k?163:61
 return [home,card('中2階',228,link,next,'南改札口を通らず、中央改札口のある1階へ',
  [[lift?202:257,y],[139,y],[139,113],[70,113]],
  [paid(36,26,244,175),hall(280,39,52,148)],[[lift?202:257,y,kind],[70,113,kind],[280,113,'gate']],
  [[70,85,'1階へ'],[278,87,'南改札口',12],[116,14,'3・4番側'],[116,213,'1・2番側']],undefined,{step:'down'}),
 card('1F',222,next,dir?'西側の出入口':'東側の出入口','中央改札口を出て'+(dir?'左のバスターミナル側へ':'右のJR尾張一宮駅側へ'),
  [[281,110],[163,110],[94,110],[94,dir?193:27]],
  [paid(163,67,150,85),hall(56,7,77,208),hall(94,82,69,56)],
  [[281,110,kind],[163,110,'gate']],[[225,85,'中央改札口'],[191,27,'JR尾張一宮駅'],[204,193,'バスターミナル']])]
}

// 1651。知立側の階段 A/D と反対側の C/F のうち、改札寄りの A/D を表示。
// 2階の西口デッキは駅の中2階と高さが異なる。地上へは別の階段を使う。
function toyota(ride,info,nums){
 const k=approach(ride,nums,[['梅坪'],['上挙母']],[[2,3],[1]])
 const target=okSide(gateName(info),'東','西')
 if(k<0||target<0)return
 const link=k?'1番側の階段':'2・3番側の階段'
 const p=island('3F',k?'1番ホーム':'2・3番ホーム',link,'知立寄りの階段から中2階へ',
  '梅坪側','知立側',235,175,'stairs',[[110,'stairs'],[170,'lift']],'down')
 if(k)p.tracks.pop()
 const y=k?175:89
 const path=[[115,y],[115,131],[170,131],[226,131],[226,target?235:43]]
 if(!target)path.push([285,43])
 return [p,card('中2階',279,link,(target?'西':'東')+'口の階段',
  '改札を出て'+(target?'右へ。西口デッキ方面の階段を下りる':'左へ。東口の階段を下りる'),path,
  [paid(14,63,156,140),hall(170,111,75,40),hall(205,23,41,230),hall(226,23,92,41)],
  [[115,y,'stairs'],[170,131,'gate'],[285,43,'stairs'],[226,235,'stairs'],[62,226,'wc']],
  [[161,102,'改札口'],[282,15,'東口'],[150,235,'西口方面'],[84,44,'2・3番側'],[70,192,'1番側']],
  undefined,{step:'down'})]
}

// 3138。犬山口が図の左側。南改札口を出たら東西連絡通路へ。
// 番線が選択時刻で変わるため、到着番線が不明なら3つの島を区別して描く。
function inuyama(ride,info,nums,lift){
 const group=[[5,6],[3,4],[1,2]]
 const k=group.findIndex(g=>nums.length&&nums.every(n=>g.includes(n)))
 if(nums.length&&k===-1)return
 const dest=okSide(gateName(info),'西','東')
 if(dest<0)return
 const ys=[46,119,192]
 const kind=lift?'lift':'stairs'
 const names=['5・6番','3・4番','1・2番']
 const used=k===-1?[0,1,2]:[k]
 const link='南改札口への'+(lift?'EV':'階段')
 const x=lift?103:70
 const routes=used.map(i=>[[158,ys[i]],[x,ys[i]]])
 const first=card('1F',249,k===-1?'到着ホーム':names[k]+'ホーム',link,
  '犬山口寄りの'+(lift?'EV':'階段')+'で南改札口へ',routes[0],
  ys.map(y=>platform(14,y-21,312,42)),ys.map(y=>[x,y,kind]),
  [[81,13,'← 犬山口側',12],[256,13,'新鵜沼側 →',12],...ys.map((y,i)=>[247,y,names[i]+'ホーム',12])],
  [77,88,150,161].map(track),{branches:routes.slice(1)})
 const land=[60,115,216]
 const gy=171
 const top=dest===0
 const paths=used.map(i=>[[44,land[i]],[95,land[i]],[95,gy]])
 const end=dest?'東口':'西口'
 return [first,card('2F',287,link,end+'の'+(lift?'EV':'階段'),
  '南改札口を出て'+(top?'左':'右')+'へ。東西連絡通路を'+end+'まで進む',
  [...paths[0],[137,gy],[193,gy],[193,top?29:254],[249,top?29:254]],
  [paid(18,38,119,199),hall(137,150,65,43),hall(171,10,44,263),
   hall(193,10,80,39),hall(193,235,80,39),paid(243,77,83,144),hall(213,124,30,54)],
  [...land.map(y=>[44,y,kind]),[137,gy,'gate'],[243,144,'gate'],[249,29,kind],[249,254,kind]],
  [[123,145,'南改札口',11],[286,147,'北改札口',11],[293,28,'西口'],[294,254,'東口']],
  undefined,{branches:paths.slice(1),step:'down'})]
}

// 高架下の出入口と階段の関係を資料から追える区間。改札の前後が駅ごとに異なる。
function elevated(ride,info,nums,lift){
 const name=ride.to.name
 const mode=lift?'EV':'階段',kind=lift?'lift':'stairs',link='改札階への'+mode
 if(name==='小牧原'||name==='西一宮'){
  const km=name==='小牧原'
  if(nums.some(n=>n!==1)||!km&&lift)return
  const first=island('高架階','ホーム',link,(km?'小牧':'玉ノ井')+'寄りの'+mode+'で1階へ',
   km?'犬山側':'名鉄一宮側',km?'小牧側':'玉ノ井側',km&&!lift?214:292,130,kind,
   km?[lift?[214,'stairs']:[292,'lift']]:[],'down')
  first.tracks.shift()
  if(km)return [first,card('1F',171,link,'出入口','改札を通って駅前へ',
   lift?[[135,41],[135,105],[215,105],[301,105]]:[[39,105],[215,105],[301,105]],
   [paid(13,76,202,58),paid(109,15,52,61),hall(215,76,113,58)],
   [[39,105,'stairs'],[135,41,'lift'],[215,105,'gate']],
   [[217,80,'改札口'],[292,80,'出入口'],[45,80,'階段'],[179,41,'EV']])]
  return [first,card('1F',206,link,'出入口','階段を下りたら左へ折り返し、改札を出る',
   [[146,155],[269,155],[269,59],[106,59],[33,59]],
   [paid(112,127,183,56),paid(243,31,52,96),paid(106,31,137,56),hall(9,31,97,56)],
   [[146,155,'stairs'],[106,59,'gate']],[[159,103,'階段'],[106,16,'改札口'],[40,16,'出入口']])]
 }
 const myo=name==='妙興寺'
 if(!myo&&name!=='東枇杷島'||myo&&lift)return
 const k=approach(ride,nums,myo?[['島氏永'],['名鉄一宮']]:[['栄生'],['西枇杷島','下小田井']],[[1],[2]])
 const gate=myo?okSide(gateName(info),'南','北'):0
 if(gate<0||k<0)return
 const y=k?172:54
 const entry=myo?(gate?'北':'南')+'改札口':'改札口'
 const first=card('高架階',222,k?'2番ホーム':'1番ホーム',link,
  (myo?(gate?'名鉄一宮':'島氏永'):'栄生')+'寄りの'+mode+'で1階へ',[[168,y],[gate?293:48,y]],
  [platform(12,27,316,59),platform(12,140,316,58)],[[gate?293:48,y,kind],...(myo?[[gate?48:293,y,kind]]:[])],
  [[79,13,myo?'← 島氏永側':'← 栄生側'],[264,13,myo?'名鉄一宮側 →':'岐阜・犬山側 →'],[169,76,'1番ホーム',12],[169,194,'2番ホーム',12]],
  [track(101),track(126)],{step:'down'})
 if(myo){
  const x=gate?221:119
  return [first,card('1F',230,link,entry,'両ホームの階段の間にある'+entry+'へ',
   [[x,y],[x,113],[gate?265:75,113],[gate?314:26,113]],
   [paid(x-23,30,46,166),paid(gate?x:75,92,44,42),hall(gate?265:9,92,66,42)],
   [[x,54,'stairs'],[x,172,'stairs'],[gate?265:75,113,'gate']],
   [[170,54,'1番側'],[170,172,'2番側'],[gate?289:51,80,entry]])]
 }
 return [first,card('1F',246,link,entry,k?'手前の改札口から外へ':'線路の下の通路を抜けて改札口へ',
  k?[[227,146],[150,146],[150,185],[150,226]]:[[227,42],[150,42],[150,185],[150,226]],
  [paid(125,19,50,166),paid(152,19,98,46),paid(152,123,98,46),hall(106,185,91,56)],
  [[227,42,kind],[227,146,kind],[150,185,'gate']],
  [[275,42,'1番側'],[275,146,'2番側'],[211,185,'改札口'],[68,95,'線路の下',12]])]
}

// 1419 西尾。階段は2階の改札へ。ホーム上の改札とEVは別経路。
function nishio(info,nums,lift){
 const side=okSide(gateName(info),'東','西')
 if(side<0||nums.some(n=>n!==1&&n!==2))return
 const link=lift?'地上へのEV':'改札階への階段'
 if(lift){
  return [card('3F',169,'1・2番ホーム',link,
   'ホーム上の改札を通り、EVで1階へ',
   [[223,86],[108,86],[43,86]],
   [platform(108,34,221,103),hall(15,56,93,59)],[[108,86,'gate'],[43,86,'lift'],[176,55,'stairs']],
   [[77,14,'← 新安城側',12],[260,14,'吉良吉田側 →',12],[102,116,'EV用改札口',12]], [track(24),track(145)],{step:'down'})]
 }
 const next=side?'西側の階段':'東側の階段'
 return [island('3F','1・2番ホーム',link,'ホーム中央の階段で2階へ',
  '新安城側','吉良吉田側',177,112,'stairs',[[65,'lift']],'down'),
 card('2F',244,link,next,'改札を出て、'+(side?'バスのりばのある西側へ':'東側のタクシーのりば方面へ'),
  side?[[181,163],[181,111],[117,111],[117,194]]:[[181,163],[181,111],[117,111],[117,39],[203,39]],
  [paid(155,70,138,125),hall(96,17,43,201),hall(116,89,39,43),hall(116,17,110,44)],
  [[181,163,'stairs'],[155,111,'gate'],[117,194,'stairs'],[203,39,'stairs'],[257,91,'wc'],[256,164,'info']],
  [[173,86,'改札口',12],[269,39,'東側'],[195,208,'西側・バス']],undefined,{step:'down'})]
}

// 3701 地下街の出口の位置を改札階から推測しない。改札外の通路まで。
function sakae(nums,lift){
 if(nums.some(n=>n!==1&&n!==2))return
 const link=lift?'改札階へのEV':'改札階への階段'
 const x=lift?172:110
 const kind=lift?'lift':'stairs'
 return [island('B2','1・2番ホーム',link,'ホーム中央の'+(lift?'EV':'階段')+'で地下1階へ',
  '線路の終端','大曽根側',x,233,kind,lift?[[110,'stairs'],[232,'stairs']]:[[172,'lift'],[232,'stairs']]),
 card('B1',220,link,'地下通路','改札を出て地下通路へ。左が栄駅、右が久屋大通駅方面',
  [[x,168],[x,121],[161,121],[161,85],[161,56]],
  [paid(82,85,182,109),hall(9,33,322,52),hall(59,8,43,38)],
  [[110,168,'stairs'],[172,168,'lift'],[232,168,'stairs'],[161,85,'gate'],[238,104,'wc']],
  [[103,106,'改札口',12],[54,55,'← 栄駅',12],[255,55,'久屋大通駅 →',12]])]
}

// 1138 知立。高架化切替中のため到着番線が判別できる場合に限定。
// 構内図の3階跨線橋は7番ホームから南側へ渡る場合などに使用。
function chiryu(nums,lift){
 if(!nums.length)return
 const group=[[7],[4,5],[2,3]]
 const k=group.findIndex(g=>nums.every(n=>g.includes(n)))
 if(k<0)return
 const mode=lift?'EV':'階段',kind=lift?'lift':'stairs'
 const hint='高架化工事中。現地の案内を優先してください。'
 if(k===0){
  const link='北改札口への'+mode
  const p=island('2F','7番ホーム',link,'北改札口の表示を探して'+mode+'で1階へ',
   '名古屋側','東岡崎側',lift?186:126,63,kind,[[lift?126:186,lift?'stairs':'lift']],'down')
  p.tracks.shift()
  return [p,card('1F',201,link,'北改札口','北改札口を出て駅前へ',
   [[lift?194:131,155],[lift?194:131,107],[158,107],[158,75],[158,28]],
   [paid(66,75,203,106),hall(99,8,152,67)],
   [[131,155,'stairs'],[194,155,'lift'],[158,75,'gate'],[84,94,'wc']],
   [[231,74,'北改札口'],[231,29,'北口']],undefined,{hint})]
 }
 const name=k===1?'4・5番':'2・3番'
 const link=name+'側の'+mode,next='南改札口への'+mode
 const y=k===1?46:125
 const x=lift?95:241
 return [island('1F',name+'ホーム',link,'2階の連絡通路に上がり、南改札口へ',
  '名古屋側','三河線側',x,172,kind,[[lift?241:95,lift?'stairs':'lift']]),
 card('2F',249,link,next,'連絡通路を南へ進み、突き当たりの'+mode+'で1階へ',
  [[x,y],[168,y],[168,211],[lift?218:113,211]],
  [paid(146,22,44,212),paid(72,25,191,42),paid(72,104,191,42),paid(90,190,151,42)],
  [[95,46,'lift'],[95,125,'lift'],[241,46,'stairs'],[241,125,'stairs'],[218,211,'lift'],[113,211,'stairs']],
  [[34,46,'4・5番'],[34,125,'2・3番'],[263,170,'南改札口へ',12]],undefined,{step:'down'}),
 card('1F',153,next,'南改札口','南改札口を通って外へ',
  [[lift?112:44,92],[198,92],[279,92],[279,35]],
  [paid(17,66,181,52),hall(198,66,112,52),hall(255,14,55,78)],
  [[44,92,'stairs'],[112,92,'lift'],[198,92,'gate']],
  [[198,62,'南改札口'],[223,33,'南口']],undefined,{hint})]
}

// 3113。名鉄と鶴舞線が同じ島・同じ上下設備を使う。名鉄は島の外側。
function kamiotai(ride,info,nums,lift){
 const side=approach(ride,nums,[['中小田井'],['西春']],[[1],[4]])
 const number=gateName(info)
 if(side<0||lift&&number.startsWith('北'))return
 const plans=subwayExitPlans({to:{code:'T01'},dir:side?'down':'up'},
  {way:info.way,number,board:lift?{liftNote:'南側のEV'}:undefined},lift)
 if(plans?.length!==3)return
 const p=plans[0]
 p.start=side?'名鉄4番線':'名鉄1番線'
 p.points[0][0]=side?281:57
 p.points[1][0]=side?250:90
 return plans
}

// 1253 名鉄岐阜。到着線の正面側の改札へ。ホーム同士の連絡は別経路。
function gifu(ride,info,nums){
 const k=approach(ride,nums,[['加納'],['田神']],[[1,2,3,4],[5,6]])
 if(k<0||!edge(gateName(info),k?'各務原線':'名古屋本線'))return
 const gate=k?'東改札口':'中央改札口'
 if(k)return [card('1F',189,'5・6番ホーム',gate,'ホーム先端の東改札口から駅前へ',
  [[39,90],[219,90],[259,90],[308,90]],
  [platform(8,52,195,73),paid(201,52,58,73),hall(259,26,72,128)],
  [[259,90,'gate'],[226,139,'stairs']],[[88,16,'← 犬山側'],[261,28,gate],[222,168,'本線への連絡階段',12]],
  [[[8,41],[211,41]],[[8,136],[211,136]]])]
 const both=!nums.length
 const left=both||nums.every(n=>n<3)
 if(!both&&!left&&!nums.every(n=>n>=3))return
 const x=left?245:95
 return [card('2F',265,'名古屋本線ホーム','駅前への階段','線路が終わる側の中央改札口を出て正面の階段へ',
  [[x,30],[x,132],[170,132],[170,177],[170,237]],
  [platform(60,9,70,121),platform(210,9,70,121),paid(60,114,220,63),hall(87,177,166,80)],
  [[170,177,'gate'],[170,237,'stairs'],[122,237,'lift']],
  [[58,77,'3・4番',11],[282,77,'1・2番',11],[232,193,gate],[67,240,'駅前へ']],
  [40,150,190,300].map(a=>[[a,8],[a,106]]),{step:'down',branches:both?[[[95,30],[95,132],[170,132]]]:undefined})]
}

// 3161 新鵜沼。到着番線が確定しているときだけ西改札までの地下道を描く。
function unuma(nums){
 if(!nums.length)return
 const g=[[1],[2,3],[4,5]].findIndex(a=>nums.every(n=>a.includes(n)))
 if(g<0)return
 const first='地下道の階段',last='1番側の階段'
 const m=[]
 if(g){
  m.push(island('1F',g===1?'2・3番ホーム':'4・5番ホーム',first,'階段を下りて西改札口への地下道へ',
   '犬山側','岐阜側',125,188,'stairs',[[210,'lift']],'down'))
  const y=g===1?127:214
  m.push(card('B1',251,first,last,'地下道を1番ホーム側へ進み、階段を上がる',
   [[91,y],[169,y],[169,39],[91,39]],
   [paid(144,17,49,220),...[39,127,214].map(t=>paid(66,t-20,129,40))],
   [[91,y,'stairs'],[91,39,'stairs']],[[248,39,'1番側'],[248,127,'2・3番側'],[248,214,'4・5番側']]))
 }
 m.push(card('1F',197,g?last:'1番ホーム','西改札口','西改札口を出て駅前広場へ',
  [[g?196:289,132],[111,132],[111,81],[111,34]],
  [platform(85,103,245,54),paid(58,81,115,53),hall(30,9,260,72)],
  [[111,81,'gate'],[53,113,'wc'],...(g?[[196,132,'stairs']]:[])],
  [[174,80,'西改札口'],[192,36,'駅前広場'],[216,110,'1番ホーム',11]],[[[87,171],[330,171]]]))
 return m
}

export function meitetsuFloors(ride,info,lift=false,areas,rail){
 if(ride?.op!=='名鉄'||!ride.to?.name||!info||info.estimated)return
 const name=ride.to.name
 const raw=ride.arrivalPlatform?.normalize('NFKC')
 if(raw&&!/^\d+(?:・\d+)*番(?:線|ホーム|のりば)$/.test(raw))return
 const nums=raw?.match(/\d+/g)?.map(Number)||[]
 if(name==='上小田井')return kamiotai(ride,info,nums,lift)
 if(name==='名鉄一宮')return ichinomiya(ride,info,nums,lift)
 if(['妙興寺','東枇杷島','西一宮','小牧原'].includes(name))return elevated(ride,info,nums,lift)
 if(name==='知立')return chiryu(nums,lift)
 if(name==='西尾')return nishio(info,nums,lift)
 if(name==='栄町')return sakae(nums,lift)
 if(name==='犬山')return inuyama(ride,info,nums,lift)
 if(lift)return
 if(Object.hasOwn(pairs,name))return pairPlan(ride,info,nums)
 if(Object.hasOwn(single,name)){
  const valid=name==='日比野'?[2,3]:/[IE]/.test(single[name][2])?[1,2]:[1]
  if(nums.some(n=>!valid.includes(n)))return
  return singlePlan(name)
 }
 if(Object.hasOwn(overhead,name))return bridgeStation(ride,info,nums)
 switch(name){
  case '東岡崎':return okazaki(ride,info,nums)
  case '中部国際空港':return centairport(ride,nums)
  case '豊田市':return toyota(ride,info,nums)
  case '津島':return nums.every(n=>n===1||n===2)?tsushima(ride):undefined
  case '名鉄岐阜':return gifu(ride,info,nums)
  case '新鵜沼':return ride.previous==='鵜沼宿'&&!nums.length?unuma([2]):unuma(nums)
 }
}

// 既存の降車図のうち、各ホームから同じ改札内通路までの接続が分かる区間。
// land は通路階の着地点。bend は改札へ分岐する手前の通路の中心線。
function interchangeHall(name,lift){
 if(Object.hasOwn(overhead,name))return lift?undefined:overhead[name]
 if(name==='犬山')return {
  group:[[5,6],[3,4],[1,2]],floor:'2F',left:'犬山口側',right:'新鵜沼側',
  stairs:[0,1,2].map(()=>[lift?103:70,158]),land:[60,115,216].map(y=>[44,y]),
  gate:[137,171],bend:95,h:266,side:'犬山口寄りの',gateLabel:'南改札口'
 }
 if(name==='名鉄一宮')return {
  group:[[3,4],[1,2]],floor:'中2階',base:'2F',left:'岐阜側',right:'名古屋側',
  stairs:[0,1].map(()=>lift?[185,107]:[232,162]),land:[61,163].map(y=>[lift?202:257,y]),
  gate:[280,113],bend:139,h:228,gateLabel:'南改札口'
 }
 // 工事中の7番ホームと南側の間は補完しない。
 if(name==='知立')return {
  group:[[4,5],[2,3]],floor:'2F',left:'名古屋側',right:'三河線側',
  stairs:[0,1].map(()=>[lift?95:241,172]),land:[46,125].map(y=>[lift?95:241,y]),
  bend:168,h:181,exact:true,hint:'高架化工事中です。現地の案内を優先してください。'
 }
 if(lift)return
 if(name==='豊田市')return {
  group:[[2,3],[1]],floor:'中2階',base:'3F',left:'梅坪側',right:'知立側',
  stairs:[[235,175],[235,175]],land:[[115,89],[115,175]],bend:115,
  gate:[170,131],h:225,side:'知立寄りの'
 }
 if(name==='東岡崎')return {
  group:[[3,4],[1,2]],from:[['岡崎公園前'],['男川']],floor:'B1',left:'名古屋側',right:'豊橋側',
  stairs:[[104,45],[104,45]],land:[[249,53],[249,155]],bend:249,
  gate:[150,106],h:211,side:'中央改札口方面の',gateLabel:'中央改札口'
 }
 if(name==='新鵜沼')return {
  group:[[1],[2,3],[4,5]],from:[[],['鵜沼宿'],[]],floor:'B1',left:'犬山側',right:'岐阜側',
  stairs:[[196,289],[125,188],[125,188]],land:[39,127,214].map(y=>[91,y]),
  bend:169,h:251,side:'地下道の'
 }
}

function interchangeGroup(raw,groups){
 if(!raw)return -1
 if(typeof raw!=='string')return -2
 const match=raw.normalize('NFKC').match(/^(\d+(?:・\d+)*)番(?:線|ホーム|のりば)$/)
 if(!match)return -2
 const nums=match[1].split('・').map(Number)
 const i=groups.findIndex(group=>nums.every(n=>group.includes(n)))
 return i<0?-2:i
}

export function meitetsuInterchange(ride,next,lift=false){
 const name=ride?.to?.name
 if(!name||ride.op!=='名鉄'||next?.op!=='名鉄'||name!==next.from?.name)return
 const v=interchangeHall(name,lift)
 if(!v)return
 let a=interchangeGroup(ride.arrivalPlatform,v.group)
 const b=interchangeGroup(next.boardingPlatform,v.group)
 if(a===-2||b===-2||v.exact&&(a<0||b<0))return
 const prev=v.from?.findIndex(arr=>arr.includes(ride.previous))??-1
 if(prev>=0&&a>=0&&prev!==a)return
 if(a<0)a=prev
 if(a>=0&&a===b)return
 const device=lift?'EV':'階段',kind=lift?'lift':'stairs'
 const titles=v.group.map(g=>g.join('・')+'番')
 const down=v.floor==='B1'||v.floor==='中2階'
 const out=[],unknown=a<0||b<0
 const caution='発車標で次の番線を確認。同じホームなら'+device+'は使いません。'
 for(const [i,[sx,sy]] of v.land.entries()){
  if(a>=0&&a!==i||i===b)continue
  const options=v.land.map((_,j)=>j).filter(j=>j!==i&&(b<0||j===b))
  const from=titles[i]+'ホーム'
  const link=titles[i]+'側の'+device
  const [x,start]=v.stairs[i]
  const first=island(v.base||'1F',from,link,(v.side||'')+device+'で'+v.floor+'の連絡通路へ',
   v.left,v.right,x,start,kind,[],down?'down':'up')
  if(name==='豊田市'&&i===1)first.tracks.pop()
  if(name==='新鵜沼'&&i===0)first.tracks.shift()
  if(name==='知多半田'&&i===1)first.tracks.shift()
  // 到着番線が未確定なら、各ホームの条件を付けて通路階だけを示す。
  if(a>=0){
   first.hint=unknown?caution:v.hint
   out.push(first)
  }
  const ways=options.map(j=>{
   const [tx,ty]=v.land[j]
   return [[sx,sy],[v.bend,sy],[v.bend,ty],[tx,ty]]
    .filter(([x,y],k,pts)=>!k||x!==pts[k-1][0]||y!==pts[k-1][1])
  })
  const marks=v.land.map(([x,y])=>[x,y,kind])
  for(const feature of v.features||[])if(feature[2]==='wc')marks.push([...feature])
  const labels=v.land.map(([x,y],j)=>[x>v.bend||x===v.bend&&x>170?65:266,y,titles[j]+'側',12])
  const areas=[]
  if(v.features){
   const gx=v.gate[0],top=v.land[0][1]-21
   areas.push(paid(gx,top,309-gx,v.land.at(-1)[1]+21-top))
  }else{
   for(const [x,y] of v.land)areas.push(paid(Math.min(x,v.bend)-19,y-19,Math.abs(v.bend-x)+38,38))
   areas.push(paid(v.bend-19,v.land[0][1]-19,38,v.land.at(-1)[1]-v.land[0][1]+38))
  }
  if(v.gate){
   const [gx,gy]=v.gate
   if(!v.features)areas.push(paid(Math.min(gx,v.bend),gy-16,Math.abs(gx-v.bend),32))
   marks.push([gx,gy,'gate'])
   labels.push([gx,gy-24,v.gateLabel||'改札口',11])
  }
  const dest=b<0?'次のホーム':titles[b]+'ホーム'
  const title='改札内を'+dest+'の'+device+'まで進み、'+(down?'上がる':'下りる')
  const passage=card(v.floor,v.h,link,dest,title,ways[0],areas,marks,labels,undefined,
   {branches:ways.slice(1),step:down?'up':'down'})
  if(a<0){
   passage.alternative=from+'から別のホームへ移る場合'
   passage.hint=(v.side||'')+device+'で'+v.floor+'へ。'+caution
  }
  out.push(passage)
 }
 return out.length?out:undefined
}

// バリアフリールート。名鉄の駅別案内図のEV、改札口と地上側の接続をなぞる。
// ホームのEVと上下階の出入口は別の座標。階段用の経路は流用しない。
const bridgeEV={
 神宮前:{x:[247,247],land:[[282,54],[282,168]],bend:244,gate:[111,119],hall:60,
  exit:[[60,29],[60,221]],features:[[208,167,'wc'],[150,77,'info']],landmark:['μPLAT側','あつたnagAya側']},
 西春:{x:[190,194],land:[[234,72],[234,175]],bend:234,gate:[135,110],hall:79,
  exit:[[135,24],[29,219]],features:[[275,187,'wc'],[164,67,'info']],landmark:['西口','東口・ヨシヅヤ側']},
 知多半田:{x:[146,235],land:[[218,69],[278,170]],bend:241,gate:[141,115],hall:69,
  exit:[[139,25],[43,222]],features:[[186,160,'wc'],[158,65,'info']],landmark:['東口','西口']}
}
function overheadLift(ride,info,nums,v){
 const f=overhead[ride.to.name],i=approach(ride,nums,f.from,f.group)
 const side=okSide(gateName(info),...f.edges)
 if(i<0||side<0)return
 const start=f.group[i].join('・')+'番ホーム',link=f.group[i].join('・')+'番側のEV'
 const x=v.x[i]
 const p=island('1F',start,link,'ホームのEVで'+f.floor+'の改札階へ',f.left,f.right,x,x>160?85:255,'lift')
 if(ride.to.name==='知多半田'&&i)p.tracks.shift()
 const [sx,sy]=v.land[i],[gx,gy]=v.gate,[ex,ey]=v.exit[side]
 const points=[[sx,sy],[v.bend,sy],[v.bend,gy],[gx,gy],[v.hall,gy],[v.hall,ey],[ex,ey]]
  .filter(([a,b],k,z)=>!k||a!==z[k-1][0]||b!==z[k-1][1])
 const title='改札を出て'+(side?'左':'右')+'へ。'+v.landmark[side]+'のEVで地上へ'
 const out=card(f.floor,250,link,f.edges[side]+'口のEV',title,points,
  [paid(gx,39,311-gx,161),hall(v.hall-18,12,36,226),hall(v.hall,gy-18,gx-v.hall,36),
   ...v.exit.map(([a,b])=>hall(Math.min(v.hall,a)-17,b-17,Math.abs(a-v.hall)+34,34))],
  [[gx,gy,'gate'],...v.features,...[...v.land,...v.exit].map(pt=>[...pt,'lift'])],
  [[gx,gy+25,'改札口',12],[v.exit[0][0]+72,24,v.landmark[0],12],[v.exit[1][0]+92,222,v.landmark[1],12]])
 if(ride.to.name==='知多半田')out.hint='クラシティ半田への連絡通路は改札の外にあります。'
 return [p,out]
}

export function meitetsuLiftPlans(ride,info,lift){
 if(!lift||ride.op!=='名鉄'||info.estimated||info.way?.path?.length)return
 const name=ride.to.name,label=gateName(info)
 const raw=String(ride.arrivalPlatform||'').normalize('NFKC')
 if(raw&&!/^\d+(?:・\d+)*番(?:線|ホーム|のりば)$/.test(raw))return
 const nums=raw.match(/\d+/g)?.map(Number)||[]
 if(Object.hasOwn(bridgeEV,name))return overheadLift(ride,info,nums,bridgeEV[name])
 if(name==='津島'&&nums.every(n=>[1,2].includes(n))){
  return [island('2F','1・2番ホーム','ホームのEV','両側の階段の間にあるEVで1階へ','弥富側','名古屋側',146,253,'lift',[[85,'stairs'],[231,'stairs']],'down'),
   card('1F',196,'ホームのEV',label,'トイレ前から改札口へ。外に出ると駅前広場',
   [[130,142],[177,142],[177,81],[177,32]],
   [paid(51,81,238,84),hall(68,9,218,72)],
   [[130,142,'lift'],[177,81,'gate'],[130,112,'wc'],[235,81,'info'],[104,33,'shop']],
   [[179,58,'駅前広場'],[112,81,'改札口'],[235,56,'券売機',11],[85,112,'トイレ',11]])]
 }
 if(name==='東岡崎'&&label==='東改札口'){
  const i=approach(ride,nums,[['岡崎公園前'],['男川']],[[3,4],[1,2]])
  if(i<0)return
  const link=(i?'1・2':'3・4')+'番側のEV'
  const p=island('1F',i?'1・2番ホーム':'3・4番ホーム',link,'豊橋寄りのEVで3階の東改札口へ','名古屋側','豊橋側',244,109,'lift')
  const y=i?149:42
  return [p,card('3F',200,link,'東改札口','東改札口を出てペデストリアンデッキへ',
   [[69,y],[69,96],[189,96],[262,96]],
   [paid(41,16,148,161),hall(189,13,115,173)],
   [[69,42,'lift'],[69,149,'lift'],[189,96,'gate'],[131,149,'wc'],[189,48,'info']],
   [[125,42,'3・4番側',11],[69,176,'1・2番側',11],[186,123,'東改札口'],[256,69,'デッキへ',11]])]
 }
 if(name==='豊田市'){
  const i=approach(ride,nums,[['梅坪'],['上挙母']],[[2,3],[1]]),side=okSide(label,'東','西')
  if(i<0||side<0)return
  const link=i?'EV（E）':'EV（B）'
  const p=island('3F',i?'1番ホーム':'2・3番ホーム',link,'ホーム中央の'+link+'で中2階へ','梅坪側','知立側',171,258,'lift',[[108,'stairs'],[231,'stairs']],'down')
  if(i)p.tracks.pop()
  const y=i?163:77
  const entry=card('中2階',264,link,side?'EV（K）':'EV（I）',side?'改札を出て右へ。EV（K）で2階の西口デッキへ':'改札を出て左。EV（I）で1階東口へ',
   [[86,y],[133,y],[133,119],[183,119],[239,119],[239,side?229:29],[177,side?229:29]],
   [paid(22,54,161,133),hall(183,103,60,32),hall(221,13,36,234),hall(156,12,98,34),hall(156,212,98,34)],
   [[86,77,'lift'],[86,163,'lift'],[183,119,'gate'],[177,29,'lift'],[177,229,'lift'],[106,205,'wc']],
   [[54,77,'B'],[54,163,'E'],[180,95,'改札口'],[109,28,'東口 I'],[114,230,'西口 K'],[286,175,'μPLAT',11]])
  if(!side)return [p,entry]
  return [p,entry,card('2F',188,'EV（K）','西口のEV（J）','デッキで国道155号を渡り、EV（J）で1階へ',
   [[264,47],[264,96],[71,96],[71,140]],[hall(48,75,239,42),hall(243,23,44,82),hall(48,94,46,68)],
   [[264,47,'lift'],[71,140,'lift']],[[204,46,'K・駅側'],[137,140,'J・西口側'],[160,67,'国道155号',11]])]
 }
}

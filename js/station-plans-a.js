// 名古屋市交通局「地下鉄駅別構内図（交差駅）」と各駅の音声読み上げ対応
// アクセスガイドに基づく平面略図。北が上。通路長は視認性のため縮尺を調整。
// 出典と駅別の確認先は docs/subway-exits.md 参照。
const H=['1番 藤が丘方面','2番 高畑方面']
const S=['3番 徳重方面','4番 太閤通方面']
const M=['4番 大曽根方面','3番 金山方面']
const T=['4番 上小田井方面','3番 赤池方面']
const escalator='escalator',stairs='stairs',ev='lift',gate='gate'
function sheet(floor,title,start,end,points,areas,marks,labels,tracks=[],h=210){
 return {floor,title,start,end,points,areas,marks,labels,tracks,h}
}
function ordered(maps,back){
 if(!back)return maps
 return maps.reverse().map(m=>({...m,start:m.end,end:m.start,points:m.points.reverse()}))
}
function selected(code,dir){
 return code?.endsWith('down')?'down':code?.endsWith('up')?'up':dir
}

// 東西に延びる島式ホーム。1・3番が北、2・4番が南。
function horizontal(floor,names,dir,x,exit,kind,end,title){
 const edge=dir==='down'?58:dir==='up'?151:104
 const points=edge===104?[[x,104],[exit,104]]:[[x,edge],[x,104],[exit,104]]
 return sheet(floor,title,dir?names[dir==='down'?0:1]:'ホーム',end,points,
  [[12,45,316,120,'platform']],[[exit,104,kind]],
  [[170,15,names[0]],[170,195,names[1]]],[[[12,32],[328,32]],[[12,178],[328,178]]])
}

// 南北に延びる島式ホーム。names は西側、東側の順。
function vertical(floor,names,side,y,exit,kind,end,title){
 const x=side==='west'?109:side==='east'?231:170
 const points=x===170?[[170,y],[170,exit]]:[[x,y],[170,y],[170,exit]]
 return sheet(floor,title,side?names[side==='west'?0:1]:'ホーム',end,points,
  [[94,33,152,164,'platform']],[[170,exit,kind]],
  [[82,15,names[0]],[258,15,names[1]]],[[[76,35],[76,198]],[[264,35],[264,198]]])
}

// 南北の相対式。西側ホームは北行、東側は南行。
function sides(floor,names,west,kind,start,title){
 const x=west?60:280,edge=west?117:223
 const a=61,b=148
 return sheet(floor,title,start,names[west?0:1],[[x,a],[x,b],[edge,b]],
  [[17,35,115,162,'platform'],[208,35,115,162,'platform']],[[x,a,kind]],
  [[75,16,names[0]],[265,16,names[1]]],[[[151,35],[151,197]],[[189,35],[189,197]]])
}

function sakae(m,h,lift,back){
 if(!m)return
 const west=m==='up',k=lift?ev:stairs
 const link=lift?(west?'中央西寄りEV':'東端のEV B'):(west?'中央西寄り階段':'東寄り階段')
 const a=horizontal('B2',H,h,lift?(west?159:180):west?60:286,
  lift?(west?78:269):west?128:222,k,link,
  back?'東山線ののりばへ':'名城線の方面表示を確認')
 // 4番の連絡階段は東向き、3番は西向きに下りる。
 const b=sides('B3',M,west,k,link,back?'東山線への連絡口へ':'名城線ののりばへ')
 if(lift){
  // EVは各ホーム外側の通路から入る。
  b.areas.push([west?15:251,36,74,161,'paid'])
  b.points=west?[[67,59],[67,104],[39,104],[39,157],[117,157]]
    :[[305,57],[269,57],[269,146],[223,146]]
  b.marks=[[...b.points[0],ev]]
  if(west)b.labels.push([77,184,'スロープ',11])
 }
 return ordered([a,b],back)
}

function hisaya(m,s,lift,back){
 if(!m)return
 const west=m==='up',k=lift?ev:escalator
 const link=lift?(west?'中央東寄りEV':'東端のEV'):'直通エスカレーター'
 const a=horizontal('B4',S,s,west?60:167,west?153:279,k,link,
  back?'桜通線ののりばへ':'名城線の方面表示を確認')
 const b=sides('B2',['2番 大曽根方面','1番 金山方面'],west,k,link,
  back?'桜通線の連絡口へ':'名城線ののりばへ')
 if(lift&&west){
  a.points=s==='up'?[[244,151],[244,115],[190,115]]:[[98,58],[98,95],[225,95],[225,131],[190,131]]
  a.marks=[[...a.points.at(-1),ev]]
 }
 b.points=west?[[39,63],[79,63],[79,147],[117,147]]
  :lift?[[303,69],[263,69],[263,147],[223,147]]
   :[[252,141],[303,141],[303,65],[223,65]]
 b.marks=[[...b.points[0],k]]
 return ordered([a,b],back)
}

// 今池の西改札は通過しない。桜通線の北端EV手前にはスロープがある。
function imaike(h,s,lift,back){
 const hk=lift?ev:back?stairs:escalator,sk=lift?ev:escalator
 const hn=lift?'西端のEV':back?'西端の階段':'西端のエスカレーター'
 const sn=lift?'北端のEV':'北端のエスカレーター'
 const a=horizontal('B2',H,h,216,61,hk,hn,back?'東山線ののりばへ':'東山線ホームの西端へ')
 const b=sheet('B1','西改札口の内側を通る',hn,sn,
  [[287,73],[223,73],[223,100],[136,100],[136,132],[66,132],[66,183]],
  [[82,8,102,46,'hall'],[108,51,204,68,'paid'],[40,104,124,58,'paid'],[40,142,52,57,'paid']],
  [[287,73,hk],[66,183,sk],[136,52,gate]],
  [[136,22,'西改札口'],[260,138,'改札は出ない',12],...(lift?[[150,181,'スロープ']]:[])])
 const c=vertical('B3',[S[1],S[0]],s&&(s==='up'?'west':'east'),170,53,sk,sn,
  back?'桜通線ホームの北端へ':'桜通線ののりばへ')
 return ordered([a,b,...ordered([c],true)],back)
}


// 伏見はホーム階と低い改札階を同じ「B1」でも分けて表示する。
// 鶴舞線の4番のりばは東山線各ホームとEVで直結。
function fushimi(h,t,lift,back){
 if(!h||!t)return
 const north=h==='down',west=t==='up'
 const k=lift?ev:back&&!north?escalator:stairs
 const hn=lift?(north?'EV e':'EV d'):k===escalator?'東山線側エスカレーター':'東山線側階段'
 const tn=lift?(west?hn:north?'EV a':'EV b'):'鶴舞線側エスカレーター'
 const hy=north?57:153,edge=north?82:128
 const a=sheet('B1',back?'東山線ののりばへ':'東山線ホームの西寄りへ',H[north?0:1],hn,
  [[259,edge],[259,hy],[92,hy],[92,north?36:175]],
  [[15,25,310,66,'platform'],[15,119,310,66,'platform']],
  [[92,north?36:175,k]],[[170,11,H[0]],[170,199,H[1]]],[[[15,98],[325,98]],[[15,112],[325,112]]])
 // どちらの改札階でも、鶴舞線ホームへの下りは南向き。
 const tx=west?71:263
 const bp=north?(lift?
  [[71,165],[71,71],[141,71],[141,98],[214,98],[214,129],[251,129],[270,148],[270,170]]:
  [[164,166],[164,56],[tx,56],[tx,117]])
  :lift?[[72,39],[72,75],[118,75],[118,117],[224,117],[224,67],[268,67]]:
   [[192,37],[192,60],[167,82],[167,111],[tx,111],[tx,158]]
 const b=sheet('B1',(north?'北':'中')+'改札口の内側で乗り継ぐ',hn,tn,bp,
  [[33,19,264,167,'paid'],north?[4,30,29,56,'hall']:[150,171,61,37,'hall']],
  [[...bp[0],k],[...bp.at(-1),lift?ev:escalator],north?[33,56,gate]:[180,171,gate]],
  [north?[70,34,'北改札口',11]:[240,193,'中改札口'],[north?184:94,north?11:181,'改札は出ない',12]])
 const c=sides('B3',T,west,lift?ev:escalator,tn,back?'東山線の方面表示を確認':'鶴舞線ののりばへ')
 if(lift){
  c.points=west?[[91,57],[91,83],[54,83],[54,165],[117,165]]
    :north?[[253,82],[253,52],[294,93],[294,162],[223,162]]
     :[[301,89],[268,89],[268,162],[223,162]]
  c.marks=[[...c.points[0],ev]]
 }
 return ordered(lift&&west?[a,c]:[a,b,c],back)
}

// 本山は藤が丘方面ホームからのみ一度改札階へ上がる。
// EV利用時は西改札口の内側で高畑方面ホーム行きに乗り継ぐ。
function motoyama(h,m,lift,back){
 if(!h)return
 const fuji=h==='down',hn=lift?'西寄りのEV':'東寄りの階段'
 const mid=lift?'高畑方面のEV':back?'連絡エスカレーター':'連絡階段'
 const sn=lift?'名城線のEV':'名城線側エスカレーター'
 const maps=[]
 if(fuji){
  maps.push(sheet('B2',back?'藤が丘方面ののりばへ':lift?'ホームの西寄りへ':'ホームの東寄りへ',
   H[0],hn,[[lift?224:116,78],[lift?224:116,47],[lift?78:262,47]],
   [[14,26,312,64,'platform'],[14,120,312,64,'platform']],
   [[lift?78:262,47,lift?ev:stairs]],[[170,13,H[0]],[170,197,H[1]]],
   [[[14,98],[326,98]],[[14,111],[326,111]]]))
  maps.push(sheet('B1',(lift?'西':'東')+'改札口の内側を通る',hn,mid,
   lift?[[257,47],[147,47],[147,175],[257,175],[257,146]]:
        [[67,42],[193,42],[193,127],[240,127],[240,164],[219,185]],
   [[lift?9:264,58,67,90,'hall'],[76,28,188,168,'paid'],[lift?222:50,22,59,176,'paid']],
   [[lift?257:67,lift?47:42,lift?ev:stairs],[lift?257:219,lift?146:185,lift?ev:back?escalator:stairs],
    [lift?76:264,92,gate]],[[lift?55:277,37,lift?'西改札口':'東改札口'],[lift?218:129,94,'改札は出ない',12]]))
 }
 if(!fuji||lift){
  maps.push(sheet('B2','高畑方面ホームと連絡通路',fuji?mid:H[1],'スロープ',
   fuji?[[47,83],[47,114],[90,114],[90,78],[144,78],[184,118],[212,118],[249,155],[249,182]]:
    [[157,74],[157,112],[208,163],[208,185]],
   [[14,59,312,77,'platform'],[169,116,100,84,'paid']],
   fuji?[[47,83,ev]]:[],[[170,15,H[1]],[103,173,'連絡通路']],
   [[[14,39],[326,39]]]))
 }
 const bp=fuji&&!lift?[[275,39],[247,67],[150,67],[150,114],[218,114],[218,172]]:
  [[150,37],[150,114],[218,114],[218,172]]
 maps.push(sheet('B3',back?'東山線方面の連絡通路へ':'連絡通路から名城線へ',
  fuji&&!lift?mid:'スロープ',sn,bp,
  [[124,10,53,130,'paid'],[125,90,118,48,'paid'],[192,106,52,92,'paid'],
   ...(fuji&&!lift?[[140,43,145,47,'paid'],[248,18,48,64,'paid']]:[])],
  [[218,172,lift?ev:escalator],...(fuji&&!lift?[[275,39,back?escalator:stairs]]:[])],
  [[63,51,'連絡通路'],[85,161,'名城線方面']]))
 const c=vertical('B4',['3番 大曽根方面','4番 八事方面'],m&&(m==='down'?'west':'east'),
  164,54,lift?ev:escalator,sn,back?'名城線ホームの北寄りへ':'名城線ののりばへ')
 return ordered([...maps,...ordered([c],true)],back)
}


// 名古屋は中改札口・東改札口の手前で乗り継ぐ。両改札の間はB1とB2。
// 東山線の2番は北、1番は南。桜通線の3番は東、4番は西にずれている。
export function nagoyaH(dir,position,k,end,title){
 const up=dir==='up'
 const x=up?117:223
 const y=up?64:176
 const target=position==='北'?37:position==='南'?217:up?100:144
 let points
 if(position==='中'&&k===ev){
  points=!dir||up?[[117,111],[186,111],[186,76]]:
   [[223,176],[117,176],[117,111],[186,111],[186,76]]
 }else{
  points=dir?[[x,y],[170,y],[170,target]]:[[170,position==='北'?168:56],[170,target]]
 }
 return sheet('B2',title,dir?H[up?1:0]:'東山線ホーム',end,points,
  [[100,13,140,223,'platform']],[[...points.at(-1),k]],
  [[44,60,'2番'],[44,81,'高畑方面'],[295,159,'1番'],[295,180,'藤が丘方面']],
  [[[83,15],[83,120]],[[257,126],[257,234]]],250)
}

export function nagoyaS(dir,position,k,end,title){
 const east=position==='東',west=position==='西'
 const up=dir==='up'
 const points=east?(up?[[109,158],[109,124],[199,124],[199,89]]:dir?[[199,57],[199,89]]:[[117,89]])
  :west?(up?[[40,157],[40,104]]:dir?[[148,54],[148,67],[40,67],[40,104]]:[[40,104]])
  :dir?[[221,up?154:54],[221,104]]:[[221,104]]
 if(east&&k===ev)points.push([244,89],[244,129])
 if(west&&k===ev)points.splice(0,points.length,...(up?[[93,157],[93,122]]:[[192,56],[192,87],[110,87],[110,122]]))
 points.push(east?[291,k===ev?129:89]:west?(k===ev?[145,122]:[90,104]):[140,104])
 return sheet('B3',title,dir?S[up?1:0]:'桜通線ホーム',end,points,
  [[12,43,316,124,'platform']],[[...points.at(-1),k]],
  [[224,14,S[0]],[116,196,S[1]]],[[[100,29],[328,29]],[[12,181],[240,181]]])
}

function nagoyaSubway(h,s,lift,back){
 const k=lift?ev:back?escalator:stairs
 const south=h!=='up'&&!lift
 const hn=lift?'中央のEV':south?'中央階段':'中央北寄り階段'
 const mid=lift?'連絡EV':back?'連絡エスカレーター':'連絡階段'
 const sn=lift?'東端のEV':back?'東端のエスカレーター':'東端の階段'
 const a=nagoyaH(h,'中',lift?ev:stairs,hn,back?'東山線ののりばへ':'中改札口の階へ上がる')
 const bp=lift?[[277,32],[277,58],[246,58],[246,91],[163,91],[163,133],[110,133],[82,161],[82,185]]
  :south?[[246,168],[246,129],[164,129],[164,75],[90,75],[90,147]]
   :[[248,34],[248,90],[92,90],[92,157]]
 const b=sheet('B1','中改札口の内側で乗り継ぐ',hn,mid,bp,
  [[26,3,68,44,'hall'],[26,47,211,151,'paid'],[197,14,101,184,'paid']],
  [[...bp[0],lift?ev:stairs],[...bp.at(-1),k],[57,47,gate]],
  [[124,22,'中改札口'],[lift?235:168,lift?165:south?174:145,'改札は出ない',12]])
 const cp=lift?[[264,42],[264,82],[128,82],[128,137],[91,137],[91,174],[38,174]]
   :[[264,42],[264,89],[128,89],[128,160],[47,160]]
 const c=sheet('B2','東改札口の内側を通る',mid,sn,cp,
  [[105,59,184,52,'paid'],[228,21,60,77,'paid'],[105,75,48,115,'paid'],
   [19,117,130,80,'paid'],[151,126,173,65,'hall']],
  [[264,42,k],[...cp.at(-1),k],[152,139,gate],[82,96,'wc']],
  [[224,154,'東改札口'],[144,39,'改札は出ない',12]])
 const d=nagoyaS(s,'東',k,sn,back?'桜通線ホームの東端へ':'桜通線ののりばへ')
 return ordered([a,b,c,...ordered([d],true)],back)
}
function nagoyaBus(r,lift){
 const east=Number(r.stand)>=1&&Number(r.stand)<=6
 if(r.line==='H'){
  const name=lift?'北端のEV':'北端寄りの階段'
  const a=nagoyaH(r.arrivalDir,'北',lift?ev:stairs,name,'東山線ホームの北端へ')
  const target=lift?'地上行きEV':east?'KITTE連絡口':'9番出口'
  const b=sheet('B1','北改札口から'+target+'へ',name,target,
   lift?[[296,42],[296,70],[255,70],[255,143],[171,143],[171,94],[113,94],[113,55],[51,55],[51,88]]:
    east?[[297,62],[297,35],[254,35],[254,151],[184,151],[184,111],[136,111],[136,55],[115,34]]:
     [[297,44],[297,23],[254,23],[254,83],[178,83],[178,159],[63,159]],
   [[225,7,94,176,'paid'],[85,19,140,171,'hall'],[26,19,86,171,'hall']],
   [[lift?296:297,lift?42:east?62:44,lift?ev:stairs],[225,lift?143:east?151:83,gate],
    ...(lift?[[51,88,ev]]:east?[]:[[63,159,stairs]])],
   [[249,lift?174:east?181:119,'北改札口'],[65,lift?121:east?69:122,target,12]])
  return [a,b]
 }
 if(r.line==='S'){
  const [a,b]=sakuraEast(r.arrivalDir,false)
  const c=sheet('B1','11番出口から地上へ',b.end,'11番出口',
   [[77,151],[77,181],[234,181],[234,115],[197,115],[197,46],[125,46],[125,82]],
   [[50,130,208,74,'hall'],[174,22,87,139,'hall'],[99,22,100,77,'hall']],
   [[77,151,stairs],[125,46,stairs],[125,82,stairs]],[[70,88,'11番出口']])
  return [a,b,c]
 }
}

function sakuraEast(dir,back){
 const a=nagoyaS(dir,'東',stairs,'東端の階段',
  back?'桜通線ののりばへ':'桜通線ホームの東端へ')
 const b=sheet('B2',back?'東改札口を入る':'東改札口を出て右へ',a.end,'南側の階段',
  [[45,68],[121,68],[121,41],[216,41],[250,75],[250,121],[199,121],[199,177]],
  [[21,13,255,82,'paid'],[164,95,128,102,'hall']],
  [[45,68,stairs],[250,75,gate],[199,177,stairs]],[[291,46,'東改札口'],[88,163,'南側の階段']])
 return [a,b]
}

// 交通局のアクセスガイド（名古屋駅・他社線への乗り換え）に沿う。
// Hの南改札南口は出場専用、南改札東口は入場専用。逆転して使わない。
function nagoyaRail(r){
 const back=r.from==='名鉄'
 const line=back?r.to:r.from||r.line
 const target=r.to||r.terminal
 const dir=back?r.nextDir:r.arrivalDir
 if(line==='S'&&target==='JR'){
  const a=nagoyaS(dir,'西',stairs,'西寄りの階段','西改札口の階へ上がる')
  const b=sheet('B2','西改札口からJR中央コンコースへ',a.end,'JR方面のエスカレーター',
   [[235,160],[278,160],[278,106],[82,106],[82,47],[36,47]],
   [[149,75,161,115,'paid'],[14,21,104,110,'hall'],[66,75,83,56,'hall']],
   [[235,160,stairs],[149,106,gate],[36,47,escalator]],[[148,61,'西改札口'],[86,155,'JR線方面']])
  return [a,b]
 }
 if(line==='S'&&target==='近鉄'){
  const a=nagoyaS(dir,'中',stairs,'中央階段','西中改札口の階へ上がる')
  const b=sheet('B2','西中改札口を出て右へ',a.end,'地下1階への階段',
   [[104,104],[48,104],[48,40],[176,40],[176,83],[281,83],[281,161],[215,161]],
   [[19,15,115,113,'paid'],[134,15,70,90,'hall'],[148,59,159,53,'hall'],[189,85,118,104,'hall']],
   [[104,104,stairs],[134,40,gate],[215,161,stairs]],[[113,149,'西中改札口']])
  const c=sheet('B1','階段を上がり近鉄方面へ',b.end,'近鉄への下り階段',
   [[277,29],[215,29],[215,61],[177,61],[177,97],[129,97],[129,187],[192,187],[192,222],[231,222],[231,254],[279,254]],
   [[192,8,108,71,'hall'],[153,39,83,81,'hall'],[105,75,95,51,'hall'],
    [105,105,49,103,'hall'],[105,164,109,44,'hall'],[169,184,85,91,'hall'],[222,231,79,44,'hall']],
   [[277,29,stairs],[215,61,stairs],[129,97,stairs],[129,134,stairs],[279,254,stairs]],
   [[66,48,'踊り場'],[243,144,'近鉄方面'],[100,253,'下り階段']],[],288)
  const d=sheet('B1','出口専用の改札を通り過ぎる',c.end,'近鉄地下改札口',
   [[103,32],[163,32],[163,104],[261,104],[261,173],[203,173]],
   [[73,10,116,52,'hall'],[135,38,56,91,'hall'],[116,79,171,52,'hall'],[192,100,95,94,'hall'],
    [66,77,50,53,'paid'],[136,146,66,48,'paid']],
   [[103,32,stairs],[116,104,gate],[203,173,gate]],[[64,58,'出口専用'],[80,171,'近鉄地下改札口']])
  return [a,b,c,d]
 }
 if(!back&&!['名鉄','近鉄','名鉄バスセンター'].includes(target))return
 if(line==='H'){
  const a=nagoyaH(dir,'南',stairs,'南端の階段',back?'東山線ののりばへ':'東山線ホームの南端へ')
  if(back){
   const b=sheet('B1','南改札東口から入る','南改札東口の手前',a.end,
    [[304,58],[195,58],[195,146],[99,146],[99,99]],
    [[73,30,167,145,'paid'],[240,30,84,57,'hall']],
    [[240,58,gate],[99,99,stairs]],[[240,15,'南改札東口'],[79,61,'ホームへ']])
   return [b,...ordered([a],true)]
  }
  const b=sheet('B1','南改札南口を出て右へ',a.end,'名鉄・近鉄方面の階段',
   [[177,38],[177,150],[94,150],[94,182]],
   [[133,14,89,88,'paid'],[51,102,240,97,'hall']],
   [[177,38,stairs],[177,102,gate],[94,182,stairs]],[[256,79,'南改札南口'],[216,174,'名鉄・近鉄方面']])
  if(target==='名鉄バスセンター')return [a,b]
  const meitetsu=target==='名鉄'
  const c=sheet('B1',meitetsu?'出口専用の階段を通り過ぎる':'名鉄のきっぷ売り場を右手に進む',
   b.end,meitetsu?'名鉄中央改札口':'近鉄方面の階段',
   [[251,29],[251,51],[185,51],[185,81],[147,81],[147,162],...(meitetsu?[[66,162]]:[[109,162],[109,237],[63,237],[63,270]])],
   [[164,9,110,93,'hall'],[126,60,80,122,'hall'],[67,139,104,46,'hall'],[17,139,50,46,'paid'],
    ...(meitetsu?[]:[[86,147,46,113,'hall'],[39,215,86,77,'hall']])],
   [[251,29,stairs],[66,162,gate],...(meitetsu?[]:[[63,270,stairs]])],
   [[65,108,'名鉄中央改札口'],...(meitetsu?[]:[[183,212,'近鉄方面']])],[],meitetsu?210:303)
  if(meitetsu)return [a,b,c]
  const d=sheet('M1F','上がったら右手の改札へ',c.end,'近鉄正面改札口',
   [[250,42],[250,152],[115,152],[85,122]],[[217,17,65,160,'hall'],[62,101,184,77,'hall'],[21,58,74,64,'paid']],
   [[250,42,stairs],[85,122,gate]],[[105,31,'近鉄正面改札口']])
  return [a,b,c,d]
 }
 if(line==='S'){
  const [a,b]=sakuraEast(dir,back)
  if(target==='名鉄バスセンター')return [a,b]
  const c=sheet('B1',back?'12番出口の先で階段を下りる':'12番出口を通り過ぎて名鉄へ',b.end,'名鉄北改札口',
   [[166,27],[166,72],[93,72],[93,173],[243,173],[243,110]],
   [[68,8,124,90,'hall'],[68,85,50,111,'hall'],[92,149,176,47,'hall'],[218,110,50,51,'hall'],[206,67,73,43,'paid']],
   [[166,27,stairs],[93,102,stairs],[243,110,gate]],[[250,43,'名鉄北改札口'],[43,135,'12番出口',11]])
  return ordered([a,b,c],back)
 }
}


// 栄の東改札口は東山線側。名城線からは先に東山線へ上がる。
function oasis(r,lift){
 if(!['H','M'].includes(r.line))return
 const m=r.line==='M'
 if(m&&!r.arrivalDir)return
 const k=lift?ev:stairs
 const first=m?sakae(r.arrivalDir,null,lift,true).slice(0,1):[]
 const h=horizontal('B2',H,m?null:r.arrivalDir,m&&r.arrivalDir==='down'?173:82,282,k,
  lift?'東端のEV A':'東端の階段','藤が丘寄りの東端へ')
 if(m){
  h.start=first[0].end
  h.marks.push([...h.points[0],k])
 }
 const b=sheet('B1','東改札口からオアシス21へ',h.end,'オアシス21方面',
  lift?[[136,169],[76,169],[76,106],[175,106],[175,148],[261,148],[261,54]]:
   [[36,156],[76,156],[76,106],[175,106],[175,148],[277,148],[277,47]],
  [[17,70,121,125,'paid'],[138,79,175,103,'hall'],[232,23,81,87,'hall']],
  [[lift?136:36,lift?169:156,k],[138,106,gate],[lift?261:277,lift?54:47,k]],[[132,54,'東改札口']])
 return [...first,h,b]
}

export function plansA(r,lift){
 const from=r.from?.[0]
 const a=selected(r.from,r.arrivalDir),b=selected(r.to,r.nextDir)
 if(r.gate===false){
  switch(r.station){
   case '名古屋': return nagoyaSubway(from==='H'?a:b,from==='S'?a:b,lift,from==='S')
   case '栄': return sakae(from==='M'?a:b,from==='H'?a:b,lift,from==='M')
   case '伏見': return fushimi(from==='H'?a:b,from==='T'?a:b,lift,from==='T')
   case '本山': return motoyama(from==='H'?a:b,from==='M'?a:b,lift,from==='M')
   case '今池': return imaike(from==='H'?a:b,from==='S'?a:b,lift,from==='S')
   case '久屋大通': return hisaya(from==='M'?a:b,from==='S'?a:b,lift,from==='M')
  }
  return
 }
 if(r.station==='栄'&&r.terminal?.includes('オアシス21'))return oasis(r,lift)
 if(r.station==='名古屋'&&r.terminal==='名古屋駅 市バスターミナル')return nagoyaBus(r,lift)
 if(r.station==='名古屋'||r.station==='名鉄名古屋')return nagoyaRail(r)
}

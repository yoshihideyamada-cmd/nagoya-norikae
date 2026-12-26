// 名古屋市交通局の伏見駅構内図、音声読み上げ対応アクセスガイドに基づく平面略図。北が上。
// https://www.kotsu.city.nagoya.jp/rp/reader/trp0004201.htm （ホームと乗降口）
// https://www.kotsu.city.nagoya.jp/rp/reader/trp0004202.htm （西端連絡通路・東改札口）
// https://www.kotsu.city.nagoya.jp/rp/reader/trp0004203.htm （鶴舞線から東山線へ）
// 東山線のホーム階と改札階はいずれも地下1階だが、ホームの方が高い。
const stairs='stairs',ev='lift',gate='gate'
const h1='東山線1番ホーム',h2='東山線2番ホーム'
const t3='鶴舞線3番ホーム',t4='鶴舞線4番ホーム'
const last='東改札口',westStairs='2番線の西端階段',linkStairs='1番線の西端階段'
const northStairs='鶴舞線北端階段',hStairs='1番線の西寄り階段'
const a='EV a',d='EV d',e='EV e'
function sheet(floor,start,end,title,points,areas,labels,first,final,marks=[],tracks=[],hint,h=210){
 return {floor,start,end,title,points,areas,labels,tracks,h,hint,marks:[
  ...(first?[[...points[0],first]]:[]),...marks,[...points.at(-1),final]
 ]}
}

// 1番乗降口から東向きに出る。ほかのホームからは1番ホームを西から東へ進む。
function eastGate(from){
 const front=from===h1
 const path=front?[[63,139],[63,94],[161,94],[161,46],[275,46]]:
  from===hStairs?[[75,32],[75,97],[225,97],[225,62],[279,62]]:
  from===e?[[52,32],[52,97],[225,97],[225,62],[279,62]]:
  [[31,97],[225,97],[225,62],[279,62]]
 return sheet('B1',from,last,front?'降りたら右へ。先頭の東改札口を出る':
  (from===linkStairs?'階段を上がって直進。':'ホームに出て左へ。')+'先頭の東改札口を出る',
  path,[[12,12,265,145,'platform'],[275,18,57,69,'hall']],
  [[170,189,'1番線　栄・藤が丘方面 →'],[266,front?100:116,last],
   ...(front?[[118,138,'1番ドア']]:[[158,44,'1番ホーム']])],
  front?null:from===e?ev:stairs,gate,[],[[[12,169],[277,169]]],
  front?'改札の先が伏見地下街。':'電車には乗らず、線路を右に見ながら進む。')
}

// 東山線2番ホームからは西端階段を下りて線路の下へ。EVは鶴舞線4番ホームで乗り継ぐ。
function fromH2(lift){
 const to=lift?d:westStairs
 const start=sheet('B1',h2,to,lift?'降りたら右、左側のEV dで地下3階へ':'降りたら右。1番線への連絡階段を下りる',
  [[277,66],[277,124],...(lift?[[156,124],[156,176]]:[[49,124]])],
  [[15,45,310,151,'platform']],[[169,12,'← 2番線　名古屋・高畑方面'],[225,66,'5番ドア'],[67,91,'西端階段'],[210,175,d]],
  null,lift?ev:stairs,[lift?[49,124,stairs]:[156,176,ev]],[[[15,30],[325,30]]])
 const transfer=lift?sheet('B3',d,e,'EV dを出て右、通路を右へ。約30m先のEV eへ',
  [[203,138],[203,181],[94,181],[94,65],[203,65],[203,28]],
  [[64,11,178,188,'platform']],[[160,30,e],[162,136,d],[53,121,'約30m'],[296,102,'4番線']],
  ev,ev,[],[[[258,11],[258,199]]],'EV eは「東山線1番線ホーム階」で降りる。'):
  sheet('地下通路',westStairs,linkStairs,'右へ約18m。もう一度右へ曲がり階段を上がる',
   [[207,158],[138,158],[138,48],[207,48]],
   [[112,22,51,163,'paid'],[130,22,103,51,'paid'],[130,132,103,52,'paid']],
   [[77,104,'約18m'],[267,48,'1番線へ'],[274,158,'2番線から']],stairs,stairs)
 return [start,transfer,eastGate(transfer.end)]
}

// 鶴舞線は北寄り階段ではなく北端階段。aからは改札階でeに乗り継ぎ、4番線のeは直通。
function fromT(three,lift){
 const target=lift?(three?a:e):northStairs
 const path=three?[[203,203],[277,203],[277,89],...(lift?[[232,42],[213,61],[213,98]]:[[238,50],[238,24]])]:
  [[137,203],[52,203],[52,159],[66,145],...(lift?[[66,70],[138,70],[138,28]]:[[66,76],[99,43],[99,22]])]
 const start=sheet('B3',three?t3:t4,target,
  (three?'降りたら左':'降りたら右')+'。'+(lift?'「'+target+'」へ':'ホーム北端の階段を上がる'),
  path,[[19,8,135,213,'platform'],[186,8,135,213,'platform']],
  [[89,240,'4番 上小田井方面'],[250,240,'3番 赤池方面'],[three?226:111,173,three?'24番ドア':'1番ドア'],
   [three?226:111,153,!three&&lift?'約65m':'約80m']],
  null,lift?ev:stairs,[three?[302,172,ev]:[127,118,ev]],[[[163,8],[163,221]],[[177,8],[177,221]]],
  lift?(three?'EV bを通り過ぎ、EV aで北改札口の階へ。':'EV dを通り過ぎ、EV eで東山線1番線ホーム階へ。'):
   '「東山線 栄・藤が丘方面」の表示に沿って進む。',256)
 if(lift&&!three)return [start,eastGate(e)]
 const link=lift?e:hStairs
 const path2=lift?[[281,171],[281,129],[261,109],[220,109],[220,76],[154,76],[154,42],[84,42],[84,160]]:
  [[three?256:93,107],[three?256:93,49],[162,49],[162,171]]
 const mid=sheet('B1',target,link,lift?'北改札口は出ず、EV eで1番ホームへ':
  '北改札口は出ず、東山線1番ホームへの階段を上がる',
  path2,[[12,10,300,181,'paid'],[12,6,52,27,'hall']],
  [lift?[134,160,e]:[66,175,hStairs,12],[50,75,'北改札口',12]],
  lift?ev:stairs,lift?ev:stairs,[[38,33,gate]])
 return [start,mid,eastGate(link)]
}

export function fushimiPlans(ride,info,lift=false){
 if(ride?.to?.name!=='伏見'||info?.way?.gate!==last)return
 if(ride.dir!=='down'&&ride.dir!=='up')return
 const down=ride.dir==='down'
 const code=ride.to.code||ride.symbol
 if(code==='H09'||code==='H')return down?[eastGate(h1)]:fromH2(lift)
 if(code==='T07'||code==='T')return fromT(down,lift)
}

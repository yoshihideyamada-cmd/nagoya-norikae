// 名古屋市交通局「地下鉄駅構内図」と「駅構内のご案内」の乗り換え経路を基に作図。
// 全階で北が上。通路の長さは省略し、曲がる方向と分岐・のりばの位置関係を保つ。
// 上下で設備が異なる場合は先に対応する設備を選び、進行方向に沿って順序をそろえる。
const platform = (x,y,w,h) => [x,y,w,h,'platform']
const paid = (x,y,w,h) => [x,y,w,h,'paid']
const hall = (x,y,w,h) => [x,y,w,h,'hall']
const vertical = (x,y=8,to=202) => [[x,y],[x,to]]
const horizontal = (y,x=8,to=332) => [[x,y],[to,y]]
const stairs = 'stairs', lift = 'lift', escalator = 'escalator'
const ev = n => 'EV.' + n
const es = n => 'ES.' + n

function direction(r,line) {
  const arriving = r.from[0] === line
  const key = (arriving ? r.from : r.to).slice(1)
  return key === '*' ? (arriving ? r.arrivalDir : r.nextDir) : key
}

function floor(floor,title,start,end,points,areas,marks,labels,tracks=[],h=210) {
  return {floor,title,start,end,points,areas,marks,labels,tracks,h}
}

function ordered(cards,forward) {
  return forward ? cards : cards.reverse().map(c => ({
    ...c, start:c.end, end:c.start, points:[...c.points].reverse()
  }))
}

// 南北に延びる島式ホーム。駅ごとに東西の番線、設備に入る向き、ホーム上の位置を指定。
function island(level,title,line,dir,east,west,equipment,kind,north,detail) {
  const y = north ? 155 : 55
  const ey = north ? 47 : 163
  const x = dir === 'down' ? 220 : dir === 'up' ? 120 : 170
  const name = dir === 'down' ? east[0] : dir === 'up' ? west[0] : ''
  return floor(level,title,line + name,equipment,
    [...(x === 170 ? [] : [[x,y]]),[170,y],[170,ey]],
    [platform(104,7,132,196)], [[170,ey,kind]],
    [[43,y-9,west[0]],[43,y+11,west[1]],[297,y-9,east[0]],[297,y+11,east[1]],
      [170,north ? 21 : 189,detail || equipment,12]],
    [vertical(87),vertical(253)])
}

// 東西に延びる島式ホームの西端。ホーム際の点が該当番線、方向不明時は中央で止める。
function westEnd(level,title,line,dir,north,south,equipment,kind,evAtEast=false) {
  const y = dir === 'down' ? 52 : dir === 'up' ? 158 : 105
  const name = dir === 'down' ? north[0] : dir === 'up' ? south[0] : ''
  const x = evAtEast ? 112 : 190
  const ex = evAtEast ? 200 : 47
  const lx = evAtEast ? 243 : 94
  return floor(level,title,line + name,equipment,
    [...(y === 105 ? [] : [[x,y]]),[x,105],[ex,105]],
    [platform(10,35,320,140)], [[ex,105,kind]],
    [[lx,53,north.join(' ')],[lx,157,south.join(' ')],[ex + 32,79,equipment]],
    [horizontal(18),horizontal(192)])
}

const sakuraEast = ['3番線','徳重'], sakuraWest = ['4番線','太閤通']
const tsurumaEast = ['1番線','赤池'], tsurumaWest = ['2番線','上小田井']

function marunouchi(r,useLift) {
  const forward = r.from[0] === 'T'
  const tk = useLift ? lift : forward ? escalator : stairs
  const sk = useLift ? lift : forward ? stairs : escalator
  const t = useLift ? ev(7) : forward ? es(2) : '南端階段'
  const a = useLift ? ev(6) : forward ? '連絡階段' : es(10)
  const b = forward ? '踊り場の階段' : es(9)
  const s = useLift ? ev(5) : forward ? '西端階段' : es(6)
  const cards = [
    island('B2',forward ? '鶴舞線の南端から上がる' : '鶴舞線のホームへ',
      '鶴舞線',direction(r,'T'),tsurumaEast,tsurumaWest,t,tk,false),
    floor('B1',forward ? '長い連絡通路を進み、左へ' : '通路に出て右へ。鶴舞線の表示へ',t,a,
      useLift ? [[121,26],[121,60],[74,60],[74,154],[196,154],[220,178],[267,178],[267,191]]
        : [[121,26],[121,60],[74,60],[74,166],[246,166]],
      [paid(52,8,96,74),paid(52,74,44,96),paid(52,132,240,71)],
      [[121,26,tk],...(useLift ? [[267,191,sk]] : [[246,166,sk]])],
      [[192,25,t],[179,95,'連絡通路'],[179,115,'約85m'],[useLift ? 259 : 246,143,a]])
  ]
  if (!useLift) {
    cards.push(floor('踊り場',forward ? '踊り場を右へ曲がり、もう一度下りる' : '踊り場を左へ曲がり、もう一度上がる',a,b,
      [[60,48],[224,48],[224,140]],
      [paid(25,21,231,56),paid(194,70,62,95)],
      [[60,48,sk],[224,140,sk]],[[60,95,a],[125,140,b]],[],183))
  }
  cards.push(
    floor('B2',forward ? '左へ曲がり、桜通線のホームへ' : '右へ曲がり、連絡通路へ',useLift ? a : b,s,
      [[85,36],[85,132],[259,132]],
      [paid(54,10,62,148),paid(112,106,184,52)],
      [[85,36,sk],[259,132,sk]],[[177,36,useLift ? a : b],[259,83,s]],[],175),
    ...ordered([westEnd('B3',forward ? '桜通線のホームへ' : '桜通線の西端から上がる',
      '桜通線',direction(r,'S'),sakuraEast,sakuraWest,s,sk)],false)
  )
  return ordered(cards,forward)
}

function gokiso(r,useLift) {
  const forward = r.from[0] === 'T'
  const td = direction(r,'T')
  if (td !== 'down' && td !== 'up') return
  const akaike = td === 'down'
  const kind = useLift ? lift : escalator
  const e = useLift ? ev(akaike ? 1 : 2) : es((akaike ? 3 : 5) + Number(forward))
  const name = akaike ? '鶴舞線1番線' : '鶴舞線2番線'
  const title = forward ? 'ホーム西端から連絡通路へ' : (akaike ? '赤池方面' : '上小田井方面') + 'のホームへ'
  const path = akaike
    ? [[299,157],[299,132],[181,132],[181,116],[164,99],
      ...(useLift ? [[51,99],[51,66],[99,66],[99,29],[145,29]] : [[84,99],[84,46]])]
    : [[299,44],[299,69],[190,69],[190,84],[162,112],[52,112],[52,178],[109,178],[109,useLift ? 216 : 145]]
  const t = akaike
    ? floor('B2',title,name,e,path,
      [platform(164,102,167,70),paid(24,76,180,46),
        ...(useLift ? [paid(24,44,97,47),paid(76,7,91,48)] : [paid(56,21,56,65)])],
      [useLift ? [145,29,kind] : [84,46,kind],...(useLift ? [[47,26,'wc']] : [])],
      [[235,155,'1番線 赤池'],[useLift ? 196 : 144,useLift ? 29 : 46,e],[248,83,'連絡通路']],
      [horizontal(189,167)])
    : floor('B2',title,name,e,path,
      [platform(166,29,165,68),paid(29,90,184,44),paid(29,123,48,75),paid(68,121,67,useLift ? 116 : 77)],
      [[109,useLift ? 216 : 145,kind]],
      [[232,47,'2番線 上小田井'],[163,useLift ? 216 : 145,e],[262,112,'連絡通路']],
      [horizontal(13,167)],useLift ? 245 : 210)
  const s = island('B4',forward ? '桜通線のホームへ' : (akaike ? '赤池方面' : '上小田井方面') + 'の表示へ',
    '桜通線',direction(r,'S'),sakuraEast,sakuraWest,e,kind,useLift && akaike,
    (useLift ? (akaike ? '北寄り' : '南端') : (akaike ? '中央北寄り' : '中央南寄り')) + ' ' + e)
  return ordered([t,...ordered([s],false)],forward)
}

function aratamabashi(r,useLift) {
  const forward = r.from[0] === 'M'
  const m = useLift ? ev(1) : forward ? es(1) : '西端階段'
  const s = useLift ? ev(3) : forward ? es(7) : es(6)
  const mk = useLift ? lift : forward ? escalator : stairs
  const sk = useLift ? lift : escalator
  const via = useLift
    ? floor('B1',forward ? 'スロープを通り、北改札口の手前へ' : 'スロープを通り、西改札口側へ',m,s,
      [[285,186],[242,186],[242,148],[111,148],[111,67],[84,67],[84,28]],
      [hall(9,11,51,85),hall(83,171,88,42),paid(59,9,76,164),paid(119,125,159,45),paid(219,149,96,60)],
      [[285,186,mk],[84,28,sk],[111,182,'gate'],[54,62,'gate'],[75,103,'wc']],
      [[35,92,'北改札口',12],[156,190,'西改札口',12],[178,105,'スロープ'],[153,27,s],[282,121,m]],[],222)
    : floor('B1','西改札口の内側で乗り換え',m,s,
      [[281,128],[196,128],[196,153],[160,153],[123,116],[123,39]],
      [hall(84,160,129,42),paid(85,9,81,140),paid(114,99,110,77),paid(211,99,104,57)],
      [[281,128,mk],[123,39,sk],[126,174,'gate']],
      [[278,78,m],[179,40,s],[62,174,'西改札口'],[230,184,'改札は出ない']])
  const meijo = westEnd('B2',forward ? '名城線の西側から上がる' : '名城線のホームへ',
    '名城線',direction(r,'M'),['1番線','八事'],['2番線','金山'],m,mk,useLift)
  const sakura = island('B3',forward ? '桜通線のホームへ' : useLift ? '北改札口の階へ上がる' : '桜通線の南端から上がる',
    '桜通線',direction(r,'S'),sakuraEast,sakuraWest,s,sk,useLift)
  return ordered([meijo,via,...ordered([sakura],false)],forward)
}

function heian(r,useLift) {
  const forward = r.from[0] === 'M'
  const md = direction(r,'M')
  if (md !== 'down' && md !== 'up') return
  const sakae = md === 'down'
  const kind = useLift ? lift : !sakae && forward ? stairs : escalator
  const m = useLift ? ev(sakae ? 1 : 2) : sakae ? es(forward ? 4 : 5) : forward ? '北側階段' : es(6)
  const k = sakae || useLift ? m : forward ? '中央階段' : es(3)
  const title = forward ? (sakae || useLift ? '上飯田線まで下りる' : '北改札口の階へ下りる')
    : (sakae ? '栄方面' : '大曽根方面') + 'のホームへ'
  const cards = [sakae
    ? floor('B2',title,'名城線1番線',m,
      useLift ? [[187,49],[187,99],[210,122],[210,167]] : [[187,49],[187,167]],
      [platform(10,29,320,60),paid(124,87,118,106)],
      [[useLift ? 210 : 187,167,kind],[139,117,'wc']],
      [[89,55,'1番線 栄・金山'],[277,167,m]],[horizontal(13)])
    : floor('B2',title,'名城線2番線',m,
      useLift ? [[202,161],[202,95],[148,95],[148,71]] : [[202,161],[202,33]],
      [platform(10,123,320,58),paid(125,9,107,116)],
      [[useLift ? 148 : 202,useLift ? 71 : 33,kind]],
      [[92,155,'2番線 大曽根'],[useLift ? 92 : 266,useLift ? 71 : 33,m]],[horizontal(197)])]
  if (!sakae && !useLift) {
    // 2番線からは中央階段へ折り返す。逆方向は北寄りのES.3からES.6へ乗り継ぐ。
    cards.push(floor('B3',forward ? '改札の手前で左に折り返す' : '北改札口の内側で乗り継ぐ',m,k,
      forward ? [[256,159],[256,78],[110,78],[110,159]] : [[256,159],[256,106],[110,106],[110,33]],
      [hall(7,50,73,81),paid(77,forward ? 50 : 10,66,177 - (forward ? 50 : 10)),
        paid(132,49,152,84),paid(228,124,56,53)],
      [[256,159,kind],[110,forward ? 159 : 33,kind],[77,85,'gate']],
      [[39,114,'北改札口',12],[256,191,m],[forward ? 110 : 164,forward ? 191 : 33,k]]))
  }
  // 終着駅のためどちらも上飯田方面。列車ごとに番線の変わるホームは中央までを案内する。
  cards.push(...ordered([island('B4',forward ? '発車案内でのりばを確認' : sakae ? '栄方面はホームの南端へ' : '大曽根方面の表示へ',
    '上飯田線',undefined,['3番線','上飯田'],['4番線','上飯田'],k,kind,!sakae)],false))
  return ordered(cards,forward)
}

function yagoto(r,useLift) {
  const forward = r.from[0] === 'M'
  const md = direction(r,'M')
  if (md !== 'down' && md !== 'up') return
  const motoyama = md === 'down'
  const e = useLift ? ev(motoyama ? 2 : 3) : es((motoyama ? 3 : 5) + Number(forward))
  const kind = useLift ? lift : escalator
  const m = motoyama
    ? floor('B3',useLift ? '中改札口の内側のスロープを通る' : forward ? '連絡階段を下り、エスカレーターへ' : '連絡階段を上がり、本山方面へ',
      '名城線3番線',e,
      useLift ? [[260,73],[200,73],[200,144],[89,144],[89,100]]
        : [[260,73],[222,73],[222,124],[162,124],[69,124]],
      [platform(188,7,89,196),paid(48,88,152,83),...(useLift ? [hall(8,84,41,99)] : [])],
      [[useLift ? 89 : 69,useLift ? 100 : 124,kind],...(useLift ? [[49,147,'gate']] : [[162,124,stairs]])],
      [[230,35,'3番線 本山'],[useLift ? 88 : 69,72,e],
        ...(useLift ? [[141,119,'スロープ'],[47,192,'中改札口']] : [[161,155,'連絡階段']])],
      [vertical(293)])
    : floor('B3',forward ? '鶴舞線行きの表示へ' : '新瑞橋方面のホームへ','名城線4番線',e,
      useLift ? [[74,66],[254,66],[254,144],[176,144]] : [[74,144],[254,144],[254,66],[176,66]],
      [platform(57,7,91,196),paid(145,39,141,131)],[[176,useLift ? 144 : 66,kind]],
      [[104,useLift ? 30 : 180,'4番線 新瑞橋'],[176,useLift ? 182 : 29,e]],[vertical(41)])
  const td = direction(r,'T')
  const side = td === 'down' ? '1番線' : td === 'up' ? '2番線' : ''
  const y = td === 'down' ? 53 : td === 'up' ? 158 : 105
  const t = floor('B4',forward ? '鶴舞線のホームへ' : motoyama ? '本山方面はホーム東寄りへ' : '新瑞橋方面は東端の連絡通路へ',
    '鶴舞線' + side,e,
    [...(side ? [[126,y]] : []),[126,105],...(motoyama ? [[218,105]] :
      useLift ? [[178,105],[178,137],[245,137],[245,87],[299,87]] : [[178,105],[178,137],[299,137]])],
    [platform(9,35,motoyama ? 319 : 194,140),
      ...(motoyama ? [] : [paid(200,64,127,96)])],
    [[motoyama ? 218 : 299,motoyama ? 105 : useLift ? 87 : 137,kind]],
    [[66,53,'1番線 赤池'],[66,157,'2番線 上小田井'],[motoyama ? 218 : 294,motoyama ? 71 : useLift ? 47 : 97,e],
      ...(motoyama ? [] : [[255,183,'連絡通路 約40m']])],
    [horizontal(18,8,motoyama ? 332 : 201),horizontal(192,8,motoyama ? 332 : 201)])
  return ordered([m,...ordered([t],false)],forward)
}

// 上前津は名城線・鶴舞線ともに相対式。1番線から段差なく乗り換えるときだけ
// 南改札口の内側のEV.1とEV.2で反対側へ回り、2番線側の連絡通路を使う。
function kamimaezu(r,useLift) {
  const forward = r.from[0] === 'M'
  const md = direction(r,'M'), td = direction(r,'T')
  if (md !== 'down' && md !== 'up') return
  const kanayama = md === 'down'
  const east = kanayama && !useLift
  const akaike = td === 'down'
  const known = akaike || td === 'up'
  const kind = useLift ? lift : forward || east ? stairs : escalator
  const a = useLift ? ev(3) : kind === stairs ? '3番線の階段' : es(3)
  const b = useLift ? ev(4) : kind === stairs ? '4番線の階段' : es(4)
  const e = known ? (akaike ? a : b) : '鶴舞線の分岐'
  const cards = []
  if (kanayama && useLift) {
    cards.push(
      floor('B2',forward ? '金山方面のホームから連絡通路へ' : '金山方面のホームへ','名城線1番線',ev(1),
        [[84,62],[242,62],[242,157],[163,157],[163,121]],
        [platform(67,9,90,95),paid(149,35,120,53),paid(135,83,134,100)],
        [[163,121,lift]],[[120,31,'1番線 金山'],[108,121,ev(1)],[247,24,'連絡通路']],[vertical(50,8,105)]),
      floor('B1','南改札口の内側で乗り継ぐ',ev(1),ev(2),
        [[270,124],[270,51],[70,51]], [paid(38,22,263,129),hall(95,149,142,39)],
        [[270,124,lift],[70,51,lift],[162,149,'gate']],
        [[227,124,ev(1)],[70,86,ev(2)],[162,174,'南改札口'],[162,105,'改札は出ない']],[],199))
  }
  if (east) {
    cards.push(floor('B2',forward ? '通路の階段を下り、方面ごとの階段へ' : '通路の階段を上がり、金山方面へ',
      '名城線1番線',e,
      [[87,54],[256,54],[256,106],[256,156],...(known ? (akaike ? [[162,156]] : [[256,213],[162,213]]) : [])],
      [platform(70,7,105,77),paid(171,30,112,49),paid(229,68,54,167),paid(137,135,103,99)],
      [[256,106,stairs],[162,156,stairs],[162,213,stairs],[192,89,lift]],
      [[126,26,'1番線 金山'],[131,96,ev(1)],[303,105,'階段'],[82,156,'3番線 赤池'],[82,213,'4番線 上小田井']],
      [vertical(53,7,87)],245))
  } else {
    const via = kanayama && useLift
    const endpoint = useLift ? [[66,39],[121,223]] : [[121,62],[121,223]]
    const branch = akaike ? (useLift ? [[66,39]] : [[66,62],[121,62]]) : [[66,223],[121,223]]
    cards.push(floor('B2',forward ? 'スロープを下り、鶴舞線の分岐へ' : via ? 'スロープを上がり、EV.2へ' : 'スロープを上がり、栄方面へ',
      via ? ev(2) : '名城線2番線',e,
      [...(via ? [[235,28],[268,28],[268,69]] : [[306,69]]),[238,69],[238,151],[66,151],...(known ? branch : [])],
      [platform(258,9,65,97),paid(210,8,65,87),paid(214,77,49,99),paid(45,128,180,47),
        paid(43,16,46,231),paid(76,198,67,49),...(useLift ? [] : [paid(79,39,64,47)])],
      [[...endpoint[0],kind],[...endpoint[1],kind],[151,113,'wc'],...(via ? [[235,28,lift]] : [])],
      [[via ? 190 : 276,via ? 28 : 31,via ? ev(2) : '2番線 栄'],[287,124,'スロープ'],
        [163,183,'連絡通路 約75m'],[127,86,'3番線 赤池'],[221,223,'4番線 上小田井'],
        ...(useLift ? [[115,39,a],[121,259,b]] : [])],
      [vertical(334,8,101)],useLift ? 277 : 256))
  }
  // 方向を特定できないときは両方の分岐を表示し、いずれかのホームに決め打ちしない。
  if (known) {
    const name = akaike ? '3番線 赤池' : '4番線 上小田井'
    const y = akaike ? 132 : 55
    const x = east ? 286 : 133
    const py = akaike ? 68 : 117
    cards.push(...ordered([floor('B3',forward ? name + '方面のホームへ' : east ? '東端の金山方面の階段へ' : '栄方面の連絡通路へ',
      '鶴舞線' + name.slice(0,3),e,
      east ? [[118,y],[118,py],[x,py]] : [[217,y],[217,py],[x,py]],
      [platform(10,akaike ? 26 : 32,320,132)],[[x,py,kind]],
      [[east ? 224 : 96,y,name],[east ? 264 : 117,akaike ? 40 : 146,e]],
      [horizontal(akaike ? 178 : 14)],193)],false))
  }
  return ordered(cards,forward)
}

export function plansB(r,lift) {
  // バス・他社線の乗換や駅外移動には地下鉄改札内の案内を流用しない。
  if (r.gate || !r.from || !r.to) return
  const pair = [r.from[0],r.to[0]].sort().join('')
  switch (r.station) {
    case '丸の内': if (pair === 'ST') return marunouchi(r,lift); break
    case '御器所': if (pair === 'ST') return gokiso(r,lift); break
    case '新瑞橋': if (pair === 'MS') return aratamabashi(r,lift); break
    case '平安通': if (pair === 'KM') return heian(r,lift); break
    case '八事': if (pair === 'MT') return yagoto(r,lift); break
    case '上前津': if (pair === 'MT') return kamimaezu(r,lift); break
  }
}

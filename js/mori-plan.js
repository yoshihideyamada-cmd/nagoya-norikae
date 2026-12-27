// 森の地下街 https://chikashin.com/town/sakae.html の区画を独自に作図。
// 交通局の誘導ブロックの距離・向き（trp0000717, trp0000713, trp0000800）。
// 地下街データの点は通りの代表点。経路は改札と分岐でつなぎ、店や改札内を横切らない。
const north=[48,104],east=[214,374],fork=[140,90],street=[140,244]
const eastT=[228,374],hall=[228,380.4]
const stairs=[288,340.4],ev=[252,355]
const purple='#693da4',orange='#96490b',green='#126453',ink='#354962',blue='#0057a9',shop='#73420f'
const floorLabels=[
 [57,42,'メディアヒロバ',12,green],[139,15,'セントラルパーク方面',12,ink],
 [219,49,'名鉄 栄町駅',13,'#90324c'],[190,91,'コンビニ',11,shop],
 [47,129,'北改札口',15,purple],[45,150,'名城線',12,purple],[96,124,'券売機',11,ink],
 [56,191,'公園への階段',12,ink],[192,150,'コンビニ',11,shop],
 [197,183,'ユキオ',12,shop],[197,199,'スタンプ',12,shop],
 [85,235,'ギャラリー',12,shop],[85,251,'チカシン',12,shop],
 [153,181,'北',13,ink],[153,196,'二',13,ink],[153,211,'番',13,ink],[153,226,'街',13,ink],
 [229,270,'4番出口',13,ink],
 [294,299,'オアシス21',13,green],[295,315,'銀河の広場へ',11,green],
 [253,334,'EV',11,ink],[157,379,'東改札口',14,orange],[67,379,'東山線',12,orange],
 [60,350,'← 中改札口方面',11,ink],[256,414,'券売機',12,ink],
 [284,444,'5番出口',12,ink],[154,441,'南二番街',12,ink]
]
const eastView=[116,252,224,212]
function plan({points,focus,start,end,title,hint,marks,labels=[]}){
 const [left,top,w,h]=focus
 const inView=([x,y])=>x>left&&y>top&&x<left+w&&y<top+h
 return {file:'sakae-east-b1.svg',floor:'B1',h:464,focus,start,end,points,title,hint,
  labels:[...floorLabels.filter(inView),...labels,[left+w-22,top+17,'↑ 北',12,ink]],marks}
}

// 交通局の案内と同じく、北改札から3.5m、右へ23mでT字。右折後は約57mで左折。
// 東改札前は4番出口の分岐から南へ14m。改札には入らず、その先の通路を東へ。
function eastWalk(lift){
 const y=lift?335:318
 return [street,[140,y],[228,y],eastT]
}
function plaza(lift){
 return {points:[hall,[lift?ev[0]:stairs[0],hall[1]],lift?ev:stairs],
  marks:[[...stairs,'stairs','down'],[...ev,'lift']]}
}

// 東改札から同じ通路を使う駅出口・オアシス21・バスターミナルで共用。
export function eastPlan(end,lift=false,exit){
 const start='東改札口'
 const points=[east,eastT],marks=[[...east,'gate']]
 const labels=[[182,298,'階段',11,ink]]
 let title,hint
 if(exit==='4'||exit==='5'){
  const four=exit==='4'
  points.push([228,four?302:450])
  marks.push([...points.at(-1),'stairs'])
  title=four?'改札を出て左。森の地下街への分岐を過ぎて直進':'改札を出て右。トイレを過ぎて直進'
 }else{
  const next=plaza(lift)
  points.push(...next.points)
  marks.push(...next.marks)
  title='東改札口を出て右。すぐ左の通路へ'
  hint=exit==='4A'?'券売機を過ぎたら左の階段で4A番出口方面へ。':lift?'券売機の向かいのEVで銀河の広場へ。':
   '券売機を過ぎて左の階段を下りると銀河の広場です。'
 }
 return plan({start,end,points,focus:eastView,title,hint,marks,labels})
}

export function moriPlan(way,lift=false){
 const fromNorth=way.start==='栄北'
 if(!fromNorth&&way.start!=='栄東')return
 const ids=way.path.map(p=>p.id)
 const last=ids.at(-1),oasis=last==='オアシス連絡',kita=last==='北二番街',south=last==='南二番街'
 if(!oasis&&!kita&&!south)return
 const expected=fromNorth?(kita?['北二番街']:['北二番街','栄東',last]):[last]
 if(ids.length!==expected.length||ids.some((id,i)=>id!==expected[i]))return
 const start=way.gate,end=way.destination
 if(!fromNorth&&oasis)return eastPlan(end,lift)
 const points=fromNorth?[north,[48,90],fork,street]:[east,eastT]
 const marks=[[...points[0],'gate']]
 const labels=[]
 if(fromNorth){
  labels.push([274,146,'森の地下街',14,ink],[93,75,'約23m',12,blue])
  if(!kita){
   points.push(...eastWalk(lift).slice(1))
   marks.push([...east,'gate'])
   labels.push([277,172,'北二番街を',12,ink],[277,189,'約57m直進',13,blue])
  }
 }else if(kita)points.push(...eastWalk(lift).reverse().slice(1))
 const crosses=fromNorth?!kita:kita
 if(!fromNorth||!kita)labels.push([182,298,crosses&&!lift?(fromNorth?'上り':'下り')+'階段':'階段',11,ink])
 if(lift&&crosses)labels.push([180,351,'スロープ',11,blue])
 let title,hint
 if(fromNorth)title='北改札口を出て右。T字路で右へ'
 if(kita){
  if(!fromNorth)title='東改札口を出て左。4番出口の手前を左へ'
  hint=fromNorth?'左にユキオスタンプ、右にギャラリーチカシンが並ぶ通りです。':
   (lift?'スロープ':'階段')+'を下り、右へ曲がると北二番街です。'
 }else{
  const first='ギャラリーチカシンの先を左へ。'+(lift?'スロープ':'階段')+'を上がり、4番出口の手前で右へ。'
  if(oasis){
   const next=plaza(lift)
   points.push(...next.points)
   marks.push(...next.marks)
   hint=first+'東改札口の前を左へ。'+(lift?'券売機の向かいのEV':'券売機を過ぎて左の階段')+'で銀河の広場へ。'
  }else{
   points.push([228,402],[190,402],[190,421])
   if(!fromNorth)title='東改札口を出て右、5番出口方面へ'
   hint=(fromNorth?first:'')+'東改札口の先を右へ曲がると南二番街です。'
  }
 }
 const focus=fromNorth?[0,0,340,kita?269:464]:kita?[0,135,340,329]:eastView
 return plan({points,start,end,title,hint,focus,marks,labels})
}

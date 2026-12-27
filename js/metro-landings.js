import {paint} from './metro-halls.js'
import {level} from './indoor.js'

// 交通局の乗車位置表による車両と設備の対応。左右を特定できない終点やEVでは
// 進行方向を基準にし、開く扉の左右や、設備までの曲がり方を仮定しない。
function landing(ride,info,platform,p,next){
 const {door,doorsPerCar:per,doorsPerTrain:total,approximate,liftNote}=info.board||{}
 const by=platform?.[ride.dir]?.find(r=>r.door===door)?.by
 if(!by||approximate||!per||!total||total%per||door>total)return
 const gate=info.way?.gate
 const flat=gate===p.end&&p.floor===next?.floor
 const down=next&&(next.floor==='連絡階'||level(next.floor)<level(p.floor))
 const type=liftNote&&by.includes('ev')?'lift':flat&&by.includes('gate')?'gate':
  by.includes('es')&&!down&&ride.to.code!=='K02'?'escalator':by.includes('st')?'stairs':null
 if(!type)return
 const end={gate,stairs:'階段',escalator:'エスカレーター',lift:'エレベーター'}[type]
 const start=door+'番ドア',x=69+202*(door-.5)/total,count=total/per,w=202/count
 const labels=[[x,175,start,14],[Math.min(258,Math.max(82,x)),21,end,14],
  [32,136,'← 前',13],[308,136,'後ろ',13]]
 const areas=[[7,5,326,111,'platform']]
 for(let i=0;i<count;i++){
  areas.push([69+i*w+1,119,w-2,34,i===Math.floor((door-1)/per)?'#ffce30':'#c4d2e0'])
  labels.push([69+(i+.5)*w,136,String(i+1),13])
 }
 const action=type==='gate'?'へ':(type==='lift'?'で':'を')+(down?'下りる':'上がる')
 return {floor:p.floor,h:194,areas,labels,points:[[x,111],[x,52]],marks:[[x,52,type]],
  start,end,step:type==='gate'?'flat':down?'down':'up',title:start+'付近の'+end+action,
  link:next?.floor==='連絡階'?'階段で連絡通路へ下りる':undefined}
}

// 「ホームから改札口へ」の階ごとの曲がり方。連絡通路は往路と復路を区別。
export function metroConnection(code,floor,gate,ev,labels,dir){
 const north=gate.startsWith('北'),east=gate.startsWith('東')
 const bridge=(path,title,from='stairs',to='stairs')=>paint(floor,from==='lift'?'EVを降りる':from==='escalator'?'降り口':'階段の先',
  to==='gate'?gate:to==='lift'?'乗り継ぎEV':to==='escalator'?'上りエスカレーター':'上り階段',title,path,[],from,to)
 // 栄の南改札は到着ホーム別。3番線と4番線は階段を上がった先で逆に曲がる。
 if(code==='M05'&&gate==='南改札口'&&floor==='B2'&&!ev){
  const four=dir==='up'
  return bridge(four?[62,92,62,177,249,177,249,32]:[257,92,257,177,95,177,95,32],
   four?'4番線の南端階段から左へ。約9m先でもう一度左へ':'3番線の南端階段から右へ。約4m先でもう一度右へ','stairs','gate')
 }
 if(code==='H10'&&floor==='B1'){
  if(gate==='東改札口')return bridge(ev?[280,175,169,175,169,35,250,35]:[49,129,169,129,169,35,250,35],
   ev?'EVを降りて右へ。階段の分岐を過ぎて右へ':'東端の階段から約7m先で左へ。約3m先を右へ',ev?'lift':'stairs','gate')
  if(!ev&&gate==='中改札口')return bridge([43,107,155,107,218,44,297,44],'中央階段から約4m先で左斜めへ。道なりに改札へ','stairs','gate')
  if(!ev&&gate==='西改札口')return bridge([284,80,222,80,156,146,67,146,67,34],'西端の階段から左斜めへ。通路の先を右へ','stairs','gate')
 }
 if(code==='S10'&&floor==='B1'&&!ev)
  return bridge([273,188,273,130,173,130,173,47,53,47],'エスカレーターの先を左、右と進み、左手の北改札口へ','escalator','gate')
 if(code==='H01'&&floor==='B1'&&ev)
  return bridge([261,207,119,207,119,94,176,37],'EVを降り、突き当たりで右へ。直進して右斜めの改札へ','lift','gate')
 if(code==='K02'){
  if(floor==='B3'&&north)return bridge(ev?[244,254,244,197,115,197,115,82,157,40,233,40]:[244,197,115,197,115,82,157,40,233,40],
   '西へ進み、突き当たりを右へ。通路の先で右斜めに進む',ev?'lift':'stairs','gate')
  if(floor==='B3')return bridge([61,40,227,40,227,161],'名城線の案内に沿って東へ約7m。右へ曲がって上がる')
  if(floor==='B2')return bridge([247,33,247,146,78,146],'約7m先を右へ。上り階段の踊り場で南に向きを変える')
  if(floor==='B1')return bridge(ev?[172,41,172,140,125,187,263,187]:[67,33,67,96,172,96,172,169,125,216,263,216],
   ev?'南へ進み、十字路を左へ':'階段から左へ。突き当たりで右へ進み、十字路を左へ',ev?'lift':'stairs','gate')
 }
 if(code==='S09'&&floor==='B2')return bridge([78,154,78,43,254,43,254,154],'階段を上がって約4.5m先で右へ。もう一度右へ曲がる')
 if(code==='S10'){
  if(floor==='B2')return bridge([78,49,78,174,244,174,244,47],'エスカレーターを降りて左へ。再び左へ曲がり、北改札口方面へ','escalator','escalator')
  if(floor==='B3')return bridge([84,127,84,40,245,40,245,196],'北端の階段を上がって右、もう一度右へ。約18m先の階段へ')
 }
 if(code==='T09'&&floor==='B2')return bridge([58,248,212,248,212,139,158,85,158,28],
  '階段の先を左へ。名城線側に進み、左斜めの通路の先で階段を上がる')
 if(code==='H05'){
  if(floor==='B3')return bridge(north?[273,170,273,96,62,96,62,22]:[62,22,62,96,273,96,273,170],
   '階段を下りたら左へ。約13m先を右へ曲がり、向かいのホームへ')
  if(floor==='B2')return bridge(north?[168,185,168,36]:[168,36,168,185],
   (north?'7':'9')+'番ドア付近に出たら「'+gate+'」の表示を探して上がる')
 }
 if(code==='H11'){
  if(floor==='B2')return bridge(north?[295,145,208,145,208,60,43,60]:[43,60,137,60,137,145,295,145],
   '階段を下りて右、左の順に進む。反対ホームの階段を上がる')
  if(floor==='B1')return bridge(north?[264,168,165,168,110,113,110,32]:[72,34,171,34,226,89,226,170],
   '向かいのホームで左斜めに進み、右へ曲がって'+gate+'へ','stairs','gate')
 }
 if(code==='T04'){
  if(floor==='B2')return bridge(east?[62,172,62,40,272,40,272,172]:[272,172,272,40,62,40,62,172],
   '階段の先を'+(east?'右':'左')+'へ。エレベーターを過ぎ、もう一度'+(east?'右':'左')+'へ')
  if(floor==='B1')return bridge(east?[111,36,111,142,265,142]:[250,36,250,142,79,142],
   '階段を上がり、'+(east?'左':'右')+'へ曲がって'+gate+'へ','stairs','gate')
 }
 if(code==='H19'){
  if(floor==='B2')return bridge(north?(ev?[77,208,77,158,202,158,202,29]:[168,196,168,26]):[168,26,168,196],
   (north?'北':'南')+'へ。連絡通路の先の階段を上がる',ev?'lift':'stairs')
  if(floor==='B1')return bridge(north?[111,184,111,119,73,81,73,18,277,18]:[56,31,56,119,214,119,214,203],
   north?'北へ約12m。右へ曲がり、踊り場で右に折り返す':'左、右の順に曲がり南側の階段を上がる')
 }
 if(code==='H09'){
  if(floor==='連絡階'){
   if(ev)return bridge([262,32,262,100,124,100,124,201],'エレベーターを降りて右へ。次の分岐を左へ進み、乗り継ぐ','lift','lift')
   return bridge(north?[238,213,114,213,114,38,238,38]:[238,38,114,38,114,213,238,213],
    '西端の階段を下りて'+(north?'右':'左')+'へ。約18m先で再び'+(north?'右':'左')+'へ曲がる')
  }
  if(floor==='B1'&&labels.includes('向かいのホーム'))return bridge(north?[219,209,219,93,95,93,95,34]:[93,40,93,153,225,153,225,207],
   north?'1番線側を北へ進み、左、右の順に北改札口へ':'2番線側を南へ進み、左、右の順に中改札口へ',ev?'lift':'stairs','gate')
 }
}

// 改札でつながる隣の図を再利用。階段と改札の途中に実際に分岐がある場合は先に描く。
export function metroLandings(cards,ride,info,guide){
 const {code}=ride.to,gate=info.way?.gate,result=[]
 for(const [i,p] of cards.entries()){
  if(!p.sequence){result.push(p);continue}
  const next=cards[i+1],labels=p.labels.map(r=>r[2])
  const map=i===0?landing(ride,info,guide.platforms[code],p,next):
   metroConnection(code,p.floor,gate||'',!!info.board?.liftNote,labels,ride.dir)
  if(map){
   if(i&&map.end===gate&&next?.start===gate)map.link=gate+'を出る'
   result.push(map)
   continue
  }
  if(i&&p.labels.length===2&&p.end===gate&&next?.start===gate){
   const prev=result.at(-1)
   const delta=level(p.floor)-level(prev.floor)
   const action=delta>0?'上がる':delta<0?'下りる':'進む'
   prev.link=(prev.link||p.floor+'へ'+action)+' ・ '+gate+'を出る'
   continue
  }
  result.push(p)
 }
 return result
}

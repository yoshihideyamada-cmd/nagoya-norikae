// 金山総合駅北口が原点。右が中央改札側、下が南口側（単位は約1m）。
// 交通局の案内にある南北自由通路の分岐を、北を上にした1階図に投影する。
function onMap([x, y]) {
  return [Math.round(960 + 8.94*x - 4.48*y), Math.round(210 + 4.48*x + 8.94*y)]
}

const floor = {file:'kanayama-1f.svg', w:1470, h:1450, floor:'1F', source:'meitetsu'}

export function kanayama1F(r, lift) {
  if (r?.station !== '金山' || r.from !== '名鉄') return
  if (r.to === 'JR') {
    // JRへの連絡改札は西改札の内側。南北自由通路へ出ない。
    return [{
      ...floor, start:'名鉄 西改札の内側', end:'JRのりかえ口',
      title:'西改札を出ずにJRのりかえ口へ',
      points:[[-24,72],[-48,72]].map(onMap), focus:[16,441,700,464]
    }]
  }
  if (r.to !== 'M') return
  if (lift) {
    return [{
      ...floor, start:'名鉄 西改札', end:'地下鉄行きEV',
      title:'西改札を出て左へ。北口の手前を左へ',
      points:[[-21,72],[0,72],[0,2],[-20,2],[-20,4]].map(onMap),
      focus:[343,45,742,890]
    }]
  }
  return [{
    ...floor, start:'名鉄 中央改札', end:'地下鉄へ下るエスカレーター',
    title:'中央改札を出て右へ。北口に向かい、左手の下りエスカレーターへ',
    points:[[11,73],[0,73],[0,30],[-9,30],[-9,28]].map(onMap),
    focus:[343,283,742,747]
  }]
}

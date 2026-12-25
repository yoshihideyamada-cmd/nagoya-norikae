import fs from 'node:fs'
import {iso} from '../js/date.js'
import {prefectures} from '../js/places.js'
const {bus,range,revisions,generated,feeds}=JSON.parse(fs.readFileSync('data/meta.json'))
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const lines={higashiyama:'東山',meijo:'名城',meiko:'名港',tsurumai:'鶴舞',sakuradori:'桜通',kamiida:'上飯田'}
const head=fs.readFileSync('index.html','utf8').split('<title>')[0]
const list=Object.entries(prefectures).map(([pref,name])=>{
 const rows=feeds.filter(f=>String(f.pref)===pref).map(f=>{
  const license=/^https?:\/\//i.test(f.licenseUrl)?`<a href="${escape(f.licenseUrl)}" rel="noreferrer">${escape(f.license)}</a>`:escape(f.license)
  return `<li>${escape(f.org)} ・ ${escape(f.feed)}（${escape(f.to)} まで） ${license}</li>`
 })
 return `<h3>${name}</h3><ul>\n${rows.join('\n')}\n</ul>`
}).join('\n')
fs.writeFileSync('about.html',head+`<title>このアプリについて・出典｜なごや乗りかえ</title>
<link rel="stylesheet" href="./css/style.css">
</head><body>
<header><div><strong>なごや乗りかえ</strong></div></header>
<main class="about">
<a href="./index.html">← もどる</a>
<h1>このアプリについて・出典</h1>
<section><h2>ご利用にあたって</h2>
<p>公式ではありません。時刻は目安です。バスは道路の混雑で遅れることがあります。</p>
<a href="https://www.kotsu.city.nagoya.jp/rp/emergency/" rel="noreferrer">交通局の運行情報を確認 ↗</a>
<p>JR・名鉄・近鉄の乗る位置は、各社の駅案内図を見て作成しためやすです。各社の公式情報ではなく、電車の長さによって位置がずれることがあります。</p>
<p>地下街の通路、改札、建物、出口の位置と通行時間はめやすです。サカエチカの出口は建物から推定しており、約15mの誤差があります。臨時閉鎖や営業時間の変更もあるため、現地の案内を確認してください。</p></section>
<section><h2>時刻表の改正日と有効期限</h2>
<p>データ作成日 ${generated}</p><p>市バス ${iso(bus)} 改正（${iso(range[1])} まで）</p>
<h3>地下鉄の改正日</h3><ul>${Object.entries(lines).map(([k,n])=>'<li>'+n+'線 '+iso(revisions[k])+'</li>').join('')}</ul>
<p>年末年始の時刻は名古屋市交通局の許可を得て掲載（2026年12月31日〜2027年1月3日）。</p></section>
<section><h2>出典とライセンス</h2>
<p>名古屋市交通局の市バスGTFS-JPデータ・地下鉄駅別ポケット時刻表・乗車位置・構内図（JR・名鉄・近鉄への乗りかえ案内を含む）を加工（<a href="https://creativecommons.org/licenses/by/4.0/deed.ja">CC BY 4.0</a>）</p>
<p>駅情報提供　<a href="https://express.heartrails.com/" rel="noreferrer">HeartRails Express</a></p>
<p>駅と出口の位置 © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>（<a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>）</p>
<p>読みの一部は <a href="https://www.wikidata.org/">Wikidata</a>（<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>）</p></section>
<section id="feeds"><h2>時刻表の出典（${feeds.length}件）</h2>
<p>以下のデータを加工して作成。日付は有効期限です。</p>
${list}</section>
<a href="./index.html">← もどる</a>
</main></body></html>
`)

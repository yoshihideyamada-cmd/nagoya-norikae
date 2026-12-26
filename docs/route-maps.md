# 駅からの徒歩開始地点と構内図

## 追加した徒歩開始地点

既存の駅名を事業者ごとに調査した。駅の中心しかなかった駅について、出入口、改札の地物または駅舎近くの道路・広場を登録した。内訳は `data-src/rail-access.json` に収録した分のみ。上小田井・上飯田・赤池の名鉄側は地下鉄のデータを共用する。

| 事業者 | 追加駅 | 出入口・改札の地物 | 駅前などの目安 | 目安のみの駅 | 到着方向別の駅 |
| --- | ---: | ---: | ---: | ---: | ---: |
| JR | 287 | 30 | 331 | 269 | 2 |
| 名鉄 | 269 | 172 | 220 | 163 | 53 |
| 近鉄 | 101 | 15 | 125 | 89 | 10 |

- `source` の `node/番号` と `way/番号` は [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) の地物（[ODbL](https://opendatacommons.org/licenses/odbl/1-0/)）。[Geofabrik](https://download.geofabrik.de/asia/japan.html) の中部・関西データを使用。地物の個別ページは https://www.openstreetmap.org/ の末尾に source を付ける。
- `GSI/seamlessphoto/17/x/y` は [国土地理院「全国最新写真（シームレス）」](https://maps.gsi.go.jp/development/ichiran.html#seamlessphoto) をもとに作成。駅舎や出入口と駅前道路のつながりを空中写真から読み取った。写真はアプリに同梱しない。
- `approximate` は駅前、駅舎の外周、道路上などを徒歩検索の目安にする地点。道路の中心線上の場合もあり、その点に立つことを指示しない。出口の名称が不明な場合は駅舎や道路の位置関係を表示する。全ての出入口、段差、通行可否を現地で確認したものではない。
- `from` は直前の駅名。ホーム別の出入口がある駅では反対ホーム側を候補から外す。松阪・伊勢市の[JRと近鉄の改札](https://kintetsu-faq.dga.jp/faq_detail.html?id=733&page=1)は両社から利用する。
- `npm run build` で既存の改札、地下鉄との共用駅を含めた配布用データを生成する。`node --test test/route-audit.test.js` で各路線の全駅、昼夜、エレベーター優先の有無、到着方向と目的地の方角を変えて確認する。

## 構内の案内

- [名古屋市交通局のバスターミナル案内](https://www.kotsu.city.nagoya.jp/rp/reader/trp0005176.htm)の通路・分岐・のりば順を簡略化して作図。7〜12番は南側レーン中央、1〜6番は東側レーン南寄りの入口を経由する。所要距離は本文に表示し、図は縮尺を一定にしていない。
- 金山では名鉄から北口方面の通路と地下鉄への移動を分ける。地下鉄の乗り換えは[交通局の各駅の案内](subway-exits.md)から経由する階を取り出す。平面位置が確認できない乗り換えには改札と通路、ホームの順を示す接続図を使う。上下階の図の左右は方角を表さない。
- `node --test test/concourse.test.js` で経路線、全12のりばの終点、エレベーター経路を確認する。旧版に使用した[写真の出典](archived-photos.md)はリポジトリのみで保管する。

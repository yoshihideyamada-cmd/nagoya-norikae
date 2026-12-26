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

- 名古屋市交通局駅務課「[地下鉄駅別構内図](https://data.bodik.jp/dataset/231002_7107070000_subway-stationlayout)」（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)）と[各駅の乗り換え案内](subway-exits.md)を参照し、平面に再構成して進む線と矢印を追加した。通路の長さは画面に合わせて調整している。改札内外、階段やEV、分岐、のりばを目印にして現地の案内を優先する。現地での全経路の踏査や工事のリアルタイム反映はしていない。
- [名鉄名古屋駅](https://www.meitetsu.co.jp/train/station_info/line01/station/1201.html)と[地下鉄の乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004210.htm)、[各出口への経路](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004209.htm)、[駅前の通路](https://www.kaigo-wel.city.nagoya.jp/view/wel/docs/2020030200032/file_contents/map_meieki.pdf)、[近鉄名古屋駅](https://www.kintetsu.co.jp/soukatsu/kounai/pdf/nagoya.pdf)を照合。名鉄の北改札から市バスに向かう通常の経路は12番出口から桜通口前を通る。JRの桜通改札と桜通口は別の場所で、名鉄の西改札からは広小路口を経由する。
- [名古屋駅市バスターミナル](https://www.kotsu.city.nagoya.jp/rp/reader/trp0005176.htm)の東側入口を使用するのは、東山線から1〜6番への通常経路。その他は南側レーン中央入口から車路を横切らずに歩く。[名鉄バスセンター](https://www.meitetsu-bus.co.jp/rosen/meibc)は1〜8番が3階、21〜24番が4階。[オアシス21](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000800.htm)は銀河の広場から西側入口を経由する。のりば不明時は番号を決めつけない。
- 金山1階は [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)、[総合駅の位置図](https://www.kaigo-wel.city.nagoya.jp/view/wel/docs/2020030200032/file_contents/map_kanayama.pdf)、[名鉄](https://www.meitetsu.co.jp/train/station_info/line01/station/1171.html)、[JR](https://railway.jr-central.co.jp/station-guide/tokai/kanayama/map.html)、[ループ金山](https://www.do758.co.jp/building/loopkanayama.html)、[地下鉄の乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/TRP0001065.htm)、[ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001062.htm)を参照。JRのりかえ口と、地下鉄へ向かう場合の改札外の自由通路を区別した。
- `node --test test/concourse.test.js` で収録した各乗り換えについて階の順、通路内の経路線、文字の重なり、各のりばとEVを確認する。行き先の番線を特定できない場合は改札や案内板など確認できる地点までを表示する。旧版の[写真の出典](archived-photos.md)はリポジトリのみで保管する。

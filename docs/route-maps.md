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

### ホームから出口まで

- [JR 302駅](indoor-jr.md)・[名鉄276駅](indoor-meitetsu.md)・[近鉄103駅](indoor-kintetsu.md)・[地下鉄87駅、99駅コード](../data-src/indoor-subway.json)。会社ごとに数える。地下鉄の refs は名古屋市交通局の[駅の案内](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000462.htm)の文書番号。例として [堀田駅の改札から地上](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001279.htm) を参照。
- [高蔵寺駅構内図](https://railway.jr-central.co.jp/station-guide/tokai/kozoji/map.html)と[春日井市の高蔵寺駅周辺資料](https://www.city.kasugai.lg.jp/_res/projects/default_project/_page_/001/023/707/3kaisiryo1-1.pdf)を参照。改札階は改札を出る向きが上。到着番線が不明ならホーム別の通路を併記する。北口バス乗り場が未定なら個別の階段へは誘導しない。
- 通路の分岐を確認できる区間は長さを調整した平面図。設備の関係だけ判明した区間は上から下に読む順路図で、実際の曲がり角を表さない。ホームの位置関係で経路が変わり、番線が不明な場合は条件別に示す。階段を避ける設定は全区間の段差解消を保証しない。
- `node --test test/indoor-audit.test.js test/exit-plans.test.js` は全路線の到着方向と各駅の選択可能な降車出口・通常と階段を避ける設定を組み合わせ、図の有無、線の範囲、階の接続を検査する。駅同士の全発着の組み合わせや現地の正確さを実証する検査ではない。

### 構内図と乗り換えの資料

- 名古屋市交通局駅務課「[地下鉄駅別構内図](https://data.bodik.jp/dataset/231002_7107070000_subway-stationlayout)」（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)）と[各駅の乗り換え案内](subway-exits.md)を参照し、平面に再構成して進む線と矢印を追加した。通路の長さは画面に合わせて調整している。改札内外、階段やEV、分岐、のりばを目印にして現地の案内を優先する。現地での全経路の踏査や工事のリアルタイム反映はしていない。
- [名鉄名古屋駅](https://www.meitetsu.co.jp/train/station_info/line01/station/1201.html)と[地下鉄の乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004210.htm)、[各出口への経路](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004209.htm)、[駅前の通路](https://www.kaigo-wel.city.nagoya.jp/view/wel/docs/2020030200032/file_contents/map_meieki.pdf)、[近鉄名古屋駅](https://www.kintetsu.co.jp/soukatsu/kounai/pdf/nagoya.pdf)を照合。名鉄の北改札から市バスに向かう通常の経路は12番出口から桜通口前を通る。JRの桜通改札と桜通口は別の場所で、名鉄の西改札からは広小路口を経由する。
- [名古屋駅市バスターミナル](https://www.kotsu.city.nagoya.jp/rp/reader/trp0005176.htm)の東側入口を使用するのは、東山線から1〜6番への通常経路。その他は南側レーン中央入口から車路を横切らずに歩く。[名鉄バスセンター](https://www.meitetsu-bus.co.jp/rosen/meibc)は1〜8番が3階、21〜24番が4階。[オアシス21](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000800.htm)は銀河の広場から西側入口を経由する。のりば不明時は番号を決めつけない。
- 金山1階は [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)、[総合駅の位置図](https://www.kaigo-wel.city.nagoya.jp/view/wel/docs/2020030200032/file_contents/map_kanayama.pdf)、[名鉄](https://www.meitetsu.co.jp/train/station_info/line01/station/1171.html)、[JR](https://railway.jr-central.co.jp/station-guide/tokai/kanayama/map.html)、[ループ金山](https://www.do758.co.jp/building/loopkanayama.html)、[地下鉄の乗り換え](https://www.kotsu.city.nagoya.jp/rp/reader/TRP0001065.htm)、[ホーム](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001062.htm)を参照。JRのりかえ口と、地下鉄へ向かう場合の改札外の自由通路を区別した。
- `node --test test/concourse.test.js` で収録した各乗り換えについて階の順、通路内の経路線、文字の重なり、各のりばとEVを確認する。行き先の番線を特定できない場合は改札や案内板など確認できる地点までを表示する。旧版の[写真の出典](archived-photos.md)はリポジトリのみで保管する。

## 降りた駅から出口まで

- 地下鉄87駅（99駅コード）、JR302駅、名鉄276駅、近鉄103駅の計768駅を事業者別に扱う。同名の乗り換え駅を含む。選んだ出口が変わったときは降車方向、改札、徒歩の開始地点と一緒に図を更新する。地下街への経路は既存の通路図を使う。
- 金山では名鉄・JR・地下鉄の改札に合わせて各階をつなぐ。[地下鉄の出口](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001063.htm)と[南北自由通路](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001065.htm)は別経路。ほかの地下鉄13駅30出入口については、交通局の駅別案内を照合した範囲を `js/subway-exit-plans.js` に収録。駅別の参照先番号は同ファイルの各関数に記載。
- 通路が不明な区間は、降車時に電車を背にした向きで示すホーム図と、北を上にした駅周辺の位置図を区別する。開くドアの左右や設備を特定できない場合はその方向の矢印を出さない。黄色の範囲は概算。位置図の道路、線路、建物は階の異なるものが重なる。
- `data/station-areas.json` は [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) の [Geofabrik配布データ](https://download.geofabrik.de/asia/japan.html) を加工したデータベースで、[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) で配布する。生成手順は `tools/station-areas.py` の先頭に記載。[久屋大通](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001109.htm)・[上前津](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001081.htm)は地下通路の接続が確認できた18経路を追加。段差のない経路としては使わない。
- `node --test test/exit-plans.test.js test/route-audit.test.js` で駅ごとの描画、選択した出口の印、乗車方向と階の移動、昼夜と出口変更を検査する。経路の現地踏査や工事・通行止めの検知は含まない。

## 地下街への接続

- 伏見地下街は[交通局のホーム案内](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004201.htm)と[東改札口への案内](https://www.kotsu.city.nagoya.jp/rp/reader/trp0004202.htm)、[地下街のアクセス](https://fushimi-chikagai.jp/access)、[店舗配置](https://fushimi-underground-mall.nagoya/floor/)を参照。出入口A〜Eと通路は © OpenStreetMap contributors の way 231343335 と枝道を加工した。駅の番号出口、ヨリマチフシミとは別。階段や店舗の目印は現地で確認する。
- 東改札口の利用時間は月曜〜土曜の7時30分から23時まで。日曜、[国民の祝日と休日](https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html)、[年末年始の休業](https://fushimi-chikagai.jp/news/HtSm2rbR)を除く。検索の指定日、指定がない場合は日本時間の当日を使用。祝日データは2026・2027年分。未収録の年は直通を提案しない。店舗の営業時間や臨時の開閉は別途確認が必要。
- [国際センター駅からユニモール](https://kotsu.city.nagoya.jp/rp/READER/trp0001173.htm)と、[久屋大通駅南改札口](https://kotsu.city.nagoya.jp/rp/reader/trp0001102.htm)から[セントラルパーク](https://www.centralpark.co.jp/access/)への接続を追加。地下街の目的地も経由する場所を省略しない。
- `node --test test/mall-routes.test.js test/mall-search.test.js` で施設・出入口名、伏見の4ホームと階段・EV、東改札口の利用時間と休業時の代替案内を検査する。

## 地下街へ向かうとき

駅の出口番号と地下街の出口番号を分け、降車路線に接続した改札を起点にする。例えば栄駅では、駅10番出口とセントラルパーク10A出口では乗る車両も改札も異なる。栄駅の[乗降口と階段](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000625.htm)と[改札への通路](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000711.htm)をもとに、名城線4番ホームと3番ホームで別の経路を描く。

セントラルパークは[アクセス案内](https://www.centralpark.co.jp/access/)と[フロアマップ](https://www.centralpark.co.jp/floormap/)から、栄・久屋大通の改札と、地下街中央および収録出口（5A・5B・8A・8B・10A）を結ぶ。店舗は入れ替わる場合がある。[通路の利用時間](https://www.centralpark.co.jp/faq/)は7時から22時30分まで。ほかの地下街と同様に閉鎖15分前からは案内候補から外す。

`node --test test/mall-boarding.test.js test/metro-gates.test.js test/central-park-plan.test.js test/app.test.js` で、地下街に接続する改札と乗車位置、階ごとの矢印、出口変更後の再描画、利用時間を確認する。

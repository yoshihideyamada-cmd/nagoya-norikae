# JRの階別平面図

[実装](../js/plan-jr.js)は降車駅で出口を選んだときの案内。階段を使う経路が対象で、エレベーターを優先した場合、地下街の別ルートを使う場合、番線・出口・列車が資料に合わない場合は、対応する他の案内を使う。

## 図の読み方

- 番線が分かれば到着したホームに絞る。未指定のときは各ホームからの階段を併記する。改札のあるホームに到着した場合と、反対側から跨線橋・地下道を渡る場合は経路を区別する。
- ホームは方面表示で図の両端を確認する。矢印は階段に入る向きで、全てのドアからその向きに歩く指示ではない。構内図の上下が南北と一致しない駅がある。
- ホーム上の移動、階段、改札、出口、分岐の関係を示す。スマートフォンで文字と矢印を読めるように、階段や通路の長さ・角度・間隔を調整した。構内のすべての線路、壁や階段、店舗、側線を網羅する図ではない。
- 乗換専用の改札、現地工事、臨時開閉、変更された通行規制は現地の表示を優先する。構内踏切では警報、遮断機、係員の誘導に従う。駅外の踏切付近という目印だけのときは、線路を横断する矢印を描かない。

## 根拠と範囲

[JR東海の駅別案内](https://railway.jr-central.co.jp/pwd/barrier-free/station-list/index.html)を起点として、[駅別調査記録](../data-src/indoor-jr.json)の各駅の `url` にある構内図を参照。掲載の118駅のうち、金山・高蔵寺は[既存の専用図](route-maps.md)、残る116駅はこのファイルに、資料で確認できる経路を収録した。図の転載はしていない。

- [名古屋](https://railway.jr-central.co.jp/station-guide/shinkansen/nagoya/map.html)は在来線の中央通路、中央口、中央コンコース、桜通口・太閤通口の関係を使用。新幹線からはこの経路を表示しない。
- [沼津](https://railway.jr-central.co.jp/station-guide/shizuoka/numazu/map.html)は西側の跨線橋経由で北口と南口へ分かれる。[掛川](https://railway.jr-central.co.jp/station-guide/shinkansen/kakegawa/map.html)は在来線の北口が1番ホーム側、南口は地下通路。[裾野](https://railway.jr-central.co.jp/station-guide/shizuoka/susono/map.html)は西口が跨線橋、東口は構内踏切。
- 八田、緒川は改札の外までを図示。出口の方角は見出しを参照。新居町北口、可児の改札外西側、松阪・伊勢市の近鉄側などは通常のJR改札の図を当てはめない。

地上48駅は[駅別調査記録](../data-src/indoor-jr.json)の駅構造・ホーム位置に関する資料（日本語版Wikipediaの参照版を各駅別に記録）、[出入口・駅舎の位置](route-maps.md)、[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) の線路・ホーム・通路等（[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)）、出入口の情報に含まれる[地理院の全国最新写真](https://maps.gsi.go.jp/development/ichiran.html#seamlessphoto)由来の位置を使用。座標は駅付近の線路軸に合わせ、ホームのどちらの端やどの側に接続するかを照合した。

- 通路の参照例は[東成岩](https://www.openstreetmap.org/way/629776375)、[南四日市](https://www.openstreetmap.org/way/1422779647)、[三河川合](https://www.openstreetmap.org/way/1374694167)、[浦川](https://www.openstreetmap.org/way/1374694211)、[水窪](https://www.openstreetmap.org/way/1361296828)、[足柄](https://www.openstreetmap.org/way/707958378)、[城西](https://www.openstreetmap.org/way/1374931812)、[九鬼](https://www.openstreetmap.org/way/770781643)。
- ホーム上の出口方向だけ判明した場合、矢印もホーム側までとした。駅舎・踏切に入ってからの曲がり方を表さない。駅前道路、施設外周などの座標は目安で、正確な出入口・通路位置を保証しない。

## 検査

`node --test test/plan-jr.test.js test/indoor-audit.test.js test/exit-plans.test.js` で改札・出口の選択、番線ごとの分岐、階移動、矢印が入る線の長さ、文字やアイコンと経路線の重なりを確認する。専用図単体の検査は164駅・238件の改札や出入口を対象とする。同一駅内の改札と出口は別に数え、新幹線・バリアフリー対応や現地での全駅の検証を意味しない。

## 跨線橋・地下道だけを平面図にした区間

上記164駅とは別の18駅・20通り。駅の線路方向に合わせて [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) の通路と両端の階段を照合し、各階段がどちらに延びるかを記録した。経路の順で歩くときの左右を表示し、分岐・合流の位置と階段の方向を保ちながら、短い部分を読みやすい長さに直している。階段を避ける指定ではこの図に切り替えない。

- 通路の地物番号は [実装](../js/plan-jr.js) の `passages` 各行の末尾。例えば[乙川の跨線橋](https://www.openstreetmap.org/way/886364843)、[二見浦の地下道](https://www.openstreetmap.org/way/1375607566)。[長森](https://www.openstreetmap.org/way/1417137783)は北口と南側で逆向き。[下庄](https://ameblo.jp/s-limited-express/entry-12663917635.html)は東側の出入口と1番ホームの接続を確認した。
- [新堂](https://www.openstreetmap.org/way/798995533)は[駅舎からの階段](https://www.openstreetmap.org/way/798995532)が途中で合流する改札外の自由通路。[西小坂井](https://www.openstreetmap.org/way/367730799)は2番と3・4番の位置を区別する。飛騨古川の[駅外の橋](https://www.openstreetmap.org/way/38093571)はホーム間の移動に使用しない。

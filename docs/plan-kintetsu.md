# 近鉄各駅の平面案内の読み方

[近鉄駅構内図](https://www.kintetsu.co.jp/soukatsu/kounai/sambommatsu.html)の番線、出口、階段、エレベーター、改札と通路のつながりを確認して、平面上に置き直した。各駅の図のURLは[近鉄の調査記録](../data-src/indoor-kintetsu.json)の駅名ごとの `url` を参照。構内図がある70駅のうち、近鉄名古屋・桑名・近鉄四日市は [kintetsu-exits.js](../js/kintetsu-exits.js)、残る67駅は [plan-kintetsu.js](../js/plan-kintetsu.js)に収録。共同使用駅の他社側はJR東海の [津](https://railway.jr-central.co.jp/station-guide/tokai/tsu/map.html)、[松阪](https://railway.jr-central.co.jp/station-guide/tokai/matsusaka/map.html)、[伊勢市](https://railway.jr-central.co.jp/station-guide/tokai/iseshi/map.html) も参照した。

- 画面は線路に沿う向きで統一した。向きはホーム端の駅名表示を目印にする。図の上が北とは限らない。
- 起点は到着ホーム上の目安。車両の停止位置、扉の位置や構内の距離は表さない。経路以外の設備や他社のホーム、窓口や店舗は省略している。
- 同じ番線を両側のホームで挟む駅等では、一方を断定せず、あり得る出発点を枝分かれで示す。階段とエレベーターは別にたどり、設備がつながらない出口のエレベーター経路は生成しない。段差のない移動を保証するものではない。
- 不明な駅、出口、方向の場合は調査できた階の順路へ戻す。ホームごとに独立した出入口を、構内で行き来できるようには結ばない。
- [自動検査](../test/plan-kintetsu.test.js)で、収録した各線の両方向と出入口ごとに、階移動の接点、通路の範囲、経路の折り返し、文字や設備の重なりなどを確認する。

## 公式の構内図がない駅

[駅の資料](../data-src/indoor-kintetsu.json)の `source` に挙げた各駅の駅構造・のりばの記述と [出入口の調査結果](../data/rail-exits.json) を照合した。ホームのどちらの端へ進むか、線路を渡るか、駅舎がどちら側かを図にした。改札の位置は目安。未確認の曲がり角や階段の先を案内しない。

- 高田本山、桃園、伊勢中原、斎宮、中川原、高角ではホームと駅舎の側、構内踏切との位置関係を反映。斎宮では南側の駅舎へ向かう経路を収録。宮町では東西の出入口を区別した。
- 東松阪、漕代、小俣、船津、松尾、志摩横山では到着側の出入口を案内する。志摩横山は上下ホームで出口のある端が逆になる。
- 沓掛、志摩神明、中菰野は島式ホームからの移動、湯の山温泉は線路終端の通路を反映。
- 朝熊は2番ホームから鳥羽寄りの階段へ向かい、階段を下りて屋外へ出る経路を収録。1番ホームへの流用はしない。
- 駅の外形と通路方向の確認に[地理院地図の空中写真](https://maps.gsi.go.jp/)と © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) の地物を参照。主な照合箇所は [桃園](https://www.openstreetmap.org/way/184430825)、[朝熊](https://www.openstreetmap.org/way/1343064482)、[宮町](https://www.openstreetmap.org/way/558642047)、[志摩横山](https://www.openstreetmap.org/way/424756715)、[沓掛](https://www.openstreetmap.org/way/432102998)。

# 地下鉄の平面図と確認範囲

[名古屋市交通局の地下鉄各駅案内](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000462.htm)の「ホーム」「ホームから改札口へ」「改札口から出入り口へ」と、[地下鉄駅別構内図（名古屋市交通局、CC BY 4.0）](https://data.bodik.jp/dataset/231002_7107070000_subway-stationlayout)を読み取り、矢印・通路・設備の図に再構成した。元の文書番号は[駅ごとの資料一覧](../data-src/indoor-subway.json)の refs にある。例えば平安通のホームから改札は [1161](https://www.kotsu.city.nagoya.jp/rp/reader/trp0001161.htm)、栄の改札から出口は [713](https://www.kotsu.city.nagoya.jp/rp/reader/trp0000713.htm)。

- 乗車位置は進行方向、通路はその階の分岐を基準にした。列車の左右が特定できないときは、車両列の上でドアに近い設備だけを示す。
- 改札へ直通するエスカレーターと、途中の階を通る階段は別に扱う。平安通では上飯田線の南改札と北改札、栄では到着ホームが異なる南改札の経路を区別した。
- 名城公園は[市の地下横断歩道案内図 18ページ](https://www.city.nagoya.jp/_res/projects/default_project/_page_/001/032/275/0630_siryo.pdf#page=18)で公園側の4番出口と3番出口の位置を確認した。4番は23時まで。
- 地上へのエレベーターが確認できない出口では、一般通路であることを伝える。駅設備の運転状況や構内工事はリアルタイムには取得しない。

[全駅の描画検査](./indoor-coverage.md)と[自動テスト](../test/indoor-audit.test.js)を参照。

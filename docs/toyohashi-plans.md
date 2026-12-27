# 豊橋駅の在来線改札から東口・西口へ

[JR東海の構内図](https://railway.jr-central.co.jp/station-guide/shinkansen/toyohashi/map.html) の東口を上とする配置で、ホームと東西自由通路の接続を平面に整理しています。飯田線の1番・2番・一部の4番、名鉄の3番を対象とし、2番と3番は同じ島に描きます。到着番線が不明な飯田線では候補を併記します。東海道線と新幹線の案内は他の専用図が担当します。

[JR東海のバリアフリー情報](https://railway.jr-central.co.jp/station-guide/shinkansen/toyohashi/barrier-free.html) に沿ってホームからのEVを選択できます。図は改札と出口の接続を示すもので、各設備の正確な位置や利用時の運転状況を示すものではありません。

[自由通路の管理者による施設案内](https://www.rbs-tokai.co.jp/jiyutsuro/) を参照し、東口の到着点は2階歩行者デッキ、西口は地上階にしています。西口のEVは[駅西口の設備情報](https://wc.jp47.net/d69570.html)も参照しました。改札を出た向きから東口へは右、西口へは左です。西口へ向かう場合は新幹線改札の前を通過します。

`node --test test/toyohashi-plans.test.js test/indoor-audit.test.js` で路線・番線と改札、階の遷移、乗り換え対象外の判定を確認します。

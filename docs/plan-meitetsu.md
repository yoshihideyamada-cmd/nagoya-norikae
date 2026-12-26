# 名鉄の駅別平面図

[plan-meitetsu.js](../js/plan-meitetsu.js) は駅ごとに確認したホームと改札・上下設備の位置関係を、スマートフォン用に縮尺を変えて描く。矢印は設備へ向かう向きを表す。実際に降りるドアの位置、通路幅、壁の位置、曲がる距離は表さない。北を上に固定せず、隣駅・進行先の名称や番線で向きを示す。

## 調査資料と表示範囲

全276駅の参照先は [駅ごとの調査記録](../data-src/indoor-meitetsu.json) に収録した。名鉄の各駅情報は `official` または `url`、日本語版Wikipediaの駅構造・配線・のりば記事の参照版は `source` または `url`。駅構内図や写真そのものは掲載していない。

- 地上100駅は、駅ごとの配線、ホームの端のずれ、改札や踏切の位置、橋の有無を調べた。線路・ホーム・駅出入口と周囲の道路の位置関係の照合には [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) のデータを使用した（[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)）。駅前の道路や広場の代表点を改札位置とはみなさない。階段や改札の位置はホーム長に対するおおよその位置で、同じホームの両端から中央に向かう場合は矢印を2本描く。
- [名鉄各駅情報](https://www.meitetsu.co.jp/train/station_info/index.html)に構内図があった19駅のうち16駅で新たに図を作成した。東岡崎、新安城、知立、神宮前、名鉄一宮、名鉄岐阜、西尾、豊田市、中部国際空港、知多半田、津島、上小田井、西春、犬山、新鵜沼、栄町。金山、名鉄名古屋、太田川は既存の専用図を使う。上小田井は鶴舞線との共用部分を再利用した。
- [犬山](https://www.meitetsu.co.jp/train/station_info/line15/station/3138.html)は南改札口から[左が西口](https://coinlocker-shiori.com/inuyama-station/)。[神宮前](https://www.meitetsu.co.jp/pr/emotion/area/14_atsuta/)と[知多半田](https://www.city.handa.lg.jp/_res/projects/default_project/_page_/001/008/014/chitahandarotarystudentws.pdf#page=4)の駅前の施設、[西尾駅西側のバス乗り場](https://www.zen-nishi-a.jp/nishio-line/station-file/10.htm)も確認した。西尾ではエレベーター利用時にホーム上の専用改札へ案内する。
- [知立](https://www.meitetsu.co.jp/train/station_info/line05/station/1138.html)は[高架化工事](https://www.pref.aichi.jp/press-release/2026chiryukoukakirikae.html)を考慮し、到着番線が読み取れる場合のみ。7番は北、2〜5番は南の改札までを表示する。[栄町](https://www.meitetsu.co.jp/train/station_info/line16/station/3701.html)は改札外の地下通路まで。構内図で先の経路を確認できない場合、通路の続きや駅前から目的地への道順を推定して描かない。
- 高架4駅は駅構造と現地での観察記録を照合した。[妙興寺](https://ameblo.jp/s-limited-express/entry-12656870053.html)の両端の改札と両ホームへの階段、[東枇杷島](https://ameblo.jp/s-limited-express/entry-12608483612.html)の線路下の通路、[西一宮](https://ameblo.jp/s-limited-express/entry-12660315271.html)の折り返す階段、[小牧原](https://ameblo.jp/s-limited-express/entry-12619655588.html)の階段とEVの位置を反映した。

## 確認

`node --test test/plan-meitetsu.test.js` で進入方向、番線、出口、EV希望の組合せを調べる。120駅で条件に合う図が生成されること、各階の導線が通路内であること、階の引き継ぎ、文字・記号の重なりを検査する。すべての駅・方向・出口・設備に専用図があるわけではない。臨時の番線変更や駅工事を自動追跡していない。現地の標識、駅係員の案内を優先する。

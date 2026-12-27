# 東海道新幹線の降車後の案内

[駅別の階移動](../data-src/indoor-jr.json)とJR東海の構内図を照合し、ホームの設備と改札の位置関係を[専用図](../js/jr-express-plans.js)に記録した。表示幅に合わせて距離や角度は調整した。黒い矢印は設備の位置、青い線は通路上の進行方向。下車ドアは仮定しない。

- [名古屋駅](https://railway.jr-central.co.jp/station-guide/shinkansen/nagoya/map.html)は14〜17番から新幹線北口を出る。桜通口は左、太閤通口は右。北乗換口は在来線に乗り継ぐ人が通る。[三重県のバリアフリーアクセス資料](https://www.pref.mie.lg.jp/common/content/001132241.pdf#page=3)でEVの目安と中央コンコースの向きも確認した。
- [豊橋駅](https://railway.jr-central.co.jp/station-guide/shinkansen/toyohashi/map.html)は11〜13番から2階へ上がる。新幹線改札口から自由通路を東西に分けた。
- [三島駅](https://railway.jr-central.co.jp/station-guide/shinkansen/mishima/map.html)は北口へ直接出られる。南口へは乗換口を通り地下道へ。南口のEV優先は通路への接続を確認できず対象外。
- [掛川駅](https://railway.jr-central.co.jp/station-guide/shinkansen/kakegawa/map.html)は南口へ直接出られる。[掛川観光協会の駅案内](https://www.kakegawa-kankou.com/staffblog/21929/)と照合し、北口へは乗換口から在来線側の地下通路を経由する。

- [熱海駅](https://railway.jr-central.co.jp/station-guide/shinkansen/atami/map.html)は6・7番ホームから新幹線改札口を通り、連絡通路を経て駅前へ。途中の在来線の番線を目印にした。
- [三河安城駅](https://railway.jr-central.co.jp/station-guide/shinkansen/mikawa-anjo/map.html)は1・2番ホームから新幹線改札口を出て北口まで。自由通路以遠の在来線側出入口までの案内線は未収録。

地下街への直結や別列車への乗換にはこの図を使わない。現地の工事や設備の運休は未確認。

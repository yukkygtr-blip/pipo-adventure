# PIPO ADVENTURE — ちいさなロボットの大冒険

まるくてかわいいオリジナルロボット「PIPO（ピポ）」が主人公の、ブラウザで遊べる3Dアクションゲームです。
Three.js（WebGL）製。Poly Haven / ambientCG のフォトリアルなCC0素材（HDRI・PBRテクスチャ・3Dスキャンモデル）で描画しています。

**▶ ブラウザで遊ぶ：** https://yukkygtr-blip.github.io/pipo-adventure/

## ステージ（各 約5分）
| # | ステージ | 見どころ |
|---|---|---|
| 1 | ひだまり草原 | 動く床、トゲトゲ敵、ホバージャンプ、くずれる床、回転レーザー、転がる岩 |
| 2 | あさやけ峡谷 | 岩橋を転がる大岩、柱渡り、上下する床、点滅床、バネで崖のぼり |
| 3 | ゆきやまの頂 | すべる氷、雪玉の雪崩、点滅床、柱のぼり、山頂の決戦エリア |

各ステージに隠された **パワーチップ ×3** と、たくさんの **ギア** を集めよう。

## 操作
| 操作 | キーボード / マウス | ゲームパッド |
|---|---|---|
| 移動 | WASD / 矢印 | 左スティック |
| ジャンプ / ホバー | Space（空中でもう一度押して長押しでホバー） | A |
| スピンパンチ | J / Shift / クリック | X |
| カメラ | マウスドラッグ / Q・E | 右スティック |
| ポーズ | Esc | Start |

敵は踏むかパンチで倒せます（トゲトゲはパンチのみ）。木箱はパンチで壊せます。

## 起動
```
npm install
npm run dev      # http://localhost:5178
npm run build    # dist/ に出力
```
GitHub Pages で公開する場合は、リポジトリを公開設定にして Settings > Pages で「GitHub Actions」を選び、Actions タブから「Deploy to GitHub Pages」を実行してください。

## 素材・クレジット
- HDRI・テクスチャ・3Dモデル：Poly Haven（CC0）/ ambientCG（CC0）— **Powered by Poly Haven**。一覧は [`public/assets/CREDITS_ALL.txt`](public/assets/CREDITS_ALL.txt)
- 主人公・敵・ギア・ゴール等のモデル：本プロジェクトでプロシージャル生成（オリジナル）
- BGM：Stable Audio（ローカル生成）、効果音：Web Audio で合成

# model_check（試合・キャリアの数理モデルの試作エンジン）

- 由来: 企画ワークフロー wf_556a2aa7-131 の数理モデル検証（エージェント balance:model-check、P0-5、2026-11-07）が、GDD v1.0 の式をスクラッチに実装したもの。コードだけをリポジトリに写した（実行ログは含まない）。報告は `docs/test_reports/model_check_v1.md`。
- 位置づけ: 本番のコード（`src/`）ではない。G0 の BAL 観点の攻撃（`tools/workflows/g0.js` の `modelCheckDir` の既定）と、P1-A のバランス調整の出発点として残す（メイン PM、D-052 の段取り）。
- 実行: Node 22。`node run_all.js`（試合の統計）、`node run_career.js`（キャリア）など。出力は `results/`。
- 変更の約束: 既定値で元の結果が変わらないように足す（企画オーナーの試作 ld_tune を足すときも同じ。足した後に既定の設定で `results/` が変わらないことを確かめる）。

## 企画オーナーの試作（ld_tune）から足したもの（2026-11-08、lead-designer）
I-031（スタイル相性の水準依存）・I-030（世界王座）・D-047（選択肢の効き目）を GDD v1.2 で直すために試したもの。**どれも既定値では元の結果と同じ**（fix1 の試合指標・spec と fix2 のキャリア結果が変わらないことを確かめた）。
- `engine.js` の設定値（`P` に足す。無ければ元のまま）:
  - `stCostRef`: `stCostRel:true` のときの ST 消費の基準（既定 200。v1.2 は 208＝全能力55で中立）
  - `pcTecX`: カウンター成功率から攻撃側の TEC を引く重み（−pcTecX·(TEC_X−50)。既定は `pcTecRel` に従う）
  - `kPow`・`kClean`: 一発狙いの POWER の重み・クリーン率（既定 1.7・1.4）。`pSt`: プレッシャーの ST 消費（既定 1）。`inSt`: IN の ST 消費（既定 1.05）。`bBody`: ボディ攻めの相手のボディ係数（既定 2）
  - `choiceSet:'v11'`: GDD v1.1 §4.3 の選択肢（得と代償。`cost:true` は「効果は半分」でも半分にしない、採点に効く `scoreAdj`）と §4.5 の自動選択（おまかせ、作戦に沿う）。`P.v11` で係数を上書きできる（`clinchScore`・`hbPow`・`hbOppV`・`guardHit` など）
  - `simulateFight` の cfg: `forceFirst`（最初の選択だけ強制）、`reseedAfterFirst`（最初の選択の後で乱数の種を差し替える。続きを共通乱数で回すため）
- `career.js`: bot `casual`（作戦はおまかせ、練習はコーチ推奨＝良い戦略 bot と同じ、オファーは互角、スカウティングなし）
- スクリプト:
  - `style_lv.js`（元からある）: `node style_lv.js '<params の JSON の配列>' <N> <v>` スタイルの釣り合いを能力の水準 v で
  - `style_tactic.mjs`: `node style_tactic.mjs <params> <N> <v>` スタイル×作戦の25組（相手おまかせ）
  - `style_delta.mjs`: スタイル×能力差
  - `career_style.mjs`: `node career_style.mjs <params> <phase> <bot> <N> <restAt>` キャリアのスタイル別の集計（被ダメ・ΔCD・KO負け）
  - `choice_v11.mjs`: `node choice_v11.mjs <params> <R> <N> [B27の場面数] [続きの本数]` B-25（種類ごとの最良−最悪）・B-26（おまかせの分布）・B-27（最良の割合）。環境変数 `OVR`（JSON）で係数を上書きして試せる
- `fixes.js` のパラメータの組: ld1〜ld15（ld16〜ld19 は下の「G0 の修正ラウンド」の節）。**GDD v1.2 の試合の係数は ld9**（キャリアは ld10＝ld9＋fix2 のキャリア側）、**v1.1 の選択肢を入れたものが ld11、GDD v1.2 の選択肢（D-055: ピンチの発火 −30・効果は次のRの終わりまで、勝負どころの支配の解消）の最終の初期値が ld15**（ld12〜ld14 は途中の候補。ld12・ld13 は採点に直接足す効果で B-07 が悪化、ld14 は勝負どころのガードが B-27 で 67%）。engine.js に `pinchThr`・`pinchRearm`（ピンチの発火）と `P.v11.pinchV2`（ピンチの効果を次のRの終わりまで）を足した（既定では元のまま）。ld3・ld5・ld7 は途中の候補（ld3 は v=50 で KO 率と最低 ST 比が外れ、ld5 は v=55 で SLG が外れた）。
- 結果の要点は GDD v1.2 §2.3 の注・§4.3 の注・§13 の冒頭の注と、`docs/pm/lead_designer_drafts.md` §6.6。

## G0 の修正ラウンド（2026-11-09、lead-designer）
- `career.js`・`run_career.js`: `P.timeV12` で時間モデルを GDD v1.2 の値に（選択の停止 5.6／5.4 秒、ダウン 2.5／1.6／1.25 秒、判定の発表 2.4 秒、×2 とミニゲームの見積り。BAL-09）。**ld16** がその組。
- `engine.js`: `P.v11.p2ClinchThisRound`（クリンチをそのRだけ）、`p2ClinchOppAtk`、`P.v11.autoV2`（ピンチの自動選択: 採点で勝っていればクリンチ、それ以外は打ち返す）。どれも既定では元のまま。
- `choice_v11.mjs`: B-25 を「提示された3つの組」ごとの対の比較で出す行（BAL-11）、`KINDS` で B-27 の種類を絞る。
- `b07.mjs`: B-07 を選択ありのセットで速く測る（`NOCHOICE=1` で選択なし）。
- `run_all.js`: `P.noChoiceTactic` で B-10・B-11 を選択なしで測る（**ld18n**）。
- ピンチと採点の G0 後の組は ld18（ld17 は採点の係数を変えた後で勝負どころのガードが 61.7% になった途中の候補）。
- `engine.js`: `P.v11.clutchV2`（勝負どころの組を「スパート・ガード・一発に懸けろ」に固定し、温存を出さない。一発は残りRの間。おまかせは採点で勝っていればガード、負けていれば一発、互角ならスパート）。既定では元のまま。
- **GDD v1.2（G0 後）の最終の初期値は ld19**（＝ld18＋`clutchV2`。ピンチ・採点・B-07 は ld18 と同じ値）。再現のコマンドの例: `node choice_v11.mjs ld19 10 12000`（B-25、6R も同じ）、`KINDS=clutch node choice_v11.mjs ld19 10 7500 1000 200`（B-27。場面は前の N 試合から取るので、N は勝負どころの場面が1,000を超える数に）、`node b07.mjs ld19 10000 6,8,10,12`（B-07、選択あり、各R 10,000試合。§13 の本番の定義は各R 20,000）。結果は GDD §4.3 の注・§13。

## P1-A のキャリアの規則のスイッチ（2026-12-04、lead-designer）
- `career.js`・`npc.js` に、GDD v1.2 のキャリアの規則を入れるスイッチを足した。**既定はどれも切ったまま**で、前と同じ出力になる。キャリアのハーネス（T2d）の G1 の計測は、全部オンで回す（T2_spec AC-T2d-10）。
  - `P.c12tune`: 調整試合の勝ちを、昇格・称号の勝数にも、エリート級の相手の基準 OVR の伸びにも数えない（GDD §7.1。BAL-04 と v1.2.2 の明確化）
  - `P.c12tend`: NPC の作戦の傾向を、NPC ごとにスタイル別の重みで抽選する。使う割合は 65／25／10（§7.4）
  - `P.c12pred`: 予想勝率を σ(R)=3.75+10/R、スタイルの係数 2.5、自分は当日の実効値（想定の疲労・前回の計量・ケガ・CD の TGH_eff）で出す（§5.2）。`predictedSelf` を export した（本番の関数との突き合わせ用。AC-T2d-09 ④）
- 既定の出力が変わったのは 1 か所だけ: ×2・初見の時間（`timeX2New`）で、75 秒を当てる試合を「最初の 4 試合」から「最初の 5 試合」に直した（GDD §1.3・§12.1）。`run_career.js` の `timeX2NewMin` が変わる（ld16 の good・F>40 で 29.45 → 29.95 分）
- オートの時間の欄 `timeAuto`・`timeX2Auto`（選択の停止 0 秒。REQ-07 の見積り用）を `simulateCareer` の戻り値に足した。`run_career.js` の出力には出さない
- `career_c12.mjs`: スイッチを 1 段ずつ足した効きを測る（`run`・`report`・`calib`）。結果と読みは `docs/test_reports/career_c12_2026-12-04.md`。出力は引数のフォルダに書き、`results/` には書かない

## P1-A の試合の選択肢の段階 2（2026-12-04〜05、lead-designer）
- `engine.js` に試しのスイッチを足した（**既定ではどれも使わない**）。組は `fixes.js` の ld21・ld21s・ld21g。
  - `v11.chanceV2`・`v11.chanceRounds`: チャンスの効果の長さを tick ではなくラウンドで数える（今のラウンドから chanceRounds ラウンド先の終わりまで）。
  - `v11.chanceV2OkOnly`: そのうち成功の効果（と「効果は半分」）だけをラウンドで数え、失敗の反動は tick のまま（ピンチの D-055 と同じ形）。
  - `v11.autoChance: 'jabN'`: 作戦おまかせのチャンスのおまかせを、3 つ目の枠（ジャブでポイント、無ければ誘ってカウンター）に。
- `qs09.mjs`: 環境変数 `QS_TAC` で A の作戦を変えられる（既定 N）。
- `b11_v12.mjs`: B-11 を GDD v1.2 の定義（§7.4 の重みの作戦傾向・使う割合 65／25／10、Lv0＝よくある作戦に勝つ bot、BF は無作為）で測る。`run_all.js` の b11 は旧定義のまま。`npc.js` の `TEND_W12` を export した。

## P1-A の組 ld20〜ld24 と B-27b の枝（2026-12-05、lead-designer。2026-12-06 に書き足した）
- **GDD v1.2.5 の表の値は ld24（暫定）**。上の「最終の初期値は ld19」は G0 の後（v1.2）の話で、P1-A では次のように進んだ。本物のエンジン（T2）の既定の値は GDD が正で、B1 で本物の sim の値で見直す（PI-032）。
  - ld20 ＝ ld19 ＋ おまかせのピンチ `autoPinch: 'loseHalf'`（D-068）＋ 打ち返せの相手の v ×1.8。GDD v1.2.4。選択なしの組は ld20n は無く、ld18n を使った
  - ld21・ld21s・ld21g・ld22 は段階 2 の途中の候補（チャンスの効果の長さ、勝負どころの値）。ld22 ＝ ld21s ＋ `autoChance: 'jabNB'` ＋ 一発 ×2.4・ガードの被弾 ×0.9
  - ld23 ＝ ld22 ＋ スパートの ST 消費 ×1.5・相性指数 `mR` 1.2・一発 ×2.2・ガードの被弾 ×0.8・打ち返せの相手の v ×1.7・クリンチの被弾 ×0.45（選択なしは ld23n）
  - ld24 ＝ ld23 ＋ スパートの ST 消費 ×1.25（ld23 のスパートが B-27b で罠だったため。選択なしは ld24n）。D-070 の QA の本番の組（53a3f50）
- `engine.js` の `v11.autoChance: 'jabNB'`: `'jabN'` に加えて、作戦 B のときもチャンスのおまかせを 3 つ目の枠に（D-070 ②）。
- `engine.js` の `cfg.noneFirst`（455120a）: B-27b の基準「その場面で選択なし」。試合の最初の選択の場面は数に入れる（`nChoices`・`lastChoiceTick` を進める）が、効果は何も掛けない。既定では通らない。リードQA の `docs/qa/tools/repro_choice.mjs --b27b` が使う。
- `career_c12.mjs calib` の環境変数: `CALIB_TAC=1`（作戦を読んだ試合とおまかせの試合に分けて出す）、`CALIB_NOREAD=1`（良い戦略 bot に作戦を読ませない）。段階 5 の予想勝率の較正の下調べに使った（dev_log 2026-12-05 02:17・10:02）。
- `results/p1a_b27b_2026-12-05/`: 企画オーナーの B-27b の試算の出力（ld23 のスパート、ST 消費の掃引、ld20 の全種類、ボディの値の手）。合否の正ではない。中身と回し方はそのフォルダの README。

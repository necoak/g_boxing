# P1-A のタスク分割（テックリード）

- 版: **v0.9（案）**／作成: 2026-12-04 06:45／作成者: テックリード（`tech-lead`）
- 状態: **sub-pm・lead-qa の返事待ち**。§7 は sub-pm 経由でメイン PM の判断が要る（pm_inbox 行き）。分割はテックリードの権限（05 §5.1）で決め、03 §12 に反映した（変更点は §4）。sub-pm・lead-qa の返事で直したら v1.0 にする。
- 根拠: 07 §2 P1-A（範囲・区切り点）、03 §12（T1〜T8・凍結点 F1〜F5）、05 §5.1（技術タスクの分割と順序はテックリード）、ADR-0012（テストの担当タスク）、`docs/qa/dor_backlog.md` §1（P1-A の DoR に入れる行）、D-060・D-062・D-063・D-064。
- 各タスクのタスク仕様（DoR の 8 項目。qa/README §6.1）は `docs/tech/tasks/<タスク>_spec.md` に書く。最初は **T1（T1a・T1b・T1c）**: `docs/tech/tasks/T1_spec.md`。

## 1. 方針
- P1-A の範囲は 07 §2 のとおり（基盤・試合エンジン・選択肢とオート・タイムライン・sim CLI・バランス指標。画面・肖像・育成・キャリアは作らない）。試合の確認は `sim one --svg` の SVG。
- 03 §12 の T1・T2 は大きいので、**完了を機械で判定できる単位に割る**。名前は 03 の T3a・T3b の型に合わせて英小文字の添字にする（T1a・T1b・T1c、T2a〜T2d）。
- **エンジンを待たせない**: T2 が要るのは「道具一式（T1a）」と「乱数・ハッシュ・数学の関数と F1 の型（T1b）」だけ。ブラウザの基盤・自己診断・https・スパイク（T1c）は T2 と並行してよい。
- 07 §4 の区切り点「開発基盤の完成後（試合エンジンの前）」は、**T1a・T1b・T1c の完了**とする（T1c のうちユーザーの実機の分〔DR-0〕は待たない）。T2a を T1c と並行で始めた場合は、区切り点は「T1 の完了＋T2a の F2 スタブの凍結」まで進めてから区切る。
- 各タスクは DoR（qa/README §6.1）をリードQA が判定してから着手し、DoD（§6.2）と、テックリードのユニットテストの充足判定（guidelines §7.5）・コードレビュー（§9）で閉じる。記録は `docs/tech/reviews/code_<タスク>_<日付>.md`。コミットはサブPM（D-064。テックリードのレビューの OK と作った本人の区切りの連絡の後）。

## 2. タスク一覧
| タスク | 範囲（主なファイル） | 完了条件の要点（詳細はタスク仕様） | 依存 | 凍結点 |
|---|---|---|---|---|
| **T1a 開発の道具** | `package.json`・`package-lock.json`・`tsconfig.{core,web,node}.json`・`.editorconfig`・`.gitignore`、`tools/build.mjs`（esbuild の IIFE→インライン化→CSP のハッシュ→metafile→サイズ予算・`--check-dist`・`--dev`）・`check.mjs`（`lint`）・`coverage.mjs`・`gate.mjs`・`budget.mjs`・`icon.mjs`・`serve.mjs`（http）、`playwright.config.mjs`・E2E の共通フィクスチャ・スモークの spec、`src/index.html`・`main.js`・`app/boot.js`（最小の骨格。§4 ①）・`styles/main.css`・`base.css`、`config/version.js` | `npm run build` で `dist/index.html` 1 枚／`npm run lint`・`npm test`・`npm run check` が動いて緑（sim の段は T2d まで省略と表示）／E2E スモークが iphone13-webkit 390×664・pixel7-chromium・desktop-chromium・file-chromium で緑 | なし | — |
| **T1b 決定性の土台** | `core/types.js`（F1 分＝03 §2.1〜§2.3）、`core/errors.js`（GameError と派生。F1 に含める）、`core/rng.js`・`hash.js`（`checksum32` を含む）・`seeds.js`・`math.js`（`detExp`・`detLog` ほか）・`text.js`、`config/` の雛形（ファイル分け）、`test/fixtures/golden_rng.json`・`tools/golden.mjs`、`test/helpers/builders.js` の骨格、ユニット（rng・hash・math・seeds・text） | ゴールデン値の固定／カバレッジ 100・95・100（guidelines §7.1）／U1・U3・U4・U8 の対応表 | T1a | **F1**（T1b の完了時） |
| **T1c ブラウザの基盤と実機の準備** | `platform/env.js`（`__GAME_ENV__`）・`viewport.js`・`kv.js`・`lifecycle.js`・`images/`（プローブ）、`app/debug.js`（`__game` v1 の骨格）・`errors.js`・`log.js`、自己診断 `?selftest=1` の骨格、`tools/dev.mjs`（ライブリロード）・`serve.mjs --https`・`devcert.ps1`、スパイクの画面と `docs/test_reports/spike_P1-A.md`（PC で確かめられる分）、実機の手順書 | E2E スモークに `__game`（version・ready・scene・errors）と CSP 違反 0 を足して緑／自己診断が PC で全項目を表示／`serve --https` で PC の Chrome から開ける／手順書と DR-0 の依頼の材料がそろう | T1a（T1b の関数は最後に結線） | — |
| **T2a 試合エンジン（選択肢なし）** | **着手直後に F2 のスタブ**（`core/fight/api.js` のシグネチャ・型・`test/fixtures/match_*.json`）→ `core/fight/{state,tick,actions,combat,stamina,flow,down,scoring,rounds,markers,recorder}.js`、`config/fight.js`、`data/styles.js`・`tactics.js`・`traits.js`、`simulateFight`（`choices:'off'`）・`hashMatch`、`debug.hashFights` の本実装と E2E-18 の spec | P1-U1（選択なし）・P1-U2（full）・P1-U4・ラウンド間の回復・1 tick で引く乱数の回数／試合のゴールデン値／E2E-18 が Chromium・WebKit で緑 | F1 | **F2**（スタブの時点） |
| **T2b 選択肢とオート** | `core/fight/{choices,modifiers,eligible}.js`、`data/choices.js`（`EFFECT_KEYS`）、`applyChoice`・`autoChoice`・`replay`（`ReplayMismatchError`）、`choiceMode:'auto'` | P1-U5・P1-U7（`fight.auto.test`、QU-09。SPEC-01・05 の性質テスト）・P1-U1（ランダムな選択ログ、full） | T2a の F2 | — |
| **T2c 予報・答え合わせ・タイムライン** | `core/fight/forecast.js`・`review.js`（`diffWithinNoise`）、`match/timeline.js`・`config/timing.js`（持ち主。ADR-0012 追補）、`core/career/timeModel.js`（式だけ。キャリアを回す部分は §7） | P1-U3・`timeline.test`（P1-T1 の計算部分・P1-U7 の時間）・`review.test` | T2a の F2（`timeline` はイベントの形だけに依存） | — |
| **T2d sim CLI と指標** | `tools/sim.mjs`・`tools/sim/{sets,metrics,targets,report,worker}.js`、コマンド fights・diff・styles・tactics・info・calib・stamina・choices・dominance・auto・duration・seeds・smoke・bench・one（`--svg`）。`time`（時間モデル）と `careers` は §7 の判断に従う（案A なら試作のキャリア層とつないだ暫定版を T2d で作る。03 v1.2 の T2 の範囲には `time` が入っていた）、T-10（95% 区間・前回比）、`gate.mjs` の sim の段を有効にする。**予想勝率とスカウティングの幅の純粋関数**（B-11・B-12 に要る。03 では `core/career/offers.js`）を前倒しで作る | B-01〜B-14・B-09b・B-25〜B-27・QS-08・QS-09 が出力される／`sim smoke` 30 秒以内／bench の基準値／`one --svg` | T2a（choices・dominance・auto は T2b、duration は T2c） | — |
| **T3a 型の前倒し** | `core/types.js` の F3 分（Command・CoreEvent・SaveData・HallData・Settings・Playtime・ID の規約。**BackupMeta は外す**。§4 ⑥）、`core/save/schema.js`・`migrate.js`（schema 1）・`safeJson.js`・`exportFormat.js` の骨格 | F3 の凍結／save・export のユニットの骨格（validate・safeJson・checksum32・ID の規約）が緑 | F1 | **F3**（P1-A の末） |
| **B1 バランス調整** | `config/fight.js` の係数だけ（式・型は変えない）。担当はバランス担当＋企画オーナー、レビューはテックリード、合否の値はリードQA の再現（D-062） | D-062 の「達成が危ない目標」5 つ、BAL-07 の B-09b、ld18 の測り直し、B-01 のつまみの決定（規則を変えるなら提案欄）、SPEC-09（QS-08） | T2a〜T2d | — |
| G1 の準備 | `sim accept`（試合の指標）、E2E-18、`sim one --svg` の見本（企画受け入れの軽量版）、QS-08 を G1 の前に回す | 06 §15.1 P1-A の「終わり」 | B1 | — |

- 規模の目安（エージェントの作業量。初回の見積りで、T1a の実績で直す）: T1a 大、T1b 中、T1c 中〜大、T2a 大、T2b 中、T2c 中、T2d 大、T3a 中、B1 は回数しだい。
- worktree の分離（07 §2 P1-A）: T1b と T1c、T2b・T2c・T2d は互いのファイルが重ならないので並行してよい。`core/types.js` は F1 以降テックリードだけが編集する（03 §12.1）。T2b・T2c が型の追加を要るときは、テックリードに依頼する。

## 3. 順序と並行
```
T1a ──┬─ T1b ─(F1)─┬─ T2a ─(F2 スタブ)─┬─ T2b ─┐
      │            │                     ├─ T2c ─┼─ T2d（全コマンド）─ B1 ─ G1 の準備 ─ 企画受け入れ（軽量）─ G1
      │            │                     └─ T2d（fights・diff・styles・smoke・one から）
      │            └─ T3a ─(F3)──────────────────────────────────────────────┘（P1-A の末までに）
      └─ T1c（T2a と並行してよい。DR-0 の実機の分はユーザー待ち）
  ※区切り点（07 §4）: T1a・T1b・T1c の完了
```

## 4. 03 §12 からの変更点（テックリードの判断。03 §12.1・§12.2 に反映）
1. **T1 の `app/boot.js` は最小の骨格にする**（`boot:start` の印 → env → viewport → kv のプローブ → ImageStore のプローブの開始 → `__game` → 最初の画面 → `app:ready`）。**meta を読まない・書かない。bootFail・playFail・セーフモードは入れない**。理由: G0 第 3 回の r3 DATA-01（bootFail の置き場と未来の版の readOnly の食い違い）が未解決のまま bootFail を実装すると、直す前の形が固まる。セーフモードと `?safe=1` は、r3 DATA-01 を直した後に、保存を実装するタスク（T4a か T4b）で作る。
2. `tools/replay.mjs` は `reduce` が要るので T3b（P1-C）へ。`tools/portraitSheet.mjs` は T6 のまま（T1 の一覧から外す）。
3. T2 を T2a〜T2d に分ける（§2）。`config/timing.js`・`match/timeline.js` の持ち主は **T2c**（ADR-0012 追補の「T2」を割ったもの）。`config/fight.js` は T2a（B1 は値だけ変える）。
4. **予想勝率とスカウティングの幅の純粋関数**（GDD §5.1・§5.2）を T2d で前倒しして作る（`sim info`〔B-11〕・`sim calib`〔B-12〕が要る。置き場所は 03 のとおり `core/career/offers.js` で、T3b はこれを使う側になる）。
5. **E2E-18（QE-04。G1 の条件）**: T1c が `debug.hashFights({seeds, R})` の口を作り（T1 の時点では乱数とハッシュのゴールデン値の計算を返す）、T2a が試合の計算に差し替えて spec を書く（ADR-0012 の「T2＋T1」を割ったもの）。
6. **F3 から BackupMeta を外す**（03 §12.1 では、後で凍結する BackupMeta を「F3m」と呼ぶ）。BackupMeta（`ringline.meta.v1`）の形は、r3 DATA-01（bootFail・playFail の置き場）と r3 DATA-03・09（記録の表・promptedReasons の増え方）を直したときに凍結する。P1-B までに meta を書くタスクは無い（T1 の boot は meta を触らない。§4 ①）。**推奨: r3 DATA-01 の設計の直しを P1-B の冒頭（T4a の DoR の前）に前倒しする**（T4a が壊れたセーブの復旧〔storageMode〕を実装するため）。D-062 は「P1-C の冒頭」としているので、前倒しはリードQA（dor_backlog §3）とサブPM に確かめる。
7. `dist/` は追跡しない（`.gitignore`）。§8 ①。03 §1.3 の「ゲート通過時にビルドしてコミット」は書き換えた。

## 5. ADR-0012 の表（テストの担当タスク）の T1・T2 の行の割り当て
| テスト | ADR-0012 のタスク | 割り当て |
|---|---|---|
| SC-01〜06（LINT-01〜06） | T1 | T1a（`tools/check.mjs`・`build.mjs --check-dist`） |
| E2E の共通フィクスチャ（guidelines §4.1 N3） | T1 | T1a（フィクスチャとスモーク）、T1c（`__game.errors()` の CSP 違反の検査を足す） |
| QS-08 | T2 | T2c（`match/timeline.js` の `buildTimeline`）＋T2d（`sim duration`・`sim accept` の出力） |
| QE-04（E2E-18） | T2＋T1 | T1c（`debug.hashFights` の口）＋T2a（試合の実装と spec） |
| QE-16（オフライン完走）の「起動だけの版」 | T1（※） | T1c（E2E で読み込んだ後に `setOffline(true)` で再読み込みせずに `__game.ready` まで。本体の流れは T8） |

## 6. DoR 登録表（`docs/qa/dor_backlog.md` §1）の振り分けの案
| 行 | 振り分け |
|---|---|
| DATA-12（lint の禁止リストの追加・名前の入力欄の属性） | **T1a**（`check.mjs` に規則を入れる。入力欄そのものは T8a） |
| SPEC-01・SPEC-05 の P1 分 | **T2b**（`fight.auto.test` の性質テスト・`scoreState`） |
| SPEC-09（QS-08 の分布） | T2c・T2d（出力）＋B1（120 秒を超えたら演出の値で詰める。D-044） |
| BAL-02（チャンスの B-25）、ld18 の測り直し、B-01 のつまみ（PI-022） | **B1** |
| BAL-07 | B-09b（試合だけ）は **B1**（G1 の条件）。B-30 はキャリアが要る → §7 |
| BAL-06・BAL-04 の P1 分・BAL-09 の P1 分・REQ-07 | キャリアの sim が要る → **§7（判断待ち）** |
| REQ-08 | 試合ごとの選択の回数（R ごと）は **T2d** で標準対戦セットの報告として出す。「キャリアの全試合で」の部分は §7 |
| ORIG-05 | 範囲の文書化（ブロックリストの対象・出典・更新者）は企画オーナー（P1-A）。名前の生成と全数照合 QS-07 は T3b（P1-C。ADR-0012 決定 4） |
| ORIG-04 | テックリードの担当なし（06・01・04） |
| SPEC-03 の P1 分（§2 の表の行） | QU-09 の部分は **T2b**（今の GDD §4.3 の選択肢の組で） |

## 7. 判断が要るもの（sub-pm 経由で pm_inbox へ。テックリードは決めない）
**キャリアの指標を、P1-A（G1）でどう扱うか。**
- 食い違い: D-060 は BAL-06（B-28・B-17）と BAL-07（B-30 を含む）を「P1-A で本番のエンジンで測り直す（G1 の条件）」とした。dor_backlog §1 は BAL-04 の P1 分（B-28）・BAL-09 の P1 分（`sim time`。P1-T3 ①・P1-S3・B-18）・REQ-07・REQ-08 も P1-A に置く。**どれも、キャリアのルール（成長・加齢・キャンプ・疲労・ケガ・NPC・オファー・試合前・試合後・引退）と bot が要る**。03 §12.2 ではそれは T3b（P1-C）で、07 §2 も P1-A から育成・キャリアを外している。今の分割のままでは、P1-A の時点で本番のキャリアの sim が無く、これらを G1 で判定できない。
- 選択肢:

| 案 | 中身 | 良い点 | 悪い点 |
|---|---|---|---|
| **A（推奨）** | G1 は**試合の指標**で判定する（B-01〜B-14・B-09b・B-25〜B-27・QS-08・QS-09、D-062 の 5 つ）。キャリアの指標（B-17・B-28・B-30・P1-T3 ①・P1-S3・B-18・REQ-07・REQ-08 のキャリア分）は、P1-A では**試作のキャリア層（`tools/model_check/career.js`）に本番の試合エンジンをつないだ暫定の計測**（つなぎの小さなアダプタ。T2d の後に B1 で作る）で**報告**し、未達なら P1-A のうちに試合の係数で手を打つ材料にする。**合否は P1-C の G2**（本番のキャリアの sim。P1-S1 は GDD どおり G2 の判定） | 07 の範囲を変えない。試合の係数の影響を P1-A のうちに見られる（D-060 のねらい〔本番のエンジンで早く測る〕は保てる） | D-060 の「G1 の条件」を G2 に読み替える（メイン PM の判断）。試作のキャリア層は GDD v1.2 と細部が違いうるので、暫定の値は参考 |
| B | キャリアのルールの核（T3b のうち sim に要るもの: create・growth・camp・opponents・offers・prefight・postfight・retire・commands・bots・timeModel と `sim careers`・`time`）を **P1-A に前倒し**し、G1 でキャリアの指標も判定する | D-060 の文言どおり | P1-A が約 1.6〜2 倍になる。07 の範囲の変更（メイン PM）と区切り点の追加（「試合エンジンの完成後」）が要る。F3 の後に `reduce` を作るので、P1-B と並ぶ |
| C | キャリアの指標は P1-C まで測らない | 作業が最も少ない | 試合の係数を P1-A で決めた後に、キャリアで外れると G1 をやり直す。D-060 のねらいを失う |

- 推奨は **A**。理由: キャリアの指標は P1-S1（G2）の項目で、GDD でも Phase1 の合否は G2。試合の係数を変えるとキャリアの指標も動くので、P1-A で早めに見る価値はあるが、本番のキャリアのルールが無い段階での「合否」は確かな物差しにならない。
- 判断が要る人: メイン PM（D-060 の読み替え）。案 A なら、リードQA が dor_backlog §1 の該当行の時期の欄を「P1-A は報告、合否は G2」に直す。

## 8. テックリードが決めたこと（転記の依頼。decision_log の T 番号はサブPM が振る）
1. **`dist/` は git で追跡しない**（`.gitignore`）。理由: ビルドのたびに変わる生成物を追跡すると、セッションの終わりの「未コミット 0 件」（07 §3）とぶつかり、履歴も膨らむ。ビルドは決定的（依存は exact・`package-lock.json`、`buildTime` は最後のコミットの時刻）なので、どのコミットからでも同じ `dist/index.html` を作れる。**ゲートを通ったときは、そのコミットから作った `dist/index.html` の SHA-256 と大きさをゲートの記録に書く**。公開（R）のときに作って渡す。D-064 の「T1 で決める」への答え。ADR-0001 の追補。
2. **devDependencies の版**（2026-12-04 に npm で確認）: `esbuild` **0.28.2**、`typescript` **7.0.2**、`@playwright/test` **1.58.2**（手元のブラウザのキャッシュに合わせる）、`@types/node` **22.20.7**。TypeScript 7 は JSDoc の検査（`checkJs`・`strict`・`lib: ES2022` で ES2024 の API と DOM を弾く・`noImplicitReturns`）が 6.0.3 と同じ結果になることを、スクラッチで確かめた。T1a で JSDoc の書き方の差が出たら 6.0.3 に戻す（戻すのはテックリードの判断）。ADR-0008 の追補。
3. **名前の正規化と決定性**: `core/text.js` だけは `Intl.Segmenter` と `String.prototype.normalize` を使ってよい（guidelines §5.2 の禁止 API の例外。lint はこのファイルだけ許す）。名前の正規化は入力のとき（画面から dispatch する前）に 1 回だけ行い、`reduce` と試合の計算は正規化の結果をそのまま使う（正規化をやり直さない）。**保存データの検証（V3）は、名前の UTF-16 の長さ 64 以下と制御文字が無いことだけを見て、書記素の数は見ない**（書記素の数はブラウザの Unicode の版で変わりうるので、新しい端末で作ったセーブが古い端末で拒否されるのを防ぐ）。ADR-0009 の追補。
4. §4 の 03 §12 からの変更点（①〜⑦）。

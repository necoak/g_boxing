# P1-A のタスク分割（テックリード）

- 版: **v1.0**／作成: 2026-12-04 06:45・更新: 2026-12-04 17:31（§9）／作成者: テックリード（`tech-lead`）
- 状態: **確定（v1.0）**。sub-pm・lead-qa の返事（S-009・S-010・T-023〜T-028）と、リードQA の T1・T2 の DoR（task_T1・task_T2_2026-12-04）を反映した。§7 のハーネスは、リードQA が条件つきで G1 の物差しに使えると判定した。分割はテックリードの権限（05 §5.1）で決め、03 §12 に反映した（変更点は §4）。以後の変更は版を上げて変更履歴に書く。
- 根拠: 07 §2 P1-A（範囲・区切り点）、03 §12（T1〜T8・凍結点 F1〜F5）、05 §5.1（技術タスクの分割と順序はテックリード）、ADR-0012（テストの担当タスク）、`docs/qa/dor_backlog.md` §1（P1-A の DoR に入れる行）、D-060・D-062・D-063・D-064。
- 各タスクのタスク仕様（DoR の 8 項目。qa/README §6.1）は `docs/tech/tasks/<タスク>_spec.md` に書く。最初は **T1（T1a・T1b・T1c）**: `docs/tech/tasks/T1_spec.md`。

## 1. 方針
- P1-A の範囲は 07 §2 のとおり（基盤・試合エンジン・選択肢とオート・タイムライン・sim CLI・バランス指標。画面・肖像・育成・キャリアは作らない）。試合の確認は `sim one --svg` の SVG。
- 03 §12 の T1・T2 は大きいので、**完了を機械で判定できる単位に割る**。名前は 03 の T3a・T3b の型に合わせて英小文字の添字にする（T1a・T1b・T1c、T2a〜T2d）。
- **エンジンを待たせない**: T2 が要るのは「道具一式（T1a）」と「乱数・ハッシュ・数学の関数と F1 の型（T1b）」だけ。ブラウザの基盤・自己診断・https・スパイク（T1c）は T2 と並行してよい。
- 07 §4 の区切り点「開発基盤の完成後（試合エンジンの前）」は、**T1a・T1b・T1c の完了**とする（T1c のうちユーザーの実機の分〔DR-0〕は待たない）。T2a を T1c と並行で始めた場合は、区切り点は「T1 の完了＋T2a の F2 スタブの凍結」まで進めてから区切る。
- **タスク仕様の置き場所・様式・時期**（引継ぎの検証 tech-lead-03）: `docs/tech/tasks/<タスク>_spec.md`。様式は qa/README §6.1 の 8 項目の順（05 §4.3 の 4 項目〔受け入れ基準・関連リスクと対処・テスト観点・テスト用フック〕＋範囲・トレース・依存と未解決）。03 §12.2 の範囲と完了条件を受け入れ基準（`AC-<タスク>-nn`）に展開する。dor_backlog の該当行は各仕様の受け入れ基準・テスト観点に入れる。時期: **T1_spec**（T1a・T1b・T1c）は提出済み。**T2_spec**（T2a〜T2d と B1 の入口）は T1 の DoR の返事を待たずに書き、**T1b の完了（F1）より前**にリードQA に出す。**T3a_spec** は T2a の着手の後、P1-A の末の 1 区切り前まで。
- **実装の担当**（tech-lead-07）: 製品コード（`src/`・`test/`・`tools/` の新しいファイル）は**開発者のエージェント**が書く（05 §4.1。台本はサブPM、起動はメイン PM）。テックリードはタスク仕様・コードレビュー・ユニットテストの充足判定だけで、**製品コードは書かない**。`core/types.js` は F1 以降**テックリードの承認制**（変更はテックリードが差分を指示し、依頼したタスクの開発者が入れる。並行するタスクのうち型を変えてよいのは一度に 1 つだけ）。`config/*.js` の持ち主は 03 §12.1。
- **企画オーナーが直接直してよい値**（S-007。詳細は T2_spec で確定）: `src/config/fight.js` の数値と、`src/data/styles.js`・`tactics.js`・`choices.js`・`traits.js` の効き目の数値（キー・構造・式・コードは変えない）。直したら `npm run check` と `sim` を回し、試合のゴールデン値は `tools/golden.mjs` で意図した変更として作り直し、テックリードが値だけの差分であることをレビューする。合否の値はリードQA の再現（D-062）。
- 各タスクは DoR（qa/README §6.1）をリードQA が判定してから着手し、DoD（§6.2）と、テックリードのユニットテストの充足判定（guidelines §7.5）・コードレビュー（§9）で閉じる。記録は `docs/tech/reviews/code_<タスク>_<日付>.md`。コミットはサブPM（D-064。テックリードのレビューの OK と作った本人の区切りの連絡の後）。

## 2. タスク一覧
| タスク | 範囲（主なファイル） | 完了条件の要点（詳細はタスク仕様） | 依存 | 凍結点 |
|---|---|---|---|---|
| **T1a 開発の道具** | `package.json`・`package-lock.json`・`tsconfig.{core,web,node}.json`・`.editorconfig`・`.gitignore`、`tools/build.mjs`（esbuild の IIFE→インライン化→CSP のハッシュ→metafile→サイズ予算・`--check-dist`・`--dev`）・`check.mjs`（`lint`）・`coverage.mjs`・`gate.mjs`・`budget.mjs`・`icon.mjs`・`serve.mjs`（http）、`playwright.config.mjs`・E2E の共通フィクスチャ・スモークの spec、`src/index.html`・`main.js`・`app/boot.js`（最小の骨格。§4 ①）・`styles/main.css`・`base.css`、`config/version.js` | `npm run build` で `dist/index.html` 1 枚／`npm run lint`・`npm test`・`npm run check` が動いて緑（sim の段は T2d まで省略と表示）／E2E スモークが iphone13-webkit 390×664・pixel7-chromium・desktop-chromium・file-chromium で緑 | なし | — |
| **T1b 決定性の土台** | `core/types.js`（F1 分＝03 §2.1〜§2.3）、`core/errors.js`（GameError と派生。F1 に含める）、`core/rng.js`・`hash.js`（`checksum32` を含む）・`seeds.js`・`math.js`（`detExp`・`detLog` ほか）・`text.js`、`config/` の雛形（ファイル分け）、`test/fixtures/golden_rng.json`・`tools/golden.mjs`、`test/helpers/builders.js` の骨格、ユニット（rng・hash・math・seeds・text） | ゴールデン値の固定／カバレッジ 100・95・100（guidelines §7.1）／U1・U3・U4・U8 の対応表 | T1a | **F1**（T1b の完了時） |
| **T1c ブラウザの基盤と実機の準備** | `platform/env.js`（`__GAME_ENV__`）・`viewport.js`・`kv.js`・`lifecycle.js`・`images/`（プローブ）、`app/debug.js`（`__game` v1 の骨格）・`errors.js`・`log.js`、自己診断 `?selftest=1` の骨格、`tools/dev.mjs`（ライブリロード）・`serve.mjs --https`・`devcert.mjs`（T1_spec v0.9.5 で ps1 から置き換え）、スパイクの画面と `docs/test_reports/spike_P1-A.md`（PC で確かめられる分）、実機の手順書 | E2E スモークに `__game`（version・ready・scene・errors）と CSP 違反 0 を足して緑／自己診断が PC で全項目を表示／`serve --https` で PC の Chrome から開ける／手順書と DR-0 の依頼の材料がそろう | T1a（T1b の関数は最後に結線） | — |
| **T2a 試合エンジン（選択肢なし）** | `core/fight/api.js` のシグネチャ・`test/fixtures/match_*.json`（F2 は T2a の完了時に凍結。S-009 で順に回すため）と `core/fight/{state,tick,actions,combat,stamina,flow,down,scoring,rounds,markers,recorder}.js`、`config/fight.js`、`data/styles.js`・`tactics.js`・`traits.js`、`simulateFight`（`choices:'off'`）・`hashMatch`、`debug.hashFights` の本実装と E2E-18 の spec | P1-U1（選択なし）・P1-U2（full）・P1-U4・ラウンド間の回復・1 tick で引く乱数の回数／試合のゴールデン値／E2E-18 が Chromium・WebKit で緑 | F1 | **F2**（スタブの時点） |
| **T2b 選択肢とオート** | `core/fight/{choices,modifiers,eligible}.js`、`data/choices.js`（`EFFECT_KEYS`）、`applyChoice`・`autoChoice`・`replay`（`ReplayMismatchError`）、`choiceMode:'auto'` | P1-U5・P1-U7（`fight.auto.test`、QU-09。SPEC-01・05 の性質テスト）・P1-U1（ランダムな選択ログ、full） | T2a の F2 | — |
| **T2c 予報・答え合わせ・タイムライン** | `core/fight/forecast.js`・`review.js`（`diffWithinNoise`）、`match/timeline.js`・`config/timing.js`（持ち主。ADR-0012 追補）、`core/career/timeModel.js`（式だけ。キャリアを回す部分は §7） | P1-U3・`timeline.test`（P1-T1 の計算部分・P1-U7 の時間）・`review.test` | T2a の F2（`timeline` はイベントの形だけに依存） | — |
| **T2d sim CLI と指標** | `tools/sim.mjs`・`tools/sim/{sets,metrics,targets,report,worker}.js`、コマンド fights・diff・styles・tactics・info・calib・stamina・choices・dominance・auto・duration・seeds・smoke・bench・one（`--svg`）。`careers`・`time`（時間モデル）は §7 のキャリアのハーネスで（`--harness`。本番のキャリアのルールでの版は T3b）、T-10（95% 区間・前回比）、`gate.mjs` の sim の段を有効にする。**予想勝率とスカウティングの幅の純粋関数**（B-11・B-12 に要る。03 では `core/career/offers.js`）を前倒しで作る | B-01〜B-14・B-09b・B-25〜B-27・QS-08・QS-09 が出力される／`sim smoke` 30 秒以内／bench の基準値／`one --svg`／**ld19 の基準値の再現**（企画オーナーの提案。qa_repro_2026-11-09 §2.3 の値〔model_check はコミット 635be08 の中身〕を本番の sim で同じセット・同じ指標で出し、区間の中か、外れたら原因〔試作と GDD の差か実装の誤りか〕を切り分けて記録。許容と外れの扱いはリードQA と T2_spec で決める。B1 の入口）／**キャリアのハーネス**（§7） | T2a（choices・dominance・auto・ハーネスは T2b、duration は T2c） | — |
| **T3a 型の前倒し** | `core/types.js` の F3 分（Command・CoreEvent・SaveData・HallData・Settings・Playtime・ID の規約。**BackupMeta は外す**。§4 ⑥）、`core/save/schema.js`・`migrate.js`（schema 1）・`safeJson.js`・`exportFormat.js` の骨格 | F3 の凍結／save・export のユニットの骨格（validate・safeJson・checksum32・ID の規約）が緑 | F1 | **F3**（P1-A の末） |
| **B1 バランス調整** | `config/fight.js` の係数だけ（式・型は変えない）。担当はバランス担当＋企画オーナー、レビューはテックリード、合否の値はリードQA の再現（D-062） | 入口: T2d の ld19 の再現が済んでいること。D-062 の「達成が危ない目標」5 つ、BAL-07 の B-09b と B-30（§7 のハーネス）、ld18 の測り直し、B-01 のつまみの決定（規則を変えるなら提案欄）、SPEC-09（QS-08） | T2a〜T2d | — |
| G1 の準備 | `sim accept`（試合の指標）、E2E-18、`sim one --svg` の見本（企画受け入れの軽量版）、QS-08 を G1 の前に回す | 06 §15.1 P1-A の「終わり」 | B1 | — |

- 規模の目安（エージェントの作業量。初回の見積りで、T1a の実績で直す）: T1a 大、T1b 中、T1c 中〜大、T2a 大、T2b 中、T2c 中、T2d 大、T3a 中、B1 は回数しだい。
- **T1a は 2 回のワークフロー**（T1a-1 ビルドと E2E の土台 → T1a-2 静的検査。T1_spec §1.1）。**T1c も 2 回**（T1c-1 ブラウザの基盤と自己診断 → T1c-2 実機の準備〔devcert・serve の https・dev.mjs・手順書・スパイクの PC の結果〕。T1_spec §3.1。v0.9.5）。
- worktree の分離（07 §2 P1-A）: T1b と T1c、T1c と T2a、T2b・T2c・T2d は互いのファイルが重ならないので並行してよい。**ただし同じ作業ツリーで 2 つの実装のワークフローを同時に回さない**（相手の作りかけで `npm run check` が赤になり、E2E のポートもぶつかる）。並行するときは、タスクごとに git の worktree を分け（作るのはサブPM。ワークフローの中のエージェントは worktree を作らない）、区切りのコミットで本流に合わせる。分けないときは順に回す（推奨の順: T1a-1 → T1a-2 → T1b → T2a → T1c → T2b → T2c → T2d。T1c は DR-0 でユーザーを待つので、T2a の後すぐ）。`core/types.js` は F1 以降テックリードの承認制（§1。型を変えてよいのは一度に 1 タスク）。T2b・T2c・T2d が型の追加を要るときは、テックリードに依頼する。

## 3. 順序と並行
- 下の図は依存関係（並行してよい組）。**実際の実行の順は S-009**: 同じ作業ツリーで 1 本ずつ、T1a-1 → T1a-2 → T1b → T1c（T1c-1 → T1c-2）→ T2a → T2b → T2c → T2d → T3a → B1。
```
T1a ──┬─ T1b ─(F1)─┬─ T2a ─(F2)────────┬─ T2b ─┐
      │            │                     ├─ T2c ─┼─ T2d（全コマンド・ld19 の再現・キャリアのハーネス〔§7〕）─ B1 ─ G1 の準備 ─ 企画受け入れ（軽量）─ G1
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
| BAL-07 | B-09b（試合だけ）と B-30（§7 のハーネスで測る）は **B1**（どちらも G1 の条件。D-060） |
| BAL-06・BAL-04 の P1 分・BAL-09 の P1 分・REQ-07 | **T2d のキャリアのハーネス**（§7）で測る。合否か報告かはリードQA が決める（§7） |
| REQ-08 | 試合ごとの選択の回数（R ごと）は **T2d** で標準対戦セットの報告として出す。「キャリアの全試合で」の部分は §7 のハーネス |
| ORIG-05 | 範囲の文書化（ブロックリストの対象・出典・更新者）は企画オーナー（P1-A）。名前の生成と全数照合 QS-07 は T3b（P1-C。ADR-0012 決定 4） |
| ORIG-04 | テックリードの担当なし（06・01・04） |
| SPEC-03 の P1 分（§2 の表の行） | QU-09 の部分は **T2b**（今の GDD §4.3 の選択肢の組で） |

## 7. キャリアの指標を P1-A で何で測るか（テックリードの決定。リードQA が条件つきで G1 の物差しに使えると判定〔task_T2_2026-12-04 §4.7 ②〕）
- 背景: D-060 は BAL-07（B-09b と B-30）を「P1-A で本番の測り方で確かめる（G1 の条件）」、BAL-06（B-28・B-17）を「P1-A で本番のエンジンで測り直す」とした。dor_backlog §1 は BAL-04 の P1 分（B-28）・BAL-09 の P1 分（`sim time`。P1-T3 ①・P1-S3・B-18）・REQ-07・REQ-08 のキャリア分も P1-A に置く。**どれもキャリアのルール（成長・加齢・キャンプ・疲労・ケガ・NPC・オファー・試合前・試合後・引退）と bot が要る**が、本番のキャリアのルールは T3b（P1-C）で、07 §2 も P1-A から育成・キャリアを外している（引継ぎの検証 tech-lead-05、sub-pm の ③）。
- 選択肢:

| 案 | 中身 | 良い点 | 悪い点 |
|---|---|---|---|
| **A（採用）** | **キャリアのハーネス**: 試作のキャリア層 `tools/model_check/career.js`（G0 と D-060 の試作値を出したもの）に、**本番の試合エンジン**（`simulateFight`・本番の `config/fight.js`）を差し込んで回す | D-060 の「本番のエンジンで P1-A に測る」をそのまま満たす。07 の範囲を変えない。小さい（下の規模） | キャリアの規則は試作のまま（GDD v1.2 と細部が違いうる）→ G2 で本番のキャリアの sim で測り直す |
| B | T3b のキャリアのルールの核（create・growth・camp・opponents・offers・prefight・postfight・retire・commands・bots・timeModel と `sim careers`・`time`）を P1-A に前倒し | 物差しが本番どおり | P1-A が約 1.6〜2 倍。07 の範囲の変更（メイン PM）が要る |
| C | P1-C まで測らない | 作業が最も少ない | D-060 に反する |

- **決定: A**。中身:
  - 置き場所: `tools/sim/careerHarness.js` と、コマンド `sim careers --harness`・`sim time --harness`（T2d）。製品のコード（`src/`）には何も足さない。
  - `career.js` への変更は、試合の関数を差し込む口（例 `opt.fight`）だけ。**既定は今の `engine.js` のまま**で、既定の結果は変わらない（model_check/README の「変更の約束」）。model_check の持ち主は企画オーナーで、口を足すのは T2d の開発者（S-010。既定の出力が変わらないことが受け入れ基準）。
  - アダプタ: `career.js` が渡す入力（stats・style・tactic・pace・cd・F・traits・`choiceA`・`policyRandom`）を本番の試合の入力に、本番の FightResult を `career.js` が読む 10 項目（winner・method・downs・endTick・roundsReached・R・nChoices・dmgTaken・HPmax・G）に写す。キャリアの係数は試作のまま（良い戦略 bot は S-004 の F>40 で休養＝`restAt:40`）。
  - 結線のテスト: 差し込む関数に model_check の `engine.js` を渡したとき、既定の結果と一致すること（ハーネスの写しの誤りを見つける）。
  - 順序: T2b（選択肢・オート・ランダムな選択）と T2d の sim の基盤の後。B1 の入口。
  - 規模: アダプタとテストで 100〜200 行の見込み。
- 判定の扱い（**リードQA の判定**。T2_spec AC-T2d-09・10）: ハーネスの B-30・B-17・B-28・P1-S3・P1-T3 ① と REQ-08 のキャリア分を **G1 の合否に使う**。条件は 4 つ: ①AC-T2d-09 の結線のテストを満たし、使った model_check のコミットを報告に書く ②企画オーナーが「試作のキャリア層と GDD v1.2.1 のキャリアの規則の違いの一覧」を出す。違いが効く指標を G1 で参考に落とすなら D-060 の G1 の条件の変更になるので、サブPM 経由で PI にする ③報告に「キャリアの規則は試作」と書く ④**G2 で本番のキャリア（T3b）で測り直し、G2 の値を正とする**（G1 と G2 で合否が分かれたら G2 で判定し、差の原因を記録）。測り方の凍結する値（シード・キャリアの数・休む閾値・初見の試合数）は AC-T2d-10（企画オーナーの同意待ち）。
- メイン PM の判断: 要らない（D-060 の範囲で測る手段を決めただけ。リードQA も D-060 は変えず PI は不要と判定）。②で G1 の指標を参考に落とす場合だけ PI。

## 8. テックリードが決めたこと（転記の依頼。decision_log の T 番号はサブPM が振る）
1. **`dist/` は git で追跡しない**（`.gitignore`）。理由: ビルドのたびに変わる生成物を追跡すると、セッションの終わりの「未コミット 0 件」（07 §3）とぶつかり、履歴も膨らむ。ビルドは決定的（依存は exact・`package-lock.json`、`buildTime` は最後のコミットの時刻）なので、どのコミットからでも同じ `dist/index.html` を作れる。**ゲートを通ったときは、そのコミットから作った `dist/index.html` の SHA-256 と大きさをゲートの記録に書く**。公開（R）のときに作って渡す。D-064 の「T1 で決める」への答え。ADR-0001 の追補。
2. **devDependencies の版**（2026-12-04 に npm で確認）: `esbuild` **0.28.2**、`typescript` **7.0.2**、`@playwright/test` **1.58.2**（手元のブラウザのキャッシュに合わせる）、`@types/node` **22.20.7**。TypeScript 7 は JSDoc の検査（`checkJs`・`strict`・`lib: ES2022` で ES2024 の API と DOM を弾く・`noImplicitReturns`）が 6.0.3 と同じ結果になることを、スクラッチで確かめた。T1a で JSDoc の書き方の差が出たら 6.0.3 に戻す（戻すのはテックリードの判断）。ADR-0008 の追補。
3. **名前の正規化と決定性**: `core/text.js` だけは `Intl.Segmenter` と `String.prototype.normalize` を使ってよい（guidelines §5.2 の禁止 API の例外。lint はこのファイルだけ許す）。名前の正規化は入力のとき（画面から dispatch する前）に 1 回だけ行い、`reduce` と試合の計算は正規化の結果をそのまま使う（正規化をやり直さない）。**保存データの検証（V3）は、名前の UTF-16 の長さ 64 以下と制御文字が無いことだけを見て、書記素の数は見ない**（書記素の数はブラウザの Unicode の版で変わりうるので、新しい端末で作ったセーブが古い端末で拒否されるのを防ぐ）。ADR-0009 の追補。
4. §4 の 03 §12 からの変更点（①〜⑦）。
5. **キャリアの指標の測り方**: §7 の案A（キャリアのハーネス。T2d。T-023）。リードQA が条件つきで G1 の物差しに使えると判定した（§7 の判定の扱い）。
6. **テストの番号の振り方**（lead-qa と合意。引継ぎの検証 tech-lead-08・cross-23）: 取り込み済みの QE-01〜19 → E2E-15〜33、SC-01〜06 → LINT-01〜06 は今のまま。QE-20 以降・SC-07 以降は、03 に取り込むときに E2E・LINT の空いている次の番号をテックリードが振り、旧番号との対応を 06 §13 と 03 §11 に書く。DEV-nn はリードQA が振る（正本は 06 §13.4・`docs/qa/device_checklist.md`。03 は引用だけ）。T1 の lint の規則に LINT-07〜15 を振った（T1_spec §1.4）。
7. **実装の担当と `core/types.js`**: §1 のとおり（テックリードは製品コードを書かない。`core/types.js` は F1 以降テックリードの承認制、型を変えてよいのは一度に 1 タスク）。

## 9. 変更履歴
| 日時 | 版 | 内容 |
|---|---|---|
| 2026-12-04 06:45 | v0.9 | 初版 |
| 2026-12-04 07:05 | v0.9.1 | sub-pm・lead-qa の連絡への対応: §1 に仕様の置き場所・時期、実装の担当、企画オーナーが直接直してよい値（S-007）。§7 を「判断待ち」からテックリードの決定（キャリアのハーネス）に。T2d に ld19 の再現（B1 の入口）。§6 の BAL・REQ の行。§8 の 5〜7 |
| 2026-12-04 07:22 | v0.9.2 | T2 のタスク仕様 `T2_spec.md` v0.9 を作成。F2 の凍結を T2a の完了時に。実行の順は S-009 |
| 2026-12-04 17:23 | v0.9.3 | リードQA の T1 DoR を受けて: T1c を T1c-1・T1c-2 の 2 回に（§2・§3 の S-009 の順の注）、T1c の行の `devcert.ps1` を `devcert.mjs` に（M-4。T1_spec v0.9.5） |
| 2026-12-04 17:31 | v1.0 | 確定。リードQA の T2 の DoR（§4.7 ②）で、§7 のハーネスを条件つきで G1 の物差しに使えると判定されたので、§7 の題・判定の扱い・メイン PM の判断・§8 の 5 を直した。§7 の model_check の持ち主は S-010 のとおり |

# 作業ログ

新しい記録を下に追記する。形式: `## YYYY-MM-DD ロール — 件名` + 箇条書き（やったこと / 成果物 / 残課題）

## 2026-11-07 PM — キックオフ
- 原作調査（docs/01_original_research.md）
- ユーザーヒアリング完了（docs/00_requirements.md）
- 共有ドキュメント構成と CLAUDE.md を作成
- 次: 企画検討ワークフロー（3案競作 → 審査 → 統合 → 技術/UI設計 → 数理モデル検証 → 改訂）

## 2026-11-07 PMO — PMO 起動
- やったこと: 情報源（CLAUDE.md、docs/00・01・05、decision_log、dev_log、git log、企画ワークフロー journal と審査結果）を読み、全体工程・課題・ゲートを整理した（20:10 時点）
- 成果物: `docs/pmo/status.json`（スキーマ v1。工程 25 ステップ、課題 19 件、ゲート G0〜G4、活動 19 件）、`docs/pmo/issues.md`（課題管理表。status.json から生成）、`docs/pmo/reports/2026-11-07_2010.md`（初回進捗レポート）
- 現状: 現在ステップは P0-4 企画書統合（見積り 40%）。ワークフローは 13 エージェント中 6 完了。全体進捗は 14%（ステップ均等加重）
- 残課題: 未完了の課題 17 件（high 1 / medium 11 / low 5）。high は I-010（1 キャリア 20〜40 分の時間要件。審査の検算では 3 案とも等速で超過）。GDD を受け取ったら時間モデルの受け入れ基準が書かれているかを PM が確認する。P1 以降のタスク分割は 03_tech_design.md ができたら見直す

## 2026-11-07 リードQA — 起動・テスト戦略ドラフト
- やったこと: CLAUDE.md、00・01・05、decision_log、PMO 課題表、GDD v1.0（20:34）、03 v1.0（21:01）、04 v1.0（作成途中、21:09 時点で §11 まで）を読み、シフトレフトの運用・要件トレーサビリティ・品質リスク登録簿・テスト戦略のドラフトを作った（02・03・04 は読むだけで編集していない）
- 成果物:
  - `docs/qa/README.md`（QA 運用ルール v0.9: 机上レビューの手順と様式、リスクの採点 I×L×D と優先度、欠陥の重大度 S1〜S4・優先度 P1〜P4・ライフサイクル、DoR・DoD、ゲート・企画受け入れとの関係、ID の付け方）
  - `docs/qa/traceability.md`（00 を REQ-001〜068 に分解。テスト定義済 56・要明確化 12（REQ-027 は D-017 で決定）、それぞれに受け入れ基準の案）
  - `docs/qa/risk_register.md`（QR-001〜047。high 5・medium 30・low 12。PMO 課題との対応と重大度の見直し提案）
  - `docs/06_test_strategy.md`（v0.9 ドラフト: 品質目標、V 字、重点配分、`npm run check` の案、シミュの判定（pass/warn/fail と信頼区間）、端末マトリクス、実機の回 S0〜S5、性能予算案、外部通信ゼロの多層確認、開始・終了基準、指標、QA 追加テスト QE/QS/QU/SC/DEV/AUD、ペルソナ PT-A〜F、テスト可能性の要求 T-01〜15）
  - `docs/qa/reviews/`（空。次の机上レビューの置き場）
- high のリスク: QR-001 縦持ち試合画面の過密（tier C・X）、QR-008 iOS 実機での検証の空白（https が必要な機能を LAN で検証できない）、QR-009 iOS Safari の 7 日削除、QR-031 プレイ時間と判定基準 P1-T3 の実行可能性、QR-032 「ほぼ観戦」の退屈
- 途中で PM の決定（D-016〜D-020）と PMO の起票（I-004・007・014・019 を high、I-008 を medium、I-025・I-028・I-029 を新規）が出たので、登録簿・トレーサビリティ・06 に反映した。P1-T3 の扱いは D-017 で決定済み。
- 残課題: `npm run check` の定義の食い違い（05 §4.6 と 03 §10.1。テックリードと合意する）、https の検証環境（I-025）、要明確化 12 件の基準（I-028）、テストの無い要件の 03 への取り込み（I-029、テックリード）、対応 OS の下限（テックリード）、B-08 Δ0 の試行数（企画オーナー）。04 §12（UI 受け入れ基準）が出たら traceability と 06 に取り込む。設計 v1.1 が出たら机上レビュー（`docs/qa/reviews/design_v1.1_2026-11-07.md`）を行い、06 を v1.0 にする
- 追記（同日）: テックリードのユニット充足基準・`npm run check` 構成案に大筋合意し、06 の数値（性能予算・外部通信の多層検査）と追加意見を返した。06 のカバレッジの記述は `docs/tech/guidelines.md` 参照に変更。サブPM の I-028 振り分け案に回答し、traceability §3 の REQ-002・003・004・023・029・045 の基準案を「人のテストプレイヤーを前提にしない／P1-T3 に依存しない」形に修正
- 追記（同日 22:00）: D-023・D-024 と ADR-0007・0011・0012・0013 を反映。06 に §15.2「要件の受け入れ基準（確定分）」を新設し、REQ-002・003・004・029（上限）・031・032・033・045・056 の 9 件を載せた。traceability は テスト定義済 65・要明確化 3（REQ-011・023・051。ユーザー確認待ち）。06 §5（check の構成は ADR-0011 で決定）・§13（QA 追加テストは ADR-0012 で全件採用）・§17 を更新。REQ-029 の上限 120 秒は、12R の判定試合でダウンが多いと約 124 秒になる試算が出たので、06 §15.2 に注意を書き、実時間の分布を測る QS-08 を追加した
- 追記（同日 22:15）: テックリードとの合意（guidelines v1.1: check の構成、sim smoke に B-03・B-04、上限 7 分、dist の予算 Phase1 失敗 1.0MB・gzip 300KB、メモリ・DOM・Canvas の予算、`context.route` の遮断、SC-02 の charset→CSP の順）を 06 §5.3・§8・§9・§13.3 に反映。00 の追加（P0-8a、D-043）を反映: REQ-011・027 を確定、REQ-031 の条件を解消、REQ-069（オート）・REQ-070（男性のみ）・REQ-071（実機は iPhone のみ）を追加（traceability 計 71: テスト定義済 67・要明確化 2・未 2）。登録簿は QR-031 を high→medium に見直し（I-010 の引き下げを提案）、QR-048（Android の実機なし。P1-M5・P1-P1 の書き換えが必要）を追加（計 48: high 4・medium 32・low 12）。テスト案 QE-19・QU-09・QU-10 を追加。なお 22:00 の行の「D-024」は、decision_log の振り直しで現在の D-029（06 への配置）を指す
- 追記（同日 22:25）: D-044（REQ-029 は解釈を変えず演出側で 120 秒に収める）・D-045（KO 決着は 1 分を下回ってよい）を 06 §15.2 と traceability に反映し、REQ-029 を確定。QS-08 の採用（ADR-0012 追補、合否は sim accept の full）を 06 §6.3 に反映。オートと選択肢ありの勝率比較 QS-09 を追加。traceability の ADR 由来の行に decision_log の転記番号（D-036・D-041・D-042）を併記し、§4 に番号の付け替えの対応（QE-nn → E2E-(14+nn)）を書いた。QR-008 に「Android は実機を一度も通さない」の追記（QR-048 で管理）。設計書は 02・03・04 とも v1.0 のままで、v1.1 の机上レビューは未着手（届き次第始める）
- 追記（同日 22:35）: D-046（Android の判定は Chromium のモバイルエミュレーション＋CPU 4 倍、Emulator は P0-8b でユーザー判断）を 06 §7.2・§15.2、QR-048（対処中）、REQ-071 に反映。QR-031 の再評価結果（high→medium、I-010 の引き下げ提案）を PMO とサブPM に送付。P0-9 の机上レビューは、メイン PM の指示で v1.2（企画オーナーが G0 の前に作る）を対象にする
- 追記（同日 22:45）: ADR-0014 を反映。QE-19（オート。スキップとの一致の検査を外し、手で同じ選択 ID を与えた試合・Node の simulateFight とのハッシュ一致に変更。03 では E2E-33）、QU-09（`by:'autoMode'`、乱数の引き数が手動と同じ）、QU-10（性別の項目を作らない検査に変更）を 06 §13 に。06 §8 に CPU 4 倍の代用の条件（DPR、PC の速さで倍率補正、目標 50fps・45〜50 は warn、6 倍で軽量モード 30fps、iPhone 実機の fps を参考記録）。登録簿の QR-048 を PMO 課題 I-032 と紐付け、I-010 の medium への引き下げ（PMO 反映済み）を記録

## 2026-11-07 サブPM — 起動・連絡経路の切り替え
- やったこと: CLAUDE.md、05（§4〜§6）、pmo/README.md、dashboard_sync_state.json、issues.md、decision_log、00、qa/traceability.md を読み、サブPM（`sub-pm`、D-019）として起動した
  - 連絡経路の切り替えを `pmo`・`lead-qa`・`tech-lead` に通知（日常の報告・相談・同期依頼は sub-pm 宛て。メイン PM へ直接送るのは要件・ユーザー判断・ゲート合否・⚠ だけ）
  - ダッシュボードのツールを確認: `ArtifactData` の get で datasets/meta の版 5 を読めた。Artifact の publish（asset のアップロード）は次の同期で初めて使う
  - I-028（曖昧な要件 13 件）を振り分けて lead-qa に確認を依頼: ユーザー確認 5 件（REQ-023 トーンの比率、REQ-011 ほぼ観戦の範囲、REQ-027 ⑤⑥、REQ-051 絵柄承認の段取り、REQ-031 手持ち端末の情報）、チーム内 9 件（REQ-002・003・004・029・031 下限・032・033・045・056）、決定済み REQ-027 ①〜④（D-017）
  - I-029（テストが無い要件 13 件）と、I-028 の技術 3 件（REQ-031・045・056）の判断を tech-lead に依頼（05 §5.1）
  - PMO に D-019 の反映（activity と P0-2 の note）と、I-028・I-029 の対応状況の追記を依頼
- 成果物: `docs/pmo/pm_inbox.md`（メイン PM への判断依頼。A ユーザー確認 PI-001〜005、B チーム内一括承認 PI-006、C 決定済み、D 依頼中）
- 気づいた不具合: 前回の同期で、ダッシュボードの dataset の `source.url` が `C:/Program Files/Git/_blob/<id>` になっている（Git Bash が `/_blob/...` の引数をファイルのパスに書き換えた）。ページはこの URL から status.json を読むので、表示が更新されていなかった可能性がある。→ PMO の 21:30 の更新を同期（v6、asset eef43df8…）するときに sync-prep.mjs を PowerShell から実行し、`/_blob/<id>` に直した。旧 asset は削除。手順の注意を dashboard_sync_state.json の note に書いた
- 残課題: lead-qa・tech-lead の回答を pm_inbox に反映する
- 追記（21:35）: メイン PM から体制変更（D-020: 個別の連携はサブPM に一本化、D-021: ワークフロー統制をサブPM に移管）。サブPM には Workflow ツールが無いので、台本を `tools/workflows/` に書いてメイン PM に起動依頼する。lead-qa の回答で I-028 の振り分けを確定（ユーザー確認 7 件 PI-001〜005・007・010、チーム内 9 件 PI-006）。06 §17 の D-5（7 日削除の受け入れ）・D-7（やり直しの受容）を pm_inbox へ。段取り・申し送りの置き場として `docs/pmo/subpm_board.md` を作成

## 2026-11-07 テックリード — 起動・技術指針と ADR
- やったこと: CLAUDE.md・00・02・03（全節）・04（技術に関わる節）・05・decision_log・pmo/issues・qa（README・risk_register）・06 v0.9 ドラフトを読み、技術指針・ADR・03 のレビュー・技術的な課題への推奨を作成。Node 22.23.4 で組み込みカバレッジを試し、①閾値フラグは全体値だけ ②テストが import しないファイルは表に出ない ③lcov の `SF:` は Windows で `\` 区切り、を確認して指針に反映
- 成果物:
  - `docs/tech/guidelines.md` v1.0（非機能の予算、互換の下限、信頼性、セキュリティ・プライバシーのチェックリスト、保守性、テストのしやすさと `window.__game` 契約 v1、ユニットテストの充足基準、依存の方針、コードレビューのチェックリスト、`lint`／`check`／`verify`／`soak`）
  - `docs/tech/adr/README.md` と ADR-0001〜0011（単一 HTML、JSDoc＋tsc 3 設定、純粋・決定的なコア、保存方式とチェックサム、テスト基盤、外部通信ゼロと CSP ハッシュ、対応の下限 iOS 16.4・Chrome 120、依存の方針と `@types/node`、読み込むデータの検証、`__game` 契約、npm scripts）
  - `docs/tech/reviews/03_tech_design_review_2026-11-07.md`（条件付き通過: Blocker 0／Major 13／Minor 10／Question 2。03 は編集していない）
  - `docs/tech/reviews/technical_issues_2026-11-07.md`（I-006・I-014・I-019・I-025 の推奨）
- 主な決定（TL 決定。PM は decision_log へ転記）: サイズ予算 Phase1 1.0MB・gzip 300KB、起動 CPU 4 倍で 3.0 秒、対応の下限 iOS 16.4／Chrome 120、CSP の script-src をハッシュ化、セーブのチェックサムを `checksum32` に分離（03 の `hash32(body)` は日本語で必ず失敗）、devDependency に `@types/node` を追加、`check` は 05 §4.6 の定義（06 案 1）
- 残課題:
  - lead-qa とユニットの充足基準・`sim smoke` の指標の合意（協議中。結果は guidelines §11.3・ADR-0011 に反映）
  - PM 判断: 対応 OS の下限を 00 に書くか、I-025 の案（推奨は案A ローカル https）をユーザーに聞く、ITP の残存リスクの受容、オフラインでの起動を保証しないこと、`@types/node` の decision_log 転記
  - 04 への依頼（PM 経由）: `window.__game.ui` を guidelines §6.2 に統合、アプリ内ブラウザの案内と出来事を起点にした書き出しの促しの文言
  - 03 の改訂（ワークフロー完了後に PM から引き取りの依頼を受けて、レビューの TR-01〜25 を反映）

## 2026-11-07 テックリード — lead-qa との合意・I-029・I-028 の判断
- やったこと: lead-qa の回答（ユニットの充足基準・npm run check に大筋合意＋追加意見）を全面的に取り入れて合意。sub-pm・lead-qa からの判断依頼（I-029、I-028 のうち REQ-031・045・056、06 §16 の T-01〜T-15）に回答
- 成果物: `docs/tech/guidelines.md` v1.1（§2.1・§2.4・§4.5 に受け入れ基準、§6.5 テスト可能性の規則 T-10〜T-15、§7.2 tier 計算のフィクスチャ・data のテキスト検査、§7.3 試合エンジン変更時の full、§10 sim smoke の指標 B-01〜07・B-13・E2E スモークの段階・check は目標 5 分／上限 7 分）、ADR-0012（QA 追加テストを全部採用し T1〜T8 に割り当て、QS-07 を Phase1 に前倒し）、ADR-0013（REQ-031 は iOS 16.4／Chrome 120・ユーザーの端末次第で 15.4、REQ-045 は Chrome・Edge で作成→1 試合→再読み込み＋書き出し、REQ-056 は PNG・JPEG・WebP・GIF を保証し SVG・上限超えを断る）、ADR-0011 を合意済みに更新
- 残課題: 06 §8 のサイズ・gzip の値を guidelines §1.1 にそろえる（lead-qa に依頼済み）。P0-8 でユーザーの iPhone の OS 版と PC の既定のブラウザを確認（sub-pm 経由でメイン PM へ）。03 v1.1 での取り込み（引き取りの依頼待ち）
- 追記（テックリード）: lead-qa が追加した QS-08（判定試合の等速の実時間の分布、REQ-029 の 120 秒以内）を採用した（ADR-0012 の追補、guidelines §10）。合否は `sim accept`（full）で決め、smoke では値を出すだけにする。時間は画面と同じ `match/timeline.js` で計算する。G1 の前に回すため、`match/timeline.js` と `config/timing.js` の持ち主を T5 から T2 に移す（03 v1.1 で反映）

## 2026-11-07 テックリード — ユーザー回答 P0-8a（D-043）の技術への反映
- やったこと: sub-pm からの連絡（D-043）を受けて、技術への影響を ADR-0014 にまとめ、guidelines を v1.2 にした
- 成果物: ADR-0014（オートの技術の約束: `Settings.choiceMode`、入場時に `MatchInput.choiceMode` へ写す、純粋関数 `resolveAuto`、手動と同じ `applyChoice` の経路、`ChoiceRecord.by` に `autoMode`／Android は実機なしでエミュレーションと CPU 低速化で判定、Android Emulator は任意で PM 判断／性別のフィールド・分岐を作らない／`timeModel` に速度と省略の引数、プレイ時間の記録 `career.playtime`）、ADR-0007 の追補（下限 iOS 16.4 で確定）、guidelines v1.2（§1.2・§1.3・§2.1・§6.6・§11.3）、03 レビューに TR-26〜28 を追加
- 残課題: PM 判断（Android Emulator を使うか、P1-M5・P1-P1 の Android 部分の代わりの判定と残存リスク）。オートのルールは企画オーナーが GDD v1.2 で決める。03 の P0-10 改訂で TR-26〜28 を反映
- 追記（テックリード）: lead-qa のテスト案を判断した（ADR-0014 §5）。QE-19（オート）は「スキップ時の自動選択との一致」を外し、手で同じ選択を与えた試合・Node との一致に置き換えて採用。QU-09 は採用。QU-10 は性別の項目を作らないので「スキーマに項目が無い・作成画面に入力が無い」の形に直して採用。CPU 4 倍を中位 Android の代わりにすることを条件付きで認めた（ADR-0014 §6、guidelines §1.3: 端末の DPR で回す、PC の速さを記録して倍率を補正、目標 50fps・合格 45fps、iPhone 実機の fps を参考値に）
- 追記（テックリード）: D-044（120 秒は演出側で収める）を受けて、`countSec(k, n)`（n = 何回目のダウンか）と `DECISION_SEC` を設定値にし、`buildTimeline` が n を数える約束を ADR-0012 の追補に書いた（03 レビュー TR-29）。QS-09（オートと選択肢ありの勝率の比較）を採用し、`simulateFight(input, {chooser})` と sim 専用の派生シードの約束を ADR-0014 §5 に書いた（TR-30）。04 の UI-M5 を 1 回目のダウンに限る形に直す依頼を sub-pm 経由で PM へ
- 追記（テックリード）: D-046（Android は当面 Emulator を使わず、Chromium のエミュレーション＋CPU 4 倍で判定）を guidelines §2.1・§11.3、ADR-0007 の追補、ADR-0014 §2 に反映

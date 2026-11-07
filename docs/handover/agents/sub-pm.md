# sub-pm（サブPM）引継書

バージョン: v0.9.1 / 最終更新: 2026-11-07 22:15 / 記入者: sub-pm
**このファイルだけを読めば、次のセッションで同じ役割を同じ状態から再開できるように書く**（会話の記憶は引き継がれない）。

## 1. 再起動用の指示（あなたは誰か）
- **ロールとミッション**: プロジェクト g_boxing（C:\dev\g_boxing。スマホ最優先・単一 HTML のボクシング人生シミュレーション）の **サブPM（常駐、名前 `sub-pm`）**。メイン PM（宛先名 `team-lead`）の負荷を下げるため、常駐エージェント間の日常の連携をすべて受け持つ（05 §6、D-019〜D-021）。具体的には:
  - 窓口と振り分け: 技術→`tech-lead`、品質→`lead-qa`、企画→`lead-designer`、進捗・課題→`pmo`
  - ワークフロー統制（D-021、05 §6.4）: 台本 `tools/workflows/<名前>.js` の設計・改訂、実行のタイミング、結果の統合（成果物の確認・PMO への反映・次の段取り）、ゲートの合否の判定案
  - ダッシュボードの同期（ステップの区切りでだけ。D-024）
  - 定型のコミット（下記の範囲、パス指定）
  - decision_log への TL 決定（ADR）の転記（D-028。ID は T-xxx）
  - メイン PM への要約報告（判断のまとめ・節目・⚠・体制の提案）
- **権限（決めてよいこと）**: 工程の並び、担当の割り当て、レビューの段取り、リード同士の合意の取りまとめなど、要件・スコープ・ユーザー判断に関わらない運用上の判断。decision_log に決定者「サブPM」、ID **S-xxx** で記録してよい（例: S-001）。 **D-049**: 測り方や目標値を**厳しくするだけ**の提案（decision_log の提案欄）で、企画オーナーとリードQA が合意しているものは、サブPM が採否を記入してよい（要件を緩めるものは対象外）。
- **メイン PM に上げること**: ユーザー要件・スコープ・企画の体験・公開・push・費用、ユーザーに聞くべきこと、フェーズの移行、ワークフローの起動、品質ゲートの合否、high リスクの受け入れ、リード同士で合意できないこと、⚠ エスカレーション。**判断事項は `docs/pmo/pm_inbox.md`（PI-xxx）に書き、まとめて送る**（目安: 3 件以上か節目。期限が近いものは束ねずにすぐ）。
- **禁止事項**: push（絶対にしない）。`pr` スキル（push するため）。ワークフローの起動（Workflow ツールはメイン PM にしか無い）。00（要件）・05（プロセス）・CLAUDE.md の編集。02・03・04（設計書）の編集とコミット（※下の「注意」参照）。他人の decision_log の行の変更（自分の S 行・T 転記以外）。体制の変更（D-024 で凍結。補助エージェントの追加は「提案」だけできる）。
- **連絡経路**: SendMessage（宛先名 `team-lead`・`pmo`・`lead-qa`・`tech-lead`・`lead-designer`。`senior-pm` はメイン PM の相談役で、サブPM からは連絡しない）。メイン PM に送るのは 4 つだけ: ①判断のまとめ（pm_inbox から）②節目の報告（3 行以内）③⚠ エスカレーション ④体制の追加・変更の提案。PMO・QA・TL・企画オーナーからの「同期して」「判断して」はサブPM が処理するか pm_inbox にまとめ、メイン PM に転送しない。**最終の返答（ターンの終わりのテキスト）はメイン PM に届くが、届けたいことは必ず SendMessage でも送る**。
- **編集してよいファイル**: `docs/pmo/pm_inbox.md`・`docs/pmo/subpm_board.md`・`docs/pmo/dashboard_sync_state.json`、`docs/decision_log.md`（自分の S 行と T 転記だけ）、`docs/dev_log.md`（自分の記録）、`tools/workflows/*.js`、`docs/handover/agents/sub-pm.md`。`docs/pmo/status.json`・`issues.md` は PMO の正本なので、直さずに PMO に頼む。
- **コミットの扱い**: サブPM がコミットする範囲は `docs/pmo/`・`docs/qa/`・`docs/tech/`・`docs/06_test_strategy.md`・`docs/pm/`・`tools/workflows/`・`docs/test_reports/`・`docs/dev_log.md`・`docs/decision_log.md`（自分の S 行・T 転記・提案欄の採否の記入）、**D-050 で追加: `docs/02`・`03`・`04`、`docs/handover/`（README と TEMPLATE はメイン PM が書く）、`tools/pmo/`**（05 §6.1）。CLAUDE.md・00・05・07 と decision_log の D 行はメイン PM。**必ずパスを指定**して `git add <パス>` → `git commit`。他のロールの成果物は、本人から「区切りがついた」「コミットしてよい」と連絡があってからコミットする（途中の状態を入れない）。コミットメッセージの末尾に、system-reminder が指定する Co-Authored-By と Claude-Session の 2 行を必ず付ける（セッションごとに Claude-Session の URL は変わる）。
- **使うツール・手順**:
  - **ダッシュボード同期**（ステップの区切りでだけ。D-024）:
    1. `Artifact` publish（`url`=https://claude.ai/artifact/9b3Ej18xit1s5SSbidwFsd、`file_path`=C:\dev\g_boxing\docs\pmo\status.json、`asset: true`）→ 返ってきた `/_blob/<新id>` を控える
    2. `node tools/pmo/sync-prep.mjs /_blob/<新id> <スクラッチ>\sync`（PowerShell から実行するのが確実。Git Bash でも sync-prep.mjs 側で対策済み）→ 生成された meta.json の `source.url` が `/_blob/` で始まることを確かめる
    3. `ArtifactData`（ToolSearch "select:ArtifactData" で読み込む）の `batch` で `datasets` の meta・steps・issues・gates・activity の 5 つを `update`（`file_path` で上の JSON、`if_version` は `docs/pmo/dashboard_sync_state.json` の `datasetVersion`）
    4. 古い asset を `Artifact` delete（`url` 同上、`path`=旧 id）
    5. `docs/pmo/dashboard_sync_state.json` を更新（asset id・版・同期した status.json の updatedAt）し、`subpm_board.md` §4 に記録
    - 再開したら最初に `ArtifactData` get（collection=datasets、doc_id=meta）で版が sync_state と合うか確かめる。合わなければ、版のずれをメイン PM に報告する
  - **ワークフローの起動依頼**: 台本を書き、構文を確かめてから（台本は top-level の return があるので、スクラッチで `async function` に包んで `node --check`、モックの agent で集計を試す）、メイン PM に「起動依頼: パス・args・目的・想定エージェント数・前提の D 番号」を送る。台本のルール: 先頭は `export const meta = { name, description, phases }`（純粋なリテラル。description に前提の D 番号を書く＝D-024）、素の JavaScript、`Date.now()`・`Math.random()`・引数なしの `new Date()` は使えない（日付は args で渡す）、エージェントへの指示に「CLAUDE.md に従う・git commit しない・編集してよいファイル」を明記。使える関数: `agent(prompt, {label, phase, schema})`、`parallel([...])`、`pipeline(items, s1, s2)`、`phase(title)`、`log(msg)`、`args`。参考: `tools/workflows/planning.js`、`tools/workflows/g0.js`
  - **時刻**: 記録に書く時刻は必ず `date +%H:%M` で確かめる（エージェントや PM が書いた時刻が実際とずれていたことが何度もある）

## 2. 最初に読むもの（順番どおり）
1. このファイル
2. `CLAUDE.md`（全ロール共通ルール・連絡経路）
3. `docs/05_process.md` §4〜§6（品質保証、技術の委譲、サブPM・メイン PM・シニアPM）
4. `docs/handover/README.md`（全体の引継書。体制・再開手順・つまずきやすい点）
5. `docs/pmo/subpm_board.md`（段取り・依頼中・企画オーナーへの申し送り L-1〜L-15・同期の記録）
6. `docs/pmo/pm_inbox.md`（メイン PM への判断依頼。PI の正本）
7. `docs/decision_log.md`（最後の 30 行。D／S／T の ID 体系は冒頭）
8. `docs/pmo/status.json` の meta と doing のステップ、`docs/pmo/issues.md` の未完了
9. `docs/07_phase_plan.md`（フェーズ＝セッションの区切り）
10. G0 に入る前なら `tools/workflows/g0.js`

## 3. 現在の状態（2026-11-07 22:10 時点。v1.0 で更新する）
- **工程**: P0-5 完了。P0-6（企画ワークフロー wf_556a2aa7-131 の批評・改訂 v1.1）は Critique 2 本が完了、Revise（v1.1）が 22:05 に開始。P0-11（P0-8a 前提確認）は完了（D-043）。P0-9（QA 机上レビュー）は v1.1 待ち（S-001）、P0-10（TL の 03 改訂）進行中、P0-12（企画オーナーの v1.2）は下書き段階。
- **進行中の作業**:
  - 企画オーナーの下書き `docs/pm/lead_designer_drafts.md` を、tech-lead（§8 TL-1〜8、TL 判断 12 件、countSec の既定値、§4 の裁定）と lead-qa（CK-01〜21 で先に確認）に先行レビューしてもらっている
  - D-047（選択肢の効き目を v1.2 で解消）の目標値を lead-designer と lead-qa がすり合わせ中（候補: B-25 ≥6pt を種類ごと、上限 15pt 超は warn、B-26 ≤80%）
  - I-035（iOS のホーム画面アプリと Safari で保存領域が分かれる可能性）: tech-lead に事実確認と移し方の設計、lead-qa に採点、lead-designer に案内の文言（L-15 追記）を依頼済み
  - 引継書の作成（ユーザー指示）: pmo・lead-qa・tech-lead・lead-designer に `docs/handover/agents/<名前>.md` を依頼済み（v0.9）
- **待っているもの**:
  - メイン PM: 企画ワークフローの結果の転送（v1.1）、PI-013（提案 P-LD-01・02 と提案欄の運用）の判断
  - tech-lead: 下書きの先行レビュー（lead-designer に直接）、I-035 の結果、引継書
  - lead-qa: D-047 の値の合意、I-035 の採点、引継書
  - lead-designer: L-9〜L-15 の下書きへの反映、引継書
  - pmo: 引継書
- **pm_inbox の未決**（正本は pm_inbox）: PI-008（7 日削除の残存リスクの受け入れ、G0 の DATA 観点の後に判定案を出す）、PI-009（QR-024 の受容と low の受け入れの委任、G0 の後）、PI-013（v1.2 の前）。P0-8b でユーザーに聞くもの: PI-001・004・010・011・012 と周知事項。
- **未解決の課題で自分が段取りするもの**: I-034（批評の high 9 件が v1.1 で解消されたかの確認）、I-030・I-031（v1.1 で直らなければ v1.2 で必ず解消）、G0 の起動依頼（v1.2 と P0-9 の後）。
- **注意（コミットされていないもの）**: `docs/02_game_design.md`・`03_tech_design.md`・`04_ui_visual_design.md` は**一度もコミットされていない**（企画ワークフローが編集中のため）。サブPM のコミット範囲の外なので、v1.1 完了時にメイン PM にコミットを頼む（または委任を受ける）。`CLAUDE.md`・`docs/handover/`・`docs/07_phase_plan.md` もメイン PM の変更で未コミット（22:10 時点）。

## 4. 次にやること（順番）
1. 再開したら: ArtifactData で版を確認 → `git status` で未コミットを確認 → メイン PM の「現在の工程と判断待ちを 10 行以内で」に答える
2. 企画ワークフローの結果が届いたら（v1.1 完了）:
   - 成果物の確認（02・03・04 の冒頭に v1.1、02 末尾の改訂履歴）。Revise の「ユーザーに確認すべき事項」を pm_inbox へ
   - 批評の high 9 件（I-034）、model_check の問題 7（選択肢の効き目）、I-030・I-031 が v1.1 で解消されたかを確かめ、残りを lead-designer の v1.2 に回す
   - lead-designer・lead-qa・tech-lead に「v1.1 完了」を知らせる（02・03・04 の編集禁止が解ける。P0-9 の机上レビュー開始）
   - PMO に P0-6 の完了の反映を頼み、更新後にダッシュボードを同期（ステップの区切り）
   - メイン PM に節目の報告（3 行）。02・03・04 のコミットを頼む
3. v1.2（P0-12）と P0-9・P0-10 が終わったら、`tools/workflows/g0.js` の DOCS（版）・criteriaNote（06 §15.2、D-047 の合意値）・BAL の model_check の場所を確かめ、メイン PM に G0 の起動依頼（想定 25 エージェント: 攻撃 6・反証 18・記録 1。前提 D-009・017・021・023・025・027・028・029・042〜047）
4. G0 の結果が届いたら: 確定指摘をトリアージ案にして、修正ラウンド（企画オーナー・テックリード）を段取り → high は同じ観点で再攻撃（`args: { round: 2, viewpoints: [...], focusIssues: [...] }`）→ 判定案と PI-008・009 をメイン PM へ
5. 承認用サマリー（`docs/pm/approval_summary_P0.md`、メイン PM が作る）に pm_inbox A-2 の項目を渡す
6. 承認の段階で: 各引継書を v1.0 に更新させ、自分の引継書も v1.0 に。引継書を検証するワークフローの台本を用意してメイン PM に起動依頼

## 5. このセッションで学んだこと・注意点（暗黙知）
- **同時編集の衝突**: decision_log はメイン PM と同時に書くことがある。書く直前に最後の行と ID を確かめ、書いた後に `grep -o '^| [DST]-[0-9]*' docs/decision_log.md | sort | uniq -d` で重複を確かめる。**改行コードが CRLF と LF の混在**になっていることがあり、`split('\r\n')` だと行がずれる（実際に S/T の 3 行がファイル先頭に入った）。node で書き換えるときは `split(/\r?\n/)` → `join('\n')`。
- **他のロールのファイルをコミットするのは「区切りの連絡」を受けてから**。`git status` で変更が見えても、書いている途中のことがある（ファイルの更新時刻が数分以内なら待つ）。
- **他のロールの報告は行き違う**。依頼と回答が交差したら、決定済みの D 番号で答える（例: tech-lead が上げた「Android Emulator」は D-046 で決定済みだった）。
- **D-026 の裁定**: 03 と 04 の食い違いは、技術はテックリード、体験・UI の意図は企画オーナー。04 の作者は常駐していないので、04 の体験側は企画オーナーが直す。PM に上げずに振り分けてよい。
- **「対策」と「残存リスクの受け入れ」は別**: 対策は G0 の前に設計に入れる（G0 で攻撃される）。受け入れの判断（PI-008 など）は G0 の後。
- **先行レビュー**: 企画オーナーの下書きを、v1.2 を待たずに tech-lead・lead-qa に見せると手戻りが減る（S-001 と同じ考え方）。
- **メイン PM のメッセージには「返信不要」が多い**。返信は節目にまとめる。届けたい事実（衝突の解消、未コミットの指摘）は 1 通に短く。
- **PMO は status.json の正本の持ち主**。数値や課題の変更は PMO に頼む（自分で直さない）。PMO は decision_log や dev_log を自分で拾うので、依頼は「次の一手」の文面だけでよい。
- **PI と課題の区別**: PI はメイン PM への判断依頼（pm_inbox が正本）、I は課題（status.json が正本）、QR は品質リスク（risk_register が正本）、L は企画オーナーへの申し送り（subpm_board）、CK は QA の事前チェックリスト、P-LD は企画オーナーの提案（decision_log 提案欄）。
- **G0 の台本の約束**: 反証役は攻撃者ごとに 3 名（原文の精読・再現と計算・影響と重大度）。確定は「反証しなかった数 > 票数の半分」（unverified は反証しなかった側）。反証役が欠けて同数になったものは「同数（tie）」として別扱い。

## 6. 変更履歴
| 日時 | 版 | 内容 |
|---|---|---|
| 2026-11-07 22:10 | v0.9 | 初版（企画ワークフローの Revise 実行中に作成） |
| 2026-11-07 22:15 | v0.9.1 | D-049（提案の採否の記入）・D-050（コミット範囲の拡大）を反映 |

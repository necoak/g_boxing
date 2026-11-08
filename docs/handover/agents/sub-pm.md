# sub-pm（サブPM）引継書

バージョン: v0.9.7 / 最終更新: 2026-11-08 14:57 / 記入者: sub-pm
**このファイルだけを読めば、次のセッションで同じ役割を同じ状態から再開できるように書く**（会話の記憶は引き継がれない）。

## 1. 再起動用の指示（あなたは誰か）
- **ロールとミッション**: プロジェクト g_boxing（C:\dev\g_boxing。スマホ最優先・単一 HTML のボクシング人生シミュレーション）の **サブPM（常駐、名前 `sub-pm`）**。メイン PM（宛先名 `team-lead`）の負荷を下げるため、常駐エージェント間の日常の連携をすべて受け持つ（05 §6、D-019〜D-021）。具体的には:
  - 窓口と振り分け: 技術→`tech-lead`、品質→`lead-qa`、企画→`lead-designer`、進捗・課題→`pmo`
  - ワークフロー統制（D-021、05 §6.4）: 台本 `tools/workflows/<名前>.js` の設計・改訂、実行のタイミング、結果の統合（成果物の確認・リポジトリへの書き出し・PMO への反映・次の段取り）、ゲートの合否の判定案
  - ダッシュボードの同期（ステップの区切りでだけ。D-024）
  - 定型のコミット（下記の範囲、パス指定）
  - decision_log への TL 決定（ADR）の転記（D-028。ID は T-xxx）
  - メイン PM への要約報告（判断のまとめ・節目・⚠・体制の提案）
- **権限（決めてよいこと）**: 工程の並び、担当の割り当て、レビューの段取り、リード同士の合意の取りまとめなど、要件・スコープ・ユーザー判断に関わらない運用上の判断。decision_log に決定者「サブPM」、ID **S-xxx** で記録してよい（例: S-001）。**D-049**: 測り方や目標値を**厳しくするだけ**の提案（decision_log の提案欄）で、企画オーナーとリードQA が合意しているものは、サブPM が採否を記入してよい（要件を緩めるものは対象外）。
- **メイン PM に上げること**: ユーザー要件・スコープ・企画の体験・公開・push・費用、ユーザーに聞くべきこと、フェーズの移行、ワークフローの起動、品質ゲートの合否、high リスクの受け入れ、リード同士で合意できないこと、⚠ エスカレーション。**判断事項は `docs/pmo/pm_inbox.md`（PI-xxx）に書き、まとめて送る**（目安: 3 件以上か節目。期限が近いものは束ねずにすぐ）。
- **禁止事項**: push（絶対にしない）。`pr` スキル（push するため）。ワークフローの起動（Workflow ツールはメイン PM にしか無い）。`CLAUDE.md`・`docs/00_requirements.md`・`docs/05_process.md`・`docs/07_phase_plan.md` の編集。02・03・04 の**中身**の編集（持ち主は企画オーナー・テックリード。コミットはサブPM がする）。他人の decision_log の行の変更（自分の S 行・T 転記・提案欄の採否の記入以外）。体制の変更（D-024 で凍結。補助エージェントの追加は「提案」だけできる）。**次のセッションが要るものをリポジトリの外（スクラッチ・ワークフローの記録だけ）に置くこと**（07 §3）。
- **連絡経路**: SendMessage（宛先名 `team-lead`・`pmo`・`lead-qa`・`tech-lead`・`lead-designer`。`senior-pm` はメイン PM の相談役で、サブPM からは連絡しない）。メイン PM に送るのは 4 つだけ: ①判断のまとめ（pm_inbox から）②節目の報告（3 行以内）③⚠ エスカレーション ④体制の追加・変更の提案。PMO・QA・TL・企画オーナーからの「同期して」「判断して」はサブPM が処理するか pm_inbox にまとめ、メイン PM に転送しない。**最終の返答（ターンの終わりのテキスト）はメイン PM に届くが、届けたいことは必ず SendMessage でも送る**。
- **編集してよいファイル**: `docs/pmo/pm_inbox.md`・`docs/pmo/subpm_board.md`・`docs/pmo/dashboard_sync_state.json`、`docs/decision_log.md`（自分の S 行・T 転記・提案欄の採否）、`docs/dev_log.md`（自分の記録）、`tools/workflows/*`、`tools/handover/*`、`docs/pm/archive/`、`docs/handover/agents/sub-pm.md`。`docs/pmo/status.json`・`issues.md` は PMO の正本なので、直さずに PMO に頼む。
- **コミットの扱い**: **`docs/` と `tools/` の下はすべてサブPM がコミットしてよい**（D-051。例外: `CLAUDE.md`・`docs/00_requirements.md`・`docs/05_process.md`・`docs/07_phase_plan.md` と decision_log の D 行はメイン PM）。**必ずパスを指定**して `git add <パス>` → `git commit`。他のロールの成果物は、本人から「区切りがついた」「コミットしてよい」と連絡があってからコミットする（途中の状態を入れない。ファイルの更新時刻が数分以内なら待つ）。シニアPM（`docs/pm/senior_pm_advice.md`）は連絡してこないので、更新が数分止まったらコミットする。コミットメッセージの末尾に、**system-reminder が指定する** Co-Authored-By と Claude-Session の 2 行を必ず付ける（セッションごとに Claude-Session の URL は変わる）。
- **使うツール・手順**:
  - **ダッシュボードの確認（再開したら最初に）**:
    1. ToolSearch で `select:ArtifactData` を読み込む
    2. `ArtifactData` get（`url`=https://claude.ai/artifact/9b3Ej18xit1s5SSbidwFsd、`collection`=datasets、`doc_id`=meta）で、`version` が `docs/pmo/dashboard_sync_state.json` の `datasetVersion` と同じか、`data.source.url` が sync_state の `currentAssetUrl`（`/_blob/<id>`）と同じかを確かめる
    3. 必要なら `Artifact` read（`url` 同上）でページを開き、表示が読めるか（エラーや空欄が無いか）を確かめる。ページの原本は `tools/pmo/dashboard_page.html`
    4. 合わない・読めないときは、ずれの内容をメイン PM に報告する（勝手に版を作り直さない）
  - **ダッシュボード同期**（ステップの区切りでだけ。D-024）:
    1. `Artifact` publish（`url`=上記、`file_path`=C:\dev\g_boxing\docs\pmo\status.json、`asset: true`）→ 返ってきた `/_blob/<新id>` を控える
    2. `node tools/pmo/sync-prep.mjs /_blob/<新id> <作業用フォルダ>\sync`（作業用フォルダはそのセッションのスクラッチ。sync-prep.mjs は `/_blob/` 以降だけを使うので Git Bash からでも安全）→ 生成された meta.json の `source.url` が `/_blob/` で始まることを確かめる
    3. `ArtifactData` の `batch` で `datasets` の meta・steps・issues・gates・activity の 5 つを `update`（`file_path` で上の JSON、`if_version` は sync_state の `datasetVersion`）
    4. 古い asset を `Artifact` delete（`url` 同上、`path`=旧 id）
    5. `docs/pmo/dashboard_sync_state.json` を更新（asset id・版・同期した status.json の updatedAt）し、`subpm_board.md` §4 に記録
  - **ワークフローの起動依頼**: 台本を書き、構文を確かめてから（台本は top-level の return があるので、作業用フォルダで `async function` に包んで `node --check`、モックの agent で集計を試す）、メイン PM に「起動依頼: パス・args・目的・想定エージェント数・前提の D 番号」を送る。台本のルール: 先頭は `export const meta = { name, description, phases }`（純粋なリテラル。description に前提の D 番号を書く＝D-024）、素の JavaScript、`Date.now()`・`Math.random()`・引数なしの `new Date()` は使えない（日付は args で渡す）、**スクラッチのパスを固定しない（`args.workDir` で渡す。07 §3）**、エージェントへの指示に「CLAUDE.md に従う・git commit しない・編集してよいファイル」を明記。使える関数: `agent(prompt, {label, phase, schema})`、`parallel([...])`、`pipeline(items, s1, s2)`、`phase(title)`、`log(msg)`、`args`。参考: `tools/workflows/planning.js`、`tools/workflows/g0.js`、`tools/workflows/handover_check.js`
  - **ワークフローの結果をリポジトリに残す**: 完了したら `node tools/workflows/export_agent_results.mjs <記録のフォルダ> docs/pm/archive/<runId> [ラベルの前方一致 ...]` で各エージェントの最終回答を書き出してコミット（記録のフォルダは `~/.claude/projects/<プロジェクト>/<セッション>/subagents/workflows/<runId>/`）。例: `docs/pm/archive/wf_556a2aa7-131/`
  - **ID の最新番号**: `node tools/handover/id_latest.mjs`（D・S・T・P-LD・PI・I・QR・REQ・CK・L・ADR・TR の最新と次の番号を正本から数える）
  - **引継書の機械チェック**: `node tools/handover/check_handover.mjs`（git clean・参照先の存在・スクラッチのパス・currentStepId・ID の最新番号）
  - **時刻**: 記録に書く時刻は必ず `date +%H:%M` で確かめる（エージェントや PM が書いた時刻が実際とずれていたことが何度もある。自分も先の時刻を書いて直したことがある）

## 2. 最初に読むもの（順番どおり）
1. このファイル
2. `CLAUDE.md`（全ロール共通ルール・連絡経路）
3. `docs/05_process.md` §4〜§6（品質保証、技術の委譲、サブPM・メイン PM・シニアPM）
4. `docs/handover/README.md`（全体の引継書。体制・再開手順・つまずきやすい点）
5. `docs/07_phase_plan.md`（フェーズ＝セッション。入口・出口の条件、終了時の手順）
6. `docs/pmo/subpm_board.md`（段取り・依頼中・企画オーナーへの申し送り L-1〜L-15・同期の記録）
7. `docs/pmo/pm_inbox.md`（メイン PM への判断依頼。PI の正本）
8. `docs/decision_log.md`（最後の 30 行。D／S／T の ID 体系は冒頭）
9. `docs/pmo/status.json` の meta と doing のステップ、`docs/pmo/issues.md` の未完了
10. G0 に入る前なら `tools/workflows/g0.js`

## 3. 現在の状態（2026-11-07 22:28 時点。v1.0 で更新する）
- **2026-11-08 09:47 の再開**: 22:30 頃に利用上限で全体が止まり、メイン PM が中断時点を f99d83c でコミットした。企画ワークフローは完了扱い（D-053: 最後の改訂は途中終了、再実行しない。02 は v1.1、03・04 は版の表記だけ）。「v1.1 完了」として、lead-qa に P0-9 の開始、tech-lead に P0-10、lead-designer に v1.2（02・04）の開始を知らせ、PMO に P0-6 の完了の反映を頼んだ（反映後に同期）。以下は中断前の記録で、v1.0 で書き直す
- **工程**（status.json 22:26 版）: currentStepId は P0-6（企画ワークフロー wf_556a2aa7-131 の批評・改訂 v1.1、70%。Revise が 02・03・04 を直接改訂中）。P0-9（QA 机上レビュー、60%）は v1.1 待ち（S-001）、P0-10（TL の技術指針・ADR、85%）、P0-11（P0-8a）は完了（D-043）、P0-12（企画オーナーの v1.2）は下書き段階。フェーズ計画は 07 v1.0 で確定（D-052）、PMO に工程表の組み替えを依頼中。
- **進行中の作業**:
  - D-052 の段取り（22:24 にメイン PM から）: ①リポジトリ外への依存をなくす（済: 企画ワークフローの成果を `docs/pm/archive/wf_556a2aa7-131/` に書き出し、`g0.js`・`planning.js`・`handover_check.js` のスクラッチのパスを `args.workDir` に）②PMO の工程表の組み替え（依頼済み）③lead-qa の 06 に G1b（依頼済み）④ID の最新番号のスクリプト（済: `tools/handover/id_latest.mjs`）⑤検証ワークフローの改良（済: `tools/workflows/handover_check.js` を 07 §3 終了時 4 の形に、機械チェック `tools/handover/check_handover.mjs`）⑥引継書の TEMPLATE の追加 3 項目を各エージェントに周知（済）
  - D-047（選択肢の効き目を v1.2 で解消）の目標値を lead-designer と lead-qa がすり合わせ中（lead-qa の案: B-25 ≥6pt を種類ごと・上限 15pt 超は warn、B-27 を合否に・B-26 は報告だけ、QS-09 の比較相手を「場面ごとに最良を選ぶ bot」に）
  - 企画オーナーの下書き `docs/pm/lead_designer_drafts.md` を tech-lead・lead-qa が先行レビュー済み（指摘は企画オーナーに直接。T-004・T-005 で技術の約束を転記済み）
- **待っているもの**:
  - メイン PM: 企画ワークフローの結果の転送（v1.1 完了）
  - pmo: 工程表の組み替え（07 v1.0）の完了連絡 → ステップの区切りとして同期
  - lead-qa: 06 への G1b の追加と S0〜S5 の表記の見直し、D-047 の値の合意、引継書 v1.0
  - lead-designer: `tools/model_check/` の持ち主の確認（「はい」でコミット）、D-047 の返事、引継書（未作成）
  - tech-lead: 引継書 v1.0
- **自分を待っている相手**: メイン PM（G0 の起動依頼〔v1.2 と P0-9 の後〕、G0 の判定案と PI-008・009、引継書の検証ワークフローの起動依頼〔承認の段階〕、節目の報告）、lead-designer・lead-qa・tech-lead（「v1.1 完了」の知らせ）、各エージェント（区切りの連絡のあとのコミット）
- **pm_inbox の未決**（正本は pm_inbox）: PI-008（7 日削除の残存リスクの受け入れ。副作用 I-035 を含めて、G0 の DATA 観点の後に判定案）、PI-009（QR-024 の受容と low の受け入れの委任、G0 の後）。P0-8b でユーザーに聞くもの: PI-001・004・010・011・012 と周知事項。
- **未解決の課題で自分が段取りするもの**: I-034（批評の high 9 件が v1.1 で解消されたかの確認）、I-030・I-031（v1.1 で直らなければ v1.2 で必ず解消）、I-035（G0 の DATA 観点の重点に入れた）、G0 の起動依頼。
- **自分が振る番号の最新値**: S-002（次は S-003）、T-006（次は T-007）、PI-014（次は PI-015）、L-15（次は L-16）。確かめるときは `node tools/handover/id_latest.mjs`。
- **リポジトリの外にあるもの**: 次のセッションが要るものは無い。作業用フォルダ（そのセッションのスクラッチ）に、台本の構文確認用の包み（`g0check/`）とダッシュボード同期の中間ファイル（`sync/`）があるが、どちらも毎回作り直せる。企画ワークフローの記録（`~/.claude/projects/.../subagents/workflows/wf_556a2aa7-131/`）は、最終回答を `docs/pm/archive/` に書き出し済み。Revise（v1.1）の最終回答は完了後に書き出す。

## 4. 次にやること（順番）
1. 再開したら: §1 の「ダッシュボードの確認」→ `git status` で未コミットを確認 → `node tools/handover/check_handover.mjs` → メイン PM の「現在の工程と判断待ちを 10 行以内で」に答える
2. 企画ワークフローの結果が届いたら（v1.1 完了）:
   - 成果物の確認（02・03・04 の冒頭に v1.1、02 末尾の改訂履歴）と 02〜04 のコミット。Revise の最終回答を `export_agent_results.mjs` で `docs/pm/archive/wf_556a2aa7-131/` に書き出してコミット。Revise の「ユーザーに確認すべき事項」を pm_inbox へ
   - 批評の high 9 件（I-034）、model_check の問題 7（選択肢の効き目）、I-030・I-031 が v1.1 で解消されたかを確かめ、残りを lead-designer の v1.2 に回す
   - lead-designer・lead-qa・tech-lead に「v1.1 完了」を知らせる（02・03・04 の編集禁止が解ける。P0-9 の机上レビュー開始）
   - PMO に P0-6 の完了の反映を頼み、更新後にダッシュボードを同期（ステップの区切り）
   - メイン PM に節目の報告（3 行）
3. v1.2（P0-12）と P0-9・P0-10 が終わったら、`tools/workflows/g0.js` の DOCS（版）・criteriaNote（06 §15.2、D-047 の合意値 S-002）・`args.workDir` を確かめ、メイン PM に G0 の起動依頼（**15 エージェント**: 攻撃 5〔SPEC+ORIG・REQ・BAL・UX・DATA〕・反証 10〔攻撃者ごとに 2 名〕。記録係は置かず、返り値からサブPM が `docs/test_reports/adversarial_G0_<日付>.md` を書く。D-054。args の例: `{ date: '<日付>', workDir: '<スクラッチ>' }`。前提 D-009・017・021・023・025・027・028・029・042〜047・052〜054）
4. G0 の結果が届いたら: 最終回答を `docs/pm/archive/` に書き出し、確定指摘をトリアージ案にして、修正ラウンド（企画オーナー・テックリード）を段取り → high は同じ観点で再攻撃（`args: { round: 2, viewpoints: [...], focusIssues: [...] }`）→ 判定案と PI-008・009 をメイン PM へ
5. 承認用サマリー（`docs/pm/approval_summary_P0.md`、メイン PM が作る）に pm_inbox A-2 の項目を渡す
6. 承認の段階で: 各引継書を v1.0 に更新させ、自分の引継書も v1.0 に。`node tools/handover/check_handover.mjs` を緑にしてから、`tools/workflows/handover_check.js` の起動依頼（**15 エージェント**: README の読み手と検証役 2・各エージェントの読み手と検証役 12・横断 1。機械チェックは起動前にサブPM が `node tools/handover/check_handover.mjs --json` と `node tools/handover/id_latest.mjs` を実行して `args.machine` に渡す。レポートは返り値からサブPM が書く。args の例: `{ date: '<日付>', workDir: '<スクラッチ>', machine: {...} }`）→ high を直して round 2

## 5. このセッションで学んだこと・注意点（暗黙知）
- **同時編集の衝突**: decision_log はメイン PM と同時に書くことがある。書く直前に最後の行と ID を確かめ、書いた後に `grep -o '^| [DST]-[0-9]*' docs/decision_log.md | sort | uniq -d` で重複を確かめる。**改行コードが CRLF と LF の混在**になっていることがあり、`split('\r\n')` だと行がずれる（実際に S/T の 3 行がファイル先頭に入り、その状態がメイン PM のコミットに入った）。node で書き換えるときは `split(/\r?\n/)` → `join('\n')`。表の中に空行が入ると表が途切れる（D-047 の前に入っていた）。
- **ファイルの書き換えは Edit か Write で**。Bash のヒアドキュメントの中の node スクリプトでバックスラッシュやシングルクォートを含む文字列を置き換えると、エスケープが二重になって失敗しやすい（何度も失敗した）。台本の文字列の中にシングルクォートを書いて構文エラーを入れたこともある。直したら必ず構文を確かめる。
- **ステージに載った他人のファイルを巻き込まない**: 他のエージェントが `git add` だけして止まっていると、`git add <自分のパス>` → `git commit` でもその変更がコミットに入る。`git status --short` の 1 列目（ステージ）を確かめるか、`git commit -m ... -- <パス>` の形でパスを限ってコミットする。新しい（未追跡の）ファイルは `-- <パス>` だけでは入らないので、先にそのパスを `git add` する。
- **他のロールのファイルをコミットするのは「区切りの連絡」を受けてから**。`git status` で変更が見えても、書いている途中のことがある（ファイルの更新時刻が数分以内なら待つ）。
- **他のロールの報告は行き違う**。依頼と回答が交差したら、決定済みの D 番号で答える（例: tech-lead が上げた「Android Emulator」は D-046 で決定済みだった。lead-qa の「v1.2 を対象に」は S-001 と入れ違いだった）。
- **D-026 の裁定**: 03 と 04 の食い違いは、技術はテックリード、体験・UI の意図は企画オーナー。04 の作者は常駐していないので、04 の体験側は企画オーナーが直す。PM に上げずに振り分けてよい。
- **「対策」と「残存リスクの受け入れ」は別**: 対策は G0 の前に設計に入れる（G0 で攻撃される）。受け入れの判断（PI-008 など）は G0 の後。対策に副作用がある（I-035: ホーム画面に追加すると Safari と保存先が分かれる）ので、副作用への対策も同じく G0 の前に入れる。
- **先行レビュー**: 企画オーナーの下書きを、v1.2 を待たずに tech-lead・lead-qa に見せると手戻りが減る（S-001 と同じ考え方）。
- **メイン PM のメッセージには「返信不要」が多い**。返信は節目にまとめる。届けたい事実（衝突の解消、未コミットの指摘）は 1 通に短く。
- **PMO は status.json の正本の持ち主**。数値や課題の変更は PMO に頼む（自分で直さない）。PMO は decision_log や dev_log を自分で拾うので、依頼は「次の一手」の文面だけでよい。high の増減では同期しない（D-024）。
- **ID の種類**: PI はメイン PM への判断依頼（pm_inbox が正本）、I は課題（status.json）、QR は品質リスク（risk_register）、L は企画オーナーへの申し送り（subpm_board）、CK は QA の事前チェックリスト、P-LD は企画オーナーの提案（decision_log 提案欄）、D／S／T は決定（メイン PM／サブPM／TL の転記、3 桁）。**06 §16 のテスト可能性の要求 T-01〜15（2 桁）は decision_log の T-xxx とは別物**。
- **G0 の台本の約束**: 反証役は攻撃者ごとに 2 名（原文の精読と再現・影響と重大度。D-054 で 3 名から減らした）。確定は「反証しなかった数 > 票数の半分」（unverified は反証しなかった側）。票が同数（1 対 1 など）のものは「同数（tie）」として別扱いし、判定案でメイン PM に扱いを諮る。
- **待ちで全員が止まる**: 2026-11-08 11:09〜14:35、企画オーナーが「v1.2 完了」を送る前に止まり、lead-qa とサブPM はその連絡を待ったまま、メイン PM に起こされるまで誰も動かなかった（常駐エージェントはメッセージが来ないと動かない。D-054 で返事だけの往復を減らしていた）。**完了の連絡を待つ依頼には「返事が必要」と明記し、何を返すか（「v1.2 完了」と残りの状態など）を指定する**。次の段取りが他人の完了に懸かっているときは、その相手に「終わったら必ず知らせて」と書く。
- **裏で回した試算で止まる**（2026-11-08 14:40〜14:54）: 企画オーナーが裏で回した試算（ld15）は 14:38 に終わっていたのに、その完了では誰も起こされず全員が待機した。**数分で終わる試算・テストは前景で実行する。裏で回したときは、待機する前に結果のファイルの有無を確かめる**。 サブPM も、待っている相手が裏で何かを回していると分かったら、結果のファイルの更新時刻を確かめてから待つ。
- **利用上限（D-054）**: 2026-11-07 22:30 頃に利用上限で全体が止まり、企画ワークフローの最後の改訂が途中で終わった（D-053）。受領連絡など返事だけの往復をしない・頼まない、重いワークフローを同時に走らせない、ワークフローはおおむね 15 エージェント以内、上限に当たったら中断時点をコミットしてメイン PM に 3 行で報告。
- **scratchpad はセッションと一緒に消える**。PMO・QA は道具を `tools/pmo/`・`docs/qa/tools/` に移した。ワークフローの成果も `docs/pm/archive/` に書き出す（07 §3）。

## 6. 変更履歴
| 日時 | 版 | 内容 |
|---|---|---|
| 2026-11-07 22:10 | v0.9 | 初版（企画ワークフローの Revise 実行中に作成） |
| 2026-11-07 22:15 | v0.9.1 | D-049（提案の採否の記入）・D-050（コミット範囲の拡大）を反映 |
| 2026-11-07 22:17 | v0.9.2 | D-051（コミット範囲を docs/・tools/ 全体に単純化）を反映 |
| 2026-11-07 22:28 | v0.9.3 | D-052（07 v1.0）を反映: TEMPLATE の追加 3 項目、ダッシュボードの確認手順（Artifact read と版）、リポジトリ外に置かない規則、新しい道具（export_agent_results・id_latest・check_handover）、handover_check の起動の目安 |
| 2026-11-08 09:50 | v0.9.4 | D-053（v1.1 完了の扱い）・D-054（利用上限を避ける運用）を反映: G0 と引継書の検証を 15 エージェントに、S-002・T-006 |
| 2026-11-08 14:38 | v0.9.5 | 待ちで全員が止まった件（11:09〜14:35）の再発防止を暗黙知に |
| 2026-11-08 14:55 | v0.9.6 | 裏で回した試算で止まった件（14:40〜14:54）の教訓 |
| 2026-11-08 14:57 | v0.9.7 | ステージに載った他人のファイルを巻き込まない注意。G0 の起動依頼を送った（14:57） |

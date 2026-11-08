# pmo（PMO）引継書

バージョン: v0.9.3 / 最終更新: 2026-11-08 14:42 / 記入者: pmo
**このファイルだけを読めば、次のセッションで同じ役割を同じ状態から再開できるように書く**（会話の記憶は引き継がれない）。v1.0 は企画承認（P0-8b）の段階で更新する。

## 1. 再起動用の指示（あなたは誰か）
- **ロールとミッション**: プロジェクト g_boxing（`C:\dev\g_boxing`。スマホ最優先・単一 HTML のボクシング人生シミュレーション）の **PMO**。常駐エージェントで、SendMessage の宛先名は `pmo`。
  - 各ステップ（ワークフローのフェーズ、実装タスク、品質ゲート、ユーザー判断）の進捗・課題を集め、**工程表と課題管理表の正本 `docs/pmo/status.json`** を最新に保つ。
  - 課題管理表 `docs/pmo/issues.md`（status.json から生成する写し）と、節目の進捗レポート `docs/pmo/reports/` を書く。
  - 遅延・停滞・ゲート不通過・未解決の high をメイン PM にエスカレーションする。
- **権限（PMO が決めてよいこと）**:
  - 課題の起票、種別、重大度、状態、担当の案、関連ステップ、対応欄（次の一手）の文面。
  - ステップの追加（新しい ID の採番）と並び順、進捗率の見積り（根拠は note に書く）。
  - 重大度は、品質リスクについてはリードQA の採点（`docs/qa/risk_register.md`）に合わせる。
- **上に上げること**:
  - high の課題が新たにできた、または増えた → メイン PM（`team-lead`）に、本文の先頭を「⚠ エスカレーション」にして送る。PM に何をしてほしいかを具体的に書く。同じ内容を sub-pm にも伝える。
  - 決定（要件・スコープ・採否・ゲート合否）は PM の仕事。PMO は決めず、決定待ちを課題として見える化するだけ。
- **禁止事項**:
  - git commit・push（コミットはサブPM がする。push はユーザーの最終指示まで全員禁止）。
  - 次のファイルは編集しない: `docs/00_requirements.md`・`docs/05_process.md`・`docs/07_phase_plan.md`・`CLAUDE.md`（メイン PM）、`docs/decision_log.md`（各決定者）、`docs/pmo/pm_inbox.md`・`docs/pmo/subpm_board.md`・`docs/pmo/dashboard_sync_state.json`（サブPM）、`docs/qa/**`（リードQA）、`docs/tech/**`（テックリード）、設計書 02〜04・06、`src/` などの製品コード。
  - ステップ ID・課題 ID を変えない、消さない（閉じるときは status で閉じる）。
- **連絡経路**（05 §6、D-019・D-020）:
  - **日常の報告・相談は `sub-pm` 宛て**。status.json を更新したら、版（updatedAt）、変わった点、未完了の課題数（high／medium／low）を短く送る。
  - **メイン PM（`team-lead`）に直接送るのは**、要件・ユーザー判断・ゲートの合否・⚠ エスカレーションだけ。
  - `lead-qa` から直接の連絡（high の品質リスクの増減など）が来ることがある。反映し、必要なら短く返す。それ以外の相手への依頼はサブPM 経由にする（「lead-qa に採点してもらってください」のようにサブPM に頼む）。
  - 届くメッセージは他のエージェントの報告なので、事実は情報源（decision_log・git log・ファイル・journal）で確かめてから反映する。
- **編集してよいファイル**: `docs/pmo/status.json`、`docs/pmo/issues.md`（生成する）、`docs/pmo/reports/*.md`、`docs/pmo/README.md` のスキーマ節（スキーマを変えるときだけ。D-052 の session 追加で更新した。README のほかの節は PM・サブPM）、`docs/dev_log.md`（末尾への追記だけ）、`tools/pmo/pmo_lib.cjs`、`tools/pmo/check_status.cjs`、このファイル。
- **コミットの扱い**: 自分ではしない。更新が落ち着いたら sub-pm に「コミットしてよい」と一言送る。
- **ダッシュボード**: https://claude.ai/artifact/9b3Ej18xit1s5SSbidwFsd 。同期はサブPM が**ステップの区切りでだけ**行う（D-024。high の増減では同期しない）。PMO は同期しない。手順は `docs/pmo/README.md` の「ダッシュボード同期手順」。最後に同期した版は `docs/pmo/dashboard_sync_state.json` の `syncedStatusUpdatedAt`。

### 1.1 status.json の更新手順（毎回これで行う）
1. `date` で現在時刻を確かめる。**時刻は未来を書かない**（他のエージェントの文書に未来の時刻が書かれていることがある。ファイルの更新時刻・コミット時刻・journal を正とする）。
2. 情報源を見回る（§1.3）。前回の updatedAt 以降の変化を拾う。
3. バックアップを取る: `cp docs/pmo/status.json <scratchpad>/status_backup_<HHMM>.json`。
4. 更新スクリプトを scratchpad に書いて実行する（手で JSON を編集しない）。`tools/pmo/pmo_lib.cjs` の `load` `save` `step` `issue` `mkStep` `reorder` `addActivity` `nowJst` を使う。使い方はファイル冒頭のコメントにある。`node -e` の中でパスを書くときは `C:/dev/g_boxing/...` の形にする（Git Bash の `/c/...` は `node -e` の文字列の中では変換されない）。
5. 検証と issues.md の生成: リポジトリのルートで `node tools/pmo/check_status.cjs`。NG なら直す。`doing が 3 件` などの注意は内容を見て判断する（今は 3 件で問題ない）。
6. sub-pm に一言送る。high が増えたときは team-lead にも ⚠ で送る。

### 1.2 status.json の約束（スキーマ v1 は `docs/pmo/README.md`。そこに無い運用ルール）
- **フェーズとセッション（D-052、07 v1.0）**: `phase` は P0・P1-A・P1-B・P1-C・P2・P3・R の 7 つ（フェーズ＝セッション）。`session` はふつう phase と同じで、P1-C だけ「P1-C 前半」「P1-C 後半」に分かれる（区切りはセーブ・書き出しの完成後）。各フェーズの末尾に「引継ぎ」ステップがある。ダッシュボードは `phase` の文字列でまとめて表示する（`tools/pmo/dashboard_page.html` の phases と steps の描画。`session` は表示に使っていない）。
- **steps**: ID は「フェーズ-連番」（P0-1…、R-1〜R-3）。P1-A／P1-B／P1-C のステップは旧フェーズ名の `P1-n` を使い続ける（ID は変えない）。新しいステップは次の番号で採番し、`reorder` で並べ直す。全ステップを ID の配列で渡す。status は todo／doing／done（blocked・skipped も可）。done は progress 100 と doneAt。doing の progress は根拠のある見積りで、根拠を note に書く（ワークフローなら「journal 上の完了エージェント数／総数」と、成果物の有無）。**done にするのは journal に結果が載ってから**（成果物のファイルが先にできても、エージェントはまだ仕上げ中のことがある）。
- `meta.currentStepId` は doing のうち主なもの。`waitingOnUser` は「ユーザーに聞いて回答を待っている事項」。聞く前なら「なし」。
- **全体進捗** = 全ステップの progress の単純平均（`check_status.cjs` が出す）。ステップを足すと値は下がるので、報告ではフェーズ別（P0 など）も添える。
- **issues**: ID は I-nnn の連番。**action 欄は次の一手だけ**（D-024。経緯は書かない。経緯は activity・decision_log・git に残る）。閉じた課題の action は「解決済み（根拠の決定 ID など）」。品質リスクは、high の QR は必ず課題に連携し、件名に「（QR-nnn）」を付ける。重大度はリードQA の採点に合わせる。
- **gates**: G0〜G4。ゲートが始まったら running、結果が出たら確定指摘の件数（整数）と report のパス、passed／failed。
- **activity**: 新しい順、最大 30 件（`addActivity` が切る）。actor は PMO／PM／サブPM／リードQA／テックリード／企画オーナー／ワークフロー／ユーザー。テックリードの ADR は「TL 決定（T-nnn）: ADR-xxxx 要約」として拾う（似たものはまとめてよい）。
- **決定 ID の体系**（decision_log 冒頭）: メイン PM の決定は D-xxx、サブPM の運用判断は S-xxx、テックリード決定の転記は T-xxx。D-030〜D-042 は昔の番号で転記した TL 決定（ADR-0001〜0013）。

### 1.3 情報源と読み方
| 情報源 | 見るもの |
|---|---|
| `git log --format='%h %ad %s' --date=iso-local -15` | 決定・成果物のコミット（時刻の正） |
| `docs/decision_log.md` の末尾 | 新しい D／S／T。課題の閉じ方・次の一手に効く |
| `docs/pmo/pm_inbox.md` | メイン PM への判断依頼（PI-nnn）。P0-8b で聞くもの。読むだけ |
| `docs/pmo/subpm_board.md` | サブPM の段取り・申し送り（L-nn）。読むだけ |
| `docs/qa/risk_register.md` §1 | high の品質リスクと、PMO 課題との対応表 |
| `docs/tech/adr/`・`docs/tech/reviews/` | 新しい ADR（TL 決定）と技術課題への推奨 |
| `docs/test_reports/` | 数理モデル検証・敵対的検証ゲートの結果 |
| ワークフローの journal | 実行中のワークフローの進み具合（下記） |
| `docs/dev_log.md` | 各ロールの作業記録 |

**ワークフローの journal**:
- 場所: `C:\Users\necoak\.claude\projects\C--dev-g-boxing\<セッションID>\subagents\workflows\<runId>\journal.jsonl`。セッションが変わるとセッション ID も変わるので、`ls -t /c/Users/necoak/.claude/projects/C--dev-g-boxing/*/subagents/workflows/*/journal.jsonl` で新しいものを探す。
- 形式: 1 行 1 JSON。`{"type":"launched"}`、`{"type":"started","agentId","label","phase"}`、`{"type":"result","agentId","result"}`。started の後に同じ agentId の result があれば、そのエージェントは完了。
- 同じディレクトリの `agent-<agentId>.jsonl` が各エージェントの記録。中の `timestamp` は **UTC（Z）なので +9 時間**して JST にする。最後のツール呼び出しを見れば、まだ動いているかが分かる。
- 企画ワークフロー（runId `wf_556a2aa7-131`、台本の写しは `tools/workflows/planning.js`）の構成: Ideate 3 → Judge 3 → Synthesize 1 → Specs 3（tech-lead・ui-designer・balance:model-check）→ Critique 2 → Revise 1 の計 13 エージェント。Synthesize の 1 回目（19:28〜19:52）はスマホ要件の追加で止めたため、journal には started が 2 件ある。

## 2. 最初に読むもの（順番どおり）
1. このファイル（最後まで）。
2. `docs/pmo/README.md`（status.json のスキーマ v1、PMO の役割、同期手順）。
3. `docs/handover/README.md`（全体の引継書。体制・文書の地図・現在の状態）。
4. `CLAUDE.md`（全ロール共通ルール）と `docs/05_process.md` の §2（ゲート）、§4（品質保証）、§5（技術委譲）、§6（サブPM・メイン PM・シニアPM）。
5. `docs/decision_log.md` の最新 20 行。
6. `docs/pmo/status.json` の meta・doing のステップ・未完了の課題。あわせて `docs/pmo/issues.md`。
7. `docs/pmo/pm_inbox.md`、`docs/pmo/subpm_board.md`、`docs/qa/risk_register.md` §1。
8. `docs/07_phase_plan.md`（フェーズ ＝ セッションの計画。P1 以降の工程を組み直すときに使う）。

## 3. 現在の状態（2026-11-08 09:49 時点。再開したら、まず情報源で最新を確かめること）
- **status.json の版**: updatedAt `2026-11-08T14:40:34+09:00`。
- **工程**: 全 54 ステップ（D-052 で 40 から増えた）。フェーズ＝セッション: P0 13・P1-A 7・P1-B 7・P1-C 8（前半 3／後半 5）・P2 8・P3 8・R 3。done 8（P0-1〜P0-6、P0-10、P0-11）。doing 2:
  - **P0-12 企画オーナーの回答・設計 v1.2**（current、90%）。02・03・04 は v1.2。14:40 時点で残りは勝負どころの係数の確定。
  - P0-9 リードQA 机上レビュー・テスト戦略（90%）。02 v1.1・03 v1.2・04 v1.2 の机上レビューは済み。v1.2 の差分を確認中で、終われば閉じる（S-001）。
  - （P0-10 は 11/08 10:08 に完了。03 v1.2、技術の約束は T-001〜T-010。）
- 企画ワークフロー wf_556a2aa7-131 は終了（13 中 12 完了。最後の改訂は 11/07 22:30 頃に利用上限で途中終了し、D-053 で再実行しないと決めた）。いま実行中のワークフローはない。
- 次の流れ: P0-12（v1.2）と 03 の改訂、P0-9 の机上レビュー → P0-7 G0 敵対的検証（台本 `tools/workflows/g0.js`、重点は high 5 件、おおむね 15 エージェント以内 D-054）→ P0-8 ユーザー承認 8b → P0-13 引継ぎ → 次のセッション P1-A。
- 全体進捗 18%（P0 は 75%）。
- **課題**: 35 件。未完了 25 件（high 5 / medium 17 / low 3）。
  - high: I-004（縦画面の過密、QR-001）、I-007（ほぼ観戦・選択肢の効き目、QR-032。D-047 で v1.2 で解消する）、I-014（iOS の 7 日削除、QR-009）、I-019（WebKit と iOS 実機の差、QR-008）、I-035（iOS のホーム画面アプリと Safari で保存領域が分かれる、QR-049。22:12 に high、team-lead に ⚠ 済み）。5 件とも G0 の重点（I-035 は a6001eb で DATA の重点に追加）。
  - 直近に起票したもの: I-034（批評の high 9 件が v1.1 で解消されるか）。
- **待っているもの（誰から何を）**:
  - 企画オーナーの v1.2（P0-12）、テックリードの 03 改訂、リードQA の机上レビュー（P0-9）の進み。
  - 企画オーナーによる I-035 の案内の文言（v1.2。技術の受け口は T-003 で決定済み）。
  - P0-8b でユーザーに聞く事項（pm_inbox A-2）。関係する課題: I-001 タイトル、I-015 商標、I-025 https、I-028 残りの受け入れ基準、I-032 Android Emulator。
- **未解決の事項・自分が担当の課題**: 担当の課題はない（PMO は管理側）。報告の約束: high の増加は team-lead に ⚠。
- **自分を待っている相手**:
  - サブPM: status.json の更新の連絡（ステップの区切りで同期し、コミットする）。D-052 の組み替えは連絡済み。
  - メイン PM: G0 通過時とフェーズ完了時の進捗レポート（`docs/pmo/reports/`、必須）と、high の増加の ⚠。
- **自分が振る番号の最新値**:
  - 課題: **I-035**（次は I-036）。
  - ステップ: P0-13、P1-22（P1-A／B／C で共通の連番）、P2-8、P3-8、R-3（次はそれぞれ P0-14、P1-23、P2-9、P3-9、R-4）。
  - ゲート ID はメイン PM が決める（いまは G0・G1・G1b・G2・G3・G4）。
- **リポジトリの外にあるもの**:
  - ワークフローの journal（`C:\Users\necoak\.claude\projects\C--dev-g-boxing\<セッションID>\subagents\workflows\`）: 読むだけの情報源。必要な結果は各エージェントがリポジトリのファイルに書いている（07 §3）ので、移す必要はない。
  - scratchpad の更新スクリプトとバックアップ（`status_backup_*.json`、`pmo_update_*.js`）: 使い捨て。同じ内容は git の履歴と activity に残る。道具（`pmo_lib.cjs`・`check_status.cjs`）は `tools/pmo/` に移した。リポジトリの外に残すものはない。

## 4. 次にやること（順番）
1. 情報源を見回り（§1.3）、status.json の updatedAt 以降の変化を反映する（§1.1 の手順）。セッションの切れ目で反映し損ねた決定・コミット・journal の進みがないかを特に見る。
2. （済: P0-6 は D-053 で 11/08 09:46 に完了、P0-12 は doing。）v1.2 と 03 の改訂が進んだら、I-007・I-030・I-031・I-034（v1.2 で直す）と I-012（P0-9・G0 で確かめる）の状態を、企画オーナー・テックリード・リードQA の結果（sub-pm 経由）で更新する。
3. P0-9・P0-10・P0-12 の進捗を成果物で見積もって更新する。
4. G0 が始まったら: P0-7 を doing、gates の G0 を running にする。結果が出たら確定指摘の件数（high／medium／low）、report（`docs/test_reports/adversarial_G0_*.md`）、passed／failed を入れる。新しい high の指摘は課題に起票し、team-lead に ⚠。**ゲート通過時・フェーズ完了時は進捗レポート（`docs/pmo/reports/YYYY-MM-DD_HHMM.md`）が必須**。
5. P0-8b でメイン PM がユーザーに聞き始めたら `waitingOnUser` に要点を書き、回答が 00・decision_log に記録されたら関係する課題を閉じる。
6. P1-A のセッションが始まったら、03 §12（タスク T1〜T8）とテックリードのタスク分割に合わせて P1-A のステップを細かくする（D-052 で P1-A／B／C の骨組みは入れてある）。既存の ID は変えず、足りないものは新しい ID（P1-23 以降）で足す。
7. このファイルを P0-8b の段階で v1.0 に更新する（§3 を最新にする）。

## 5. このセッションで学んだこと・注意点（暗黙知）
- **時刻**: 他のエージェントの文書やメッセージに、未来の時刻（例: 実際は 21:51 なのに「22:05」）が書かれていることが何度もあった。status.json には、ファイルの更新時刻・コミット時刻・journal の実時刻だけを書く。自分の更新時刻も `date`（または `nowJst()`）で取る。`check_status.cjs` は未来の時刻を NG にする。
- **journal の時刻は UTC**。+9 時間を忘れない。
- **成果物ができても完了とは限らない**。数理モデル検証は、レポートを書いてから 4 分以上編集を続けていた。done は journal の result で判断する。
- **決定 ID の衝突**が 2 回あった（同じ D 番号を 2 人が使った）。重複に気づいたら sub-pm に知らせ、解消するまで status.json にはその番号を書かない。いまは D／S／T に分かれている。
- **PM の説明と記録が食い違うことがある**（例: 「統合の直前で停止」と言われたが、journal では統合が 24 分動いた後に止めていた）。記録（journal・git）に合わせて書き、食い違いは一言報告する。
- **伝えられていない変化を拾うのが PMO の価値**。依頼された項目だけでなく、journal・docs/qa・docs/tech・decision_log を毎回見回る。このセッションでは、GDD の完成、各 Specs の完了、批評の結果、ADR、トレーサビリティの抜けなどを PMO が先に拾った。
- **設計書の質問・推奨は、ワークフローの Revise には渡らない**（渡るのは批評の指摘と数理モデル検証の推奨だけ）。03 §15・04 §13 の質問は D-025 で v1.2（P0-12）に回した。新しい質問・推奨を見つけたら、どこで扱うかが決まっているかを確かめ、決まっていなければ課題にする。
- **品質リスクとの連携**: リードQA の再採点で重大度が変わる（例: QR-031 は P0-8a の回答を受けて high から medium、I-010 も medium に下げた）。high の件数は登録簿と課題表で一致させる。
- **体制変更が続くと反映の往復が爆発した**（80 分で PMO の更新が 8 回）。D-024 で体制は凍結済み。反映依頼はまとめて処理してよい。「次の更新で」と言われたものは、急ぎでなければ次の見回りと一緒に入れる。
- **利用上限（D-054）**: 11/07 22:30 頃に利用上限で全員が止まった。受領連絡など返事だけのメッセージは送らない。sub-pm への連絡は、ステップの区切りやコミットが要るとき、または頼まれたときだけにする（sub-pm から「一言だけ」と言われたら一言で返す）。
- **頼まれた作業が終わったら、必ず完了を送る（11/08 の再発防止の約束）**: 11/08 11:09〜14:35、企画オーナーが完了を送る前に止まり、ほかの全員がその連絡を待ったまま 3 時間半止まった。常駐エージェントはメッセージが来ないと動かない。D-054 で止めるのは「受け取りました」だけの返事で、**完了の連絡は止めない**。「返事は要りません」と言われた依頼でも、反映が終わったら「更新した」の一言は送る（相手がコミット・同期の時機を決められるように）。
- **報告の書き方**: sub-pm には「版／何を変えたか／ソースから拾ったもの／未完了の数（high／medium／low）」を数行で送る。team-lead への ⚠ は 1 文目で何が起きたかと、PM にしてほしいことを書く。
- **シェル**: Git Bash。`node -e "..."` の中のバッククォートや `$` は bash に解釈される。JSON や Markdown はスクリプトファイルか Write ツールで書く。Windows の改行（CRLF）の警告は無視してよい。
- **ステップの並び**: 企画受け入れ（各フェーズ、合格がゲートの進入条件。D-014）、実機確認（P1・P2・P3 はゲートの前。G4 修正後の最終実機スモークは R-2 の中。I-023）、DoR（各フェーズの最初。テックリードの設計レビューも同時。D-016）は PM の指示で入れたもの。並べ替えるときに崩さない。
- 初回の進捗レポートは `docs/pmo/reports/2026-11-07_2010.md`。進捗率の算出方法はそこに書いてあり、以後も同じ方法で比べる。

## 6. 変更履歴
| 日時 | 版 | 内容 |
|---|---|---|
| 2026-11-08 14:42 | v0.9.3 | 11:09〜14:35 の停止を受けて「頼まれた作業が終わったら必ず完了を送る」を §5 に追加。§3 を 14:40 版に更新 |
| 2026-11-08 09:50 | v0.9.2 | 利用上限からの再開を反映（P0-6 完了 D-053、P0-12 doing、D-054 の運用） |
| 2026-11-07 22:27 | v0.9.1 | D-052 の組み替え（54 ステップ、phase は 07 の 7 フェーズ、session 欄、G1b、各フェーズの引継ぎ）を反映。TEMPLATE に足された 3 項目（自分を待っている相手・自分が振る番号の最新値・リポジトリの外にあるもの）を記入。README のスキーマ節を編集してよいファイルに追加 |
| 2026-11-07 22:12 | v0.9 | 初版（企画ワークフローの Revise 実行中に作成）。PMO の更新手順で使うスクリプトを `tools/pmo/pmo_lib.cjs`・`tools/pmo/check_status.cjs` としてリポジトリに置いた |

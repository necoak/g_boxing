# ワークフローの成果の保存（docs/pm/archive）

ワークフローの各エージェントの最終回答は、そのままではセッションの記録（リポジトリの外）にしか残らない。07 §3「次のセッションが要るものはリポジトリの外に置かない」に従い、ここに書き出して残す。

| フォルダ | ワークフロー | 中身 |
|---|---|---|
| `wf_556a2aa7-131/` | 企画検討（台本 `tools/workflows/planning.js`、2026-11-07） | 企画案 3 本（designer-A 戦略・B ドラマ・C 観戦）＝ P0-3 の成果、審査 3 本（judge: player・tech・pmqa。採点・推奨の土台・移植案・致命的指摘）、批評 2 本（critic: consistency・experience。v1.1 の改訂に渡った指摘） |
| `wf_965e2c9d-a37/` | T1a-1 の実装（台本 `tools/workflows/impl_task.js`、args `tools/workflows/args/impl_T1a-1.json`、2026-12-04 20:11〜12-05 04:27。21:35〜01:02 は利用上限で止まり、同じ runId で再開） | **`result.json` が正**（ワークフローの返り値の `.result`。confirmed・specIssues・lowDeclined・unresolved・declaration・dev〔deviations・questions〕・fix・confirm・reviews）。各エージェントの最終回答: dev・review_<観点>・verify_<観点>・fix・confirm。`__attempt<n>_<id>.md` は再開の前の試み（多くは利用上限のエラーで、最終回答ではない） |
| `wf_899e4e42-f37/` | T1a-2 の実装（台本 `tools/workflows/impl_task.js`、args `tools/workflows/args/impl_T1a-2.json`〔4cd85b4〕、2026-12-05 06:35〜09:37 ごろ。13 エージェント、エラー 0、3 時間 2 分） | **`result.json` が正**（ワークフローの返り値の `.result`。T1a-1 と同じ項目）。各エージェントの最終回答: dev・review_<観点>・verify_<観点>・fix・confirm（再開は無く、試みは 1 回ずつ） |
| `wf_c87b0851-c30/` | T1b の実装（台本 `tools/workflows/impl_task.js`、args `tools/workflows/args/impl_T1b.json`〔e4b4f3d〕、2026-12-05 11:14〜13:31。13 エージェント、エラー 0、約 2 時間 17 分） | **`result.json` が正**（ワークフローの返り値の `.result`。T1a-1 と同じ項目）。各エージェントの最終回答: dev・review_<観点>・verify_<観点>・fix・confirm（再開は無く、試みは 1 回ずつ） |
| `wf_dce9ba70-66b/` | T1a-3 の実装（道具だけの小さいタスク。台本 `tools/workflows/impl_task.js`、args `tools/workflows/args/impl_T1a-3.json`〔776058f〕、2026-12-05 16:43〜19:11。11 エージェント、エラー 0、約 2 時間 28 分。観点は AC・BREAK・SEC・SPEC） | **`result.json` が正**（ワークフローの返り値の `.result`。T1a-1 と同じ項目）。各エージェントの最終回答: dev・review_<観点>・verify_<観点>・fix・confirm（再開は無く、試みは 1 回ずつ） |
| `wf_3aefa54d-88b/` | T1a-4 の実装（道具だけの小さいタスク。S-020。台本 `tools/workflows/impl_task.js`、args `tools/workflows/args/impl_T1a-4.json`〔e45bca9〕、2026-12-06 01:36〜04:55。9 エージェント、エラー 0、約 208 万トークン・3.3 時間。観点は AC・BREAK・SEC）。**仕様の版**: 全員が T1_spec v0.9.15（dde3133）の文を読んだ。01:41〜01:42 に作業ツリーにあったテックリードの追い（AC-T1a-17 の D の通る入力の訂正）は、どのエージェントも読んでいない（各 transcript の T1_spec を読んだ時刻で確認。開発者は 01:36〜、レビュアーは 02:38〜）。S-021 | **`result.json` が正**（ワークフローの返り値の `.result`。T1a-1 と同じ項目）。各エージェントの最終回答: dev・review_<観点>・verify_<観点>・fix・confirm（再開は無く、試みは 1 回ずつ） |

- 書き出し方（同じラベルが複数あるときは、最終回答の時刻が最も新しいものを `<ラベル>.md` に、ほかを `<ラベル>__attempt<n>_<id>.md` に書く。2026-12-05）: `node tools/workflows/export_agent_results.mjs <ワークフローの記録のフォルダ> docs/pm/archive/<runId> [ラベルの前方一致 ...]`。記録のフォルダは `~/.claude/projects/<プロジェクト>/<セッション>/subagents/workflows/<runId>/`。
- 内容は記録から機械的に取り出したもので、手を加えていない。統合された結果は GDD（docs/02）・03・04 にある。
- **失敗の記録**: 最後の改訂（lead-designer:revise、v1.1）は 2026-11-07 22:30 頃に利用上限で途中終了し、最終回答が無い（02 は v1.1 に改訂済み、03・04 は版の表記だけ）。再実行はしない（D-053）。残りは 03 をテックリード（P0-10）、02・04 を企画オーナー（P0-12）が引き取る。

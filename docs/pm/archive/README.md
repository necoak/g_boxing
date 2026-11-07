# ワークフローの成果の保存（docs/pm/archive）

ワークフローの各エージェントの最終回答は、そのままではセッションの記録（リポジトリの外）にしか残らない。07 §3「次のセッションが要るものはリポジトリの外に置かない」に従い、ここに書き出して残す。

| フォルダ | ワークフロー | 中身 |
|---|---|---|
| `wf_556a2aa7-131/` | 企画検討（台本 `tools/workflows/planning.js`、2026-11-07） | 企画案 3 本（designer-A 戦略・B ドラマ・C 観戦）＝ P0-3 の成果、審査 3 本（judge: player・tech・pmqa。採点・推奨の土台・移植案・致命的指摘）、批評 2 本（critic: consistency・experience。v1.1 の改訂に渡った指摘） |

- 書き出し方: `node tools/workflows/export_agent_results.mjs <ワークフローの記録のフォルダ> docs/pm/archive/<runId> [ラベルの前方一致 ...]`。記録のフォルダは `~/.claude/projects/<プロジェクト>/<セッション>/subagents/workflows/<runId>/`。
- 内容は記録から機械的に取り出したもので、手を加えていない。統合された結果は GDD（docs/02）・03・04 にある。

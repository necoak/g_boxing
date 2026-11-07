# model_check（試合・キャリアの数理モデルの試作エンジン）

- 由来: 企画ワークフロー wf_556a2aa7-131 の数理モデル検証（エージェント balance:model-check、P0-5、2026-11-07）が、GDD v1.0 の式をスクラッチに実装したもの。コードだけをリポジトリに写した（実行ログは含まない）。報告は `docs/test_reports/model_check_v1.md`。
- 位置づけ: 本番のコード（`src/`）ではない。G0 の BAL 観点の攻撃（`tools/workflows/g0.js` の `modelCheckDir` の既定）と、P1-A のバランス調整の出発点として残す（メイン PM、D-052 の段取り）。
- 実行: Node 22。`node run_all.js`（試合の統計）、`node run_career.js`（キャリア）など。出力は `results/`。
- 変更の約束: 既定値で元の結果が変わらないように足す（企画オーナーの試作 ld_tune を足すときも同じ。足した後に既定の設定で `results/` が変わらないことを確かめる）。

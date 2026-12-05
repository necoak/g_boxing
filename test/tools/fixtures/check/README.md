# tools/check.mjs のテスト用の入力（わざと違反させたもの）

- lint の対象外・tsconfig.node の対象外（T1_spec §1.4）。`*.test.js` の名前のファイルは置かない（AC-T1a-06）。
- `<規則>_bad.*` は違反を含む入力、`<規則>_good.*` は違反の無い入力。どのパスとして検査するかは test/tools/check.test.js が決める。
- `graph_*`・`tree_*` は小さなプロジェクト（LINT-07 の import グラフと、コマンドとしての動き）。

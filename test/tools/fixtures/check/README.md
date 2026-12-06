# tools/check.mjs のテスト用の入力（わざと違反させたもの）

- lint の対象外・tsconfig.node の対象外（T1_spec §1.4）。`*.test.js` の名前のファイルは置かない（AC-T1a-06）。
- `<規則>_bad.*` は違反を含む入力、`<規則>_good.*` は違反の無い入力。どのパスとして検査するかは test/tools/check*.test.js（と build.check.test.js）が決める。
- `graph_*`・`tree_*` は小さなプロジェクト（LINT-07 の import グラフと、コマンドとしての動き）。`graph_calc` は *.calc.js の依存方向（T1a-3 ②）。
- `ac15_*` は T1a-3 ② の網の入力（AC-T1a-15）。`ac15_runtime_*` は LINT-01 を実行時の文字で数える形（dist の script でも同じ結論になることを test/tools/build.check.test.js が確かめる）、`ac15_lint08_*` は LINT-08 の Math・Date・Intl・normalize・globalThis。1 行に 1 つ（`ac15_runtime_bad.js` の 13〜14 行の文は行の継続で 2 行、`ac15_lint08_bad.js` の 28〜29 行と 30〜31 行の文は "1." と改行で 2 行）。
- T1a-3 の直し（レビューの指摘）で足した行は、どのファイルも終わりに足した（前の行番号は変えない）: `ac15_runtime_bad.js` の 15〜18 行（大文字の 16 進・テンプレートの http-equiv・await の後のテンプレート）、`ac15_lint08_bad.js` の 19〜31 行（識別子 global、スプレッドの "..."、プロパティの位置の Math・Date・Intl、数の "1." と改行の後の識別子）、`ac15_lint08_good.js` の 8〜11 行（プロパティの global、"Math ." の空白、スプレッドの名前 normalize）。
- T1a-4 ② の網（AC-T1a-17）で、通る入力から落ちる入力に移した行は、移した先の終わりに足した: `ac15_runtime_good.js` の 7 行目（タグ付きのテンプレート。A で戻した形が当たる）は `ac15_runtime_bad.js` の 19 行目に、`ac15_lint08_good.js` の 11 行目（スプレッドの `...normalize`。G で語の normalize がどの形でも当たる）は `ac15_lint08_bad.js` の 32 行目に。`graph_helpers` は test/helpers の依存方向（T1a-4 の F）、`tsc_names_*.js` は H の tsc の網（純粋な層の tsc の設定で DOM・Node の名前が落ちる）の入力。T1a-4 ② の入力の多くは test/tools/check_nets.test.js などの中に 1 行ずつ書いた。
- T1a-5a ① の tsc の網（AC-T1a-18。test/tools/check_tsc.test.js の ⑦・⑧）: `tsc_reference_lib.js`（2 行目に `/// <reference lib="dom" />`）と `tsc_reference_types.d.ts`（1 行目に `/// <reference types="node" />`）は逆の例、`tsc_plain.js`・`tsc_plain.d.ts` は reference の行を除いた同じ形の対照。どれも本物の tsconfig.core.json を継いだ一時の設定の files に 1 つだけ置いて `--listFilesOnly` を流す。

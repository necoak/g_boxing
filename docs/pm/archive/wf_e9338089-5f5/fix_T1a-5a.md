# fix:T1a-5a（ワークフローのエージェントの最終回答）

- 記録: wf_e9338089-5f5 / agent-a8549028685a8789e
- フェーズ: Fix
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T06:29:06.180Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "fixed": [
    {
      "id": "BREAK-01",
      "how": "test/tools/check_t1a5a.test.js の ⓪ に、新しいテストを 1 つ足した。題は「LINT-05: 和の今の読み方の側。style の中の \"<!--\" と、title・textarea の中の \"<!--\" の後の :hover は 1 件（T1a-4 で落ちた形）」。\n\n入力は次の 4 つで、期待はどれも手で書いた ['LINT-05:2:@media (hover: hover) の外の :hover']。\n- `<style><!-- a:hover { color: red; } --></style>`\n- `<style>/* <!-- */ a:hover { color: red; }</style>`\n- `<title><!--</title><style>a:hover { color: red; }</style>`\n- `<textarea><!--</textarea><style>a:hover { color: red; }</style>`\n\n再現の確かめ（WORK\\FIX\\repo の写しで、BREAK_verify\\mutate2.mjs を使った）:\n- 前は MG（LINT-05 の和を T1a-3 までの読み方だけにする）で test/tools が 455/455 合格だった。今は MG で fail 1 になり、落ちたのはこの新しいテスト。\n- 逆向きの MF（今の読み方だけ）は、前からある 4833723 の形のテストが落とす。\n- 和の両側がテストで固定された。"
    },
    {
      "id": "BREAK-04",
      "how": "test/tools/check_t1a5a.test.js に、新しいテストを 3 つ足した（既存のテストの題は変えていない）。\n\n(1) ⓪「通る: タグの読みは名前が meta のタグだけ。…」\n- 入力: `<link title=\">\" http-equiv=\"refresh\" content=\"0\">` と `<div title=\">\" http-equiv=\"refresh\"></div>`\n- 期待: どちらも []\n- XC（meta 以外も当てる）で落ちる。\n\n(2) ⓪「タグの読み: http-equiv が 2 つあり 2 つ目が refresh の meta も 1 件（開発者の決め。…）」\n- 入力: `<meta title=\">\" http-equiv=\"x\" http-equiv=\"refresh\">`\n- 期待: [META_REFRESH] の 1 件\n- XK2（最初の http-equiv だけを見る）で落ちる。\n- 逆の並び（refresh が先）は XK2 でも 1 件なので、区別できない。そのため入れなかった。\n- 注意: このテストは、仕様に決まりの無い開発者の決め（どれか 1 つが refresh なら当てる。ブラウザより広い、誤検知の側）を固定したもの。テックリードが「最初の 1 つ」に決めたら、期待は [] に変わる。コメントにもそう書いた。\n\n(3) ①「通る: 2 本の斜線の行のコメント（\"// <reference\"・\"//<reference\"）は reference の指示ではないので誤り 0 件」\n- 入力: src/core/x.js の `// <reference lib=\"dom\" />` と `//<reference types=\"node\" />`\n- 期待: []\n- MQ2（`/^\\/\\/\\/?\\s*<reference\\b/i`）で落ちる。\n\n写しでの壊し試験: XC・MQ2・XK2 はどれも fail 1 になり、落ちたのは上の新しいテスト。前は 3 つとも 455/455 で合格していた。"
    },
    {
      "id": "AC-03",
      "how": "test/tools/check_tsc.test.js の ⑥ の期待を書き換えた。\n- 前: `files.slice(5)`\n- 後: 外になる 9 つのパスを、入力の並びで文字の at(...) で並べた（lib.dom・lib.webworker・lib.scripthost・sub/lib.es2015・lib.es2015.x/y・@types/node/index.d.ts・test/types/x.d.ts・srcx/a.js・other/lib/lib.es2015.d.ts）。\n- コメントは「外は次の 9 つ」にした。\n\n読みやすさの直しで、振る舞いは前後で同じ。そのため再現のテスト（前は落ちる）にはあたらない。\n\n確かめ（FIX\\mutate_tsc6b.mjs。写しの check_tsc.test.js をその場で壊し、⑥ だけを流して元に戻す）:\n- 手を加えない M0: 合格\n- AC_verify と同じ M1〜M4: どれも fail 1\n- 強さは前と同じ。"
    }
  ],
  "notFixed": [],
  "checkGreen": true,
  "checkTable": "C:\\dev\\g_boxing で `npm run check` を流した（全段。E2E も含む）。終了コードは、パイプを通さずに取った値で 0。\n\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 2.7 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 10.5 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 36.8 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4173（既定）。60 passed |\n| 合計 | 50.2 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n件数とファイル:\n- ユニットは tests 636・pass 636・fail 0。前の回は 632 で、新しいテスト 4 つの分が増えた。\n- LINT-11 は合格（警告 0 件）。\n- 行数: check_t1a5a.test.js は 226 行、check_tsc.test.js は 221 行。どちらも 600 行以下。\n- 足した行は 120 字以内。120 字を超える行は、前からあるものだけ。\n\n道具（tools/check*.mjs）は変えていない。\n- 直しの前と後の SHA-256 は 6 ファイルとも同じ（FIX\\tools_sha_before.txt と tools_sha_after.txt の diff が空）。\n- そのため、今回は次を流し直していない: DEF-005 の道具（def005_html_forms.mjs）、c2・c5 の通しの形、dist の SHA-256。\n- これらの結果は前の回のまま。\n\n壊し試験:\n- 場所は写し WORK\\FIX\\repo（SOURCE_DATE_EPOCH=86400）。\n- 手を加えない写しの test/tools は 459/459 で合格（前は 455。新しいテストが 4 つ）。\n- BREAK_verify\\mutate2.mjs の 5 つの壊し方は、どれも fail 1（exit 1）。\n\n| 壊し方 | 落ちたテスト |\n|---|---|\n| MG（LINT-05 を T1a-3 までの読み方だけにする） | 新しい「LINT-05: 和の今の読み方の側…」 |\n| MF（今の読み方だけにする） | 前からある「LINT-05: 属性値の中に閉じたコメントがある style…（4833723 で落ちた形）」 |\n| XC（meta 以外のタグも当てる） | 新しい「通る: タグの読みは名前が meta のタグだけ…」 |\n| MQ2（// <reference も当てる） | 新しい「通る: 2 本の斜線の行のコメント…」 |\n| XK2（最初の http-equiv だけを見る） | 新しい「タグの読み: http-equiv が 2 つあり…」 |\n\ncheck_tsc ⑥ の壊し試験（FIX\\mutate_tsc6b.mjs）:\n- M0 は合格。M1〜M4 はどれも fail 1。\n- 写しの check_tsc.test.js は元に戻した（cmp で作業ツリーと同じ）。\n\n記録（どれも消していない）:\n- C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\FIX\\check_fix_r1.txt と check_fix_r1_exit.txt（npm run check の出力と終了コード）\n- 同じ FIX の下の mutate_fix.txt（写しの基準と 5 つの壊し方）\n- 同じ FIX の下の baseline_tools.txt（写しの test/tools の TAP）\n- 同じ FIX の下の mutate_tsc6b.mjs・mutate_tsc6b.txt\n- 同じ FIX の下の probe_fix.mjs・probe_tree.txt（新しい入力の作業ツリーの結果）\n- 同じ FIX の下の two_tests.txt（直した 2 つのテストのファイルだけを流した結果。24/24）\n- 同じ FIX の下の tools_sha_before.txt・tools_sha_after.txt\n\n【S-019】作ったジャンクションは 1 つ。消していない。片付けはサブPM に任せる。\n- C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\FIX\\repo\\node_modules\n- 指す先は C:\\dev\\g_boxing\\node_modules（PowerShell の New-Item -ItemType Junction で作った）。\n- 写し FIX\\repo と、元の道具の写し FIX\\orig も、そのまま置いてある。",
  "filesChanged": [
    "test/tools/check_t1a5a.test.js",
    "test/tools/check_tsc.test.js"
  ]
}
```

## 最後のテキスト

Now run the two test files on the real tree.

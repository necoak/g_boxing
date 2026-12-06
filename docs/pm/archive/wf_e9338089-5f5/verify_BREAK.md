# verify:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_e9338089-5f5 / agent-a9b880324fe5c6467
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T06:21:41.483Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "BREAK-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（<V> = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\BREAK_verify）。\n- 自分の写し <V>\\repo（npm ci 済み）に MG（LINT-05 の和を T1a-3 までの読み方だけにする）を当てた。\n  - test/tools は 455/455 で合格（<V>\\mutate2_out.txt）。\n  - `SOURCE_DATE_EPOCH=86400 npm run check -- --skip=e2e` は exit=0・632/632（<V>\\check_MG.txt。パイプを通さずに spawnSync の status を取った）。\n- MG の下で次の 4 つが 0 件に戻る（<V>\\in_b01_MG.txt）: `<style><!-- a:hover … --></style>`・`<style>/* <!-- */ a:hover…</style>`・`<title><!--</title><style>a:hover…`・`<textarea><!--</textarea><style>a:hover…`。\n  - MG を当てないときは、作業ツリーも HEAD 4416755 も各 1 件。4833723 は 0 件（<V>\\in_v_tree.txt・in_v_head4416755.txt・in_v_old4833723.txt）。\n  - テストにある `<style title=\"x<!--y-->\">` は MG の下でも 1 件のまま。テストが見ているのは T1a-3 までの読み方の側だけ。\n- 逆向きの MF（今の読み方だけにする）は、check_t1a5a の LINT-05 のテストが落とす。\n\n判断:\n- 仕様 ⓪ は「LINT-01・05・09 を両方に当てて和にする」と名指ししている。その LINT-05 の和の片側を壊しても、全段が合格する。\n- これは guidelines §7.5 の壊し試験の「不足」で、AC-T1a-04（規則ごとに、違反を含む入力で落ちるテスト）の不足。\n- T1a-4 で落ちるようになった形が、黙って通るようになりうる。DEF-005 の道具は LINT-09・01 しか比べないので、この後退を拾えない。\n- 許されたパス（check_t1a5a.test.js）で直せる。\n- 重大度は medium のまま。製品の後退ではないが、仕様が名指しした和の片側が確かめられていない。\n\n補足:\n- 比べた head4416755・old4833723 は開発者が作った写し。tools/*.mjs が `git show` の中身とバイト単位で一致することを確かめてから使った。\n- 自分はジャンクションを作っていない。"
    },
    {
      "id": "BREAK-02",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（<V> = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\BREAK_verify）。\n\n件数（<V>\\in_v_tree.txt・<V>\\in_b23_ME.txt）:\n| 形 | 開発者の和（行と文言ごとに多い方） | 鍵を位置と文言にした仕様の字面の和（ME） |\n|---|---|---|\n| (a) | 1 | 2 |\n| (b) | 3 | 4 |\n| (c) | 2 | 3 |\n\nME を当てると test/tools は 453/455 になる（<V>\\mutate2_out.txt）。落ちるのは次の 2 本。\n- T1a-4 の check_nets.test.js:255〜260 の SEC-02 のテスト（`<!--!>` の形で、入口が 1 件という期待）。\n- 開発者の和のテスト。\n\n`<!--!>` の形の期待は、T1_spec には無く（grep で 0 件）、T1a-4 のテストにだけある。\n\nどちらに作っても仕様と食い違う。\n- 仕様の字面（同じ位置で同じ文言は 1 件）どおりに作ると、T1a-5a の後も満たすはずの T1a-4 のテストが落ちる。\n- 開発者の和だと、本当のタグの数より少なく数える。\n- 2 つの読み方は、同じタグを違う位置で当てることがある。そのため「同じ位置で同じ文言は 1 件」と「1 つのタグで 1 件」が両立しない。開発者が仕様どおりに作っても直らない、仕様の穴。\n\n重大度は low に下げる。\n- どの入力でも合否は変わらない。和は読み方ごとの最大なので、どちらかの読み方が当てる形は必ず落ちる。\n- npm run lint の表示は同じ。runSourceCheck（check.mjs 523〜531 行）が、規則・ファイル・行・文言で 1 つにまとめる。\n- 違うのは lintFile の件数だけ。\n\n網の穴ではない（件数だけの話。実行時の後ろ盾や CSP の区別は関係しない）。T1c-1 のコードには直に効かない。"
    },
    {
      "id": "BREAK-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（<V> = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\BREAK_verify）。\n\n件数（<V>\\in_v_*.txt・<V>\\in_b23_ME.txt）:\n- `<meta title=\"<meta \" http-equiv=\"refresh\" content=\"0\">` と `<meta content=\"<meta x\" http-equiv=\"refresh\">` は、作業ツリーで LINT-01 の meta refresh が 2 件。\n- HEAD 4416755 と 4833723 は 1 件。\n- 和の鍵を位置にした ME でも 2 件。和の決まりとは関係ない。\n\n原因（<V>\\b03_out.txt）:\n- htmlExternalHits の当たりは、位置 0 と 13 の 2 つ。\n- readHtmlTagsEverywhere が、title の値の中の位置 13 からもタグを読む。名前は meta、属性は `\"`・http-equiv・content。\n\n仕様の穴とした理由:\n- 仕様 ⓪ は手順を決めている（受け取った文字に readHtmlTagsEverywhere を当て、タグの始まりの位置に当たりを足す）。\n- どの「<」からも読むのは、属性値に隠れたタグを拾うための設計。\n- その手順そのものが 2 件を出すので、開発者が仕様どおりに作っても「1 つのタグで 1 件」にならない。\n- 属性値の中から始まるタグを除くと、隠れたタグの見逃しを作りうる。どちらにするかはテックリードが決める。\n\n重大度は low。\n- 増える側（誤検知の側）で、合否は変わらない。\n- npm run lint の表示は、行と文言で 1 行にまとまる。\n- dist は同じ文言を 1 件にまとめるので、効かない。\n\n網の穴ではない。T1c-1 のコードには直に効かない。"
    },
    {
      "id": "BREAK-04",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（<V> = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\BREAK_verify）。\n\n次の 3 つの変更は、どれも test/tools が 455/455 で合格のまま（<V>\\mutate2_out.txt。<V>\\mutate2.mjs が試験ごとに元に戻す）。\n- XC: `tag.name !== 'meta'` の条件を外す。\n- MQ2: `/^\\/\\/\\/?\\s*<reference\\b/i` にする。\n- XK2: 最初の http-equiv だけを見る。\n\n今の作業ツリーの件数（<V>\\in_v_*.txt）:\n- `<link title=\">\" http-equiv=\"refresh\" content=\"0\">`: 0 件\n- `<div title=\">\" http-equiv=\"refresh\"></div>`: 0 件\n- src/core/x.js の `// <reference lib=\"dom\" />`: 0 件\n- `<meta title=\">\" http-equiv=\"x\" http-equiv=\"refresh\">`: 1 件（HEAD 4416755・4833723 は 0 件）\n\n判断:\n- 仕様 ⓪ の「名前が meta」と、① の `/// <reference` の条件が、通る側のテストで固定されていない。\n- guidelines §7.5 の壊し試験と、AC-T1a-04 の「違反の無い入力で通るテスト」の不足にあたる。\n- どれも誤検知の側で、落ちるべき形は通さない。重大度は low。\n- 許されたパスで直せる。\n- http-equiv が 2 つある形の決め（どれか 1 つか、最初の 1 つか）は、仕様に書いていない。今の決め（当てる。ブラウザより広い）をテストで固定するのは任意でよい。"
    },
    {
      "id": "BREAK-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（<V> = C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\BREAK_verify）。\n\n件数と通しの結果:\n- 改行をまたぐタグのイベント属性は、作業ツリー・HEAD 4416755・4833723 のどれでも 0 件（<V>\\in_v_*.txt・<V>\\in_b05_*.txt）。\n- 写しの src/index.html の `<div id=\"app\"></div>` の後に `<a⏎title=\"x\"⏎onclick=\"x()\">a</a>` を入れると、`SOURCE_DATE_EPOCH=86400 npm run lint` は exit=0。dist の検査も合格（<V>\\lint_forms_out.txt）。\n- 1 行の c2 は exit=1（同じファイル）。\n\n境目はレビュアーの題より広い（<V>\\in_b05_tree.txt）。\n- 行の正規表現 `/<[a-z][^<>\\n]*\\son[a-z]+\\s*=/i` が当たるのは、`on…=` の直前の改行が 1 つで、字下げの無い形（`<a title=\"x\"⏎onclick=…>`）だけ。\n- 次の形はどれも 0 件。\n  - 字下げした続きの行: `<a title=\"x\"⏎  onclick=…>`・`<button⏎  type=\"button\"⏎  onclick=\"go()\">`\n  - タグ名の後で改行した形: `<a⏎  title=\"x\" onclick=…>`\n- 整形でふつうに書く複数行のタグは、全部見ない。\n\n範囲と類:\n- ⓪・① の外で、4833723 から同じ。後退ではない。\n- 類 F は「属性値に `<` を含むタグ」なので、属性値に `<` の無い形は入らない。\n- 属性値に閉じたコメントを含み、改行をまたぐ `<a title=\"x<!--⏎y-->\" onclick=…>` も和では拾えない。ただし 4833723 でも 0 件。\n\n実行時の後ろ盾: CSP が止めるもの。\n- script-src はハッシュだけで、'unsafe-inline' も 'unsafe-hashes' も無い（guidelines §4.2）。インラインのハンドラーは動かない。\n- 決定性・CSP が止めない遷移・テストの網のどれでもない。\n\nT1c-1 のコードへの効き方:\n- src/index.html に直に効きうる（複数行の整形）。\n- ただし CSP がハンドラーを止め、E2E で効かないことが見える。\n\n行き先はテックリードが決める（T1a-5b でタグの読みの属性名で見るか、既知の見逃しの類に足すか）。重大度は low。"
    }
  ]
}
```

## 最後のテキスト

Under MG the four forms drop to 0 (only the existing test's form stays at 1). The `<!--!>` form isn't in T1_spec; let me check for a `--!>` variant and in the T1a-4 review.

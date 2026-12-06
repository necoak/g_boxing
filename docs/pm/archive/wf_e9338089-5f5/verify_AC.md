# verify:AC（ワークフローのエージェントの最終回答）

- 記録: wf_e9338089-5f5 / agent-a374a38b3c70db551
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T06:08:18.690Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "AC-01",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。作業ツリーの写し（AC_verify\\repo。npm ci 済み）を別に写した AC_verify\\mut_lit で、htmlUnion を仕様の字面どおりの `uniqueHits(htmls.flatMap((h) => scan(h)))` に置き換えた（scripts\\mutate_literal.mjs）。check_t1a5a・check_nets・check・check_lex・check_dist_nets の 116 件を流した結果は次のとおり（tap_repo.txt・tap_mut_lit.txt）。\n- 元のまま: 116 件すべて合格。\n- 字面どおり: fail 2。落ちたのは、check_nets.test.js:255 の「T1a-3 までの読み方より隠す所を増やさない」（期待 2 件、実際は入口の行が 2 つで 3 件）と、check_t1a5a の「和は行と文言ごとに…」（104 行）だけ。AC-T1a-18 の入力のテストは、どちらの和でも全部合格した。\n\ncheck_nets.test.js は、impl_T1a-5a.json の allowedPaths に入っていない（check_t1a5a の行に「check_nets.test.js〔553 行〕…には足さない」とある）。そのため、仕様の字面（今の uniqueHits の決まり）と「AC-T1a-01〜17 を満たしたまま」は、両立しない。開発者が仕様どおりに作っても直らないので、specIssue とした。\n\n重大度は medium から low に下げた。理由は次のとおり。\n- lintFile を使うのは runSourceCheck（check.mjs:523）だけ。そこで規則・ファイル・行・文言ごとに 1 つにまとめる。\n- 写しの mini2（a・meta の 1 行と 2 行の形）で、本物の CLI の出力を比べた。作業ツリーと字面どおりの和で、表示と exit 1 は完全に同じだった（mini2_repo.txt と mini2_mut_lit.txt の diff が無い）。\n- 違うのは lintFile の件数（2 件と 3 件）だけで、ゲートの結果は変わらない。\n\n仕様の書き直し（実装の決まりを追認するか、check_nets の期待の変更を allowedPaths で許すか）は、テックリードが決める。\n\nS-020 の 2 点:\n- 網の穴ではない。和の数え方の食い違いで、どちらの和でも検出は減らない。実行時の後ろ盾や CSP の議論には当たらない。\n- T1c-1 のコード（src/index.html）への効き目は無い。表示が同じなので、当たったときに出る行も同じ。"
    },
    {
      "id": "AC-02",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。自分で作った写しで確かめた。4833723 と 4416755 の tools/*.mjs を git show で書き出し、node_modules はジャンクションでつないだ。この 2 つと作業ツリーの lintFile を並べた（scripts\\probe_union.mjs、probe_union.txt）。\n\n入力 `<meta title=\"<!--\"><!--!><meta http-equiv=\"refresh\" content=\"0\"><i title=\"-->\">` の結果:\n- 4833723・4416755: LINT-01:1 の meta refresh が 1 件。\n- 作業ツリー: 2 件。\n\n2 行に分けた形:\n- 4833723: 1 行目だけ。\n- 4416755: 2 行目だけ。\n- 作業ツリー: 1 行目と 2 行目。\n\na の 2 行の形も、作業ツリーは入口の行を 1 行目と 2 行目に出す。check_t1a5a.test.js:123-128 は、これを期待として固めている。\n\n本物の CLI でも確かめた（mini1_lint.txt）。1 行の形は表示が 1 行にまとまる。2 行の形は、1 つのタグに src/b.html:1 と :2 の 2 行が出る。\n\n原因は、読み方ごとの htmlExternalHits で分かった。T1a-3 までの読み方だけで、すでに 2 件出る。\n- 属性値の中の `<!--` から `<!--!>` までを空白にした文字では、行の正規表現が前の `<meta` から `[^>]*` で次の meta の http-equiv まで届き、@0 で当たる。\n- タグの読みは、本当の refresh のタグの @25 で当たる。\n- つまり、仕様の前提（「行の正規表現の当たりも位置はタグの始まりなので、1 つのタグで 1 件〔同じ位置で同じ文言〕」）がこの形では成り立たない。\n- 和の決め方によらず起きる。開発者は、仕様の決まり（同じ位置で同じ文言は 1 件）に従っている。タグ単位にまとめる決まりは仕様に無い。同じ行の 2 つのタグを 1 件にすると、twoTags の 2 件が崩れる。\n\nそこで specIssue とした。調べたどの入力でも、作業ツリーの当たりは 2 つの旧版の当たりを含んでいる。増える側（誤検知）だけで、後退ではない。low が妥当。\n\nS-020 の 2 点:\n- 網の穴ではなく、数えすぎ。meta refresh は CSP が止めない遷移だが、ここは検出が増える側なので、実行時の後ろ盾の議論には当たらない。\n- T1c-1 のコード（src/index.html）への効き目は無い。属性値に `<!--` を書き、その後に `<!--!>` を置く形を書かない限り出ない。出ても表示の行が増えるだけ。\n\n仕様の例外（既知の誤検知）にするか、文を弱めるかは、テックリードが決める。"
    },
    {
      "id": "AC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "事実は再現できた。check_tsc.test.js:185 の期待は `files.slice(5)` で、外になる 9 つのパスを文字で並べていない。183 行のコメントは「期待（手で書いた）」と言っているが、期待の値は入力の並びの位置から作っている。この食い違いは、読んだソースの中で確かめられる。\n\n指摘の題の「開発者の報告（外になる 9 つを手で書いて比べる）」は、報告の本文が見つからず、確かめていない。\n\n強さは足りている。写しで outsideAllowed を 4 通りに壊し、⑥ だけを流した（scripts\\mutate_tsc6.mjs、mutate_tsc6_2.txt）。どの形でも ⑥ は落ちた。\n- M1: src を道の /src/ で見る\n- M2: lib のフォルダの下のフォルダを許す\n- M3: lib のフォルダを見ず、名前だけで見る\n- M4: lib.dom も許す\n\n手を加えない形は合格した。黙って通る形は無く、重大度は low のまま。\n\n⑥ は AC-T1a-18 の表の入力ではない。期待も、道具の定数から作ったものではない。AC-T1a-18 に反してはいない。読みやすさの直しで、外になる 9 つを文字で並べれば済む。allowedPaths の中（test/tools/check_tsc.test.js）で直せるので、specIssue ではない。\n\n【作ったもの（S-019。消していない）】\n- ジャンクション: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-5a\\AC_verify\\old_4833723\\node_modules と、同じ所の AC_verify\\old_4416755\\node_modules。どちらも AC_verify\\repo\\node_modules を指す。\n- そのほか AC_verify の下に作ったもの: repo（写しと npm ci）、mut_lit（写しと npm ci。htmlUnion を書き換えた）、mini1・mini2（CLI の確かめ用の小さな根）、scripts、各 txt。\n- AC_verify\\repo\\test\\tools\\zz_mut_tsc_0〜4.test.js（壊した写しのテスト）を置いたままにした。この写しで npm test・npm run check を全部流すと、偽の失敗が出る。"
    }
  ]
}
```

## 最後のテキスト

Now run the tests with the literal mutation and on the unmodified copy.

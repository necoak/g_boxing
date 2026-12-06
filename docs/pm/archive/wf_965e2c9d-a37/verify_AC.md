# verify:AC（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a277b0b66800d3538
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T18:01:57.780Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "AC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。使い捨てのコピー C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\out1 で `node tools/build.mjs --out docs` を実行すると、終了コード 0 で「ビルド完了（本番）」と出た。docs/ のファイルは 387 から 2（build-report.json・index.html）に減った（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\out1_docs.log）。\n\n原因はコードのとおり。assertSafeOutDir が拒むのは、根・根の上・package.json か .git を直下に持つフォルダだけで、それ以外は prepareOutDir が rmSync で中身を全部消す。build.test.js の『安全なら前の中身を消す』も、この広い定義をそのまま固めている。\n\n重大度を high から medium に下げた理由:\n- 既定（npm run build・lint の dist）では起きない。\n- --out は 03 §10.2 に無い、開発者が足した引数で、使うには既存のフォルダを明示する必要がある。\n\nそれでも medium は残る理由:\n- 実際に起こりうる打ち方がある。例: D-064 の道具の出力置き場の `--out out`、記録用の `--out docs/test_reports`。\n- 未追跡の docs は取り戻せない。\n\n--out は仕様の外なので、出力先を絞るのは開発者が直せる（specIssue=false）。"
    },
    {
      "id": "AC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。調べの spec（vf_poll.spec.mjs）を 4 プロジェクトで 1 つずつ回した（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_poll.log）。\n- 300ms 後に真になる文字列の述語: iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium の 4 つとも「page.waitForFunction: EvalError … unsafe-eval」で落ちた。網にも『CSP 違反: script-src eval』が記録された。\n- 同じことを関数の述語で待つ: 4 つとも ok。\n- すでに真の文字列の述語: 4 つとも ok。今の AC-T1a-08 は満たしている。\n\nスモークでも確かめた:\n- boot.js の app:ready を setTimeout(…, 200) にすると、iphone13-webkit のスモークは 2 件とも EvalError で赤。\n- スモークの待ちを `() => performance.getEntriesByName('app:ready').length === 1` に変えると、tsc -p tsconfig.node.json は 0 で通り、スモークは 2 passed。\n\n今は落ちないが、すぐ表に出る潜在の欠陥:\n- 03 §5.1 の手順 12 は「最初のシーンが入力を受け付けたら」mark する。\n- fixtures.mjs の先頭の注記（ブラウザの中の部分は文字列で渡す）が、全 E2E の書き方として待ちの失敗を招く。\n\n関数の述語で直せる（型も通る）ので、開発者の担当。"
    },
    {
      "id": "AC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。コピー m1 の fixtures.mjs から context.route の塊を外し、fixtures.spec と smoke を 4 プロジェクトで 1 つずつ回すと、各 12 passed（test.fail の 5 件は期待どおりに落ちた）（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_noroute.log）。\n\n緑のままの理由:\n- page.on('request') が external に記録するので、「落とす」は保たれる。\n- 「止める」は確かめていない。『確かめ』の toBe('error') は、example.invalid が名前を引けないので route が無くても成り立ち、意味をなしていない。\n\n区別できる試験（Q1: 届く別オリジンへの no-cors の fetch）の結果:\n- route あり: 4 プロジェクトとも rejected（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_probe_orig.log）。\n- route なし: desktop-chromium・pixel7-chromium・file-chromium は resolved で落ちた（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_q1_noroute.log）。\n- 補足: iphone13-webkit は route なしでも rejected。WebKit は bypassCSP でも connect-src が効くため。つまり提案の試験は WebKit では区別できず、Chromium の 3 つで効く。\n\n重大度を medium とした理由:\n- AC-T1a-09 は「要求を止めて記録し」と明記している。\n- guidelines §7.5 では、抜き取りの壊し試験で落ちなければ「不足」。"
    },
    {
      "id": "AC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。m1 の fixtures.mjs の `records.resource.push(...)` を外し、fixtures.spec と smoke を 4 プロジェクトで 1 つずつ回すと、各 12 passed、計 48 passed（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_nores.log）。\n\n捕まえられる入力はある（Q3、記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_probe_orig.log）:\n- 止めた外部の画像は、desktop-chromium・pixel7-chromium・file-chromium で resource のエントリに残った（https://example.invalid/vf.png）。\n- iphone13-webkit では [] だった。\n- そのため提案の expectCaught('resource') は、WebKit だけ tolerate にする必要がある（提案に書いてあるとおり）。\n\n重大度を medium とした理由:\n- この層は AC-T1a-08 の 5 層の 1 つ。\n- 外部通信（QR-038、S1）の網で、guidelines §7.5 の「壊し試験で落ちなければ不足」に当たる。\n- 実害はほかの層（request）と重なるので小さいが、ここは低くしすぎない。"
    },
    {
      "id": "AC-05",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。bypassCSP の desktop-chromium・pixel7-chromium の http で fetch('/build-report.json') が 200 を返し、external は [] でテストは緑（Q2、記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_probe_orig.log）。\n- iphone13-webkit は bypassCSP でも connect-src に止められ、CSP 違反・pageerror として網に掛かった。この欠陥が再現するのは Chromium の http だけ。\n\n仕様（03 §11.4 ①・guidelines §4.1 N3 の「配信元の文書」）どおりに作れることも確かめた:\n- m1 で http の許可を「appUrl を baseURL で解いた文書（問い合わせを除く）」に絞った。\n- fixtures.spec＋smoke は desktop-chromium・iphone13-webkit・pixel7-chromium で各 12 passed。\n- Q2 は『外部への要求: http://127.0.0.1:5215/build-report.json』で捕まった（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_doconly.log）。\n- よって開発者が直せる（specIssue=false）。\n\n重大度を medium から low に下げた理由:\n- 本番の CSP（connect-src 'none'・img-src data: blob:・style-src に 'self' なし）がある通常の E2E では、同じオリジンの読み込みは CSP の網が捕まえる。\n- 抜けるのは同じオリジンへの移動などに限られる。\n\n「開発者の deviations にこの違いが無い」という点は、開発者の返り値を見られないので未確認。"
    },
    {
      "id": "AC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_esc.log。String.raw は scripts\\vf_esc2.mjs の出力で見る）。\n- esbuild（0.28.2、minify）は `/<!--x/u` と String.raw`<!--` をそのまま出す。\n- escapeInlineScript を通すと `/<\\!--x/u` になり、「SyntaxError: Invalid regular expression: /<\\!--/u: Invalid escape」が出る。\n- String.raw`<\\!--` の値は \"<\\\\!--\" に変わる。u の無い正規表現は .source だけが変わる。\n\nビルドとスモークでも確かめた:\n- m1 の boot.js に `if (/<!--/u.test(document.title)) …` を入れると、build --check-dist は LINT-01〜15 がすべて合格。\n- desktop-chromium のスモークは pageerror「Invalid regular expression: /<\\!--/u」で 2 件とも赤。\n\n置換は 03 §10.2 の 3 が決めていて、AC-T1a-03 もハッシュを「`</script`・`<!--` の置換の後の本文」で計ると書いている。仕様どおりに作ると起きるので、specIssue=true。\n\n重大度 low は妥当: その形をソースに書いたときだけ起き、E2E で大きな音を立てて落ちる。"
    },
    {
      "id": "AC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。m1 の summarizeMetafiles を `.sort((a, b) => a.bytes - b.bytes)`（昇順、slice なし）にすると、node --test test/tools/build.test.js は 41/41 pass で終了コード 0（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_top20.log）。ビルドの表示も小さい順になった。\n\n理由:\n- 今のモジュールは 6 件なので、`modules.length <= 20` が効かない。\n- 並びの検査が無い。\n\nAC-T1a-05 の『上位 20 件』の検査の抜け。報告の表示だけに効く道具の部分なので low。"
    },
    {
      "id": "AC-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。m1 で `CHECK_SKIP=lint,unit,sim,e2e npm run check` を実行すると、4 段とも「省略」で、合計は「0.8 秒 | 合格」、終了コード 0（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_allskip.log）。\n\n評価:\n- AC-T1a-13 が求めるのは E2E の段を飛ばすことだけ。lint・unit まで飛ばせて合計が「合格」になるのは、DoD のゲートとして甘い。\n- 表に「省略」が出るので、黙って緑になるわけではない。そのため low。\n- 飛ばせる段を絞るのは開発者が直せる。\n\n申告（私の手順の逸脱）: 確認の途中で `npm run check -- --skip=lint,unit` を E2E_PORT を付けずに実行した。E2E の段が既定のポート 4173 で、4 プロジェクトを一度に回した（48 passed。記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_skip2.log）。終わった後、4173・5215 とも待ち受けが残っていないことを確かめた。"
    },
    {
      "id": "AC-09",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。m1 の serve.mjs をポート 5215 で起動し、生のソケットで送った（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_connect.log）。\n- GET・HEAD は 200。\n- POST・OPTIONS・TRACE は「405 Method Not Allowed」と「Allow: GET, HEAD」。\n- CONNECT は、/index.html あての形も authority の形も、応答 0 バイトで切れた。\n\n原因: Node の http は CONNECT を 'connect' イベントに回し、受け手がいないと閉じる。\n\n評価:\n- AC-T1a-10 の「ほかのメソッドは 405」と文字どおりには合わない。\n- 何も返さず、dist の外も読まないので実害は無い。low。\n- server.on('connect') で直せるので、開発者の担当。"
    },
    {
      "id": "AC-10",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。.git を除いたコピー nogit（親にも git なし）で試した。\n\nSOURCE_DATE_EPOCH なし・CHECK_SKIP=e2e（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_nogit_a.log）:\n- ① lint が「ビルドの誤り: buildTime を決められない…not a git repository」で不合格。\n- ② は合格で、備考に「full に倒した: git が使えないか…」。\n- 合計は不合格、exit 1。\n\nSOURCE_DATE_EPOCH=1796000000 を付けると合計は合格、exit 0（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_nogit_b.log）。\n\nspecIssue=true の理由:\n- AC-T1a-02（03 §10.2）は「SOURCE_DATE_EPOCH、無ければ最後のコミットの時刻」までしか決めていない。\n- AC-T1a-07 は git が無いときも check が回ることを前提にしている。\n- どちらも無いときの扱いは仕様の穴。今の時刻にすると決定性が崩れるので、開発者だけでは決められない。\n\n重大度 low: このリポジトリでは git が常にあり、SOURCE_DATE_EPOCH を付ければ緑の check で full に倒ることを見られる。\n\n「開発者が questions で申告済み」という点は、返り値を見られないので未確認。"
    },
    {
      "id": "AC-11",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。この環境の Git Bash の grep（GNU grep 3.0）では、grep $'\\r' で CR を数えられない（記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC_verify\\vf_grep_cr.log）。\n- 変数で本物の CR（長さ 1）を渡すと、CRLF の 3 行のファイルで grep -c は 0。-U を付けたときだけ 3。\n- AC/r2/crlf の .editorconfig（node で数えると CR は 15）は、grep -c が 0、-U で 15。\n- コマンドに $'\\r' を直接書いた形は、LF だけのファイルでも全行（3）に当たった。パターンが実質的に空になる。\n- つまり、打ち方によって偽陰性にも偽陽性にもなり、証拠にならない。\n- 補足: 私が最初に得た『.editorconfig で 15』は、この全行に当たる形の結果で、CR の数ではない。\n\n結論は正しい。同じ clone の git ls-files --eol で、範囲の 30 件は w/lf だった。12 件の w/crlf は、pathspec の tools/*.mjs が拾った対象外のフォルダ（model_check・workflows・pmo・handover）だけ。\n\n開発者の acEvidence の文言そのものは見られないので、引用は未確認。直すのは証拠の出し方だけなので low。"
    },
    {
      "id": "AC-12",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。C:\\dev\\g_boxing の git status --short に `?? probe_tmp_ws.mjs` が出る。\n- .gitignore に掛からない（git check-ignore は該当なし）。\n- 中身は C:/dev/g_boxing/dist/index.html を直書きした Playwright のプローブ。\n- 生成物ではないので、AC-T1a-12 の本体（ビルド・テストの後に生成物が出ない）には当たらない。\n- ただし `git add -A` で入りうる迷子のファイル。\n\n開発者は rm を使えない決まりなので、後始末はサブPM がコミットの前に行う（コミットに入れない・消す）。\n\n「開発者が申告済み」という点は、返り値を見られないので未確認。"
    }
  ]
}
```

## 最後のテキスト

Start npm ci in the copy in background while reading code.

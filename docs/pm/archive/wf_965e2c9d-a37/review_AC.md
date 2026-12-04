# review:AC（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-af49d4314f4fa22e1
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T17:41:57.690Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）
- 同じラベルの試み: 2 回（このファイル名に __attempt が無ければ、最終回答の時刻が最も新しいもの）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "AC-01",
      "severity": "high",
      "title": "build.mjs の出力先の掃除が、根以外のフォルダ（docs・src・test・ユーザーのフォルダ）の中身を全部消す（安全とみなす範囲が広すぎる）",
      "where": "tools/build.mjs:368-391（assertSafeOutDir・prepareOutDir）、:867-870（--out）。AC-T1a-02 の dist の掃除の実装",
      "evidence": "作業用のコピー r2/mut で `node tools/build.mjs --out docs` を実行すると、終了コード 0 で「ビルド完了（本番）: …\\r2\\mut\\docs\\index.html」と出た。docs/ のファイルは 368 から 2 に減り、残ったのは build-report.json と index.html だけだった（out_docs.log）。\n\n原因:\n- assertSafeOutDir が拒むのは、根・根の上・package.json か .git を直下に持つフォルダだけ。\n- それ以外のフォルダは、リポジトリの中（docs・src・test・tools）でも外でも、prepareOutDir が rmSync で中身を全部消す。\n\n影響の範囲:\n- 既定の dist（npm run build）には影響しない。\n- --out は 03 §10.2 に無く、開発者が足した引数。\n- 開発者のテスト「出力先が安全な場所なら、前の中身を消して…」は、この広すぎる『安全』の定義をそのまま固めている。\n- このリポジトリには、ほかのエージェントの未コミットの docs がある。打ち間違い 1 回で消える。",
      "repro": "⚠ C:\\dev\\g_boxing では絶対に実行しない（未コミットの docs が消える）。必ず使い捨てのコピーで行う（Git Bash）:\nS=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\nmkdir -p $S/outrepro && cd /c/dev/g_boxing && tar --exclude=./node_modules --exclude=./dist --exclude=./coverage --exclude=./test-results -cf - . | (cd $S/outrepro && tar -xf -)\ncd $S/outrepro && npm ci && find docs -type f | wc -l\nnode $S/outrepro/tools/build.mjs --out $S/outrepro/docs; echo exit=$?\nfind $S/outrepro/docs -type f | wc -l   # 2 になる（build-report.json と index.html だけ）\n（記録: $S/out_docs.log）",
      "suggestion": "出力先を絞る。次のどれか:\n- 既定の dist、または os.tmpdir() の下・out/ の下に限る。\n- 消すのは index.html と build-report.json だけにする。それ以外の物がある空でないフォルダは BuildError で拒む。\n\nテストに次の 2 つを足し、どちらも中身が消えずに拒まれることを見る:\n- リポジトリの中のフォルダ（docs・src に当たるもの）\n- package.json の無いふつうのフォルダ"
    },
    {
      "id": "AC-02",
      "severity": "medium",
      "title": "E2E の待ちに文字列の述語を渡す形は、ポーリングが要ると本番の CSP で EvalError になる。app:ready が少しでも遅れると、スモークがアプリと無関係に全部落ちる",
      "where": "test/e2e/smoke.spec.mjs:19・28、test/e2e/fixtures.spec.mjs:50（openApp）、test/e2e/fixtures.mjs の先頭の注記（ブラウザの中の部分は文字列で渡す決まり）。AC-T1a-08",
      "evidence": "今の AC-T1a-08 は満たす（boot が同期なので、最初の評価で真になる）。\n\n調べ 1（ac_poll.spec.mjs、poll.log）:\n- 500ms 後に立つ印を `page.waitForFunction('window.__acx === 1')` で待つと、iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium の 4 つとも「page.waitForFunction: EvalError: … 'unsafe-eval' …」で失敗した。\n- 同じことを関数の述語で待つと 4 件 ok。\n\n調べ 2（async_boot_smoke.log）:\n- src/app/boot.js の `performance.mark('app:ready')` を `setTimeout(…, 200)` に変えると、smoke は 6/6 が EvalError で赤。\n\n直し方の確認:\n- smoke の 2 か所を `page.waitForFunction(() => performance.getEntriesByName('app:ready').length === 1)` にした。\n- npm run lint（tsc×3）は緑（fnpred_lint.log）。\n- 200ms の遅延でも smoke は 4 プロジェクトで 8 passed（fnpred_smoke.log）。\n\n今後の影響: 03 §5.1 で app:ready が同期でなくなる場面がある。\n- 手順 6: 読み込みの途中の記録があると、ImageStore のプローブの完了を待つ。\n- 手順 12: 最初のシーンが入力を受け付けたら。\nまた、待つ E2E（__game の状態変化など）が今の決まりどおり文字列で書かれると、同じ形で落ちる。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\n（$S/repo は本体の写しで、npm ci と npm run build を済ませたもの）\ncp $S/ac_poll.spec.mjs $S/repo/test/e2e/ac_poll.spec.mjs\ncd $S/repo && E2E_PORT=5210 node node_modules/@playwright/test/cli.js test test/e2e/ac_poll.spec.mjs --project=iphone13-webkit --project=pixel7-chromium --project=desktop-chromium --project=file-chromium\n→ poll-string が 4 件赤（EvalError）、poll-fn が 4 件緑。\n\nスモークでの再現:\n- src/app/boot.js の最後の `performance.mark('app:ready');` を `setTimeout(() => performance.mark('app:ready'), 200);` にする。\n- node tools/build.mjs を実行し、smoke.spec.mjs を同じ 4 プロジェクトで回す。\n- 終わったら boot.js を戻して、ビルドし直す。",
      "suggestion": "待ちは関数の述語にする。`performance` は @types/node にあるので、tsconfig.node のまま型が通る（確かめた）。window の値は globalThis から読む。\n\nほかの案: page.evaluate に、Promise を返す文字列（PerformanceObserver で mark を待つ）を渡す。\n\nfixtures.mjs の注記に「waitForFunction に文字列を渡さない（unsafe-eval が無いので、ポーリングの eval が CSP で止まる）」を足す。T1a-2 の check.mjs の規則にする案もある。"
    },
    {
      "id": "AC-03",
      "severity": "medium",
      "title": "AC-T1a-09 の「要求を止めて」が壊し試験で確かめられていない。context.route を丸ごと外しても E2E が全部緑",
      "where": "test/e2e/fixtures.mjs:79-89（context.route）、test/e2e/fixtures.spec.mjs:56-62（確かめ: 外部への要求を止めて記録する）",
      "evidence": "変異: r2/mut で fixtures.mjs から `await page.context().route('**/*', …)` の塊を消し、fixtures.spec と smoke を desktop-chromium・iphone13-webkit・file-chromium で回した → 36 passed（mut2_noroute.log）。\n\n緑のままの理由:\n- example.invalid は名前が引けないので、route が無くても <img> は error になる。\n- page.on('request') が同じ external の一覧に記録するので、確かめも壊し試験も通る。\n- つまり「テストを落とす」は別の層で保たれているが、「止める（外へ実際に出さない）」は確かめていない。\n\n区別できる試験（P1、$S/ac_probe.spec.mjs）: 届く別オリジン（配信元 127.0.0.1 に対する http://localhost:<E2E_PORT>/build-report.json を mode:'no-cors' で fetch）。\n- route あり: 3 プロジェクトとも 'rejected'（probe_orig.log）\n- route を外す: 'resolved' で 3 件とも落ちる（probe_noroute.log）",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\n（$S/mut は本体の写しで、npm ci とビルドを済ませたもの）\n\n1. route を外して回す:\n- $S/mut/test/e2e/fixtures.mjs で、`await page.context().route('**/*'` から `await page.context().routeWebSocket` の直前までを消す。\n- cd $S/mut && E2E_PORT=5210 node node_modules/@playwright/test/cli.js test test/e2e/fixtures.spec.mjs test/e2e/smoke.spec.mjs --project=desktop-chromium --project=iphone13-webkit --project=file-chromium\n- → 全部 passed になる。\n\n2. 区別できる試験を足す:\n- cp $S/ac_probe.spec.mjs $S/mut/test/e2e/\n- 同じコマンドに -g P1 を付けて回す。\n- → route ありは ok、route なしは 3 件 failed（resolved）。\n\n3. 元の fixtures.mjs は $S/fixtures.orig.mjs から戻す。",
      "suggestion": "「確かめ」に P1 の形を足す: 届く別オリジンへの要求が reject され、external に記録されること。\n\nexample.invalid だけでは route の有無を区別できない。"
    },
    {
      "id": "AC-04",
      "severity": "medium",
      "title": "resource の網（AC-T1a-08 の『resource に外部の URL なし』）を外しても 48 件が緑のまま（この網の壊し試験が無い）",
      "where": "test/e2e/fixtures.mjs:135（records.resource.push）、test/e2e/fixtures.spec.mjs:56-62（resource は tolerate だけで、expectCaught がどこにも無い）",
      "evidence": "変異: r2/mut で fixtures.mjs の `records.resource.push(...side.resources.filter((u) => !allowed(u)));` を注釈に置き換え、fixtures.spec と smoke を 4 プロジェクトで回した → 48 passed（mut3_noresource.log）。\n\nこの網が捕まえられる入力はある: 調べの P3 で、止めた外部の画像が resource のエントリに残った（[\"https://example.invalid/r.png\"]。probe_orig.log）。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\n1. $S/mut/test/e2e/fixtures.mjs の `records.resource.push(...side.resources.filter((u) => !allowed(u)));` を `/* 外した */` に置き換える。\n2. cd $S/mut && E2E_PORT=5210 node node_modules/@playwright/test/cli.js test test/e2e/fixtures.spec.mjs test/e2e/smoke.spec.mjs --project=iphone13-webkit --project=pixel7-chromium --project=desktop-chromium --project=file-chromium\n3. → 48 passed になる。\n4. $S/fixtures.orig.mjs から戻す。",
      "suggestion": "外部の画像の「確かめ」で、guard.tolerate('resource', …) を guard.expectCaught('resource', /example\\.invalid/) に変える。\n\nブラウザによって entry が出ない場合は、そのプロジェクトだけ tolerate にし、理由を注記する。"
    },
    {
      "id": "AC-05",
      "severity": "medium",
      "title": "共通フィクスチャが http の配信元のオリジン全体を通すので、同じオリジンの別のファイルへの要求が網に掛からない（仕様が許すのは「配信元の文書」だけ）",
      "where": "test/e2e/fixtures.mjs:62-76（isAllowedUrl）、:96-99（request）、:135（resource）。guidelines §4.1 N3 ①、03 §11.4 の共通フィクスチャ ①",
      "evidence": "調べ P2（bypassCSP、desktop-chromium、http）: fetch('/build-report.json') が 200 を返し、guard.records.external は []、テストは緑（probe_orig.log の『P2 fetch result 200 external []』）。\n\nhttp と file で網の強さが違う:\n- file-chromium の網は dist/index.html そのものだけを通すので、同じ形の要求を捕まえる。\n- http の網はオリジン全体を通す。\n\n実害と申告:\n- 本番の CSP（connect-src 'none'、img-src data: blob:）があるうちは CSP の網が捕まえるので、実害は小さい。ただし多層の 1 層が、この種類の要求に効かない。\n- この違いは、開発者が deviations に書いた「03 §11.4 との違い ①〜⑤」に入っていない（コードの注記には『http は同じオリジン』とある）。\n\n補足: WebKit では bypassCSP でも fetch がメタの CSP（connect-src）に止められた。そのため、この確認は desktop-chromium の http だけ。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\n1. cp $S/ac_probe.spec.mjs $S/mut/test/e2e/\n2. cd $S/mut && E2E_PORT=5210 node node_modules/@playwright/test/cli.js test test/e2e/ac_probe.spec.mjs -g P2 --project=desktop-chromium\n3. → ok になり、「P2 fetch result 200 external []」と出る。",
      "suggestion": "http のときに通すのは、配信元の文書（appUrl を baseURL で解いた URL。問い合わせは除く）と data:・blob: だけにする。\n\n同じオリジンを許す判断なら、仕様の直しとして決める（03 §11.4 と guidelines §4.1 N3 の文言、fixtures の deviations への記載）。"
    },
    {
      "id": "AC-06",
      "severity": "low",
      "title": "escapeInlineScript の `<!--` → `<\\!--` の置き換えが、u フラグの正規表現を壊し（SyntaxError）、String.raw の値を変える。lint は緑のまま",
      "where": "tools/build.mjs:89-91。仕様が置換を決めている（03 §10.2 の 3）。QR-016",
      "evidence": "esbuild の出力と置き換えの結果（scripts/esc.mjs）:\n- 置き換え前: `/<!--x/u.test(\"<!--x\")` と ``String.raw`<!--` ``\n- 置き換え後: `/<\\!--x/u` と ``String.raw`<\\!--` ``\n- 実行すると「SyntaxError Invalid regular expression: /<\\!--x/u: Invalid escape」になる。\n\nビルドとスモークでの確認:\n- src/app/boot.js に `if (/<!--/u.test(doc.title)) root.dataset.x = '1';` を入れると、npm run lint は緑（LINT-01〜15 すべて合格。esc_lint.log）。\n- smoke は desktop-chromium・iphone13-webkit で、pageerror「Invalid regular expression: /<\\\\!--/u: Invalid escape」により 4 failed（esc_e2e.log）。\n\nesbuild は文字列の \"</script\" を自分で \"<\\/script\" にしている（esc.mjs の出力の `\"<\\/script>\"`）。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\n単体: node $S/scripts/esc.mjs（$S/repo の esbuild と tools/build.mjs を使う。入力は $S/scripts/esc_input.js）\n→ 「run FAILS: SyntaxError Invalid regular expression: /<\\!--x/u: Invalid escape」と出る。\n\nビルドとスモーク:\n1. $S/mut/src/app/boot.js の `performance.mark('app:ready');` の前に `if (/<!--/u.test(doc.title)) root.dataset.x = '1';` を入れる。\n2. cd $S/mut && npm run lint → 緑になる。\n3. E2E_PORT=5210 node node_modules/@playwright/test/cli.js test test/e2e/smoke.spec.mjs --project=desktop-chromium → 赤になる。\n4. $S/boot.orig.js から戻す。",
      "suggestion": "仕様の直し（03 §10.2 の 3。案。未検証）: `<!--` は書き換えずに、バンドルに `<!--`（と `<script`）があればビルドを BuildError で止める。`</script` の置換はそのまま残す。"
    },
    {
      "id": "AC-07",
      "severity": "low",
      "title": "build-report.json の『モジュールの大きさの上位 20 件』の並びと上限を壊しても build.test.js が通る",
      "where": "tools/build.mjs:230-233（summarizeMetafiles の sort・slice）、test/tools/build.test.js:172。AC-T1a-05",
      "evidence": "変異: 並びを昇順（a.bytes - b.bytes）にし、.slice(0, 20) を外した。\n\n結果: node --test test/tools/build.test.js は 41/41 が pass（mut5_top20.log）。\n\n理由:\n- 今はモジュールが 6 件なので、テストの `modules.length <= 20` が効かない。\n- 大きい順であることは確かめていない。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\n1. $S/mut/tools/build.mjs の `.sort((a, b) => b.bytes - a.bytes || …)\\n    .slice(0, 20);` を `.sort((a, b) => a.bytes - b.bytes);` に置き換える。\n2. cd $S/mut && node --test test/tools/build.test.js → 全部 pass になる。\n3. $S/build.orig.mjs から戻す。",
      "suggestion": "summarizeMetafiles を export する。21 件以上の偽の metafile を使い、「大きい順に 20 件・同じ大きさは名前順」をテストする。"
    },
    {
      "id": "AC-08",
      "severity": "low",
      "title": "--skip・CHECK_SKIP で lint・unit も飛ばせ、全段を飛ばしても合計が「合格」・終了コード 0 になる",
      "where": "tools/gate.mjs:48（STAGE_NAMES）、:154-168、:199・210（合計の判定）",
      "evidence": "`CHECK_SKIP=lint,unit,sim,e2e npm run check` の結果（gate_allskip.log）:\n- 表は 4 段とも「省略」。\n- 合計は「0.2 秒 | 合格」で、exit=0。\n\n問題点:\n- AC-T1a-13 が求めるのは E2E の段を飛ばすことだけ。\n- CHECK_SKIP は環境変数なので、シェルに残っていると、DoD の「check が緑」が何も回さずに出る。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\ncd $S/repo && CHECK_SKIP=lint,unit,sim,e2e npm run check; echo exit=$?\n→ 合計「合格」、exit=0 になる。",
      "suggestion": "飛ばせる段を e2e（と、T2d までの sim）に限る。\n\nあるいは、省略がある回の合計を「合格（省略あり: …）」と書き分ける。lint・unit を省略した回は終了コードを 0 にしない。"
    },
    {
      "id": "AC-09",
      "severity": "low",
      "title": "serve.mjs: CONNECT は 405 にならず、応答なしで接続が切れる",
      "where": "tools/serve.mjs:112-124（createStaticServer）。AC-T1a-10「ほかのメソッドは 405」",
      "evidence": "`curl -X CONNECT http://127.0.0.1:5210/index.html` は http_code 000、curl の終了コード 52（Empty reply）。\n\nほかのメソッド（POST・PUT・DELETE・PATCH・OPTIONS・TRACE・PROPFIND）は 405 と「Allow: GET, HEAD」を返した。\n\n原因: Node の http は CONNECT を 'connect' イベントに回し、受け手がいないと接続を閉じる。何も返さないので実害は無く、AC の文言と合わないだけ。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\n1. cd $S/repo && node tools/serve.mjs --port 5210 --host 127.0.0.1 &\n2. curl -s -m 5 -X CONNECT -o /dev/null -w '%{http_code}' http://127.0.0.1:5210/index.html; echo \" exit=$?\" → 000 exit=52\n3. 終わったらサーバーを止める（taskkill）。",
      "suggestion": "server.on('connect', …) で「405 と Allow: GET, HEAD」を返して閉じる。\n\nあるいは、仕様の直しとして「CONNECT は切断でもよい」と書く。"
    },
    {
      "id": "AC-10",
      "severity": "low",
      "title": "git の無いコピーでは、SOURCE_DATE_EPOCH を付けないと check が赤（① lint がビルドで落ちる）。AC-T1a-07 の『full に倒す』は赤い check の中でしか出ない（申告済み）",
      "where": "tools/build.mjs:144-159（resolveBuildTime）。AC-T1a-02 と AC-T1a-07 の間の食い違い",
      "evidence": "SOURCE_DATE_EPOCH なしの場合（nogit_a.log）:\n- ① は不合格:「ビルドの誤り: buildTime を決められない: SOURCE_DATE_EPOCH が無く、git の最後のコミットの時刻も読めない（fatal: not a git repository…）」\n- ② は合格で、備考に「full に倒した: git が使えないか、リポジトリの中でない（…）」と出る。\n- 合計は不合格、exit 1。\n\nSOURCE_DATE_EPOCH=1796000000 を付けた場合: 合計 合格（nogit_b.log）。\n\nHEAD の無いリポジトリ: collectChangedPaths は ok:false で full に倒す（確かめた）。ビルドは同じ理由で落ちる。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\ncd $S/nogit（.git を除いた写しで、npm ci を済ませたもの）\nCHECK_SKIP=e2e npm run check → ① 不合格。\nSOURCE_DATE_EPOCH=1796000000 npm run check -- --skip=e2e → 合格。",
      "suggestion": "仕様の直し: git も SOURCE_DATE_EPOCH も無いときの扱いを AC-T1a-02 に書く。\n- BuildError のままにするか、警告を出して固定値を使うか。\n- 開発者の questions の 1 つ目と同じ。"
    },
    {
      "id": "AC-11",
      "severity": "low",
      "title": "申告の証拠の誤り: 「autocrlf=true の clone の src・test・tools・json に CR は 0 件（grep $'\\r'）」は、Git Bash の grep では CR を数えられないので証拠にならない（結論は正しい）",
      "where": "開発者の acEvidence の AC-T1a-02",
      "evidence": "r2/crlf（core.autocrlf=true の新しい clone）での確認:\n- `grep -c $'\\r' .editorconfig` は 0 を返した。\n- node でバイトを数えると CR は 15 個あった。\n\n結論は git ls-files --eol で正しいことを確かめた:\n- src・test・tools/*.mjs・package*.json・tsconfig*.json・playwright.config.mjs の 30 件は w/lf。\n- .gitattributes・.gitignore の 2 件は w/crlf。\n\nAC-T1a-02 の本体（同じ SHA-256）は、別に確かめて合格。",
      "repro": "S=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-1/AC/r2\ncd $S/crlf && grep -c $'\\r' .editorconfig  → 0\nnode -e \"let n=0;for(const c of require('fs').readFileSync('.editorconfig'))if(c===13)n++;console.log(n)\" → 15\ngit ls-files --eol -- src test 'tools/*.mjs' 'package*.json' 'tsconfig*.json' playwright.config.mjs",
      "suggestion": "改行の証拠は `git ls-files --eol` か、node でバイトを数える方法で出し直す（完了の申告 ④）。"
    },
    {
      "id": "AC-12",
      "severity": "low",
      "title": "誤って作った probe_tmp_ws.mjs が本体の根に未追跡で残っている（申告済み）",
      "where": "C:\\dev\\g_boxing\\probe_tmp_ws.mjs。AC-T1a-12「git status に生成物が出ない」の周り",
      "evidence": "C:\\dev\\g_boxing の git status に `?? probe_tmp_ws.mjs` が出る。\n\n中身は WebKit・Chromium の挙動を調べるプローブで、`C:/dev/g_boxing/dist/index.html` を直書きしている。tsconfig の include の外なので、lint の対象にもならない。\n\n生成物ではない。ビルド・テスト・E2E の後の git status に生成物が出ないことは、別に確かめた（r2/lf の clone で git status が空、dist/・coverage/・test-results/・node_modules/ は !!）。",
      "repro": "cd /c/dev/g_boxing && git status --short | grep probe_tmp_ws",
      "suggestion": "コミットの前に、サブPM がこのファイルを消す。`git add -A` で入らないようにする。"
    }
  ],
  "checked": [
    "作業用のコピー: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\AC\\r2\\repo。HEAD 840e979 と未コミットの実装を写した。終わりに本体（HEAD 3310058。サブPM の docs のコミット）と比べ、src・test・tools/*.mjs・package*.json・tsconfig×3・playwright.config.mjs・.gitignore・.gitattributes・.editorconfig が diff -rq で同じだった。",
    "npm run check（E2E_PORT=5210）の結果（check_full_1.log）:\n- 全体が緑で 116.1 秒（① 3.3／② 43.6／③ 省略（T2d で有効）／④ 68.9 秒）。\n- ユニットと道具のテスト 130/130、E2E 48 passed。\n- test.fail() の 5 件×4 プロジェクトは、list の表示で x（期待どおりの失敗）になり、passed に数えられる。",
    "AC-T1a-01:\n- コミットの写し（r2/base）から core.autocrlf=true と false で新しく clone した 2 つとも、npm ci が終了コード 0（added 9 packages）。\n- npm ls で次の版を確かめた: @playwright/test 1.58.2、@types/node 22.20.7、esbuild 0.28.2、typescript 7.0.2。\n- package.json に dependencies が無く、devDependencies は exact（^・~ なし）。",
    "AC-T1a-02:\n- dist は index.html と build-report.json だけ。\n- dist/index.html の SHA-256 は、どれも 52720d763373789623a686457ae0aae0863b36bb6cf05d66569db1e7f2fe7fbc で一致した:\n  - crlf の clone で 2 回\n  - lf の clone で 2 回\n  - SOURCE_DATE_EPOCH=1796000000 で各 1 回\n  - r2/repo（HEAD 840e979、buildTime は git から）\n  - src と package.json を CRLF に直したコピー（CR 60 個の boot.js）\n- crlf の clone で src・test・tools・json の 30 件が w/lf（.gitattributes が効く）。\n- buildTime は HTML に入っていない（申告どおり）。",
    "AC-T1a-03: 独立のスクリプト（scripts/ac03.cjs）で確かめた。\n- head の順は meta charset → CSP → …。CSP は、どの script・style・link よりも前。\n- インラインの script は 1 本。\n- CSP は、guidelines §4.2 の文字列に自分で計算したハッシュを入れたものと完全に一致した。\n- 本文に </script・<!-- は残っていない。\n- viewport-fit=cover・theme-color・apple-mobile-web-app-*（capable・title・status-bar-style）がある。\n- SVG のアイコン、apple-touch-icon（PNG の IHDR が 180×180）がある。\n- data URI のマニフェストに 192×192・512×512 の PNG がある。",
    "AC-T1a-05: --check-dist --no-build で、写した dist に詰め物をして確かめた。\n- 生 800,000 → 合格（exit 0）\n- 800,001 → 警告（exit 0）\n- 1,000,000 → 警告\n- 1,000,001 → 不合格（exit 1）\n- gzip 314,963 → 不合格（exit 1）\n- 予算の値は tools/budget.mjs の 1 か所だけ（grep）。\n- build-report.json に versions{node v22.23.4, esbuild 0.28.2, zlib 1.3.1-e00f703}、dist の SHA（ファイルの実際の値と一致）・大きさ、modules（6 件）、importGraph がある。",
    "AC-T1a-06:\n- npm test は単独で 130 件 pass、10 秒。test/unit と test/tools の 2 つのグロブ。test/tools/fixtures/** に *.test.js は無い。\n\n実の lcov で、r2/cov のコピーに src/core/rng.js を置いて確かめた:\n- テストなし → ② 不合格。summary に「テストが import していない（0% として扱う）」と、core 全体の不合格が出る。\n- import するテストを足す → 行・分岐・関数 100% で合格（Windows の \"\\\" の SF を照合できている）。\n- 呼ばない関数を足す → 「関数 50.0% < 100%」で不合格。\n- 判定の対象は src/ だけ。",
    "AC-T1a-07:\n- 段の順（①→②・③→④）と、所要時間・合否の表を確かめた。合計 116〜133 秒で 7 分以内。\n- 実の clone に、追跡していない「src/core/fight/x y 日本.js」を置くと full。fight の外の変更だけなら quick。\n- git の無いコピー → full に倒し、表に理由が出る。HEAD の無いリポジトリ → full に倒す。\n- 試合のテストの full の再実行も回した: TEST_TIER=full のときだけ落ちる fight.x.test.js で ② が不合格「試合のテスト（full）が失敗」、直すと「試合のテスト 1 本を full で合格」。\n- ④ が落ちると、表に不合格が出て exit 1。",
    "AC-T1a-08:\n- 調べの spec で、4 プロジェクトの実際の値を確かめた:\n  - iphone13-webkit: webkit 390×664\n  - pixel7-chromium: chromium 412×915、DPR 2.625\n  - desktop-chromium: 1366×768\n  - file-chromium: file: 1366×768\n- scrollWidth ≤ clientWidth。\n- E2E の全部の回（4 回の check と並行の 2 回）で 48 passed。不安定なものは出なかった。",
    "AC-T1a-09:\n- playwright test --list で 13 プロジェクトが定義されていることを確かめた（03 §11.4 の全部）。\n- 最後の expect(problems) を外すと、壊し試験が 2 プロジェクトで 10 件「Expected to fail, but passed.」になる（mut1_noexpect.log）。\n- CSP の記録を外すと「網が捕まえなかった: CSP 違反 に /^script-src/ が無い」で確かめが落ちる（mut4_nocsp.log）。",
    "AC-T1a-10（curl --path-as-is で実際のサーバーに送った）:\n- / ・/index.html は 200、text/html、Cache-Control: no-store。\n- HEAD は GET と同じヘッダーで、本文 0 バイト。\n- 次の形はどれも 400 か 404 で、外のファイルの中身もディレクトリの一覧も返さない: /../package.json、/%2e%2e/、/%2E%2E/、/%2e%2e%5c、/..%5c、/%252e%252e/、/index.html%00.txt、/docs/、/.git/、/.git/HEAD、/.gitignore、/INDEX.HTML、/index.html.、/%c0%ae%c0%ae/、/package.json など 29 の形。\n- 誤りの応答にも no-store が付く。\n- POST・PUT・DELETE・PATCH・OPTIONS・TRACE・PROPFIND は 405 と「Allow: GET, HEAD」。\n- 起動の案内に、os.networkInterfaces の LAN の IPv4（Wi-Fi 192.168.40.6）が出る。",
    "AC-T1a-11:\n- --dev のビルドは、スクリプト 2 本・connect-src 'self'・__reload・EventSource がある。CSP の 2 つのハッシュは、自分で計算した値と一致した。\n- 本番の dist には 3 つとも無い。\n- dev の dist を --check-dist --no-build にかけると exit 1（LINT-01 EventSource、LINT-02、LINT-15 の 3 件）。",
    "AC-T1a-12:\n- .gitignore に node_modules/・dist/・coverage/・test-results/・playwright-report/・.devcert/・out/ がある（git check-ignore -v）。\n- .gitattributes は §1.1 の 8 行。\n- check の後で、r2/lf の clone の git status が空。r2/repo では実装のファイルと probe_tmp_ws.mjs だけ。",
    "AC-T1a-13:\n- r2/repo（5210）と r2/lf（5211）の npm run check を同時に回し、どちらも exit 0（132.7 秒と 129.6 秒）。\n- 5210 に別のサーバーを置いて Playwright を動かすと、6 秒で exit 1「…is already used…」。\n- --skip=e2e と CHECK_SKIP=e2e で「省略（--skip=e2e）」「省略（CHECK_SKIP=e2e）」と出る。\n- coverage/・test-results/ はコピーの中に出る。",
    "lint（tsc×3）:\n- src/app/boot.js・src/config/version.js・tools/budget.mjs・test/e2e/smoke.spec.mjs・test/tools/budget.test.js・playwright.config.mjs に型の誤りを 1 つ入れると、どれも npm run lint が exit 1。\n- 変異の前の基準は exit 0。"
  ],
  "notChecked": [
    "スモークの 4 つ以外の 9 プロジェクトは、--list で定義を見ただけで回していない（small・se・promax・tablet・rotate×2・laptop・desktop-webkit・file-edge）。file-edge（msedge）、Firefox、iOS・Android の実機は確かめていない。",
    "分岐のカバレッジの下限は、実の lcov では確かめていない（行と関数だけ実地で見た。分岐は開発者のユニットテストに任せた）。gzip のちょうど 300,000／300,001 は、ユニットテストだけで見た（実地は 314,963 の不合格だけ）。",
    "②と③の並列は、sim がまだ無いので確かめられない。verify・soak（まだ作っていない）、AC-T1a-04（T1a-2 の範囲）も確かめていない。--repeat-each での不安定さの再試験はしていない（E2E の全部を 6 回、すべて緑で回しただけ）。",
    "作業場所: 指定の AC\\repo ではなく AC\\r2\\ の下を使った。AC\\ の直下にある古いファイル（repo・crlf・lf・mut_*・*.log。12-04 21:12〜21:35）は、中断した前の回のもので、使っていない（消していない）。",
    "自分の規則違反（申告）:\n- シェルで rmdir を 1 回使った。対象は r2/lf/src/core/fight の空のフォルダ。\n- /tmp に書いたので、C:\\Users\\necoak\\AppData\\Local\\Temp\\ac_body.bin を許可の外に作った（消していない）。\n- AC-T1a-13 の並行の試験で、5210 に加えてポート 5211 を使った。\n- 調べの間、serve.mjs を 5210（0.0.0.0 と 127.0.0.1）で短時間動かし、taskkill で止めた。",
    "壊し試験の後始末: r2/mut/docs は --out の再現で中身が消え、index.html と build-report.json が残っている（scratch の中だけ）。r2/mut のほかの変異（fixtures.mjs・boot.js・smoke.spec.mjs・build.mjs）は、r2/repo と diff で同じに戻したことを確かめた。r2/mut/test/e2e に置いた調べの spec は、r2/ の直下に移した。",
    "開発者の申告のうち、本体のツリー（C:\\dev\\g_boxing）での check（ポート 4173）と verify1・verify2 の clone の結果は再現していない（同じ内容をコピーで独立に回した）。"
  ]
}
```

## 最後のテキスト

Now builds: twice per clone plus the r2/repo copy, and SOURCE_DATE_EPOCH variants.

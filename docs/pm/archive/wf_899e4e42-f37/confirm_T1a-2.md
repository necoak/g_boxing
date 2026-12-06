# confirm:T1a-2（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-a0c224307e5f8392d
- フェーズ: Confirm
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T00:36:54.633Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "confirmed": [
    {
      "id": "AC-01",
      "ok": true,
      "note": "直った。window.top/parent.location = u と globalThis.window/top.location = u が、ソースでも minify した dist でも LINT-01 に当たる。コピー inj1 の src/app/nav.js（window.parent.location = u）では check.mjs が nav.js:3「location への代入」を出し、終了コード 1。変異 2 件（接頭辞から top を外す、接頭辞を 1 つに限る）はどちらもテストで落ちる"
    },
    {
      "id": "AC-02",
      "ok": true,
      "note": "直った。scanJs('const v = n++ / k + Math.random() / 2;') の regexes は []。指摘にあった 6 つの入力はどれも当たる（LINT-08・10・11・01）。inj1 の src/core/calc.js:3 も LINT-08。変異（後置の ++ の後を正規表現と読む）はテストで落ちる"
    },
    {
      "id": "AC-03",
      "ok": true,
      "note": "直った。inj1 で次の 3 つがそれぞれ LINT-12 を 1 件出す: 拡張子なしの import（screen.js:2）、export…from（reexp.js:2）、複数行の import（multi.js:4）。変異 AC03-runnerEdge-off（解決後の辺で見ない）は落ちる。テストの穴が 1 つ残る（low 相当）: runnerEdge の『拡張子を書いた import 文は lintFile に任せる』行を消す変異 L01 が生き残る。from と指定子が別の行の import（VF1/mini_l12）では、その行を消すと LINT-12 が 2 件になる（今は 1 件。VF1/l01_mini.log）が、この形を確かめるテストが無い"
    },
    {
      "id": "AC-04",
      "ok": true,
      "note": "直った。変異 M12（lint から check.mjs を外す）は check.test.js:555 で落ちる。変異 T3（CSP のハッシュを置換の前の本文で計算する）は build.test.js:97 で落ちる"
    },
    {
      "id": "AC-07",
      "ok": true,
      "note": "直った。window.console.log、globalThis.console.error、console?.log、console['log']、export { default } from は LINT-11 に当たる。export { default as named } from は当たらない（[]）。変異 4 件はどれも落ちる"
    },
    {
      "id": "AC-08",
      "ok": false,
      "note": "一部だけ直った（直しの報告で notFixed にした low）。直った所: ② 段の名前は『① lint（静的検査・tsc×3・dist の検査）』になった。③ HTML の <style> の :hover は LINT-05 に当たる。直っていない所: ① tools/check.mjs が 1128 行、test/tools/check.test.js が 651 行で、LINT-11 の警告が 2 件出る（lint は緑）。分ける先のパスはテックリードの判断待ち"
    },
    {
      "id": "BREAK-01",
      "ok": true,
      "note": "直った。inj1 の navProbe（window?.open、window.parent.location = など）は、ソースでは boot.js:88〜92 が LINT-01。boot() から呼ぶ形にしてビルドすると、dist の LINT-01 も不合格になる。?. の 6 形は両側で当たる（window?.open・open?.(・fetch?.(・location?.assign・navigator?.serviceWorker・mediaDevices）。変異 3 件は落ちる"
    },
    {
      "id": "BREAK-02",
      "ok": true,
      "note": "直った。AC-03 と同じ直し（esbuild の metafile の解決後の行き先で LINT-12 を見る）。拡張子なしの '../match/runner' も当たる"
    },
    {
      "id": "BREAK-03",
      "ok": true,
      "note": "直った。ALLOWED_IMPORTS の変異 14 件（許す先を広げる 9、狭める 5）が、全部 check.test.js:464 で落ちる。表は guidelines §5.2 と突き合わせて合っている。ただし表の外の 2 点もテストで固めている: render.js の行と、src/platform/x.calc.js を platform の層とすること（開発者の質問 2・4。テックリードの判断待ち）"
    },
    {
      "id": "BREAK-04",
      "ok": true,
      "note": "直った。変異 C01（.css を外す）と C02（.html を外す）は、どちらも 3 件ずつ落ちる。inj1 の main.css に @media not (hover: hover) の中の :hover を足すと、main.css:3 が LINT-05"
    },
    {
      "id": "BREAK-05",
      "ok": true,
      "note": "直った。選択肢の変異 11 件は全部落ちる。規則の表の行を 1 行ずつ消す変異も、LOWER_BOUND 9・PURE 16・DOM 12・EVAL 3 の全部が落ちる（VF1/mutate_rows.log、62/62）"
    },
    {
      "id": "BREAK-06",
      "ok": true,
      "note": "直った。変異 D04・D01・D02・D05（同じ意味の形）は落ちる。次は両側で当たる: self./top./parent. の付いた location = u、location.hostname/port/pathname/protocol = u、location += u。名前空間の 3 つは通る"
    },
    {
      "id": "BREAK-07",
      "ok": true,
      "note": "直った。@media not (hover: hover) の中と、(hover: hover), (pointer: coarse) の中の :hover は LINT-05。(hover: hover) の中とその入れ子は []。ondblclick と、preventDefault だけではない contextmenu は LINT-05。変異 6 件は落ちる"
    },
    {
      "id": "BREAK-08",
      "ok": true,
      "note": "直った。次の後ろの違反がどれも当たる: a++ / 2 と a-- / 2 の後、if の条件の後の正規表現の中の /*、a[0] / 2 の後。閉じないブロックのコメントは LINT-14。変異 6 件は落ちる"
    },
    {
      "id": "BREAK-09",
      "ok": true,
      "note": "直った。次が当たる: console?.log、export { default } from、(0, eval)(s)、globalThis.Function、window.eval。変異（C50 相当・C51・C52・C54・C56・eval の参照・Function の前置き）はどれも落ちる"
    },
    {
      "id": "BREAK-10",
      "ok": true,
      "note": "直った。path.relative の分岐は無くなり、git の --is-inside-work-tree と --show-prefix で決める。本物の git で P/sub を GIT_DIR・GIT_WORK_TREE で指し、根を P にすると ok:false・full（HEAD のコードでは ok:true・quick）。変異 2 件は、3 件と 5 件のテストで落ちる"
    },
    {
      "id": "BREAK-11",
      "ok": true,
      "note": "直った。変異 C63（LINT-13 を外す）は 3 件、C61（警告で終了コード 1）は 1 件、E01（小文字化を外す）は 1 件のテストで落ちる。規則の一覧・段の名前・canonicalPath の末尾の期待は、テストに手で書いてある"
    },
    {
      "id": "SEC-01",
      "ok": true,
      "note": "直った。正しい dist の head に 5 つの形（<!--> とゼロ幅の空白、<!--->、--!>、head の前、見える文字）を入れると、どれも --check-dist --no-build が終了コード 1・LINT-02 不合格。正しい dist と <!-- ok --> は合格。変異は落ちる。ブラウザでは確かめ直していない"
    },
    {
      "id": "SEC-02",
      "ok": true,
      "note": "直った。A〜I の 9 形は、ソースと dist の両方で当たる（.call、?.、?.()、別名、location?.assign、location.replace.call、globalThis.location?.replace、document.defaultView.open、&&=）。inj1 の dist も LINT-01 不合格。変異 6 件は落ちる。残り（申告済み）: 変数を通した別名、frames、opener は見ない"
    },
    {
      "id": "SEC-03",
      "ok": true,
      "note": "直った。次が両側で当たる: スキームを変数で組んだ URL（テンプレートと + の 2 形）、':' の後の //ホスト、intent://、googlechromes://。SVG の名前空間は通る。inj1 では、ソースも dist も //evil.example で不合格。変異は落ちる"
    },
    {
      "id": "SEC-04",
      "ok": true,
      "note": "直った。inj1 で .cjs を 2 本 import すると、LINT-07『検査できない種類のファイルを束ねる』が 2 件出て、check.mjs は終了コード 1（lint の ① で止まる）。変異は落ちる"
    },
    {
      "id": "SEC-06",
      "ok": true,
      "note": "直った。次がソースと dist で当たる: スラッシュとバックスラッシュを混ぜた 2 形、IPv6 のリテラル、%エンコード、下線、全角のホスト。全角は、build.mjs が charset utf8 で全角のまま出す形で当たる。正規表現のリテラル 2 例は当たらない。変異 4 件は落ちる。残り 2 点は申告済み"
    },
    {
      "id": "SEC-07",
      "ok": true,
      "note": "直った。if の条件の後の正規表現と文字列の // の後の innerHTML は LINT-09。識別子を Unicode エスケープで書いた innerHTML（2 形）も LINT-09、同じく Math.random と Date.now は LINT-08。変異（エスケープの復号を外す、条件の括弧の判定を外す）は落ちる"
    },
    {
      "id": "DET-01",
      "ok": true,
      "note": "直った。本物の git の『mono repo』の下の game/ に、追跡していない試合のファイルを置いた。根を game・GAME・Mono Repo/Game・8.3 の短い名前のどれで打っても full。試合の外のファイルだけなら quick。HEAD のコードでは GAME と 8.3 で quick になる。変異は落ちる"
    },
    {
      "id": "DET-02",
      "ok": true,
      "note": "直った。TEMP=TMP をジャンクションにして、gate・serve・mainEntry のテストは 65/65。TEMP=TMP を 8.3 の短い名前にして、npm test は 361/361。変異（いちばん近い祖先をたどらない）は落ちる"
    },
    {
      "id": "SPEC-01",
      "ok": true,
      "note": "直った。AC-03 と同じ直し（esbuild の metafile で LINT-12 を見る）。検出は効いている。テストの穴（変異 L01 が生き残る）は AC-03 の注のとおり"
    },
    {
      "id": "SPEC-02",
      "ok": true,
      "note": "直った。export { default } from、export * as default from、export { a as 'default' } は LINT-11。変異 3 件は落ちる"
    },
    {
      "id": "SPEC-04",
      "ok": true,
      "note": "直った。scanJs は 33 行（190〜222 行）。tools の 7 本に、トップレベルの関数で 80 行を超えるものは無い（最長は checkHomeScreen の 70 行）"
    },
    {
      "id": "SPEC-05",
      "ok": true,
      "note": "直った。check の段の表の ① は『① lint（静的検査・tsc×3・dist の検査）』。変異は gate.test.js:506 で落ちる"
    },
    {
      "id": "SPEC-06",
      "ok": true,
      "note": "直った。check.mjs --root docs と空のフォルダは、『src の下に検査の対象が 1 つも無い』で終了コード 1。src がファイルの根は ENOTDIR で終了コード 1。変異 2 件は落ちる"
    },
    {
      "id": "SPEC-07",
      "ok": true,
      "note": "直った。src/index.html の <style> の中の :hover は LINT-05。src の .json は、束ねた時点で LINT-07（graph_ext）。変異は落ちる"
    }
  ],
  "checkGreen": true,
  "checkTable": "npm run check の結果（作業ツリー、2026-12-05 09:03、E2E_PORT=4393、終了コード 0）\n\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 2.7 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 11.8 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 37.7 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4393 |\n| 合計 | 52.3 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n- ① の中身:\n  - ソースの静的検査（対象 35 ファイル）は、LINT-01・05〜10・12〜14 が合格。\n  - LINT-11 は警告 2 件（tools/check.mjs 1128 行、test/tools/check.test.js 651 行）。\n  - dist の検査は、LINT-01〜04・15 が合格。\n- ② npm test の範囲は 361 件で、全部通った。\n- ④ 60 passed。うち 20 件は test.fail() の壊し試験で、期待どおりに落ちた。",
  "coverageSummary": "# モジュール別のカバレッジ（guidelines §7.1。tools/coverage.mjs が出力）\n\n- 判定: **合格**\n- 対象は src/ の中の表の対象のファイルだけ（tools/・test/ は対象外）。lcov に無いファイルは 0% として不合格。\n\n## ファイルごとの下限\n\n対象 0 件（表に当てはまるファイルが src/ にまだ無い）。\n\n## まとめて見る下限\n\n対象 0 件（src/core/ にまだファイルが無い）。\n\n## 参考: 閾値の無いファイル（data/・platform/・app/・ui/・audio/ など。E2E・スキーマ検査で確かめる）\n\n| ファイル | 行 % | 分岐 % | 関数 % |\n|---|---|---|---|\n| src/app/boot.js | 100.0 | 81.8 | 100.0 |\n| src/config/version.js | 100.0 | 100.0 | 100.0 |\n| src/data/strings_ja.js | 100.0 | 100.0 | 100.0 |\n| src/main.js | 0（import なし） | 0（import なし） | 0（import なし） |",
  "acEvidence": [
    {
      "id": "AC-T1a-01",
      "pass": true,
      "evidence": "作業ツリーのコピー VF1/repo で npm ci → 終了コード 0（added 9 packages, found 0 vulnerabilities）。コピーにしたのは、未コミットの変更を含むので clone できないため。package.json: dependencies なし。devDependencies は 4 つで、どれも固定の版（@playwright/test 1.58.2・@types/node 22.20.7・esbuild 0.28.2・typescript 7.0.2）。今回の差分は scripts.lint の先頭に node tools/check.mjs && を足した 1 行だけ"
    },
    {
      "id": "AC-T1a-02",
      "pass": true,
      "evidence": "同じ HEAD 40eede0 で、分ける前のコード（clone）と作業ツリーのコードを node tools/build.mjs --out <scratch> でビルドした。時刻は SOURCE_DATE_EPOCH=86400 と git の時刻の 2 通り。4 つとも index.html の SHA-256 は 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50。CRLF と日本語のパスは build.test.js:315・325・336 が通る。core.autocrlf=true の新しい clone は作っていない"
    },
    {
      "id": "AC-T1a-03",
      "pass": true,
      "evidence": "check の ① で、dist の LINT-02・03 は合格。'<!--' は置き換えずに BuildError で止める: build.test.js:89・367・376 が通り、変異は 3 件のテストで落ちる。CSP のハッシュは '</script' を置き換えた後の本文で計算する: build.test.js:97 が確かめ、変異 T3 は落ちる。E2E で、meta charset が head の 1 番目、CSP のメタが 2 番目の子"
    },
    {
      "id": "AC-T1a-04",
      "pass": true,
      "evidence": "time npm run lint → 終了コード 0、real 5.4 秒。lint の中身は node tools/check.mjs && tsc×3 && node tools/build.mjs --check-dist。規則ごとの違反あり・なしは fixtures/check の lint01〜14 と graph_*・tree_bad を check.test.js:273〜544 が確かめる。LINT-11 の警告 2 件（AC-08 は未修正の low）"
    },
    {
      "id": "AC-T1a-05",
      "pass": true,
      "evidence": "build-report.json に次が入っている: versions（node v22.23.4・esbuild 0.28.2・zlib）、dist（sha256・rawBytes 20147・gzipBytes 12897）、budget、modules、importGraph。budget.test.js と build.cli.test.js:113〜127 が通る"
    },
    {
      "id": "AC-T1a-06",
      "pass": true,
      "evidence": "npm test は 361/361（check の ② とコピーの両方）。test/tools/fixtures の下に *.test.js は 0 件。coverage/summary.md の判定は合格"
    },
    {
      "id": "AC-T1a-07",
      "pass": true,
      "evidence": "段の表は checkTable のとおり。TL-01・DEF-001: 外のリポジトリを GIT_DIR・GIT_WORK_TREE で指したまま、コピーで gate.mjs check --skip=e2e を流すと、② は『full に倒した: プロジェクトの根が git の作業ツリーの外』になり、終了コード 0。本物の git でも ok:false・full。HEAD の gate.mjs は同じ入力で ok:true・quick"
    },
    {
      "id": "AC-T1a-08",
      "pass": true,
      "evidence": "④ E2E スモークは 4 プロジェクトで合格（60 passed）"
    },
    {
      "id": "AC-T1a-09",
      "pass": true,
      "evidence": "fixtures.spec.mjs の壊し試験（外部への要求・WebSocket・CSP 違反・pageerror・console.error）は test.fail() で、20 件が期待どおりに落ちる。playwright.config.mjs に 03 §11.4 のプロジェクトがある"
    },
    {
      "id": "AC-T1a-10",
      "pass": true,
      "evidence": "serve.test.js が通る。serve.mjs の差分は、入口の判定を entry.mjs に置き換えただけ（git diff tools/serve.mjs）"
    },
    {
      "id": "AC-T1a-11",
      "pass": true,
      "evidence": "node tools/build.mjs --dev で out/dev/index.html（30,768 バイト）ができる。dist/index.html の SHA-256 は前後で同じ。__reload・EventSource・connect-src 'self' は out/dev にだけあり、dist は connect-src 'none'。build.cli.test.js:87 が確かめ、変異（既定の出力先を dist に戻す）は落ちる"
    },
    {
      "id": "AC-T1a-12",
      "pass": true,
      "evidence": ".gitignore に node_modules/・dist/・coverage/・test-results/・playwright-report/・.devcert/・out/ がある。.gitattributes は §1.1 の内容のまま。check の後の git status --ignored で coverage/・dist/・out/・test-results/ は !!（無視）"
    },
    {
      "id": "AC-T1a-13",
      "pass": true,
      "evidence": "E2E_PORT=4393 で回り、段の表に『ポート 4393』と出る。reuseExistingServer は false。--skip=e2e で ④ は『省略（--skip=e2e）』"
    }
  ],
  "viewpoints": "| 観点 | 対応するテスト（ファイル:行 テストの名前の要約） |\n|---|---|\n| U1 境界値 | check.test.js:368「LINT-11: 600 行までは何も出さず、601 行で警告」、check.test.js:632「警告だけなら終了コード 0」、check.test.js:641「src に対象が 1 つも無い根・src が読めない根は終了コード 1（SPEC-06）」、budget.test.js の 800,000/800,001・1,000,000/1,000,001・300,000/300,001・0 バイト、build.cli.test.js:113〜127（800,001・1,000,001・gzip 300,000 超）、serve.test.js:82（URL の長さちょうど／+1）、coverage.test.js:177・188（80/100 と 79/100 など） |\n| U2 不変条件 | check.test.js:173「どの入力でも、2 つの形は元と同じ長さで、改行の位置が変わらない」、build.test.js:258「dist には index.html と build-report.json だけ」、build.test.js:454〜509（出力先の守り: 何も消す前に確かめる） |\n| U3 決定性 | build.test.js:286「同じソースで 2 回ビルドすると SHA-256 が一致」・315「CRLF のコピーから作っても同じ SHA-256」・336「日本語と空白を含むパス」、check.test.js:564「runSourceCheck: 2 回動かしても同じ結果」。手で: 分ける前（HEAD 40eede0 のコード）と後で dist の SHA-256 が同じ（AC-T1a-02） |\n| U4 異常系 | build.test.js:89・367・376（\"<!--\" で BuildError）・227・235（buildTime が決まらない・不正）、check.test.js:517（解決できない import は LINT-07）・601（parseCheckArgs の RangeError）・641（SPEC-06）、gate.test.js:174・203・218・229・414・431・490（git の失敗・作業ツリーの外・HEAD 無しで full） |\n| U5 移行 | なし（セーブのスキーマ・版の移行を扱わない道具のタスク） |\n| U6 式の手計算 | build.test.js:111・116（sha256Base64 の既知の値。\"あ\" は openssl で出した値）、check.test.js:464（依存方向の表の全部の組み合わせの期待を手で書いた）、check.test.js の各規則の期待の行番号（入力を見て手で書いた）、coverage.test.js:201・212（16/20=80% などの手計算） |\n| U7 検証と無害化 | build.check.test.js:224〜375（LINT-01 の 22 行の一覧・URL の形・SEC-03・SEC-06・拒まないもの）、build.check.test.js:181〜215（LINT-02 の head より前・コメントの読み方・NUL・\"<!--\"）、check.test.js:273〜406（LINT-01・05〜14 の違反あり・なし）、serve.test.js:59・75・170（dist の外を指すパス） |\n| U8 往復 | なし（書き出し→読み込みの形式を扱わない）。近いもの: build.test.js:83「escapeInlineScript の後の正規表現 \"<\\/script\"（u・v フラグ）は元と同じ文字列に一致」 |",
  "filesChanged": [
    "package.json",
    "test/tools/build.check.test.js",
    "test/tools/build.cli.test.js",
    "test/tools/build.test.js",
    "test/tools/gate.test.js",
    "test/tools/mainEntry.test.js",
    "tools/build.mjs",
    "tools/coverage.mjs",
    "tools/gate.mjs",
    "tools/serve.mjs",
    "test/tools/check.test.js",
    "test/tools/fixtures/check/README.md",
    "test/tools/fixtures/check/graph_bad/src/app/boot.js",
    "test/tools/fixtures/check/graph_bad/src/config/x.js",
    "test/tools/fixtures/check/graph_bad/src/core/a.js",
    "test/tools/fixtures/check/graph_bad/src/core/b.js",
    "test/tools/fixtures/check/graph_bad/src/core/c.js",
    "test/tools/fixtures/check/graph_bad/src/core/fight.js",
    "test/tools/fixtures/check/graph_bad/src/core/n.js",
    "test/tools/fixtures/check/graph_bad/src/data/d.js",
    "test/tools/fixtures/check/graph_bad/src/main.js",
    "test/tools/fixtures/check/graph_bad/src/misc.js",
    "test/tools/fixtures/check/graph_bad/src/platform/p.js",
    "test/tools/fixtures/check/graph_bad/src/ui/screen.js",
    "test/tools/fixtures/check/graph_bad/test/unit/t.js",
    "test/tools/fixtures/check/graph_ext/src/app/boot.js",
    "test/tools/fixtures/check/graph_ext/src/app/sink.cjs",
    "test/tools/fixtures/check/graph_ext/src/core/rng.js",
    "test/tools/fixtures/check/graph_ext/src/data/table.json",
    "test/tools/fixtures/check/graph_good/src/app/boot.js",
    "test/tools/fixtures/check/graph_good/src/audio/s.js",
    "test/tools/fixtures/check/graph_good/src/config/c.js",
    "test/tools/fixtures/check/graph_good/src/core/a.js",
    "test/tools/fixtures/check/graph_good/src/core/types.js",
    "test/tools/fixtures/check/graph_good/src/data/d.js",
    "test/tools/fixtures/check/graph_good/src/main.js",
    "test/tools/fixtures/check/graph_good/src/match/director.js",
    "test/tools/fixtures/check/graph_good/src/platform/p.js",
    "test/tools/fixtures/check/graph_good/src/ui/layout.calc.js",
    "test/tools/fixtures/check/graph_good/src/ui/screen.js",
    "test/tools/fixtures/check/graph_good/test/unit/a.js",
    "test/tools/fixtures/check/graph_runner/src/app/boot.js",
    "test/tools/fixtures/check/graph_runner/src/match/runner.js",
    "test/tools/fixtures/check/graph_runner/src/ui/w.js",
    "test/tools/fixtures/check/graph_runner/src/ui/x.js",
    "test/tools/fixtures/check/graph_runner/src/ui/y.js",
    "test/tools/fixtures/check/graph_runner/src/ui/z.js",
    "test/tools/fixtures/check/graph_unresolved/src/core/a.js",
    "test/tools/fixtures/check/lint01_bad.css",
    "test/tools/fixtures/check/lint01_bad.html",
    "test/tools/fixtures/check/lint01_bad.js",
    "test/tools/fixtures/check/lint01_good.css",
    "test/tools/fixtures/check/lint01_good.html",
    "test/tools/fixtures/check/lint01_good.js",
    "test/tools/fixtures/check/lint05_bad.css",
    "test/tools/fixtures/check/lint05_bad.html",
    "test/tools/fixtures/check/lint05_bad.js",
    "test/tools/fixtures/check/lint05_good.css",
    "test/tools/fixtures/check/lint05_good.js",
    "test/tools/fixtures/check/lint06_bad.js",
    "test/tools/fixtures/check/lint06_good.js",
    "test/tools/fixtures/check/lint08_bad.js",
    "test/tools/fixtures/check/lint08_good.js",
    "test/tools/fixtures/check/lint08_text.js",
    "test/tools/fixtures/check/lint09_bad.html",
    "test/tools/fixtures/check/lint09_bad.js",
    "test/tools/fixtures/check/lint09_good.html",
    "test/tools/fixtures/check/lint09_good.js",
    "test/tools/fixtures/check/lint10_bad.js",
    "test/tools/fixtures/check/lint10_good.js",
    "test/tools/fixtures/check/lint11_bad.js",
    "test/tools/fixtures/check/lint11_good.js",
    "test/tools/fixtures/check/lint12_bad.js",
    "test/tools/fixtures/check/lint12_good.js",
    "test/tools/fixtures/check/lint13_bad.js",
    "test/tools/fixtures/check/lint13_good.js",
    "test/tools/fixtures/check/lint14_bad.js",
    "test/tools/fixtures/check/lint14_good.js",
    "test/tools/fixtures/check/tree_bad/playwright.config.mjs",
    "test/tools/fixtures/check/tree_bad/src/app/boot.js",
    "test/tools/fixtures/check/tree_bad/src/index.html",
    "test/tools/fixtures/check/tree_bad/src/main.js",
    "test/tools/fixtures/check/tree_bad/src/styles/x.css",
    "test/tools/fixtures/check/tree_bad/test/tools/fixtures/check/ignored.js",
    "test/tools/fixtures/check/tree_bad/tools/helper.mjs",
    "test/tools/fixtures/check/tree_bad/tools/model_check/ignored.js",
    "tools/check.mjs",
    "tools/check_dist.mjs",
    "tools/entry.mjs"
  ],
  "outOfScopeChanges": [
    "docs/qa/tools/repro_choice.mjs"
  ],
  "unresolved": [
    "確かめていない: ブラウザでの確かめ直し。SEC-01（CSP のメタが body に入る動き）と SEC-02（外への navigation）。静的検査が拾うことだけを確かめた",
    "確かめていない: AC-T1a-02 の core.autocrlf=true の新しい clone からのビルド。代わりに確かめたのは 2 つ: コピーと HEAD の clone のビルドの SHA-256 が一致すること、build.test.js の CRLF のテストが通ること",
    "確かめていない: レビュアーが名指しした変異のうち、元の文字列が今のソースに無いもの（M17・D04・C62・G01・G02 など）。今のソースから同じ意味の変異を作って流した（全部落ちる）",
    "確かめていない: 開発者の生き残り D10 の『2 本目の script だけの <!--』の形。確認役が流したのは checkCsp の <!-- の検査を丸ごと外す形で、これは落ちる",
    "確かめていない: 開発者の手順の違反（シェルの mv と rmdir、graph_runner の中）。確かめたのは結果の状態だけ（audio のフォルダは無い）",
    "確かめていない: 最初の実装の questions 6 (2)（minify したオブジェクトのキー {https:!0} の形の誤検知）",
    "確かめていない: 仕様の穴としてテックリードに回した 9 件（AC-05・AC-06・AC-09・SEC-05・SEC-08・DET-03・SPEC-03・SPEC-08・SPEC-09）",
    "テックリードの判断待ち（medium の BREAK-03 に関わる）: 依存方向の表の外の 2 点を、今の仮置きのままテストが固めている。render.js の行と、src/platform/x.calc.js の層（開発者の質問 2・4）"
  ],
  "declaration": "# T1a-2（静的検査・開発の道具の後半）完了の申告（確認役のまとめ。2026-12-05）\n\n- 対象: C:\\dev\\g_boxing の作業ツリー。HEAD 40eede0 に未コミットの変更が載った状態。コミットはサブPM が後でする（D-064）。\n- 仕様: 作業ツリーの T1_spec は v0.9.8。タスクの指示は v0.9.6 だが、v0.9.7・v0.9.8 で変わったのは §2（T1b）だけで、§1（T1a）は v0.9.6 のまま（§5 の変更履歴で確かめた）。\n- 確認役が自分で流したもの（作業フォルダは scratchpad\\wf\\impl_T1a-2\\VF1）:\n  - 作業ツリーで `npm run check`（E2E_PORT=4393）、`npm run lint`、`node tools/build.mjs --dev`\n  - ビルドの SHA-256 の比べ: HEAD のコード（DET_verify\\pre、40eede0 の clone）と作業ツリーのコード\n  - コピー（VF1\\repo・repo2・repo3・repo4・inj1。.git なし、`npm ci` 済み）で、再現の入力・違反の注入・変異\n\n## ① `npm run check` の結果（作業ツリー、2026-12-05 09:03、終了コード 0）\n\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 2.7 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 11.8 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 37.7 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4393 |\n| 合計 | 52.3 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n- ① の中身:\n  - ソースの静的検査（対象 35 ファイル）は、LINT-01・05〜10・12〜14 が合格。\n  - LINT-11 は**警告 2 件**（`tools/check.mjs` 1128 行、`test/tools/check.test.js` 651 行。どちらも 600 行を超えた）。\n  - dist の検査は、LINT-01〜04・15 が合格。\n- ② `npm test` の範囲は 361 件で、全部通った（fail 0）。\n- ④ 60 passed。うち 20 件は `test.fail()` の壊し試験で、期待どおりに落ちた。\n\n## ② coverage/summary.md（作業ツリーの check の出力をそのまま）\n\n> # モジュール別のカバレッジ（guidelines §7.1。tools/coverage.mjs が出力）\n>\n> - 判定: **合格**\n> - 対象は src/ の中の表の対象のファイルだけ（tools/・test/ は対象外）。lcov に無いファイルは 0% として不合格。\n>\n> ## ファイルごとの下限\n>\n> 対象 0 件（表に当てはまるファイルが src/ にまだ無い）。\n>\n> ## まとめて見る下限\n>\n> 対象 0 件（src/core/ にまだファイルが無い）。\n>\n> ## 参考: 閾値の無いファイル（data/・platform/・app/・ui/・audio/ など。E2E・スキーマ検査で確かめる）\n>\n> | ファイル | 行 % | 分岐 % | 関数 % |\n> |---|---|---|---|\n> | src/app/boot.js | 100.0 | 81.8 | 100.0 |\n> | src/config/version.js | 100.0 | 100.0 | 100.0 |\n> | src/data/strings_ja.js | 100.0 | 100.0 | 100.0 |\n> | src/main.js | 0（import なし） | 0（import なし） | 0（import なし） |\n\n- 判定は合格。表の対象のファイルは、src/ にまだ無い。T1a は道具のタスクで、src は T1a-1 の最小のまま。今回 src は変えていない。\n\n## ③ 観点 U1〜U8 とテストの対応\n\n| 観点 | 対応するテスト（ファイル:行 テストの名前の要約） |\n|---|---|\n| U1 境界値 | check.test.js:368「LINT-11: 600 行までは何も出さず、601 行で警告」、check.test.js:632「警告だけなら終了コード 0」、check.test.js:641「src に対象が 1 つも無い根・src が読めない根は終了コード 1（SPEC-06）」、budget.test.js の 800,000/800,001・1,000,000/1,000,001・300,000/300,001・0 バイト、build.cli.test.js:113〜127（800,001・1,000,001・gzip 300,000 超）、serve.test.js:82（URL の長さちょうど／+1）、coverage.test.js:177・188（80/100 と 79/100 など） |\n| U2 不変条件 | check.test.js:173「どの入力でも、2 つの形は元と同じ長さで、改行の位置が変わらない」、build.test.js:258「dist には index.html と build-report.json だけ」、build.test.js:454〜509（出力先の守り: 何も消す前に確かめる） |\n| U3 決定性 | build.test.js:286「同じソースで 2 回ビルドすると SHA-256 が一致」・315「CRLF のコピーから作っても同じ SHA-256」・336「日本語と空白を含むパス」、check.test.js:564「runSourceCheck: 2 回動かしても同じ結果」。手で: 分ける前（HEAD 40eede0 のコード）と後で dist の SHA-256 が同じ（下の AC-T1a-02） |\n| U4 異常系 | build.test.js:89・367・376（\"<!--\" で BuildError）・227・235（buildTime が決まらない・不正）、check.test.js:517（解決できない import は LINT-07）・601（parseCheckArgs の RangeError）・641（SPEC-06）、gate.test.js:174・203・218・229・414・431・490（git の失敗・作業ツリーの外・HEAD 無しで full） |\n| U5 移行 | なし（セーブのスキーマ・版の移行を扱わない道具のタスク） |\n| U6 式の手計算 | build.test.js:111・116（sha256Base64 の既知の値。\"あ\" は openssl で出した値）、check.test.js:464（依存方向の表の全部の組み合わせの期待を手で書いた）、check.test.js の各規則の期待の行番号（入力を見て手で書いた）、coverage.test.js:201・212（16/20=80% などの手計算） |\n| U7 検証と無害化 | build.check.test.js:224〜375（LINT-01 の 22 行の一覧・URL の形・SEC-03・SEC-06・拒まないもの）、build.check.test.js:181〜215（LINT-02 の head より前・コメントの読み方・NUL・\"<!--\"）、check.test.js:273〜406（LINT-01・05〜14 の違反あり・なし）、serve.test.js:59・75・170（dist の外を指すパス） |\n| U8 往復 | なし（書き出し→読み込みの形式を扱わない）。近いもの: build.test.js:83「escapeInlineScript の後の正規表現 \"<\\/script\"（u・v フラグ）は元と同じ文字列に一致」 |\n\n## ④ 受け入れ基準ごとの証拠\n\n| AC | 合否 | 証拠（コマンドと出力の抜粋） |\n|---|---|---|\n| AC-T1a-01 | 合格 | 作業ツリーのコピー（VF1\\repo）で `npm ci` → 終了コード 0「added 9 packages … found 0 vulnerabilities」（6 秒）。未コミットの変更を含むので、clone ではなくコピーにした。package.json: dependencies なし。devDependencies は `@playwright/test` 1.58.2・`@types/node` 22.20.7・`esbuild` 0.28.2・`typescript` 7.0.2（^・~ なし）。engines node >=22、type module、version 0.1.0。今回の package.json の差分は、scripts.lint の先頭に `node tools/check.mjs && ` を足した 1 行だけ |\n| AC-T1a-02 | 合格 | 同じ HEAD 40eede0 で、分ける前のコード（DET_verify\\pre の clone）と作業ツリーのコードを `node tools/build.mjs --out <scratch>` でビルドした。時刻は SOURCE_DATE_EPOCH=86400 と git の時刻（2026-12-04T22:29:02Z）の 2 通り。4 つとも index.html の SHA-256 は `89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50`。作業ツリーのコードで 2 回ビルドしても同じ。CRLF のコピーと日本語のパスは build.test.js:315・325・336 が通る（npm test 361/361）。core.autocrlf=true の新しい clone は作っていない（テストで代えた） |\n| AC-T1a-03 | 合格 | check の ① で dist の LINT-02・03 は合格。`<!--` は置き換えずに BuildError で止める: build.test.js:89・367・376 が通り、変異（assembleHtml の `if (at !== -1)` を外す）は 3 件のテストで落ちる。CSP のハッシュは \"</script\" を置き換えた後の本文で計算する: build.test.js:97 が esbuild を通さずに確かめ、変異 T3（置換の前の本文で計算）は落ちる。E2E の「<meta charset> が head の 1 番目、CSP のメタが 2 番目の子」は 4 プロジェクトで通る |\n| AC-T1a-04 | 合格（警告 2 件） | `time npm run lint` → 終了コード 0、real 5.4 秒（60 秒以内）。lint の中身は `node tools/check.mjs && tsc -p tsconfig.core.json && tsc -p tsconfig.web.json && tsc -p tsconfig.node.json && node tools/build.mjs --check-dist`（guidelines §10 の ①〜③）。規則ごとの違反あり・なしの入力は test/tools/fixtures/check/ にある（lint01〜14 の *_bad・*_good、graph_bad・graph_good・graph_runner・graph_ext・tree_bad）。確かめるのは check.test.js:273〜544。LINT-11 の警告: tools/check.mjs 1128 行・test/tools/check.test.js 651 行（AC-08、未修正） |\n| AC-T1a-05 | 合格 | build-report.json に次が入っている: versions（node v22.23.4・esbuild 0.28.2・zlib 1.3.1-e00f703）、dist（sha256・rawBytes 20147・gzipBytes 12897）、budget、modules、importGraph。budget.test.js と build.cli.test.js:113〜127 が通る |\n| AC-T1a-06 | 合格 | npm test は 361/361（作業ツリーの check の ② と、コピーの npm test の両方）。`find test/tools/fixtures -name \"*.test.js\"` は 0 件。coverage/summary.md の判定は合格（表の対象 0 件。src/main.js は参考の表で「0（import なし）」） |\n| AC-T1a-07 | 合格 | 段の表は上の ①。TL-01（DEF-001）: 外のリポジトリ A を GIT_DIR・GIT_WORK_TREE で指したまま、コピー（.git なし）で `node tools/gate.mjs check --skip=e2e` を流した。② の備考は「full に倒した: プロジェクトの根が git の作業ツリーの外（git の根 …/outerA。外の GIT_DIR・GIT_WORK_TREE は無いか）」、終了コード 0、A のコミット数は 1 のまま。関数でも確かめた（VF1\\probe\\p_git.mjs、本物の git）: TL-01 と BREAK-10（P/sub を指して根 P）は ok:false・full。同じ入力で HEAD の gate.mjs は {ok:true, paths:[]}・quick（再現テストが前のコードでは落ちることの確かめ） |\n| AC-T1a-08 | 合格 | ④ E2E スモークが 4 プロジェクトで合格（60 passed） |\n| AC-T1a-09 | 合格 | fixtures.spec.mjs の壊し試験（外部への要求・WebSocket・CSP 違反・pageerror・console.error）は `test.fail()` で、期待どおりに落ちる（ログの x 20 件。全体は passed）。playwright.config.mjs に 03 §11.4 のプロジェクトがある |\n| AC-T1a-10 | 合格 | serve.test.js（resolveRequestPath の外を指す形・405・HEAD・no-store・assertServableRoot）が通る。serve.mjs の差分は、入口の判定を entry.mjs に置き換えただけ（`git diff tools/serve.mjs`） |\n| AC-T1a-11 | 合格 | 作業ツリーで `node tools/build.mjs --dev` → out/dev/index.html（30,768 バイト）と build-report.json ができる。dist/index.html の SHA-256 は前後で同じ（89ce876f…）。out/dev には `__reload` 1 件・EventSource・`connect-src 'self'` がある。dist には `__reload`・EventSource が 0 件で、`connect-src 'none'`。build.cli.test.js:87 が確かめる（既定は out/dev、--out で変わる）。変異（既定を dist に戻す）は落ちる |\n| AC-T1a-12 | 合格 | .gitignore に node_modules/・dist/・coverage/・test-results/・playwright-report/・.devcert/・out/ がある。.gitattributes は §1.1 の内容（今回は変えていない）。check の後の `git status --short --ignored` で、coverage/・dist/・out/・test-results/ は「!!」（無視）で、変更の一覧に出ない |\n| AC-T1a-13 | 合格 | E2E_PORT=4393 で回り、段の表に「ポート 4393」と出る。playwright.config.mjs の reuseExistingServer は false。`--skip=e2e` で ④ が「省略（--skip=e2e）」になる（上の TL-01 の実行）。coverage/・test-results/ はリポジトリの中に出る |\n\n### T1a-2 の範囲（T1_spec §1.1 の ①〜⑦）の確かめ\n- ① 分ける:\n  - tools/build.mjs は 591 行（600 行以下）。DEF-002 は直った（1,080 → 591 行）。\n  - tools/check_dist.mjs は 600 行（dist の検査と禁止の一覧の定数）。\n  - tools/entry.mjs は 64 行（canonicalPath・entryState）。build・check・coverage・gate・serve の 5 本が import し、写しは残っていない。\n  - gate.mjs は分けていない（529 行）。coverage.mjs・serve.mjs の差分は entry.mjs への置き換えだけ。\n- ② `<!--` で止める。③ script の本文の U+0000 と `<!--` は LINT-02 の誤り。D10 相当と SEC05-NUL の変異は落ちる。\n- ④ LINT-01 の一覧は、check_dist.mjs の EXTERNAL_FORBIDDEN の 1 つだけ。check.mjs は scanExternal を import して共有する。\n- ⑤ `--dev` の既定の出力先は out/dev（AC-T1a-11）。\n- ⑥ playwright.config.mjs は lint の対象。default export の例外はこの 1 ファイルだけ（DEFAULT_EXPORT_ALLOWED。check.test.js:69・363）。\n- ⑦ TL-01（AC-T1a-07）。\n- 規則ごとの対象: 製品の規則は src/** の外に当てない（check.test.js:304。tools/x.mjs の console.log は []）。src/・playwright.config.mjs・.gitattributes・tsconfig は変わっていない（git status）。\n\n## ⑤ 変えたファイルの一覧（`git status --short -uall`。89 件、どれも作る・直してよいパスの中）\n- 変更: package.json（scripts.lint だけ）、tools/build.mjs・coverage.mjs・gate.mjs・serve.mjs、test/tools/build.check.test.js・build.cli.test.js・build.test.js・gate.test.js・mainEntry.test.js\n- 新規: tools/check.mjs・check_dist.mjs・entry.mjs、test/tools/check.test.js、test/tools/fixtures/check/ の 75 ファイル\n  - 中身: README.md、lint01〜14 の *_bad・*_good、小さなプロジェクト（graph_bad・graph_ext・graph_good・graph_runner・graph_unresolved・tree_bad）\n  - *.test.js の名前のファイルは無い。\n- src/・playwright.config.mjs・.gitattributes・tsconfig*.json は変わっていない。T1a-1 のファイルで新しい規則に当たったものは無く、直しは要らなかった。\n- 作る・直してよいパスの外で変わっていたもの: docs/qa/tools/repro_choice.mjs。ほかのエージェントの未コミットの作業なので、消さずに書くだけにした。\n\n## ⑥ 確定した指摘の直りの確かめ（31 件。直った 30・一部だけ 1〔AC-08、notFixed の low〕）\n\n確かめ方:\n- (a) 再現の入力を、自分の probe（VF1\\probe\\p_behav.mjs ほか）で作業ツリーの lintFile・scanExternal に当てた。dist の側は、esbuild で minify した出力に当てた。\n- (b) コピー inj1 の src に違反を入れて、`node tools/check.mjs` と `node tools/build.mjs --check-dist` を流した。\n- (c) 変異を 2 組流した:\n  - 今のソースから作った 96 件を、npm test の範囲（361 件）で流した。\n  - 規則の表（LOWER_BOUND・PURE・DOM・EVAL・EXTERNAL）の行を 1 行ずつ消す 62 件を、check.test.js・build.check.test.js で流した。\n  - どれも、書き換えたこと（find がちょうど 1 回当たる）を確かめ、元に戻してハッシュを確かめた。\n\n結果:\n- 96 件のうち 94 件が落ちた。落ちたテストの名前は、どれも該当の規則のテスト。\n- 表の行の 62 件は全部落ちた。\n- 生き残りは 2 件（下の ⑦）。\n\n| ID | 重大度 | 結果 | 証拠の要約 |\n|---|---|---|---|\n| AC-01 | medium | 直った | window.top/parent.location=u・globalThis.window/top.location=u が、ソースで LINT-01、minify した dist で 1 件。inj1 の src/app/nav.js（window.parent.location = u）→ `check.mjs` で nav.js:3「location への代入」、終了コード 1。変異（接頭辞から top を外す・接頭辞を 1 つに限る）は落ちる |\n| AC-02 | medium | 直った | scanJs('const v = n++ / k + Math.random() / 2;') の regexes は []。指摘の 6 つの入力がどれも当たる（LINT-08・10・11・01。i++ / n + `/${k}` の後の 2 行も LINT-08 が 2 件）。inj1 の src/core/calc.js:3 が LINT-08。変異（後置の ++ の後を正規表現にする）は落ちる |\n| AC-03 | low | 直った | inj1 の 3 本がそれぞれ LINT-12 を 1 件出す: src/ui/screen.js:2（拡張子なしの import）、reexp.js:2（export…from）、multi.js:4（複数行の import、.js 付き）。変異（解決後の辺で見ない）は落ちる。テストの穴は ⑦ |\n| AC-04 | low | 直った | 変異 M12（lint から check.mjs を外す）は check.test.js:555 で落ちる。T3（置換の前の本文でハッシュ）は build.test.js:97 で落ちる |\n| AC-07 | low | 直った | window.console.log・globalThis.console.error・console?.log・console['log']・export { default } from は LINT-11。export { default as named } from は []。変異 4 件は落ちる |\n| AC-08 | low | 一部だけ | 直った所: ② 段の名前は「① lint（静的検査・tsc×3・dist の検査）」（変異で落ちる）。③ HTML の <style> の :hover は LINT-05（変異で落ちる）。直っていない所: ① tools/check.mjs 1128 行・test/tools/check.test.js 651 行で、LINT-11 の警告 2 件（lint は緑）。分ける先のパスはテックリードの判断待ち |\n| BREAK-01 | medium | 直った | inj1 の boot.js の navProbe（window?.open・window.parent.location = など）は、ソースでは boot.js:88〜92 が LINT-01。boot() から呼ぶ形でビルドすると、dist の LINT-01 も不合格（location への代入・open(・assign/replace・href =）。?. の形（window?.open・open?.(・fetch?.(・location?.assign・navigator?.serviceWorker・mediaDevices）は両側で当たる。変異 3 件は落ちる |\n| BREAK-02 | low | 直った | AC-03 と同じ |\n| BREAK-03 | medium | 直った | ALLOWED_IMPORTS の変異 14 件が、全部 check.test.js:464 で落ちる。広げる 9: data+core・match+ui・platform+ui・audio+ui・portrait+platform・render+ui・uiCalc+platform・testUnit+platform・app+test。狭める 5: testUnit−helpers・testUnit−match・platform−hash.js・audio−data・main−boot。表は guidelines §5.2 と突き合わせて合っている。ただし表の外の 2 点もテストで固めている: render.js の行と、src/platform/x.calc.js を platform とすること（開発者の質問 2・4。テックリードの判断待ち） |\n| BREAK-04 | medium | 直った | 変異 C01（.css を外す）と C02（.html を外す）は、3 件ずつ落ちる（listLintTargets・tree_bad）。inj1 の main.css に `@media not (hover: hover)` の中の :hover を足すと、main.css:3 が LINT-05。lint09_good.html がある |\n| BREAK-05 | medium | 直った | 選択肢の変異 11 件は全部落ちる（超越関数を exp だけ・三角関数の行・toLocale・Set の演算・Map.groupBy・scheduler.yield・new Iterator と toArray・Iterator の 3 本目の行・writeln・messageerror・setAttributeNS）。表の行を消す変異も、LOWER_BOUND 9・PURE 16・DOM 12・EVAL 3 の全部が落ちる |\n| BREAK-06 | medium | 直った | 変異 D04・D01・D02・D05 は落ちる。次は両側で当たる: self./top./parent.location=u、location.hostname/port/pathname/protocol=u、location+=u。名前空間の 3 つは通る |\n| BREAK-07 | medium | 直った | `@media not (hover: hover)` と `(hover: hover), (pointer: coarse)` の中の :hover は LINT-05。`(hover: hover)` とその中の入れ子は []。el.ondblclick と `(e) => e.preventDefault() \\|\\| openMenu()` は LINT-05、`e => e.preventDefault()` は []。変異 6 件（every→some・not・C40・C41・C43・入れ子）は落ちる |\n| BREAK-08 | low | 直った | 次がどれも当たる: core の `a++ / 2; …Math.random()`・`a-- / 2`、app の `if (ok) /[/*]/.test(s);` の次の行の fetch、`a[0] / 2; window / 1`。閉じないブロックのコメントは LINT-14。変異 6 件（C62 相当・条件の括弧・problems 3 か所・LINT-14 への出力）は落ちる |\n| BREAK-09 | low | 直った | console?.log・export { default } from・(0, eval)(s)・globalThis.Function・window.eval が当たる。変異（C50 相当・C51・C52・C54・C56・eval の参照・Function の前置き）は落ちる |\n| BREAK-10 | low | 直った | path.relative の分岐は無くなり、git の --is-inside-work-tree・--show-prefix で決める。本物の git で P/sub を GIT_DIR・GIT_WORK_TREE で指し、根を P にすると ok:false・full（HEAD のコードでは ok:true・quick）。変異（外の判定を外す・接頭辞を外さない）は、3 件と 5 件のテストで落ちる |\n| BREAK-11 | low | 直った | 変異 C63（LINT-13 を外す）は 3 件、C61（警告で終了コード 1）は 1 件、E01（小文字化を外す）は 1 件のテストで落ちる。規則の一覧・段の名前・canonicalPath の末尾の期待は、手で書いてある |\n| SEC-01 | low | 直った | 正しい dist の <head> に 5 形を入れると、どれも `--check-dist --no-build` が終了コード 1・LINT-02 不合格。5 形は `<!-->`＋U+200B・`<!--->`・`--!>`・<head> の前・見える x。正しい dist と `<!-- ok -->` は合格。src/index.html の `<!--><iframe>` は LINT-01。変異（`<!--[\\s\\S]*?-->` に戻す）は落ちる。ブラウザでは確かめ直していない |\n| SEC-02 | medium | 直った | A〜I の 9 形は、ソースと dist の両方で当たる: window.open.call・window?.open・window.open?.()・別名・location?.assign・location.replace.call・globalThis.location?.replace・document.defaultView.open・location.href &&= u。inj1 のビルドの dist も LINT-01 不合格。変異 6 件は落ちる。残り（申告済み）: 変数を通した別名（const w = window; w.open）・frames・opener は見ない |\n| SEC-03 | medium | 直った | 次が両側で当たる: `${sc}://evil.example/`・sc + '://evil.example/'・'://evil.example/'・intent://・googlechromes://。SVG の名前空間は通る。inj1 の boot.js:94 はソースで当たり、dist でも「//evil.example」で当たる。変異（「:」の後は数えない形に戻す）は落ちる |\n| SEC-04 | medium | 直った | inj1 で src/app/sink.cjs・src/core/rng.cjs を boot.js から import すると、LINT-07「検査できない種類のファイルを束ねる」が 2 件出て、`check.mjs` は終了コード 1（lint の ① で止まる）。変異は落ちる |\n| SEC-06 | low | 直った | 実行時の値の次の形がソースで当たる: /\\evil-example・\\/evil-example、//[2001:db8::1]/x、//%65vil.example/x、//_evil.example/、全角の //ｅｖｉｌ.example/x。dist も当たる。全角は、esbuild の既定の ascii の出力では「バックスラッシュ u FF45」のエスケープになって当たらない。build.mjs は charset: 'utf8' で全角のまま出し、その形では当たることを確かめた。正規表現の /（バックスラッシュ 2 つ）n/ と /a（バックスラッシュ）/（バックスラッシュ）/b/ は当たらない。変異 4 件は落ちる |\n| SEC-07 | low | 直った | `if (s) /'/.test(s) && '//'; el.innerHTML = s;` は LINT-09。識別子を Unicode エスケープで書いた形も当たる: el.innerHTML の i を「バックスラッシュ u 0069」と「バックスラッシュ u{69}」で書く 2 形は LINT-09、Math.random() の r を「バックスラッシュ u 0072」で書く形と Date.now() の D を「バックスラッシュ u 0044」で書く形は LINT-08。変異（Unicode エスケープの復号を外す・条件の括弧の判定を外す）は落ちる |\n| DET-01 | low | 直った | 本物の git の「mono repo」の下の game/ に、追跡していない試合のファイルを置いた。根を game・GAME・Mono Repo/Game・8.3 の短い名前のどれで打っても、paths に src/core/fight/x.js があり full。試合の外だけなら quick。HEAD のコードでは GAME・8.3 で quick。変異（接頭辞を外さない）は落ちる |\n| DET-02 | low | 直った | TEMP=TMP をジャンクションにして、gate・serve・mainEntry のテストは 65/65。TEMP=TMP を 8.3 の短い名前にして、npm test は 361/361。変異（いちばん近い祖先をたどらない）は落ちる |\n| SPEC-01 | medium | 直った | AC-03 と同じ（esbuild の metafile の解決後の行き先で見る）。テストの穴は ⑦ |\n| SPEC-02 | low | 直った | export { default } from・export * as default from・export { a as 'default' } は LINT-11。変異 3 件は落ちる |\n| SPEC-04 | low | 直った | scanJs は 33 行（190〜222 行）。tools の 7 本に、トップレベルの関数で 80 行を超えるものは無い（最長は check_dist.mjs の checkHomeScreen 70 行・checkCsp 69 行） |\n| SPEC-05 | low | 直った | check の段の表の ① は「① lint（静的検査・tsc×3・dist の検査）」。変異で gate.test.js:506 が落ちる |\n| SPEC-06 | low | 直った | `check.mjs --root docs` と空のフォルダは、「src の下に検査の対象が 1 つも無い」で終了コード 1。src がファイルの根は ENOTDIR で終了コード 1。変異 2 件は落ちる |\n| SPEC-07 | low | 直った | src/index.html の `<style>a:hover{…}</style>` は LINT-05（2 行目）。(hover: hover) の中なら []。src の .json は、束ねた時点で LINT-07（graph_ext）。変異は落ちる |\n\n## ⑦ 確認役の観察（指摘の外。どれも今の src・dist には当たる物が無い。判断はテックリード）\n- 生き残りの変異 2 件（テストの穴、low 相当）:\n  1. runnerEdge の「拡張子を書いた import 文は lintFile に任せる」行を消しても、テストは落ちない。runSourceCheck の重ねの除去が隠すため。\n     - ただし from と指定子が別の行の import（`import { MatchRunner } from` の次の行に `'../match/runner.js';`）では、その行を消すと LINT-12 が 2 件（a.js:2 と a.js:3）になる。今のコードでは 1 件（a.js:2）。\n     - repo4 のコピーで書き換えて `check.mjs --root VF1\\mini_l12` を流し、元に戻してハッシュを確かめた（VF1\\l01_mini.log）。\n     - この形のテストが無い。\n     - 検出そのものは効いている（AC03-runnerEdge-off は落ちる。inj1 の注入も当たる）ので、AC-03・SPEC-01 は直ったと見る。\n  2. runSourceCheck の重ねの除去（C60）を消しても、テストは落ちない（開発者も申告）。mini_l12 でも件数は変わらない。\n- `this.location = u` は LINT-01 に当たらない（N2 ② の接頭辞の一覧の外）。\n- 日本語の文の `'… //と続く'` は、LINT-01 の誤検知になる（開発者の申告 5 のとおり）。文言の // の後に空白を入れれば通る。\n- inj1 では、.cjs の中の innerHTML・postMessage が dist にそのまま入る（dist の検査に LINT-09 は無い）。ただし .cjs は LINT-07 で lint の ① が止まるので、網は効いている。\n\n## ⑧ 未確認のこと\n- ブラウザでの確かめ直しはしていない（SEC-01 の CSP のメタが body に入る動き、SEC-02 の外への navigation）。静的検査が拾うことだけを確かめた。\n- AC-T1a-02 の、core.autocrlf=true の新しい git の clone からのビルドは作っていない。未コミットの変更は clone できないので、代わりに 2 つを確かめた: コピーと HEAD の clone のビルドの一致、build.test.js の CRLF のテスト。\n- レビュアーが名指しした変異のうち、コードが書き換わって元の文字列が無いもの（M17・D04・C62・G01・G02 など）は、今のソースから同じ意味の変異を作って流した。\n- 開発者の手順の違反（シェルで mv と rmdir。graph_runner の中）は、結果の状態しか確かめられない（graph_runner/src に audio が無い、test/tools/fixtures に *.test.js が無い）。\n- 仕様の穴としてテックリードに回した指摘（下の ⑪ の一覧）は確かめていない。\n- 開発者の報告の生き残り D10（2 本目の script の \"<!--\"）は、形を変えて流した。確認役の変異は checkCsp の \"<!--\" の検査そのものを外す形で、build.check.test.js で落ちる。「2 本目の script だけ」の形は流していない。\n- 最初の実装の questions 6 (2)（minify したオブジェクトのキー {https:!0} の形の誤検知）は確かめていない。\n- E2E は、作業ツリーの check で 1 回だけ流した（60 passed）。TEMP をジャンクションにしての実行は gate・serve・mainEntry のテスト（65 件）だけ。npm test の全体は、8.3 の短い名前の TEMP で流した。\n\n## ⑨ 開発者の直しの報告の申告と質問（そのまま）\n申告:\n1. 手順の違反が 1 件ある。シェルで mv src/audio/z.js src/ui/z.js && rmdir src/audio を打った（場所は自分で新しく作った fixtures/check/graph_runner の中）。シェルで rmdir を使わない決まりに反する。ほかのファイルには影響していない。\n2. 規則の番号を、仕様に無い検出にも使った。LINT-14 は字句を読み切れない所（閉じないコメント・文字列・テンプレート）にも使う。LINT-07 は、esbuild が束ねるのに lint の対象の外のファイル（.cjs・.json など）にも使う。そのため src から JSON を束ねることもできなくなった。\n3. 仕様の N2 ② の列挙より広げた（どれも厳しくする向き）:\n   - \"?.\" の形、&&=・||=・??=、.call・.apply・.bind、呼ばない参照の window.open、document.defaultView. の前置き、location['href'] =\n   - eval の参照の形・window.eval・globalThis.Function、console の前置き\n   - 別名を通した形と frames・opener は、正規表現では追えないので見ない。\n4. LINT-05 では「only (hover: hover)」を hover の中として許す。\n5. SEC-06 は 2 点が残る。HTML・CSS の生の 1 本の \"\\\" の形は見ない。日本語の文で \"//\" の直後に文字が続くと誤検知になる。\n6. 作業の作り物は scratchpad の wf/impl_T1a-2/fix の下だけに作った（ジャンクション jt_link1 を含む）。\n7. 次の 5 本は、この直しの前から変更ありで、今回は触っていない: docs/qa/tools/repro_choice.mjs・package.json・test/tools/build.cli.test.js・tools/coverage.mjs・tools/serve.mjs。\n\n質問:\n1. tools/check.mjs と check.test.js を分けるときの置き場所（AC-08）は、どこにすればよいか。\n2. src で JSON を使うことはないという前提（03）で合っているか。\n3. N2 ② に \"?.\"・defaultView の前置きを書き足すか。\n\n確認役の注:\n- 申告 1 は、結果の状態だけ確かめた（graph_runner/src に audio は無い）。\n- 申告 7 の 5 本のうち、docs/qa/tools/repro_choice.mjs 以外の 4 本は T1a-2 の最初の実装の変更で、作る・直してよいパスの中:\n  - package.json は scripts.lint。\n  - coverage.mjs・serve.mjs は入口の判定の置き換え。\n  - build.cli.test.js は --dev の既定。\n\n## ⑩ 最初の実装の報告の deviations と questions（そのまま。【今】は確認役が今の作業ツリーで見た状態）\n\ndeviations:\n1. <!-- の BuildError のメッセージで勧める書き方は ['<', '!--'].join('') と /<[!]--/u にした。レビューが挙げた '<' + '!--' は esbuild の minify が 1 つの文字列に戻すので使えない。\n2. LINT-01 の一覧（check_dist.mjs の EXTERNAL_FORBIDDEN、dist とソースで共有）の読み方を広げた・狭めたところ: (1) location.href だけでなく protocol・host・hostname・port・pathname・search への代入と += も拾う (2) function open( の宣言と、同じ行の open(){…}・async open(id) {…} のようなメソッドの定義は拾わない（UI の open という名前のメソッドでの誤検知を避ける。素の open(…) と window. などの付いた呼び出しは拾う。open(u) の後に改行してから { が来る形は拾う） (3) dist の検査では、復号した data: URI にも一覧を当てる (4) URL の形を見る前に ;base64, の中身を伏せる（+//8A などを //ホスト と見ない） (5) open( と location への代入の正規表現は、前の 1 文字を取り込む形から後読みに変えた。当たるものは同じで、ソースの検査の行番号が前の行にずれる誤りを直した。\n3. LINT-08 で拾うものを仕様の一覧より広げた: Math.asin・acos・asinh・acosh・atanh（超越関数）、toLocaleDateString・toLocaleTimeString・toLocaleUpperCase・toLocaleLowerCase、new の無い Date(、.normalize(（core/text.js の例外の書き方から、ほかの場所では禁止と読んだ）。\n4. LINT-14 は .js だけでなく .mjs にも当てる（tools/*.mjs が対象の範囲に入るため）。指示の形の @ts-ignore だけを拾う（行のコメントの先頭か、ブロックのコメントの行の先頭）。文の途中の言及や文字列の中は拾わない。\n5. LINT-05 の :hover は .css のファイルだけを見る。JS の中の CSS の文字列は見ない。\n6. LINT-06 の Set の集合の演算（.union( など）と Iterator ヘルパー（.values().map( や .toArray() など）は名前で見るので、同じ名前のメソッドを持つほかのオブジェクトにも当たる（安全側）。\n7. LINT-12 は静的な import と export … from の指定子だけを見る。動的 import は LINT-01 がもともと禁止している。\n8. LINT-13 は props がその場のオブジェクトでない（h('input', props)）ときと、type がリテラルでないときも誤りにする（確かめられないため）。\n9. LINT-07: test/unit からの node: の組み込みは許した（node:test などが要るため。§5.2 の表には書いていない）。src からの外部の import は全部誤り。portrait/render.js は表に行が無いので、純粋な portrait と同じ先に portrait（render.js 自身を含む）を足した（questions を参照）。\n10. check.mjs に --root <dir> の引数を足した（仕様に無い。テストで fixtures の小さなプロジェクトをコマンドとして検査するため。既定はリポジトリの根）。\n11. tools/check.mjs は 911 行で LINT-11 の警告（誤りではない）が 1 件出る。分けるには、許されたパスの外に tools/*.mjs を足す必要があるので分けていない（questions に案）。\n12. gate.mjs の段の表示「① lint（tsc×3・dist の検査）」は変えていない（ソースの静的検査も ① で動くが、表示の名前は変えなかった）。\n13. 作業の範囲の外の注記（自分の変更ではない）: 作業中に git status に docs/qa/tools/repro_choice.mjs と docs/tech/guidelines.md（v1.5 の追補 07:17。§5.5 の持ち主の表）の変更が出た。どちらもほかのエージェントのもので、触っていない。filesChanged にも入れていない。\n14. 変異の確かめのため、スクリプト（scratchpad\\wf\\impl_T1a-2\\mutate.mjs・mutate2.mjs）で tools/check.mjs を一時的に書き換えた。終わってから元に戻し、元と同じであることを確かめた（「元に戻した」の出力）。作業用のファイル（gen_fixtures.mjs・probe.mjs・各ログ）は scratchpad\\wf\\impl_T1a-2 の下だけに置いた。\n\nquestions:\n1. tools/check.mjs が 911 行（600 行を超えて警告）: 分けてよいか。案: 字句の処理（scanJs・scanCss・stripHtmlComments、約 200 行）を tools/check_lex.mjs に、LINT-07 の import グラフ（layerOf・ALLOWED_IMPORTS・lintImportGraph・findCycles、約 170 行）を tools/check_graph.mjs に出す。どちらも tools/*.mjs の直下になるので、許可するパスに足してもらう必要がある。\n2. src/portrait/render.js は guidelines §5.2 の依存方向の表に行が無い。いまは core・config・data と portrait（純粋な部分）を許す形で仮置きした。表に行を足してほしい（ui や platform を許すかどうか）。\n3. test/unit/app.boot.test.js（T1a-1 のファイル）は src/app/boot.js を、計算した URL の動的 import（await import(BOOT_URL)）で読む。§5.2 の test/unit の行は app を許していない。ただ、esbuild の静的な import グラフには出ないので LINT-07 には当たらず、ファイルも直していない。表の例外にするか、テストを E2E 側に移すか、判断がほしい。\n4. *.calc.js の層: §5.2 の表は ui/**/*.calc.js だけを純粋な層にしているので、layerOf も src/ui の下の *.calc.js だけを uiCalc にした。一方、LINT-08（isPureModule）と test/unit の行は src/**/*.calc.js 全部を純粋とみなす。たとえば src/platform/x.calc.js は依存方向では platform の権限になる。§7.1 は platform の純粋な関数を *.calc.js に置くと書いているので、表を src/**/*.calc.js に広げるかどうか確かめたい。\n5. --dev の既定の出力先を out/dev/ にしたので、dev のビルドを配信するには serve.mjs に --root out/dev を渡す必要がある（serve の既定は dist。assertServableRoot は out/dev を受け付けることを確かめた）。tools/dev.mjs（T1c）と、配信の --root の制限（T1c-2）で out/dev をどう扱うか決めてほしい。\n6. URL の形の検査（スキーム付き・プロトコル省略）の既知の穴と誤検知: (1) /\\ を混ぜた //ホスト の形（/\\host）はソースでも dist でも拾わない (2) minify したオブジェクトのキーが {https:!0} のような形だと、仕様どおり外部 URL として誤検知しうる（いまの dist では起きていない）。どちらもこのままでよいか。\n\n【今】の状態（最初の実装の後の直しで変わったもの）:\n- deviations 5: HTML の <style> の中の :hover も見るようになった（SPEC-07）。JS の中の CSS の文字列は、今も見ない。\n- deviations 7: 指定子に加えて、esbuild の metafile の解決後の import グラフでも LINT-12 を見る（拡張子なし・require も当たる。AC-03・SPEC-01）。\n- deviations 11・questions 1: tools/check.mjs は今 1128 行。test/tools/check.test.js も 651 行で、LINT-11 の警告は 2 件（AC-08 は一部だけ直った）。\n- deviations 12: 段の名前は「① lint（静的検査・tsc×3・dist の検査）」に変わった（SPEC-05）。\n- deviations 13: docs/tech/guidelines.md は、今の git status に出ない（コミット済み）。docs/qa/tools/repro_choice.mjs は今も変更あり。\n- questions 6:\n  - (1) /\\ を混ぜた形（/\\host・\\/host）は、今はソースでも dist でも拾う（SEC-06）。\n  - (2) は確かめていない。\n- questions 2・4: 表の外の 2 点（render.js の行、src/platform/x.calc.js を platform の層とすること）は、BREAK-03 の直しのテスト（check.test.js:464 の全部の組み合わせ）が今の仮置きのまま固めている。テックリードの判断で表が変われば、テストも直す。\n\n## ⑪ 仕様の穴としてテックリードに回した指摘（一覧だけ。開発者は直していない・確認役も確かめていない）\n- AC-05（low）: LINT-01 の \"\\\\ホスト\" の検査が、文字列で書いた正規表現のエスケープ（new RegExp('\\\\d+')、'[\\\\u202A-\\\\u202E]'、'\\\\p{L}'）を外部 URL と誤検知する（ソースと dist の両方）\n- AC-06（low）: LINT-08 が、括弧の無い new Date; と Math['random']() を拾わない（tsc core も通る）\n- AC-09（low）: lint の対象の範囲（LINT_SCOPE）と tsconfig.node.json の include が違う。tools/x.js と tools/lib/*.mjs は型検査されるが、lint（LINT-11・14）は当たらない。テストは exclude の一致しか見ない\n- SEC-05（medium）: DOM で作った <meta http-equiv=refresh>（m.httpEquiv = 'refresh'）は、本番の CSP の下でも外へ移るのに、ソースと dist の両方で拾われない。一覧にあるのはタグの文字列の形だけで、製品のコードはタグを書かない（D1 で DOM を h() で組む）\n- SEC-08（low）: D1 の禁止の一覧に setHTMLUnsafe・Document.parseHTMLUnsafe（HTML の文字列を解析して入れる新しい API）が無く、LINT-09 で拾わない\n- DET-03（low）: パスに '&' を含むコピーでは npm run lint と check の ① が tsc を起動できずに赤になる（T1a-1 以前からで、npm の .cmd の shim と cmd.exe の側の制約。T1a-2 で足した check.mjs そのものは通る）\n- SPEC-03（low）: 新しく書いた tools/check.mjs が 911 行で、lint に LINT-11 の警告が常に出る。自分の検査のテストがその警告を期待値として固めている（申告済み。allowedPaths に分ける先が無かった）\n- SPEC-08（low）: test/unit/app.boot.test.js が、計算した URL の動的 import で src/app/boot.js（DOM・performance を使う）を読む。guidelines §5.2 の test/unit の行に反するが、LINT-07 のグラフには出ない（申告済み。質問 3）\n- SPEC-09（low）: 仕様が名前を決めた tools/check_dist.mjs は snake_case で、03 §13 規約 12「ファイルは camelCase.js」と食い違う"
}
```

## 最後のテキスト

Now I'll append the findings-confirmation, notes, and the carried-over declarations to the draft.

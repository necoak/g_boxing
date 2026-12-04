# review:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a71477601d4b19a00
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T17:40:24.042Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）
- 同じラベルの試み: 2 回（このファイル名に __attempt が無ければ、最終回答の時刻が最も新しいもの）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "BREAK-01",
      "severity": "medium",
      "title": "gate.mjs の段の配線（runCheck・stageUnit）にテストが無い。② の合否、終了コード、TEST_TIER=full の再実行を壊しても npm test と check が通る",
      "where": "tools/gate.mjs 293〜352 行（stageUnit）・393〜415 行（runCheck）。AC-T1a-07",
      "evidence": "【npm test（130 件）での変異】GA5〜GA11 はすべて SURVIVED（BREAK\\driver\\result_1796404487425.log）。ベースラインの check のカバレッジでは、gate.mjs は行 60.71%・関数 57.69%。実行されていない行は 222-241・293-352・359-377・393-415・429-453（BREAK\\baseline_check.log）。\n\n【実地】repo2（.git あり）で npm run check -- --skip=e2e を回した（BREAK\\driver\\gate_scenarios.log）。\n① 基準: ユニットテストを 1 本落とすと exit=1、ℹ fail 1、② 不合格。\n② 同じ状態で `let ok = quick.code === 0;`→`let ok = true;` にすると exit=0。ℹ fail 1 のまま、② 合格・合計 合格になる。\n③ 同じ状態で `return results.some(...) ? 1 : 0;`→`return 0;` にすると exit=0。表には ② 不合格・合計 不合格と出る。\n④ どのテストも import しない src/core/unimported.js を足すと exit=1（モジュール別カバレッジが下限に届かない）。そこに `if (!cov.ok) { ok = false;`→`ok = true;` を加えると exit=0。備考に「下限に届かない」と書いたまま ② 合格になる。\n⑤ src/core/fight/x.js と、TEST_TIER=full なら落ちる test/unit/fight.tier.test.js を足すと exit=1（試合のテスト（full）が失敗）。\n- full の再実行の env を 'quick' にすると exit=0。表には「試合のテスト 1 本を full で合格」と出る。\n- tier を常に quick にすると exit=0。表には「試合のファイルの変更なし」と出る。",
      "repro": "前提: .git を含むコピーで npm ci する（.git が無いコピーでは SOURCE_DATE_EPOCH=86400 を付ける。付けないと ① lint が BuildError で落ちる）。\n(a) test/unit/config.version.test.js の `assert.equal(SAVE_SCHEMA, 1);` を `assert.equal(SAVE_SCHEMA, 2);` にする。npm run check -- --skip=e2e → exit 1（期待どおり）。\n(b) (a) のまま tools/gate.mjs の `  let ok = quick.code === 0;` を `  let ok = true;` にする → exit 0（期待は 1）。\n(c) (a) のまま `  return results.some((r) => r.status === 'fail') ? 1 : 0;` を `  return 0;` にする → exit 0。\n(d) (a) を戻す。src/core/unimported.js（`// @ts-check` と `export const UNIMPORTED = 1;`）を足すと exit 1。そこで `    if (!cov.ok) {\\n      ok = false;` を `ok = true;` にすると exit 0。\n(e) (d) を戻す。次の 2 つを足すと exit 1。\n- src/core/fight/x.js（`export const X = 1;`）\n- test/unit/fight.tier.test.js（X を import し、`assert.equal(X, 1); assert.notEqual(process.env.TEST_TIER, 'full');`）\n続けて:\n- `        env: { ...process.env, TEST_TIER: 'full' },` を `'quick'` にする → exit 0。\n- 代わりに `const tier = decideTestTier(collectChangedPaths({ projectRoot: root }));` を `const tier = decideTestTier({ ok: true, paths: [] });` にする → exit 0。\nどの変異でも npm test は 130 件合格する。",
      "suggestion": "stageUnit・runCheck に runProcess・runCoverage・collectChangedPaths・fightTestFiles を注入できる形にし、偽の子プロセスで次を確かめるテストを test/tools/gate.test.js に足す。\n- quick の終了コードが 1 なら ② 不合格\n- cov.ok=false なら ② 不合格\n- tier=full なら 2 回目を TEST_TIER=full で、fight.*.test.js だけ回す\n- 1 段でも fail なら終了コード 1\n- 全部 pass なら 0\nもう 1 つの手として、一時フォルダの小さなプロジェクトで gate を回す結合テストでもよい。"
    },
    {
      "id": "BREAK-02",
      "severity": "medium",
      "title": "CSP のハッシュの網が同じ関数どうしの照合になっている。UTF-8 以外で計算しても、置換の前の本文で計算しても、lint と npm test が通る",
      "where": "tools/build.mjs 98〜100 行（sha256Base64）・425〜426 行（build の CSP）・632〜640 行（checkCsp）。test/tools/build.test.js 71〜74 行。AC-T1a-03（置換の後の本文の SHA-256）。T1_spec §1.6",
      "evidence": "【NB3: sha256Base64 の 'utf8'→'latin1'】\n- npm test 130 合格。node tools/build.mjs --check-dist は exit=0（LINT-02 合格）。\n- dist の script 本文には非 ASCII が 39 文字ある（日本語の文言）。本文の UTF-8 のバイト列の SHA-256 は QRuqF56uZ5udHOdk2jdJV2O6/ZFd8AeumAlpghEF5Pc= で、CSP に書かれたのは 7TVe6Bq+6BvGaIq+qdHxUeDX144WelOnPwnz/6gcWNI=（BREAK\\driver\\csp_scenarios.log の S-NB3）。\n- build と checkCsp が同じ sha256Base64 を使うので、食い違いが見えない。既知の値のテストは '' と 'abc'（ASCII）だけ。\n- ブラウザで script が止まるか（E2E で落ちるか）は回していない（推定）。\n\n【BD3: CSP を置換の前の js で計算】\n- npm test 130 合格、build.test.js も 41 合格。\n- src/main.js に '<!--' の文字列を足すと、node tools/build.mjs --check-dist は exit=1（LINT-02「CSP の文字列が本番の文字列と一致しない」）。変異を当てなければ exit=0（S-BD3-base・S-BD3）。\n- esbuild 0.28.2 は '</script' を自分で '<\\/script' にするが、'<!--' は残す（BREAK\\exp1\\run2.mjs で確認）。置換で本文が変わるのは '<!--' のときだけで、テストの入力（本物の src）には '<!--' が無い。",
      "repro": "前提: .git を含むコピーで npm ci する（または SOURCE_DATE_EPOCH=86400 を付ける）。\n(a) tools/build.mjs の `return createHash('sha256').update(text, 'utf8').digest('base64');` の 'utf8' を 'latin1' にする。\n- npm test → 130 合格。\n- node tools/build.mjs --check-dist → exit 0。\n- dist/index.html の <script> の本文から createHash('sha256').update(Buffer.from(本文,'utf8')).digest('base64') を計算し、CSP の 'sha256-…' と比べる → 一致しない。\n(b) 元に戻す。`  const csp = makeCsp(scripts.map(sha256Base64), { dev });` を `  const csp = makeCsp((dev ? [DEV_RELOAD_SCRIPT, js] : [js]).map(sha256Base64), { dev });` にする。\n- node --test test/tools/build.test.js → 41 合格。\n- さらに src/main.js の `boot(document);` の次の行に `document.documentElement.dataset.probe = '<!--';` を足し、node tools/build.mjs --check-dist → exit 1（LINT-02 不合格）。",
      "suggestion": "sha256Base64 の既知の値に、非 ASCII の入力（例: 'あ'）を足す。期待値は別の道具で計算した literal にする。\n一時の src（'<!--' と日本語を含む小さな main.js）で build するテストを足し、CSP のハッシュを literal と比べる。literal の代わりに、本文の UTF-8 のバイト列から node:crypto で独立に計算した値でもよい。"
    },
    {
      "id": "BREAK-03",
      "severity": "medium",
      "title": "アイコンの PNG の中身（チャンクの CRC、IHDR のビット深度・カラー形式・インターレース）を誰も確かめていない。壊れた PNG が lint とテストを通る",
      "where": "tools/icon.mjs 181〜189 行（chunk）・200〜207 行（IHDR）。test/tools/icon.test.js。tools/build.mjs 650〜653 行（pngUriSize は幅と高さだけ）。AC-T1a-03",
      "evidence": "IC1〜IC4 は npm test 130 件で SURVIVED。repo3（SOURCE_DATE_EPOCH=86400）での結果（BREAK\\driver\\probe2_results.log）:\n- IC1（CRC を種類の 4 バイトだけで計算）: zlib.crc32 で照合すると、180 の IHDR と IDAT の CRC が NG（IEND だけ OK）。icon.test.js＋build.test.js は 51 合格、--check-dist は exit=0（LINT-03 合格）。\n- IC2（color 2→6）・IC3（depth 8→16）・IC4（interlace 0→1）: IHDR の値がそのとおり変わる。中身は 8 ビット RGB・フィルター 0 のままなので、IHDR と合わない。どれも 51 合格・exit=0。\n- 今の出力は 180・192・512 とも全チャンクの CRC が OK で、depth=8・color=2・interlace=0（壊れていない）。\n- 実際のデコーダーが拒むか（ホーム画面のアイコンが出なくなるか）は試していない（PNG の仕様からの推定）。",
      "repro": "前提: コピーで npm ci し、SOURCE_DATE_EPOCH=86400 を付ける。\n変異: tools/icon.mjs の `  crc.writeUInt32BE(crc32(typeAndData), 0);` を `  crc.writeUInt32BE(crc32(head.subarray(4)), 0);` にする。別の変異として、`  ihdr[9] = 2;` を 6、`  ihdr[8] = 8;` を 16、`  ihdr[12] = 0;` を 1 にしてもよい。\n確かめ:\n- node --test test/tools/icon.test.js test/tools/build.test.js → 51 合格（期待は失敗）。\n- node tools/build.mjs --check-dist → exit 0。\n- iconPng(180) のチャンクを順にたどり、zlib.crc32(種類＋中身) と末尾の CRC を比べる → IHDR と IDAT が不一致。",
      "suggestion": "icon.test.js に次のテストを足す。180・192・512 のそれぞれで:\n- チャンクを順にたどり、CRC を zlib.crc32（Node 22）と照合する。\n- IHDR の 8〜12 バイト目が [8, 2, 0, 0, 0] であること。\n- IDAT を inflate した長さが (3w+1)h であること。\n必要なら LINT-03 の pngUriSize にも CRC の照合を足す。"
    },
    {
      "id": "BREAK-04",
      "severity": "medium",
      "title": "LINT-01 の禁止 API の多くに違反の入力が無く、正規表現の行を消してもテストが落ちない（DATA-12 で足した分を含む）",
      "where": "tools/build.mjs 477〜498 行（DIST_FORBIDDEN_APIS）。test/tools/build.test.js 321〜326 行。T1_spec §1.4 LINT-01（DATA-12）",
      "evidence": "20 行のうち 13 行は、行を消しても npm test 130 合格だった（BF02〜04・06・07・09〜11・13・16〜19 が SURVIVED。result_1796404487425.log）。テストの入力は fetch(・new Worker(・location.href=・<form>・<iframe>・'tel:'・sendBeacon の 7 つだけ。\n\n行を 1 つずつ消したコピー（repo3）で、正しい dist の </body> の前に違反を 1 つ足し、checkDistHtml に通した。元のコードでは LINT-01 が 1 件出るのに、変異では 0 件（素通り）になったのは次の 11 種（probe_results.log）:\n- new XMLHttpRequest()\n- new WebSocket(u)\n- importScripts(u)\n- import(u)\n- navigator.serviceWorker.register(u)\n- window.open(u)\n- location.replace(u)\n- <link rel=\"preconnect\" href=\"/x\">\n- new RTCPeerConnection()\n- RTCDataChannel\n- navigator.mediaDevices.getUserMedia()\n\n補足:\n- <a href=\"https://…\"> は URL の規則がなお拾った（二重の守り）。\n- EventSource は本番では LINT-15 も拾う（入力では試していない）。\n- 'stun:'・'turn:'・'mailto:'・'sms:' は、1 本の正規表現の選択肢でテストの入力が無い（選択肢を消す変異は試していない）。",
      "repro": "前提: コピーで npm ci し、SOURCE_DATE_EPOCH=86400 を付ける。\n(1) tools/build.mjs から行 `  [/\\bXMLHttpRequest\\b/, 'XMLHttpRequest'],` を消す。ほかに WebSocket・importScripts・`\\bimport\\s*\\(`・navigator.serviceWorker・window.open・location.(assign|replace)・<link rel=preconnect・RTCPeerConnection・RTCDataChannel・navigator.mediaDevices の行でも同じ。\n(2) npm test → 130 合格（期待は失敗）。\n(3) build({ root, env: { SOURCE_DATE_EPOCH: '86400' } }) の html を作り、'</body>' を '<p>new XMLHttpRequest()</p></body>' に置き換えて checkDistHtml(html, { budget: sizeBudgetFor(1) }) に通す → LINT-01 の誤り 0 件。元のコードなら 1 件。",
      "suggestion": "表の形のテストにする。DIST_FORBIDDEN_APIS の各ラベルと、stun・turn・mailto・sms・tel のそれぞれに違反の例を 1 つ置く。\nそのうえで、誤りの文がそのラベルを含むこと（例「外部へ出る API・入口がある: XMLHttpRequest」）まで確かめる。件数が 1 以上かだけを見ると、URL の規則など別の規則が拾ったときにも通ってしまうため。"
    },
    {
      "id": "BREAK-05",
      "severity": "medium",
      "title": "LINT-03 の 8 つの検査（apple-mobile-web-app-* など）に違反の入力が無く、検査を消してもテストが落ちない",
      "where": "tools/build.mjs 671〜679 行・710〜712 行（checkHomeScreen）。AC-T1a-03（viewport・apple-mobile-web-app-*・マニフェスト）",
      "evidence": "BL1〜BL8 は SURVIVED（npm test 130 合格）。\n\nrepo3 で違反を 1 つずつ作って checkDistHtml に通した。元のコードではどれも LINT-03 の誤りが 1 件、各変異では 0 件だった（probe2_results.log の Q-L3-base・Q-BL1〜8）:\n- mobile-web-app-capable が無い\n- apple-mobile-web-app-capable が無い\n- apple-mobile-web-app-title が無い\n- apple-mobile-web-app-status-bar-style が無い\n- マニフェストの name が空\n- マニフェストの short_name が無い\n- マニフェストの display が browser\n- viewport に width=device-width が無い\n\nテストがあるのは viewport-fit=cover・theme-color・SVG のアイコン・マニフェストの有無・apple-touch-icon の大きさ・512 のアイコンだけ。",
      "repro": "前提: コピーで npm ci する。\n(1) tools/build.mjs の `  if (metaContent('apple-mobile-web-app-capable') !== 'yes') error` を `  if (false) error` にする。ほかの 7 つでも同じ: mobile-web-app-capable・title・status-bar-style・manifest.name・short_name・display・`!/\\bwidth=device-width\\b/.test(viewport) || ` の削除。\n(2) npm test → 130 合格（期待は失敗）。\n(3) 正しい dist から `<meta name=\"apple-mobile-web-app-capable\"[^>]*>` を消して checkDistHtml に通す → LINT-03 の誤り 0 件。元のコードなら 1 件。",
      "suggestion": "build.test.js の「1 か所ずつ壊す」に、8 つそれぞれの違反のケースを足す。誤りの文の中身（meta の名前、マニフェストの項目）まで assert.match で確かめる。"
    },
    {
      "id": "BREAK-06",
      "severity": "medium",
      "title": "LINT-01 の URL の検査にテストの穴がある。http://・ws://・wss:// の拒否と、許す名前空間の完全一致を見るテストが無い",
      "where": "tools/build.mjs 579〜583 行（checkExternal）。test/tools/build.test.js 310〜313 行・328〜331 行。guidelines §4.1 N2",
      "evidence": "次の 3 つの変異は npm test 130 合格で SURVIVED:\n- BD5: `(?:https?|wss?)` → `(?:https|wss?)`\n- BD6: `(?:https?|wss?)` → `(?:https?)`\n- BD7: `ALLOWED_NAMESPACE_URLS.includes(m[0])` → `.some((u) => m[0].startsWith(u))`\n\n次の 4 つは、元のコードではどれも LINT-01 が 1 件出る（repo3 の probe、probe_results.log の先頭 3 つ）:\n- `<p>http://evil.example/x</p>`\n- `<p>\"ws://evil.example/s\"</p>`\n- `<p>\"wss://evil.example/s\"</p>`\n- `<p>\"http://www.w3.org/2000/svg.evil.example/x\"</p>`\n\n変異を当てたときに素通り（0 件）になったもの:\n- BD5: http と svg.evil\n- BD6: ws と wss\n- BD7: svg.evil\n\nテストの入力は https:// と //cdn… だけ。許す URL のテストは xlink の完全な文字列だけ。",
      "repro": "前提: コピーで npm ci する。\n(1) tools/build.mjs の `/\\b(?:https?|wss?):\\/\\/` を `/\\b(?:https|wss?):\\/\\/` にする。\n(2) npm test → 130 合格。\n(3) 正しい dist の '</body>' を '<p>http://evil.example/x</p></body>' にして checkDistHtml に通す → LINT-01 の誤り 0 件（元のコードなら 1 件）。\nws と wss は `wss?` を外して同じ手順で、許す名前空間は includes を startsWith にして 'http://www.w3.org/2000/svg.evil.example/x' で確かめる。",
      "suggestion": "http://・ws://・wss:// の外部 URL と、許す URL の前方だけが一致する URL（svg.evil.example）を拒むケースをテストに足す。"
    },
    {
      "id": "BREAK-07",
      "severity": "medium",
      "title": "--check-dist の CLI について、PHASE から予算を引く配線と「警告だけなら終了コード 0」を確かめるテストが無い（AC-T1a-05 は --check-dist で確かめると書いている）",
      "where": "tools/build.mjs 910〜913 行（main）。AC-T1a-05",
      "evidence": "今の CLI は正しく動く。repo2 で作った dist を、</body> の前のコメントで水増しし、--check-dist --no-build --out で確かめた（BREAK\\exp1\\cli_out_*.log）:\n| 生の大きさ | gzip | 判定 | 終了コード |\n|---|---|---|---|\n| 800,000 | — | 合格 | 0 |\n| 800,001 | — | 警告 | 0 |\n| 1,000,000 | — | 警告 | 0 |\n| 1,000,001 | — | 不合格 | 1 |\n| 640,000 | 348,755 | 不合格（gzip） | 1 |\n\n変異を当てた結果:\n- BD2（`return findings.length > 0 ? 1 : 0;`）: 800,001 バイトの dist で exit=1（警告なのに落ちる）。node --test test/tools/build.test.js test/tools/budget.test.js は exit=0。\n- BD1（`budget: sizeBudgetFor(3) });`）: 1,000,001 バイトの dist も gzip 348,755 の dist も exit=0（LINT-15 合格）。同じテストは exit=0。\n\nテストは checkDistHtml に小さい予算を渡して見るだけで、CLI の終了コードと PHASE の配線は見ていない。",
      "repro": "前提: .git を含むコピーで npm ci する。\n(1) node tools/build.mjs --out <作業用フォルダ>/out_base を実行する。\n(2) out_base/index.html の '</body>' の前に '<!-- ' + 'x' の並び + ' -->' を入れ、全体をちょうど 800,001 バイトにしたものを out_warn に置く（build-report.json も写す）。同じように 1,000,001 バイトのものを out_fail に置く。\n(3) node tools/build.mjs --check-dist --no-build --out <out_warn> → exit 0・警告（期待どおり）。\n(4) tools/build.mjs の `  return findings.some((f) => f.level === 'error') ? 1 : 0;` を `  return findings.length > 0 ? 1 : 0;` にすると、(3) は exit 1 になる。それでも node --test test/tools/build.test.js test/tools/budget.test.js は exit 0。\n(5) 元に戻す。`budget: sizeBudgetFor(phase) });` を `budget: sizeBudgetFor(3) });` にすると、out_fail が exit 0 になる。テストは同じく通る。",
      "suggestion": "build.test.js の CLI のテスト（spawnSync）に、水増しした dist（800,001 バイト・1,000,001 バイト・gzip 超え）を足す。終了コードが 0・1・1 になることと、「警告」「不合格」の表示を確かめる。期待値は literal で書く。"
    },
    {
      "id": "BREAK-08",
      "severity": "medium",
      "title": "data: URI の復号の誤り・2 重の入れ子・data:video の検査にテストが無い。変異を当てると、外部 URL の隠し場所が素通りになる",
      "where": "tools/build.mjs 506〜526 行（decodeTextDataUris）・577 行・732 行",
      "evidence": "次の 3 つの変異は npm test 130 合格で SURVIVED:\n- BD11: 復号できない data: の誤りを捨てる\n- BD13: `queue.push(body);` を消す\n- BD8: `(?:audio|video)` → `(?:audio)`\n\nrepo3 で次の入力を checkDistHtml に通した。元のコードではどれも誤りが 1 件出るのに、対応する変異では 0 件になった（probe_results.log）:\n- `<p>data:image/svg+xml,%ZZ%3Cimage%20href%3D%22https%3A%2F%2Fevil.example%2Fx%22%2F%3E</p>`（BD11、LINT-01）\n- `<p>data:text/plain,` + encodeURIComponent('data:image/svg+xml,' + encodeURIComponent('<image href=\"https://evil.example/x\"/>')) + `</p>`（BD13、LINT-01）\n- `<p>data:video/mp4;base64,AAAA</p>`（BD8、LINT-04）",
      "repro": "前提: コピーで npm ci する。\n(1) tools/build.mjs の `  for (const message of errors) findings.push({ rule: 'LINT-01', level: 'error', message });` を消す。\n(2) npm test → 130 合格。\n(3) 正しい dist の '</body>' の前に、上の %ZZ の入力を入れて checkDistHtml に通す → LINT-01 の誤り 0 件。元のコードなら 1 件。\n入れ子は `        queue.push(body);` を消して同じ手順、video は `/data:(?:audio|video)\\//i` を `/data:(?:audio)\\//i` にして同じ手順。",
      "suggestion": "3 つの入力（復号できない %、2 重の入れ子、data:video）をテストに足す。"
    },
    {
      "id": "BREAK-09",
      "severity": "medium",
      "title": "カバレッジの「core 全体」の分岐 80% の判定にテストが無い。表の 5 行のどれにも入らない core のファイルは、この判定だけで見ている",
      "where": "tools/coverage.mjs 272〜282 行（まとめの集計）。test/tools/coverage.test.js 193〜202 行。guidelines §7.1",
      "evidence": "CV4（`sum.brh += c.brh;` → `sum.brh += c.brf;`）は SURVIVED（coverage.test.js 23 合格、npm test 130 合格）。\n\nevaluateCoverage に src/core/util.js（行 10/10・分岐 10/20）を渡した結果（probe2_results.log の Q-CV-base・Q-CV4）:\n- 元のコード: 不合格、まとめの理由「分岐 50.0% < 80%」\n- CV4: 合格\n\nまとめのテストは行の不足（16/20）だけ。\n\nほかに CV12（listSourceFiles が *.calc.js を拾わない）も SURVIVED。一覧のテストの一時の src に *.calc.js が無いため。",
      "repro": "(1) tools/coverage.mjs の `      sum.brh += c.brh;` を `      sum.brh += c.brf;` にする。\n(2) node --test test/tools/coverage.test.js → 23 合格。\n(3) evaluateCoverage({ files: ['src/core/util.js'], records: [{ sf: 'src/core/util.js', counts: { lf: 10, lh: 10, brf: 20, brh: 10, fnf: 2, fnh: 2 } }], root: '/repo', caseInsensitive: false }).ok → true。元のコードなら false。",
      "suggestion": "次のテストを足す。\n- まとめの分岐が下限を下回るケース（例: 分岐 31/40 で不合格、32/40 で合格。期待値は literal）\n- listSourceFiles の一時の src に ui/x.calc.js を置き、一覧に出るケース"
    },
    {
      "id": "BREAK-10",
      "severity": "low",
      "title": "03 §10.2 の置換 \"<!--\" → \"<\\!--\" は、u・v フラグの正規表現の中では構文の誤りになる。lint を通った本番の script が JS として読めなくなる（仕様の直し）",
      "where": "tools/build.mjs 89〜91 行（escapeInlineScript）。docs/03_tech_design.md §10.2 の手順 3",
      "evidence": "repo2 で src/main.js の `boot(document);` の次の行に `document.documentElement.dataset.probe = String(/<!--x/u.test(location.hash));` を足した。\n- node tools/build.mjs --check-dist → exit=0（LINT-01・02 合格）。\n- dist の <script> の本文を取り出して new Function にかける →「Invalid regular expression: /<\\!--x/u: Invalid escape」（BREAK\\driver\\csp_scenarios.log の S-ESC）。\n- E2E のスモークで落ちるかは回していない（推定）。",
      "repro": "前提: .git を含むコピーで npm ci する（または SOURCE_DATE_EPOCH=86400 を付ける）。\n(1) src/main.js に上の 1 行を足す。\n(2) node tools/build.mjs --check-dist → exit 0。\n(3) dist/index.html の /<script\\b[^>]*>([\\s\\S]*?)<\\/script\\s*>/ の 1 番目のグループを new Function(本文) にかける → SyntaxError。",
      "suggestion": "仕様の直し（03 §10.2）。案: \"<!--\" → \"<!--\"、\"</script\" → \"</script\"。\n- 文字列・テンプレート・u フラグの正規表現に '<!--' と '</script' を含む esbuild の出力で試すと、置換の後も new Function で読めた。実行結果も元と同じだった（BREAK\\exp1\\run3.mjs）。\n- String.raw やタグ付きテンプレートの raw は値が変わるので、その扱いもあわせて決める。\n- u フラグの正規表現を含む入力のテストを足す。"
    },
    {
      "id": "BREAK-11",
      "severity": "low",
      "title": "LINT-02 の細部にテストが無い（CSP のメタが 2 つ、先頭が charset でない meta、<head> の外の <link>）",
      "where": "tools/build.mjs 615〜627 行（checkCsp）。test/tools/build.test.js 284〜296 行",
      "evidence": "次の 3 つの変異は npm test 130 合格で SURVIVED:\n- BD10: `cspTags.length !== 1` の検査を外す\n- BD14: 先頭が meta なら charset を見ない\n- NB5: firstResource から link を外す\n\nrepo3 で次の入力を試した。元のコードでは誤りが 1 件出るのに、対応する変異では 0 件になった（probe_results.log）:\n- </body> の前に `<meta http-equiv=\"Content-Security-Policy\" content=\"script-src 'unsafe-inline'\">`（BD10）\n- `<meta charset=\"utf-8\">` を `<meta name=\"x\" content=\"y\">` に（BD14）\n- `<head>` の前に `<link rel=\"stylesheet\" href=\"data:text/css,a\">`（NB5）\n\n既存の「<meta charset> が最初でない」のテストは先頭に <style> を置くので、「先頭が meta でない」という理由で落ちている。",
      "repro": "前提: コピーで npm ci する。\n(1) tools/build.mjs の `  if (cspTags.length !== 1) error` を `  if (false) error` にする（または `  if (!first || first.name !== 'meta' || (first.attrs.charset ?? '').toLowerCase() !== 'utf-8') {` を `  if (!first || first.name !== 'meta') {` にする）。\n(2) npm test → 130 合格。\n(3) 上の入力を checkDistHtml に通す → LINT-02 の誤り 0 件。",
      "suggestion": "3 つのケースを、誤りの文の中身まで確かめる形でテストに足す。"
    },
    {
      "id": "BREAK-12",
      "severity": "low",
      "title": "テストの中で、期待値を実装と同じ関数・同じ式で作っている（--dev の CSP と、スモークの版の文字列）",
      "where": "test/tools/build.test.js 250 行。test/e2e/smoke.spec.mjs 22 行",
      "evidence": "build.test.js の「--dev のビルド」は、期待の CSP を makeCsp(scripts.map((s) => sha256Base64(s.body)), { dev: true }) で組み立てている。inlineScripts・sha256Base64・makeCsp は実装と同じ関数。BREAK-02 の NB3（latin1）の変異でも、このテストは合格した（npm test 130 合格）。\n\nsmoke.spec は、期待の版の文字列を textOf('title.version').replace('{version}', APP_VERSION) で作っている（boot.js の fill と同じ置換）。APP_VERSION と ENGINE_VERSION はどちらも '0.1.0' なので、boot.js が取り違えても見えない。ここはコードを読んで確かめただけで、E2E は回していない。",
      "repro": "tools/build.mjs の sha256Base64 を 'latin1' にする（BREAK-02 の (a)）。node --test test/tools/build.test.js → 「--dev のビルド: …」も合格する。\nsmoke.spec の件は、test/e2e/smoke.spec.mjs 22 行と src/app/boot.js の fill を読み比べる。",
      "suggestion": "--dev のハッシュは literal にするか、本文の UTF-8 のバイト列から node:crypto で独立に計算する。スモークは literal の 'バージョン 0.1.0'（または package.json の version）と比べる。"
    }
  ],
  "checked": [
    "作業: C:\\dev\\g_boxing は読んだだけで、何も書いていない。最後の git status にはほかのエージェントの変更しか出ていない。\n使ったコピーは BREAK\\repo（以前の中断した実行のコピーを再利用）・repo2（.git あり、npm ci）・repo3_nogit（.git なし、npm ci）の 3 つ。どれも最後に pristine.sha（T1a-1 のソースとテスト 25 ファイル）と全部一致し、本体のツリーとも一致した。\nシナリオで足したファイルは、消さずに BREAK\\driver\\trash_* に移した。",
    "出どころ: BU・CV・GA1〜4・SV1〜4・BD・BF・BL の 1 回目の判定は、同じワークフローで中断された前の実行（2026-12-04 21:23〜21:35）のログ BREAK\\driver\\result_17963871*.log〜result_1796387698987.log にあったもの。1 回目は対象のテストファイル 1 本だけで回していた。\nコードは pristine.sha と一致したので、この結果は今のコードにも当てはまる。今回、残った変異 47 件と新しい変異 8 件を npm test（130 件）でもう一度回した（result_1796404487425.log）。",
    "KILLED（テストが落ちた）: budget の閾値と警告・失敗（BU1〜BU5）。",
    "KILLED: coverage の判定。import されないファイルが 0% で不合格（CV1）、lcov の \\ 区切り（CV2）、関数のカバレッジ（CV3）、CV5〜CV9・CV11、表の行の当てはめ（CT2・CT3）。",
    "KILLED: gate の試合のファイルの判定。isFightPath・パスの正規化・git の失敗で full・rev-parse の失敗（GA1〜GA4）。\nparseGateArgs と formatStageTable・formatDuration（GT1〜GT7）。",
    "KILLED: build。\n- CSP の不一致（BD4）\n- base64 の data: を飛ばす分岐（BD12）\n- EventSource の dev の扱い（BD15）\n- CR の検査（BD16）\n- PNG の数（BD17）\n- fetch・sendBeacon・new Worker・location.href=・<form・<iframe・stun 等の正規表現（BF01・05・08・12・14・15・20）\n- index.html の LF への正規化（NB1）\n- 単独の CR（NB2）\n- 出力先の守り 3 条件（NB6〜NB8）",
    "KILLED: serve。405（SV1）、no-store（SV2）、2048 字の境界（SV3）、\\ と制御文字の拒否（SV4）。",
    "実地: dist の script の 1 文字（app:ready→app:readY）を変えると、--check-dist --no-build は exit=1（LINT-02 不合格。BREAK\\exp1\\cli_out_hash.log）。",
    "実地: --check-dist の予算の CLI は正しく動く。800,000→exit 0、800,001→警告で exit 0、1,000,000→警告で exit 0、1,000,001→不合格で exit 1、gzip 348,755→不合格で exit 1。",
    "実地: 本番の dist の SHA-256 は 52720d763373789623a686457ae0aae0863b36bb6cf05d66569db1e7f2fe7fbc で、開発者の報告と一致した。buildTime はページに埋まっていない（開発者の申告どおり）。",
    "実地: 今のアイコンの PNG（180・192・512）は、全チャンクの CRC が OK で、IHDR は depth=8・color=2・interlace=0。",
    "元のコードの dist の検査は、次の違反をすべて拾った（repo3 の probe）。\n- LINT-01: API の違反 13 種、http・ws・wss、許す URL の前方一致、復号の誤り、2 重の入れ子\n- LINT-04: data:video\n- LINT-02: CSP のメタが 2 つ、先頭が charset でない、<head> の外の script・link\n- LINT-03: 8 種\n実装のほうは正しく、穴はテストの側にある。",
    "実地: gate の基準の動きは正しい。テストが 1 本落ちる→exit 1・② 不合格。import されない core のファイル→exit 1。試合のファイルの変更があり full で落ちるテスト→exit 1（試合のテスト（full）が失敗）。",
    "実地: .git の無いコピーで SOURCE_DATE_EPOCH=86400 を付けて check を回すと、②に「full に倒した: git が使えないか、リポジトリの中でない（fatal: …）」と出て exit 0（AC-T1a-07 のとおり）。\n付けないと、① lint が「buildTime を決められない」で exit 1。これは開発者の deviations・questions と同じ内容なので、指摘には入れていない。",
    "isAllowedUrl を Node から直接たたいた。止めたのは別のポート・似せた名前・https・ws・dist の外の file:// の URL。許したのは同じオリジン、data:・blob:、同じ file の ?# 付き。",
    "同値の変異（指摘にしない）:\n- BD9（eolPlugin を外す）: esbuild 0.28.2 が JS とテンプレートの中の CRLF を自分で LF にする。違いが出るのは CSS の行の継続（\\ と改行）だけ。\n- NB4（firstResource から script を外す）: ほかの LINT-02 の検査が拾う。\n- BF04（EventSource）: 本番では LINT-15 が拾う。\n- BF13（<a href=\"http）: URL の規則が拾う。\n- SV5（isFile の絞り込みを外す）: ディレクトリは readFileSync が失敗して 404 になる。",
    "残ったが軽いので指摘に入れないもの:\n- GT8: 目標 5 分のちょうど 300,000 ms の境界のテストが無い（表示だけ）。\n- CT1: end_of_record の無い記録の後の SF: を読む（壊れた lcov のときだけ）。",
    "BD3・NB3 は同値でないことを確かめた（BREAK-02）。\n- esbuild は '</script' を自分で '<\\/script' にするが、'<!--' は残す。\n- 置換の案（<）は new Function で読め、実行結果も元と同じだった。"
  ],
  "notChecked": [
    "E2E（Playwright）は観点の指示どおり回していない。テックリードの補足にある共通フィクスチャへの注入は、次の変異を反証役が回すことになる（どれも test/e2e/fixtures.mjs、fixtures.spec.mjs を desktop-chromium で回す想定）:\n(1) page.on('console') の中の `records.console.push(...)` を消す → 「確かめ: console.error を記録する」が落ちるはず。\n(2) `page.on('pageerror', (err) => records.pageerror.push(err.message));` を消す → 「確かめ: pageerror」が落ちるはず。\n(3) CSP_RECORDER の 'securitypolicyviolation' を別の名前にする → 「確かめ: インラインのイベント属性は…」が落ちるはず。\n(4) `await route.abort('failed');` を `await route.continue();` にする → 未検証の仮説: 落ちずに残る。records.external は abort より前に積まれ、example.invalid は名前を引けないので、止めたかどうかを見分けられない。AC-T1a-09 の「要求を止めて」の部分が確かめられていない可能性がある。\n(5) `records.resource.push(...side.resources.filter((u) => !allowed(u)));` を消す → 未検証の仮説: 残る。expectCaught('resource') のテストが無いため。\n(6) isAllowedUrl を常に true にする → 「確かめ: 外部への要求」が落ちるはず。\n開発者のログ verify1\\mutation_fixture2.log は、網の判定をまるごと外す変異と routeWebSocket を外す変異だけで、網ごとに 1 つずつ外した試験は無い。",
    "NB3（latin1 のハッシュ）と BD3 で、実際にブラウザが CSP で script を止めるか、E2E のスモークが落ちるか。IC2〜IC4 の PNG を実際のデコーダー（Chromium・WebKit）が拒むか。S-ESC の SyntaxError を E2E が pageerror で拾うか。どれも推定で、試していない。",
    "LINT-01 の 'stun:'・'turn:'・'mailto:'・'sms:' の選択肢を消す変異は回していない（テストの入力が 'tel:' だけなのは読んで確かめた）。EventSource は違反の入力で probe していない。",
    "serve.mjs: dist の中のシンボリックリンク（SV5 で違いが出る唯一の場合）は試していない。Windows ではリンクを作るのに権限が要るため。",
    "playwright.config.mjs の e2ePort（E2E_PORT の検査）と webServer の設定に、壊し試験は当てていない（E2E を回さないため）。",
    "--dev のビルドの決定性（インラインの sourcemap の sourcesContent に CRLF が入るか）は確かめていない。AC-T1a-02 の対象は本番のビルド。",
    "T1a-2 の tools/check.mjs（LINT-01 のソースの分、05〜14）は範囲の外なので見ていない。"
  ]
}
```

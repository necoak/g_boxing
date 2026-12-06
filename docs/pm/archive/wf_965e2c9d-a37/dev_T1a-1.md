# dev:T1a-1（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a1aeb2b0f4bc684b3
- フェーズ: Implement
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T12:15:35.344Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "status": "done",
  "checkGreen": true,
  "checkTable": "本体のツリー（C:\\dev\\g_boxing、HEAD 8778e98）。新しく clone したコピーの check と同時に回した最後の結果:\nnpm run check の結果\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（tsc×3・dist の検査） | 3.2 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 34.4 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 81.3 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4173（既定） |\n| 合計 | 119.1 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n（ユニット＋道具 130/130 合格、E2E 48 passed）\n\n同時に回した scratch の core.autocrlf=true の新しい clone（npm ci の後、E2E_PORT=4321）も同じ形で緑。合計 115.0 秒（① 3.6／② 34.8／③ 省略／④ 76.1 秒）。\n1 本だけで回したときは合計 72.7 秒（① 3.1／② 27.4／③ 省略／④ 41.9 秒）。\n\ncoverage/summary.md:\n- 判定は合格。\n- 表の対象（core・match・portrait・*.calc.js）は src/ にまだ無いので「対象 0 件」。\n- 参考の表: version.js・strings_ja.js は 100%。boot.js・main.js は import なし（閾値なし。E2E で確かめる）。",
  "filesChanged": [
    "package.json",
    "package-lock.json",
    "tsconfig.core.json",
    "tsconfig.web.json",
    "tsconfig.node.json",
    ".editorconfig",
    ".gitignore",
    ".gitattributes",
    "playwright.config.mjs",
    "tools/build.mjs",
    "tools/icon.mjs",
    "tools/budget.mjs",
    "tools/serve.mjs",
    "tools/coverage.mjs",
    "tools/gate.mjs",
    "src/index.html",
    "src/main.js",
    "src/app/boot.js",
    "src/styles/main.css",
    "src/styles/base.css",
    "src/config/version.js",
    "src/data/strings_ja.js",
    "test/e2e/fixtures.mjs",
    "test/e2e/smoke.spec.mjs",
    "test/e2e/fixtures.spec.mjs",
    "test/tools/build.test.js",
    "test/tools/icon.test.js",
    "test/tools/budget.test.js",
    "test/tools/serve.test.js",
    "test/tools/coverage.test.js",
    "test/tools/gate.test.js",
    "test/unit/config.version.test.js",
    "test/unit/data.strings.test.js",
    "probe_tmp_ws.mjs（誤って作った。許可の外。消していない。deviations の 1 つ目を参照）"
  ],
  "acEvidence": [
    {
      "id": "AC-T1a-01",
      "pass": true,
      "evidence": "scratch の新しい clone（verify2/crlf）で npm ci →「added 9 packages in 6s」、終了コード 0。verify1 の crlf・lf の clone でも同じ。\npackage.json:\n- dependencies が無い。\n- devDependencies は exact: @playwright/test 1.58.2、@types/node 22.20.7、esbuild 0.28.2、typescript 7.0.2（^・~ なし）。"
    },
    {
      "id": "AC-T1a-02",
      "pass": true,
      "evidence": "dist の中は build-report.json と index.html の 2 つだけ（ls dist）。dist/index.html の SHA-256 はどれも 52720d763373789623a686457ae0aae0863b36bb6cf05d66569db1e7f2fe7fbc で一致:\n- 本体のツリー\n- core.autocrlf=true の clone で 2 回ビルド\n- core.autocrlf=false の clone で 2 回ビルド\n- SOURCE_DATE_EPOCH=1796000000 のビルド\n- 最後のコードから作った verify2 の autocrlf=true の clone\n\n- autocrlf=true の clone の src・test・tools・json に CR は 0 件（grep $'\\r'）。.gitattributes が効いている。\n- build.test.js「改行が CRLF のコピーから作っても同じ SHA-256」は合格。src を CRLF に直したコピーで、build.mjs の LF への正規化だけで守れることを確かめる。\n- 「同じソースで 2 回ビルドすると SHA-256 が一致する」も合格。\n\n注意: buildTime はまだページに埋めていない（deviations）。そのため、epoch が違っても SHA が一致するのは buildTime の決定性の証拠にならない。"
    },
    {
      "id": "AC-T1a-03",
      "pass": true,
      "evidence": "npm run lint の --check-dist は LINT-02・03 とも合格。\n\nbuild.test.js（すべて合格）:\n- 「makeCsp: 本番の文字列は guidelines §4.2 と完全に一致する」（文字列の literal と比べる）\n- 「LINT-02: スクリプトの本文を 1 文字変えるとハッシュが合わない」\n- 「CSP のメタが 2 番目でない」\n- 「CSP より前に <style> がある・<meta charset> が最初でない」\n- 「LINT-03: viewport-fit=cover が無い」\n- 「apple-touch-icon が 180×180 でない」\n- 「マニフェストが無い・SVG のアイコンが無い・theme-color が無い」\n- 「マニフェストの 512 のアイコンが無い」\n- escapeInlineScript のテスト（</script・<!-- の置換）\n\nicon.test.js「makeIcons は 180・192・512 の PNG と SVG を作り、PNG の大きさは IHDR のとおり」も合格。"
    },
    {
      "id": "AC-T1a-05",
      "pass": true,
      "evidence": "budget.test.js（予算の値は tools/budget.mjs の 1 か所）:\n- 生 800,000 は pass、800,001 は warn\n- 1,000,000 は warn、1,000,001 は fail\n- gzip 300,000 は pass、300,001 は fail\n\nbuild.test.js「LINT-15: 失敗の値を超えると誤り、警告の値を超えると警告」は合格。--check-dist が予算で落ちる・警告を出すことを確かめる。\n\nbuild-report.json:\n- versions は {node v22.23.4, esbuild 0.28.2, zlib 1.3.1-e00f703}\n- dist は {sha256, rawBytes 17724, gzipBytes 10777}\n- modules は上位 20 件まで（今は 6 件）と importGraph\n- テスト「build-report.json に Node・esbuild・zlib の版、dist の SHA-256 と大きさ、上位 20 件、import のグラフがある」は合格"
    },
    {
      "id": "AC-T1a-06",
      "pass": true,
      "evidence": "npm test = node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\" で 130 件合格。check の ② も同じ 2 つのグロブを使う。\n\ncoverage.test.js（23 件合格）:\n- 「表の対象のファイルをテストが import しない（lcov に無い）と、0% として不合格」\n- 「lcov の SF が \"\\\" 区切りでも、表の対象のファイルに当たる」\n- 「行が 100% でも、関数が下限より下なら不合格」（行・分岐・関数の 3 つを見る）\n- 境界のテスト\n\n実地: scratch の clone に追跡していない src/core/fight/x.js を置いて check を回した。summary に「不合格: テストが import していないファイルがある: src/core/fight/x.js」と出て、② が不合格（check_lf_fight_untracked.log）。\n\n判定の対象は src/ だけ（listSourceFiles）。"
    },
    {
      "id": "AC-T1a-07",
      "pass": true,
      "evidence": "上の段の表のとおり、①→②∥③（省略（T2d で有効））→④ の順に回り、合計 72.7〜119.1 秒。7 分以内。\n\ngate.test.js（23 件合格）:\n- 「decideTestTier: 追跡していない src/core/fight/x.js だけでも full」\n- 「git が失敗したら full に倒し、理由を出す」\n- 「試合の外のファイルだけなら quick、空でも quick」\n- 偽の git（runGit を差し替え）で、diff と ls-files を合わせる・-z・接頭辞を外す・rev-parse・diff HEAD・ls-files の失敗\n- 一時フォルダの本物の git（空の全体設定で動かす）: 追跡していない fight のファイル（日本語の名前も）で full、HEAD が無い・リポジトリでないフォルダで full\n\n実地: clone の段の表に「TEST_TIER: quick（試合のテストは full も。試合のファイルが変わった: src/core/fight/x.js）。試合のテスト（test/unit/fight.*.test.js）はまだ無い」と出た。"
    },
    {
      "id": "AC-T1a-08",
      "pass": true,
      "evidence": "smoke.spec.mjs の 2 件 × 4 プロジェクト（iphone13-webkit 390×664・pixel7-chromium 412×915・desktop-chromium 1366×768・file-chromium 1366×768）が緑。\n- 「起動すると app:ready の印が付き、タイトルにアプリ名と版が見える」\n- 「横スクロールが無い（scrollWidth ≤ clientWidth）」\n\n共通フィクスチャ（auto）が全テストで見るもの: 外部への要求・WebSocket・console の error・pageerror・CSP 違反・resource の外部の URL が 0 件。\n\n--repeat-each=3 で 144 passed（不安定なテスト 0）。"
    },
    {
      "id": "AC-T1a-09",
      "pass": true,
      "evidence": "fixtures.spec.mjs:\n- test.fail() の壊し試験: 外部の <img> https://example.invalid/…、インラインの onclick による CSP 違反、WebSocket、pageerror、console.error\n- それぞれに「確かめ」のテストがあり、guard.expectCaught で「その網が捕まえた」ことを宣言する\n- 4 プロジェクトで緑\n\n網を壊す試し（scratch の clone で problems に足さないようにした）: 壊し試験の 5 件がすべて「Expected to fail, but passed.」で落ちた（mutation_fixture2.log）。routeWebSocket を外すと「網が捕まえなかった: WebSocket に /example.invalid/ が無い」で落ちた。\n\nplaywright.config.mjs には 03 §11.4 の 13 プロジェクトがある（small-chromium は isMobile・hasTouch・DPR 2、pixel7 は DPR 2.625、file-edge は channel msedge）。"
    },
    {
      "id": "AC-T1a-10",
      "pass": true,
      "evidence": "serve.test.js（15 件合格）:\n- 「GET / と /index.html は 200・text/html・Cache-Control: no-store」\n- 「HEAD / は GET と同じヘッダーで 200、本文なし」\n- 「GET・HEAD 以外（POST・PUT・DELETE・PATCH・OPTIONS）は 405 と Allow: GET, HEAD」\n- 「dist の外を指すパス・ディレクトリは 400・403・404 のどれかで、外のファイルの中身もディレクトリの一覧も返さない」。http.request の生のパスで送る: /../package.json、/%2e%2e/package.json、/%2e%2e%5cpackage.json、/%252e%252e/package.json、/index.html%00.txt、/docs/、/.git/、/sub/ など。dist の外に SECRET の package.json を置いた。\n- resolveRequestPath の 400・404・414 の境界（2048/2049 字）\n- listLanAddresses・formatBanner\n- 使用中のポートで終了コード 1\n\n手で起動したとき、LAN の IPv4 が「スマホ: http://192.168.40.6:5291/ （Wi-Fi）」と出た（serve_manual.log）。"
    },
    {
      "id": "AC-T1a-11",
      "pass": true,
      "evidence": "build.test.js:\n- 「--dev のビルド: スクリプトが 2 本で、CSP に両方のハッシュと connect-src 'self'、ライブリロードが入る」は合格\n- 「本番のビルドに __reload・EventSource・connect-src 'self' が無い」は合格\n\n実地: --dev のビルドを --check-dist --no-build で本番の検査にかけると、終了コード 1 で次の誤りが出た。\n- LINT-15: __reload・EventSource・connect-src 'self'\n- LINT-01: EventSource\n- LINT-02: スクリプト 2 本・CSP の不一致\n\n本番の lint の --check-dist は全部合格。"
    },
    {
      "id": "AC-T1a-12",
      "pass": true,
      "evidence": ".gitignore に dist/・coverage/・.devcert/・out/ を追記した（既にあった node_modules/・test-results/・playwright-report/ はそのまま。6 行を足しただけ）。\n\n.gitattributes は §1.1 の 8 行と日本語のコメント。git check-attr で src・tools・package.json・test は eol=lf、*.png は binary と出る。\n\ngit status --ignored で dist/・coverage/・test-results/・node_modules/ が「!!」（無視）。git status に生成物は出ない。\n\nただし、誤って作った probe_tmp_ws.mjs が未追跡で出る（生成物ではない。deviations を参照）。"
    },
    {
      "id": "AC-T1a-13",
      "pass": true,
      "evidence": "並行の実行:\n- verify1 の 2 つの clone で E2E_PORT=4311・4312 の npm run check を同時に回し、どちらも exit 0（132.3 秒・131.0 秒）。\n- 本体（4173）と verify2 の clone（4321）を同時に回し、どちらも緑。\n\nreuseExistingServer:false（busy_port2.log）: ポート 4314 に別のサーバーを置いて Playwright を動かすと、6.1 秒で exit 1。「Error: http://127.0.0.1:4314/ is already used, make sure that nothing is running on the port/url or set reuseExistingServer:true in config.webServer.」と出た。\n\n段を飛ばす指定:\n- npm run check -- --skip=e2e → 表に「④ E2E スモーク | — | 省略 | 省略（--skip=e2e）」\n- CHECK_SKIP=e2e → 「省略（CHECK_SKIP=e2e）」\n\ncoverage/・test-results/ はコピーごとに、リポジトリの中の決まった場所に出る。"
    }
  ],
  "viewpoints": "U1 境界値:\n- budget.test.js:\n  - 「生の大きさがちょうど警告の値 800,000 なら合格、800,001 で警告」\n  - 「…1,000,000 なら警告どまり、1,000,001 で失敗」\n  - 「gzip がちょうど 300,000 なら合格、300,001 で失敗」\n  - 「空（0 バイト）は合格」\n  - 「無い段階（0・4）は RangeError」\n- serve.test.js「長さがちょうど 2048 文字までは読み、1 文字超えると 414」\n- coverage.test.js:\n  - 「境界: pure の行 80% は 80/100 で合格・79/100 で不合格…」\n  - 「境界: core-fight の関数 95% は 19/20 で合格・18/20 で不合格…」\n  - 「数が 0（分岐・関数の無いファイル）は 100% とみなし…」\n- icon.test.js「1×1 でも作れる（最小）」\n- gate.test.js:\n  - 「formatStageTable: 1 段でも不合格なら…5 分を超えると…7 分を超えると…」（300,001・420,000・420,001 ms）\n  - 「decideTestTier: 試合のファイルが 6 つ以上なら 5 つまで並べて「ほか n 件」」\n\nU2 不変条件:\n- build.test.js:\n  - 「dist には index.html と build-report.json だけができ、検査はすべて通る」\n  - 「壊さなければ、どの規則も通る」\n  - 「出力先が根・根の上・package.json か .git のあるフォルダだと、中身を消さずに BuildError（一時フォルダの中で試す）」\n  - 「出力先が安全な場所なら、前の中身を消して index.html と build-report.json だけにする」\n- serve.test.js「dist の外を指すパス・ディレクトリは…外のファイルの中身もディレクトリの一覧も返さない」\n- coverage.test.js「どの行に当たるか: 最初に当てはまった行を使う」\n- E2E は共通フィクスチャの網（全テストで外部への要求・WebSocket・console の error・pageerror・CSP 違反・resource の外部 URL が 0 件）\n\nU3 決定性:\n- build.test.js:\n  - 「同じソースで 2 回ビルドすると SHA-256 が一致する」\n  - 「改行が CRLF のコピーから作っても同じ SHA-256」\n- icon.test.js「同じ大きさの PNG は 2 回作っても同じバイト列（決定的）」\n- gate.test.js「-z の出力なので、日本語や空白を含む名前も…そのまま読む」（並びは辞書順）\n- （実地）clone の間で dist の SHA が一致\n\nU4 異常系:\n- build.test.js:\n  - 「どちらも無いときは今の時刻を使わずに BuildError」\n  - 「SOURCE_DATE_EPOCH が整数の秒でない…と BuildError」\n  - 「assembleHtml: 差し込み口が無い・2 つある・CSS に \"</style\" があると BuildError」\n  - 「package.json と APP_VERSION が食い違うと BuildError で止まる」\n  - 「parseBuildArgs: …誤りは UsageError」\n  - 「--check-dist --no-build は壊した dist で終了コード 1、知らない引数は 2」\n- serve.test.js:\n  - 「parseServeArgs: ポートが数でない・範囲外、知らない引数、値の抜けは UsageError」\n  - 「コマンド: そのポートに別のサーバーがいると、終了コード 1 で知らせる」\n- icon.test.js:\n  - 「大きさ 0・小数・画素の数の食い違いは RangeError」\n  - 「readPngSize は PNG でない・短い・IHDR でないものに null を返す」\n- gate.test.js:\n  - 「rev-parse が失敗…」「HEAD が無い…」「ls-files が失敗したら ok: false と理由」\n  - 「parseGateArgs: 知らない段・知らない引数・知らないモード・モードなしは UsageError」\n  - 「コミットが 1 つも無い…リポジトリでないフォルダは full に倒す」\n- coverage.test.js「runCoverage: …lcov が無ければ例外」\n\nU5 移行: なし。セーブの形式と移行は T1a-1 の範囲の外（core/save は後のタスク）。SAVE_SCHEMA=1 の値だけを config.version.test.js「SAVE_SCHEMA は 1」で見る。\n\nU6 式の手計算（期待値は literal で書き、テストの中で計算し直さない）:\n- build.test.js:\n  - 「sha256Base64: 既知の値（\"\" と \"abc\"）」\n  - 「makeCsp: 本番の文字列は guidelines §4.2 と完全に一致する」\n  - 「開発はハッシュが 2 つと connect-src 'self'」\n- icon.test.js:\n  - 「crc32 は既知の値（\"123456789\" → 0xCBF43926、\"IEND\" → 0xAE426082、空 → 0）」\n  - 「100×100 で塗ると、隅は背景・金の点の中心は金・折れ線の上は朱」\n- coverage.test.js:\n  - 「core 全体: 行を足して 16/20 = 80% は 90% に届かず不合格」\n  - 「行が 100% でも、関数が下限より下なら不合格」（3/4 → '関数 75.0% < 100%'）\n- gate.test.js「formatDuration: ミリ秒を小数 1 桁の秒に」（12,345 → 12.3 秒）\n\nU7 検証と無害化:\n- serve.test.js:\n  - 「root の外を指す形は 400 か 404（\"..\"・%2e%2e・二重エンコード・大文字・末尾のドット）」\n  - 「\"\\\"（生・%5c）・NUL・制御文字・壊れた %・\"/\" で始まらないものは 400」\n- build.test.js:\n  - 「LINT-01: 外部 URL…とプロトコル省略の URL…を拒む」\n  - 「data: URI の中（%エンコード）に隠した外部 URL も拒む」\n  - 「外部へ出る API…を拒む」\n  - 「オブジェクトのキーの turn: や、許された名前空間の URL は拒まない」\n  - 「LINT-04: 音声のデータ・JPEG のデータ・アイコンの外の PNG を拒む」\n  - 「LINT-02: 外部の src を持つ <script> や 2 本目の <script> を拒む」\n  - 「LINT-15: 本番に __reload の文字があると拒む」\n  - 「CR が混ざると誤り」\n  - 「ファイルの一覧: …ほかのファイル・画像は拒む」\n  - 「escapeInlineScript: …」\n- data.strings.test.js「キーは id/tags/text/vars だけ」「差し込みの変数が vars と一致」\n\nU8 往復:\n- icon.test.js「PNG の IDAT を復号すると、各行の先頭のフィルターは 0 で、画素は renderIconRgb と同じ」（PNG にする → inflate で戻る）\n- build.test.js:\n  - 「LINT-03: マニフェストの 512 のアイコンが無い」（data URI の JSON を読む → 書き戻す）\n  - 「build-report.json に…dist の SHA-256 と大きさ…」（report の SHA ＝ 書いたファイルのバイト列の SHA）\n- coverage.test.js「runCoverage: lcov を読んで summary.md を書き、合否を返す」（書いたファイル ＝ 返した summary）\n\nE2E（観点の補足）: smoke.spec.mjs の 2 件、fixtures.spec.mjs の「確かめ」5 件と test.fail() の壊し試験 5 件。",
  "deviations": [
    "誤って作ったファイル: C:\\dev\\g_boxing\\probe_tmp_ws.mjs（WebKit・Chromium の挙動を調べたときのプローブ。許可されたパスの外のリポジトリの根に cp してしまった）。消さない決まりなので残してある。どこからも参照していない（tsconfig の include の外）が、git status に未追跡で出る。消してほしい。",
    "buildTime は SOURCE_DATE_EPOCH、無ければ git log -1 の時刻。どちらも無いときは今の時刻にせず BuildError で止める。そのため git の無いコピーでは SOURCE_DATE_EPOCH を付けないと npm run build（と check の ①・④）が通らず、AC-T1a-07 の「git が使えないときは full に倒す」の道は、緑の check では SOURCE_DATE_EPOCH を付けたときにしか通らない（full に倒す判定そのものはテストで確かめた）。",
    "buildTime はまだページに埋めていない（__BUILD_TIME__ の define は渡しているが src で参照しない。T1c で __game.version.build に使う想定）。今は dist の SHA が buildTime に左右されないので、epoch を変えても SHA が一致するのは buildTime の決定性の証拠ではない。",
    "共通フィクスチャの 03 §11.4 との違い:\n① 止める要求は route.abort('failed') で中止する（'blockedbyclient' だと WebKit で <img> の error が来ず、待つ側が止まった）。\n② WebSocket は context.routeWebSocket(/.*/) で全部横取りして記録し、つながずに閉じる。page.on('websocket') も残した。Chromium は名前を引けない宛先で websocket のイベントを出さず、routeWebSocket を外すと本当に DNS を引いていた。\n③ CSP 違反は addInitScript の securitypolicyviolation で拾う（__game.errors() は T1c）。\n④ webServer のコマンドに --host 127.0.0.1 を足し、ポートを E2E_PORT にした（既定 4173）。\n⑤ appUrl は '/'（?debug=1 なし。__game は T1c）。",
    "--dev のビルドを dev:true で検査するとき（テストと build --dev の確認）は、LINT-01 の禁止 API から EventSource だけを外す。本番の検査は LINT-01 と LINT-15 の両方で EventSource を拒む（実地で確かめた）。",
    "② は試合のファイルが変わったとき、ユニットの全部を quick（カバレッジつき）で回してから、test/unit/fight.*.test.js をもう一度 TEST_TIER=full（カバレッジなし）で回す。今は fight のテストが無いので「まだ無い」と表に出す。",
    "tools/build.mjs は 938 行で、LINT-11 の 600 行の警告を超える。分けるには許可の外の新しいファイル（例 tools/build/check_dist.mjs）が要るので、分けていない。",
    "package.json の scripts の dev（tools/dev.mjs、T1c-2）・devcert（tools/devcert.mjs、T1c）・sim（tools/sim.mjs、T2d）の先のファイルはまだ無い（今動かすとモジュールが無いと出る）。serve.mjs の --no-reload は受け付けるだけで何もしない（/__reload の SSE は T1c-2 の dev.mjs）。",
    "strings_ja.js のレコードの形は §6.5 T-12 の {id,text,tags,vars} だと推定した（tone は持たない）。ENGINE_VERSION は '0.1.0'、APP_VERSION は package.json の 0.1.0 とそろえ、build で食い違いを止める。",
    "スモークは AC の項目に加えて、タイトルの版の行と document.title（app.shortName）も確かめる。",
    "共通フィクスチャの壊し試験は、AC の 2 つ（外部への要求・CSP 違反）に加えて WebSocket・pageerror・console.error でも行った。",
    "アイコンの PNG（180・192・512）は T1a-1 に入れた（icon.mjs は約 0.8 秒。T1a-2 には回していない）。",
    "tsconfig.node.json の対象から外すもの（tools/model_check/**・tools/workflows/**・tools/pmo/**・tools/handover/**・test/tools/fixtures/check/**）は、今は exclude にだけ書いた。check.mjs の定数にするのは T1a-2。",
    "道具（tools/）のテストは test/tools/ に書いたが、カバレッジの判定の対象は spec どおり src/ だけ（tools/ の数は判定しない）。"
  ],
  "questions": [
    "git も SOURCE_DATE_EPOCH も無いときに buildTime で BuildError にしてよいか。代わりに、警告を出して決まった値（例 1970-01-01T00:00:00Z）を使う案もある。こうすると、zip で展開したコピーでも check が回り、AC-T1a-07 の full に倒す道を緑の check でも通れる。",
    "tools/build.mjs（938 行）を分けたい。T1a-2 で tools/build/ の下（例 check_dist.mjs）に新しいファイルを作ってよいか。LINT-11 の扱いも合わせて決めたい。",
    "playwright.config.mjs は Playwright の決まりで default export を使う。LINT-11（または T1a-2 の静的検査の規則）で例外にしてよいか。",
    "共通フィクスチャに context.routeWebSocket（WebSocket を全部横取りして記録し、つながずに閉じる）を足し、route.abort を 'failed' にした。03 §11.4 の書き方（②: page.on('websocket')）に反映してよいか。",
    "T1c で src から __BUILD_TIME__・__APP_VERSION__（esbuild の define）を参照するとき、型の宣言（d.ts か JSDoc の @type）をどこに置くか決めたい。tsconfig.core・web は types: [] なので、今のままだと tsc が通らない。",
    "誤って作った C:\\dev\\g_boxing\\probe_tmp_ws.mjs を消してほしい（私はシェルで消せない）。"
  ]
}
```

## 最後のテキスト

Now the full `npm run check`.

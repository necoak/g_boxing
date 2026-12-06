# fix:T1a-1（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a9cff19b57dd24224
- フェーズ: Fix
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T18:52:46.653Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）
- 同じラベルの試み: 2 回（このファイル名に __attempt が無ければ、最終回答の時刻が最も新しいもの）

## 構造化された回答（StructuredOutput）

```json
{
  "fixed": [
    {
      "id": "DET-01",
      "how": "build・coverage・gate・serve の入口の判定を entryState() に変えた。argv[1] と import.meta.url を realpathSync.native で実体のパスにそろえて比べる（Windows は小文字にする）。名前が同じで実体が違うときは 'unknown' とし、何もせずに終了コード 1。回帰テストは test/tools/mainEntry.test.js。一時フォルダに tools/ へのジャンクションを作り、4 本を誤りの引数で起動する。直す前は 4 件が終了コード 0、直した後は 2。後始末は unlinkSync でリンクだけを外し、再帰的には消さない。"
    },
    {
      "id": "AC-01",
      "how": "assertSafeOutDir を広げた。根・その上・package.json か .git のあるフォルダに加えて、出力先に index.html・build-report.json 以外の物（フォルダ・別のファイル）があれば、何も消さずに BuildError で止める。消すのはその 2 つの名前だけ（rmSync force、再帰なし）。test/tools/build.test.js の『出力先の守り』で確かめる: docs・src のコピー、keep.txt と sub のあるフォルダ、フォルダになった index.html を拒み、中身が変わらない。変異（others の検査を外す）は killed。"
    },
    {
      "id": "SPEC-01",
      "how": "AC-01 と同じ直しで、--out は中身を確かめずに再帰的に消すことがなくなった。--out は、--check-dist の CLI のテストが一時フォルダに出すために残した。仕様（03 §10.2・T1_spec §1.1）に無い引数なので、deviations として申告する（TL が仕様に足すか判断）。"
    },
    {
      "id": "AC-02",
      "how": "test/e2e/fixtures.mjs に waitForMark(page, name) を足した。述語は関数で渡す。smoke.spec と fixtures.spec の文字列の waitForFunction を置き換え、fixtures.mjs の先頭に「waitForFunction に文字列を渡さない」理由を書いた。回帰テストは、遅れて付く印 e2e:late を本番の CSP の下で待つ E2E。変異（waitForMark を文字列の述語に戻す）は E2E で killed。smoke には、app:ready の印がちょうど 1 つであることの確認を足した。"
    },
    {
      "id": "AC-03",
      "how": "fixtures.spec に、届く宛先への壊し試験を足した。宛先は E2E のサーバーの /build-report.json で、文書の外なので外部として数える。これを no-cors で fetch し、route が止めて 'rejected' になり、external の網が捕まえることを 4 プロジェクトで確かめる。file プロジェクトにも baseURL を渡した（playwright.config.mjs）。観察: WebKit も route まで届き、CSP 違反は出なかった。なので 4 プロジェクトとも同じ期待にした。変異（route.abort を fallback にする）は E2E で killed。"
    },
    {
      "id": "AC-04",
      "how": "外部の画像を読む『確かめ』で、Chromium は guard.expectCaught('resource', /example\\.invalid/) にした。WebKit は止めた要求を resource のエントリに残さないので tolerate にした（browserName で分ける）。変異（resource の網を外す）は E2E で killed。"
    },
    {
      "id": "AC-05",
      "how": "isAllowedUrl(url, documentUrl) が通すのを、配信元の文書（appUrl を baseURL で解いた URL。問い合わせと # は比べない）と data:・blob: だけにした。documentUrlOf を足した。これで 03 §11.4・guidelines N3 の文言と一致する。AC-03 の試験で、同じオリジンの build-report.json が外部として捕まる。変異（オリジン全体を通す）は E2E で killed。"
    },
    {
      "id": "SPEC-04",
      "how": "AC-05 と同じ直し（共通フィクスチャは配信元の文書だけを通す。先頭のコメントも直した）。"
    },
    {
      "id": "AC-07",
      "how": "summarizeMetafiles と REPORT_TOP_MODULES=20 を export した。build.test.js で 25 件の入力を与え、大きい順・同じ大きさは名前順・上位 20 件であることを確かめる。変異（昇順で全部）は killed。"
    },
    {
      "id": "AC-08",
      "how": "飛ばせる段を SKIPPABLE_STAGES=['sim','e2e'] だけにした。lint・unit を --skip か CHECK_SKIP で渡すと UsageError（code 'usage'、終了コード 2）になる。STAGE_NAMES は消した（docs・tools/workflows に使う所は無いことを grep で確かめた。impl_task.js は --skip=e2e だけ）。gate.test.js にテストを足し、変異は killed。"
    },
    {
      "id": "AC-09",
      "how": "serve.mjs で server.on('connect') を受け、405・Allow: GET, HEAD・本文つきの応答を返して閉じる。serve.test.js で、パスの形と authority の形の CONNECT を生のソケットで送って確かめる。405 のメソッドの一覧に TRACE も足した。変異（connect の受け手なし）は killed。"
    },
    {
      "id": "AC-11",
      "how": "証拠を作り直した。scratch の新しいリポジトリから core.autocrlf=true と false で clone した（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\crlf_fix_1\\crlf_evidence.md）。git ls-files --eol では src・test・tools・json など 36 件が w/lf で、w/crlf は .editorconfig・.gitattributes・.gitignore の 3 件だけ。node で数えた CR のバイトもこの 3 件だけ（15・9・14）。SOURCE_DATE_EPOCH=1796000000 で両方の clone をビルドすると、dist の SHA-256 は一致した（89ce876f…）。grep $'\\r' は証拠に使わない。"
    },
    {
      "id": "BREAK-01",
      "how": "gate.mjs の段に外の物（runProcess・runCoverage・collectChangedPaths・fightTestFiles・log）を注入できるようにした（GateDeps・DEFAULT_GATE_DEPS）。stageLint・stageUnit・stageE2e・runCheck を export し、runCheck は {code, results} を返す。test/tools/gate.stages.test.js（19 件）が偽の子のプロセスで確かめる: quick の失敗、カバレッジの不合格・例外、試合のファイルが変わったときの TEST_TIER=full の再実行（その失敗も）、git が使えないときに full に倒すこと、終了コード、E2E のビルドの失敗、Playwright の引数。6 つの変異はすべて killed。"
    },
    {
      "id": "BREAK-02",
      "how": "build.test.js は、ハッシュを dist のバイト列（Buffer）から独立に計算して CSP と比べる。sha256Base64 の既知の答えを openssl で別に出して入れた（'あ'・'リング<\\\\!--'）。src/main.js に '<!--' と日本語の探りを入れたビルドでも確かめる。変異（latin1 で計算する、置き換えの前の本文で計算する）はどちらも killed。"
    },
    {
      "id": "BREAK-03",
      "how": "icon.mjs に inspectPng を足した。チャンクの CRC、IHDR の 13 バイトと 8・2・0・0・0、IDAT を伸ばした長さ (3w+1)h、IEND とその後ろを見る。LINT-03 は apple-touch-icon とマニフェストの PNG をこれで検査する。icon.test.js は実装と別に zlib.crc32 で全チャンクを照合する。build.check.test.js では CRC を壊す・インターレースにする場合を確かめる。変異（CRC の多項式・inspectPng の CRC と IDAT の検査）はすべて killed。"
    },
    {
      "id": "BREAK-04",
      "how": "build.check.test.js で、DIST_FORBIDDEN_APIS の 20 行それぞれに違反の入力を作り、『外部へ出る API・入口がある: <label>』が出ることを確かめる（'stun:' など 5 つのスキームも）。行を 1 つずつ消す変異は 20/20 が killed。"
    },
    {
      "id": "BREAK-05",
      "how": "build.check.test.js に LINT-03 の違反の入力を足した: mobile-web-app-capable・apple-mobile-web-app-capable・title・status-bar-style が無い、マニフェストの name が空・short_name が無い・display が browser、viewport に width=device-width が無い。BL1〜BL8 はすべて killed。"
    },
    {
      "id": "BREAK-06",
      "how": "build.check.test.js に URL の違反を足した: http://・ws://・wss://・https://、'http://www.w3.org/2000/svg.evil.example/x'（名前空間の前方一致）、//host。BD5・BD6・BD7 はすべて killed。"
    },
    {
      "id": "BREAK-07",
      "how": "test/tools/build.cli.test.js を足した。CLI の --check-dist --no-build --out を子のプロセスで動かす。800,001 バイトは警告で終了コード 0、1,000,001 バイトは不合格で 1、gzip が 300k を超えるものは不合格で 1、壊れた dist は 1、--bogus は 2。BD1（予算を Phase3 にする）と BD2（警告でも 1）は killed。"
    },
    {
      "id": "BREAK-08",
      "how": "build.check.test.js に足した: 入れ子の data: URI、復号できない %ZZ（『data: URI を復号できない…』）、data:video の LINT-04、data: の中に隠した外部 URL。変異（入れ子をたどらない・復号の誤りを出さない・video を見ない）はすべて killed。"
    },
    {
      "id": "BREAK-09",
      "how": "coverage.test.js に足した。表の 5 行に入らない src/core のファイル 2 つで、分岐の合計が 31/40（77.5%）なら『分岐 77.5% < 80%』で不合格、32/40 なら合格。listSourceFiles が src/ui/*.calc.js を拾うこと（runCoverage の表に出ること）も確かめる。CV4・CV12 は killed。"
    },
    {
      "id": "BREAK-11",
      "how": "build.check.test.js に足した: CSP のメタが 2 つ（『CSP のメタが 2 個（1 個にする）』）、先頭が <meta name> の場合、<head> より前の <link>。BD10・BD14・NB5 はすべて killed。"
    },
    {
      "id": "BREAK-12",
      "how": "期待値を実装と別に作るようにした。--dev の CSP は文字列のリテラルで比べる。スモークの版の表示は package.json の version から『バージョン x.y.z』を組んで比べ、アプリの差し込みの関数は使わない。変異（開発の CSP を壊す・版の文言を変える）は、build.test と E2E のスモークで killed。"
    },
    {
      "id": "SEC-02",
      "how": "LINT-02 に検査を足した。<head> の前に（コメント・doctype・<html> と ASCII の空白以外の）要素か文字があれば誤り。head の中で CSP のメタより前に（<meta charset>・コメント・空白以外の）物があれば誤り（U+200B も）。E2E のスモークでは、パースした後に CSP のメタが head の 2 番目の子で、先頭が meta charset であることを 4 プロジェクトで確かめる。2 つの変異は killed。"
    },
    {
      "id": "SEC-04",
      "how": "CSP の期待値を、凍結した文字列 CSP_TEMPLATES と expectedCsp() として makeCsp と別に持つようにした。checkCsp（lint の --check-dist）はこれと比べる。build.test.js は guidelines §4.2 の文字列のリテラルと比べる。makeCsp を壊す変異は、npm test でも node tools/build.mjs --check-dist（lint）でも killed。"
    },
    {
      "id": "SEC-06",
      "how": "serve.mjs に assertServableRoot を足した。起動時に --root が無い・フォルダでない・リポジトリの根かその上・直下に package.json か .git があるときは、待ち受けずに終了コード 1 と理由を出す（ServeRootError、code 'serve-root'）。テストは関数と CLI の両方（--root にリポジトリの根・'.'・無いフォルダ）。3 つの変異は killed。残り（申告）: 確かめるのは main だけで、createStaticServer は確かめない（テストが一時フォルダを配信するため）。任意とされた Host のヘッダーの検査はしていない（配信するのは dist の公開物だけ。https と一緒に T1c-2 で決める、と先頭のコメントに書いた）。dist/・out/ の下だけに限ることもしていない。"
    },
    {
      "id": "SPEC-10",
      "how": "boot.js に BootError（code 'missing-string'・'missing-root'）を置いた（app/errors.js は後のタスクで作る）。serve と gate の UsageError に code 'usage' を持たせた。serve の listServableFiles の catch には『// 意図的に無視: …』の理由を書いた。読めない root は起動時に終了コード 1（SEC-06）。test/unit/app.boot.test.js（DOM の型を node の tsc に引き込まないよう、boot.js は計算した URL で import する）、serve.test.js、gate.test.js で確かめる。変異はすべて killed。"
    },
    {
      "id": "DET-02",
      "how": "test/tools/helpers.js に copyTree を作った（readdirSync＋copyFileSync。fs.cpSync を使わない）。copyProject・useTempDirs もここに置く。build.test.js は『ビルド テスト 日本語/リング ライン』という日本語と空白を含むパスにコピーしてビルドし、合格する。"
    },
    {
      "id": "DET-03",
      "how": "CRLF にするテストの関数を /\\r?\\n/g で冪等にした。2 回かけても \\r\\r が出ないことのテストを足した。関連する変異（normalizeEol が CR だけの改行を直さない）も killed。"
    },
    {
      "id": "DET-05",
      "how": "runProcess で child.stdout と child.stderr に setEncoding('utf8') を付け、UTF-8 の復号器を通すようにした。gate.stages.test.js に、子のプロセスが『あ』のバイトを 2 回に分けて書いても『あいう』と読めることのテストを足した。変異（復号器を外す）は killed。"
    },
    {
      "id": "SPEC-02",
      "how": "gate.test.js に isolatedGitEnv を作った。外のリポジトリを指す変数（固定の一覧と、その環境の git rev-parse --local-env-vars の出力の和、GIT_CONFIG_KEY_n・VALUE_n。大文字小文字を区別しない）を外し、空の全体設定・NOSYSTEM・CEILING を付ける。describe の頭に、外の git の変数が残っていたら止める守りを置いた。回帰テスト: 一時フォルダの外側のリポジトリを GIT_DIR・GIT_INDEX_FILE・GIT_WORK_TREE で指した環境から内側で init・add・commit しても、外側のログと index が変わらない。runtime の一覧を全部設定しても 1 つも残らないことも確かめる。変異（外さない）は killed。"
    },
    {
      "id": "SPEC-03",
      "how": "icon.mjs を 04 §2.6 のとおりに描き直した: viewBox 180、--bg-0（#0D1016）の角丸（rx 36）、ロープ 3 本（--rope #E8ECF2。04 §2 のロープの色を使った）、--self の折れ線は左下から 3 回ジグザグして終わりが y=7（太さ 14 の丸い端が上端に触れる）、金の点と文字は無い。icon.test.js で、色の位置・上端に触れること・ジグザグの数・太さ・SVG の中身を確かめる。直す前の icon.mjs は新しいテストで落ちる（killed）。04 との違い（申告）: PNG（180・192・512）は角を丸めず全面を --bg-0 で塗った不透明の RGB にした。iOS は apple-touch-icon の透明な部分を黒で埋め、OS が自分の形に切り抜くため。角丸は SVG だけ。"
    },
    {
      "id": "SPEC-06",
      "how": "build() にアイコンを注入できる引数 icons を足した。テストは makeIcons() の結果を 1 回作って使い回す。カバレッジ付きの実測は、build.test.js 7.9 秒（以前は 23〜56 秒）、build.check.test.js 4.8 秒、build.cli.test.js 5.3 秒、icon.test.js 8.2 秒で、どれも 10 秒以内。"
    },
    {
      "id": "SPEC-07",
      "how": "120 字（文字数）を超える行を 76 行から 0 行にした。数えたのは自分のファイル全部（tools の 6 本・src・test・playwright.config）。export ごとに JSDoc を付けた（DIST_HTML・BUILD_REPORT・DIST_ALLOWED_FILES・FIGHT_DIR・FIGHT_FILES・E2E_SMOKE_SPECS・DEFAULT_PORT・DEFAULT_HOST・expect の再 export）。真偽値の名前を変えた: dev→isDev（build・makeCsp・expectedCsp・checkDistHtml など）、stream→shouldStream、shell→useShell、svgOk→hasSvgIcon、noBuild→shouldSkipBuild、checkDist→isCheckDist。DURATION_BUDGETS.unitMs は ② の備考で使い、テストも足した。残したもの（申告）: 結果のオブジェクトの ok（{ok,…} の判別の形）と、build-report.json の項目 dev（出力のデータの名前で、--dev の旗にそろえる。JSDoc に理由を書いた）。1 行の長さを機械で見る網は T1a-2（check.mjs）までは無い。"
    }
  ],
  "notFixed": [
    {
      "id": "AC-12",
      "reason": "C:\\dev\\g_boxing\\probe_tmp_ws.mjs（未追跡）は、シェルで消すことが禁止され（rm・del など）、作ってよいパスの外なので、消していない。コミットのときにサブPM がこのファイルを含めないか、消してほしい（git add -A を使わず、パスを明示する）。git status -uall で確かめたところ、ほかに余計な物は出ていない。"
    },
    {
      "id": "SPEC-11",
      "reason": "AC-12 と同じファイル（probe_tmp_ws.mjs）。理由も同じで、サブPM の扱い待ち。"
    },
    {
      "id": "SPEC-08",
      "reason": "分けるには新しいファイル（例 tools/build/check_dist.mjs）が要るが、それは T1a-1 の作ってよいパスの外で、T1_spec §1.4 の検査の範囲（tools/*.mjs）からも外れる。今回の直しで大きくなった: build.mjs 938→1080 行、gate.mjs 453→557、serve.mjs 269→357、coverage.mjs 395→422。T1a-2 で置き場所と検査の範囲を決めて分ける相談をテックリードにしたい（質問）。"
    }
  ],
  "checkGreen": true,
  "checkTable": "npm run check（CHECK_SKIP は空・E2E_PORT=5433・最終のツリー。ログ: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\fix1\\check_fix_2.log）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（tsc×3・dist の検査） | 2.8 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 12.9 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 33.7 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 5433 |\n| 合計 | 49.6 秒 | 合格 | 目標 5 分・上限 7 分の内 |\nユニット 230/230 合格、カバレッジの判定は合格、E2E 60/60 合格、終了コード 0。\n\n変異による再確認（作業用のコピー mut_fix_1）: 78 件すべて killed（71 件 + 追加 7 件。ログ fix1\\mutate_full_1.log と impl_T1a-1\\mutate_result_*.log）。SPEC-02 は、テストを union に変えた後にもう一度当てて killed。\n\n後始末の注意: scratch に、リポジトリの node_modules を指すジャンクションが 3 つある（mut_fix_1\\node_modules、crlf_fix_1\\lf\\node_modules、crlf_fix_1\\crlf\\node_modules）。消すときはリンクを unlink するだけにし、再帰的に消さない。%TEMP% の ringline-build-test-* の 14 個（12/04 21:22〜12/05 02:08 JST、この直しより前のもの。ジャンクションは無い）は消していない。今のテストは一時フォルダを残さないことを確かめた。",
  "filesChanged": [
    "playwright.config.mjs",
    "src/app/boot.js",
    "test/e2e/fixtures.mjs",
    "test/e2e/fixtures.spec.mjs",
    "test/e2e/smoke.spec.mjs",
    "test/tools/budget.test.js",
    "test/tools/build.check.test.js",
    "test/tools/build.cli.test.js",
    "test/tools/build.test.js",
    "test/tools/coverage.test.js",
    "test/tools/gate.stages.test.js",
    "test/tools/gate.test.js",
    "test/tools/helpers.js",
    "test/tools/icon.test.js",
    "test/tools/mainEntry.test.js",
    "test/tools/serve.test.js",
    "test/unit/app.boot.test.js",
    "tools/build.mjs",
    "tools/coverage.mjs",
    "tools/gate.mjs",
    "tools/icon.mjs",
    "tools/serve.mjs"
  ]
}
```

## 最後のテキスト

No junctions remain in temp, but 14 `ringline-*` folders exist. I'll see whether a current test leaks them or they're from interrupted runs.

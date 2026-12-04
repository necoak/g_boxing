# confirm:T1a-1（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a7d8489af4f685bff
- フェーズ: Confirm
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T19:27:13.287Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）
- 同じラベルの試み: 2 回（このファイル名に __attempt が無ければ、最終回答の時刻が最も新しいもの）

## 構造化された回答（StructuredOutput）

```json
{
  "confirmed": [
    {
      "id": "DET-01",
      "ok": true,
      "note": "直った。\n- PowerShell でジャンクション S\\cv2\\link1 → S\\cv2\\repo を作り、その経由で確かめた。\n  - build・coverage・serve の --bogus と gate の bogus は 4 本とも終了コード 2（実パスと同じ）。\n  - 壊した dist に --check-dist --no-build を当てると exit 1（LINT-01「外部 URL がある」と LINT-02 不合格）。\n  - npm run lint は dist を作り直して合格。\n  - check -- --skip=e2e は段の表を出して exit 0。\n- 変異（realpath を外し、'unknown' を 'imported' に戻す）を 4 ファイルに 1 つずつ当てると、mainEntry.test.js がどれも killed。\n- 確かめたのはジャンクションだけ（unresolved を参照）。"
    },
    {
      "id": "AC-01",
      "ok": true,
      "note": "直った。scratch のコピーで確かめた（S\\cv2\\ac01.log）。\n- --out docs・src・test・tools は、どれも exit 1（何も消さずに止める）。docs は 387→387、src は 7→7 で変わらない。\n- keep.txt と sub/ のある zz_victim_cv も exit 1 で、中身は残った。\n- 空のフォルダへの出力は 2 回とも成功した。npm run build も 2 回続けて成功。\n- 変異（others の検査を外す）は build.test.js で killed。"
    },
    {
      "id": "SPEC-01",
      "ok": true,
      "note": "直った（AC-01 と同じ直し）。\n- build() の API も、最初に assertSafeOutDir を通る。\n- --out と --no-build は残した。仕様に無い引数なので、仕様に足すかはテックリードが判断する（申告済み）。"
    },
    {
      "id": "AC-02",
      "ok": true,
      "note": "直った。\n- test/e2e に、文字列の述語の waitForFunction は無い（grep）。\n- boot.js の app:ready を setTimeout 200ms にしたコピーでも、smoke は 4 プロジェクトで 12 passed（S\\cv2\\ac02_delay.log）。\n- 変異（waitForMark を文字列の述語に戻す）は desktop-chromium で killed。落ちたのは「待ち: 遅れて付く印も…」で、誤りは page.waitForFunction: EvalError … unsafe-eval。"
    },
    {
      "id": "AC-03",
      "ok": true,
      "note": "直った。\n- 変異（context.route の塊を外す）を、4 プロジェクトに 1 つずつ当てた。desktop・pixel7・file-chromium・iphone13-webkit のどれも、「確かめ: 届く宛先（文書の外の build-report.json）…」が Expected \"rejected\"・Received \"resolved\" で落ちた（S\\cv1\\mut_2.log と各 .txt）。\n- WebKit でも区別できた。"
    },
    {
      "id": "AC-04",
      "ok": true,
      "note": "直った（Chromium）。\n- 変異（records.resource.push を外す）を当てると、desktop-chromium は「網が捕まえなかった: resource に外部の URL に /example\\.invalid/ が無い」で killed。\n- iphone13-webkit は落ちない。WebKit は止めた要求を resource のエントリに残さないので、設計どおり tolerate にしてある（指摘の提案どおり。申告済み）。"
    },
    {
      "id": "AC-05",
      "ok": true,
      "note": "直った。\n- isAllowedUrl は、文書（問い合わせと # を除く）・data:・blob: だけを通す。\n- 変異（http はオリジン全体を通す）は desktop-chromium で killed。「確かめ: 届く宛先…」が resolved になった。"
    },
    {
      "id": "SPEC-04",
      "ok": true,
      "note": "直った（AC-05 と同じ直し）。fixtures.mjs の先頭の注記も「文書 1 つだけ」に直っている。"
    },
    {
      "id": "AC-07",
      "ok": true,
      "note": "直った。\n- 変異（昇順にして slice を外す）は build.test.js で killed。\n- テスト「summarizeMetafiles: 出力のバイト数の大きい順に上位 20 件、同じ大きさは名前順」がある。"
    },
    {
      "id": "AC-08",
      "ok": true,
      "note": "直った（S\\cv2\\ac08.log）。\n- CHECK_SKIP=lint,unit,sim,e2e は exit 2。「飛ばせない段の名前: lint（…飛ばせるのは sim・e2e だけ）」と出る。\n- --skip=lint と --skip=unit,e2e も exit 2。\n- --skip=e2e と CHECK_SKIP=e2e は通り、表に「省略」と出る。\n- 担当の外（impl_task.js）が使うのは --skip=e2e だけ。"
    },
    {
      "id": "AC-09",
      "ok": true,
      "note": "直った。\n- 生のソケットで CONNECT を送った。/index.html の形も authority の形も、「HTTP/1.1 405 Method Not Allowed」と「Allow: GET, HEAD」（214 バイト）が返る（S\\cv2\\serve_probe.log）。\n- 変異（connect の受け手を外す）は serve.test.js で killed。"
    },
    {
      "id": "AC-11",
      "ok": true,
      "note": "直った（証拠を正しい方法で取り直した）。\n- 開発者の S\\crlf_fix_1\\crlf_evidence.md は git ls-files --eol と、node で数えた CR のバイトで出している。\n- 確認役も、使い捨てのリポジトリの clone で独立に確かめた（crlf2）。\n  - w/crlf は .editorconfig・.gitattributes・.gitignore の 3 件で、CR は 15・9・14。ほかの 36 件は w/lf。\n  - dist の SHA は、LF の clone と同じ 89ce876f…。"
    },
    {
      "id": "AC-12",
      "ok": false,
      "note": "直していない（notFixed、low）。C:\\dev\\g_boxing\\probe_tmp_ws.mjs は未追跡のまま残っている。サブPM がコミットに入れないか、片づける。"
    },
    {
      "id": "SPEC-11",
      "ok": false,
      "note": "直していない（notFixed、low）。AC-12 と同じファイル。"
    },
    {
      "id": "SPEC-08",
      "ok": false,
      "note": "直していない（notFixed、low）。\n- 直しで大きくなった: build.mjs 1080 行・gate.mjs 557・serve.mjs 357・coverage.mjs 422。\n- 分けるための新しいファイルの置き場所は、T1a-2 でテックリードと相談したい（質問）。"
    },
    {
      "id": "BREAK-01",
      "ok": true,
      "note": "直った。\n- gate.stages.test.js がある。\n- 当てた 6 つの変異はすべて killed:\n  - let isOk = true\n  - 終了コードを常に 0\n  - cov.ok を無視\n  - full の env を quick に\n  - tier を常に quick に\n  - full の失敗を無視\n- 例: 「quick の終了コードが 1 なら、カバレッジが合格でも不合格」が落ちる。"
    },
    {
      "id": "BREAK-02",
      "ok": true,
      "note": "直った。\n- 'utf8'→'latin1' の変異は killed（「sha256Base64: 日本語は UTF-8 のバイト列で計算する（…openssl で出したもの）」が落ちる）。\n- 置換の前の本文でハッシュを計算する変異も killed。"
    },
    {
      "id": "BREAK-03",
      "ok": true,
      "note": "直った。\n- IC1（CRC を種類だけで計算）・IC2（color 6）・IC3（depth 16）・IC4（interlace 1）は、icon.test.js と build.check.test.js で 4 つとも killed。\n- LINT-03 も inspectPng で PNG を検査する。"
    },
    {
      "id": "BREAK-04",
      "ok": true,
      "note": "直った。\n- DIST_FORBIDDEN_APIS を 1 行ずつ消す変異は 20/20 が killed（preconnect の複数行の項目を含む）。\n- 前の 2 人が試していなかった、スキームの選択肢を 1 つずつ消す変異（stun・turn・mailto・sms・tel）も 5/5 が killed。\n- テストは誤りの文の中のラベルまで確かめている。"
    },
    {
      "id": "BREAK-05",
      "ok": true,
      "note": "直った。BL1〜BL8 の 8 つの変異はすべて killed（build.check.test.js）。"
    },
    {
      "id": "BREAK-06",
      "ok": true,
      "note": "直った。BD5（http）・BD6（ws・wss）・BD7（前方一致）は、どれも killed。"
    },
    {
      "id": "BREAK-07",
      "ok": true,
      "note": "直った。\n- build.cli.test.js がある。\n- BD1（Phase3 の予算）は killed。\n- BD2（警告でも 1）は killed（「生の大きさ 800,001 バイト…は『警告』で終了コード 0」が落ちる）。"
    },
    {
      "id": "BREAK-08",
      "ok": true,
      "note": "直った。BD11（復号の誤りを捨てる）・BD13（入れ子をたどらない）・BD8（video を見ない）は、どれも killed。"
    },
    {
      "id": "BREAK-09",
      "ok": true,
      "note": "直った。\n- CV4（brh に brf を足す）は killed（「core 全体: 分岐を足して 31/40 …」が落ちる）。\n- CV12（*.calc.js を拾わない）も killed。"
    },
    {
      "id": "BREAK-11",
      "ok": true,
      "note": "直った。BD10（CSP のメタが 2 つ）・BD14（charset を見ない）・NB5（link を見ない）は、どれも killed。"
    },
    {
      "id": "BREAK-12",
      "ok": true,
      "note": "直った（--dev の半分）。\n- makeCsp の開発側を壊す変異は killed。「makeCsp: 開発は…」と「--dev のビルド…」が、リテラルとの比較で落ちる。\n- スモークの版の表示は、package.json の version から期待値を組む（コードで確かめた）。\n- スモークの半分の E2E の変異は当てていない（unresolved）。"
    },
    {
      "id": "SEC-02",
      "ok": true,
      "note": "直った（S\\cv2\\sec02.log）。\n- src/index.html の <head> の前に <div> を入れたビルドは、--check-dist が exit 1（LINT-02「<head> より前に要素か文字がある」）。\n- head の直後に U+200B と x を入れたビルドも exit 1（「head の中で CSP のメタより前に…」）。\n- 2 つの変異はどちらも killed。\n- smoke で、パースした後の head の 1・2 番目の子を 4 プロジェクトで確かめている。"
    },
    {
      "id": "SEC-04",
      "ok": true,
      "note": "直った。\n- makeCsp の本番の connect-src を * にする変異で、node tools/build.mjs --check-dist（lint）が exit 1（LINT-02「CSP の文字列が本番の文字列と一致しない」）。npm test も落ちる。\n- CSP_TEMPLATES は guidelines §4.2 の原文と一致する。dist から独立に計算しても完全一致。"
    },
    {
      "id": "SEC-06",
      "ok": true,
      "note": "直った（S\\cv2\\serve_probe.log）。\n- --root に次のどれを渡しても exit 1 で、待ち受けない: '.'、リポジトリの根の絶対パス、無いフォルダ、ファイル（package.json）。\n- 変異（root の守りを外す）は killed。\n- 残り（申告済み）: Host のヘッダーの検査は無い。dist/・out/ に限ることもしていない。"
    },
    {
      "id": "DET-02",
      "ok": true,
      "note": "直った。\n- リポジトリを「S\\cv2\\日本語 と 空白\\repo」に置き、TEMP・TMP を「S\\cv2\\一時 フォルダ」にして npm run check -- --skip=e2e を回した。230/230 で exit 0（S\\cv2\\det02_check.log）。\n- 文字化けした兄弟のフォルダはできなかった。一時フォルダに残ったのは node-compile-cache だけ。\n- test と tools に cpSync・fs.cp は無い（helpers.js の copyTree を使う）。\n- E2E はそのパスでは回していない（unresolved）。"
    },
    {
      "id": "DET-03",
      "ok": true,
      "note": "直った（S\\cv2\\det03.log）。\n- src の 7 ファイルを先に CRLF にしたコピーでも、dist の SHA は 89ce876f… で同じ。build.test.js は 32/32 で合格。\n- 変異（normalizeEol が CR だけの改行を直さない）は killed。"
    },
    {
      "id": "DET-05",
      "ok": true,
      "note": "直った。\n- runProcess は setEncoding('utf8') を使う。\n- 変異（setEncoding を外す）は、gate.stages.test.js の「子が日本語の 1 文字を 2 つのチャンクに分けて書いても…」で killed。"
    },
    {
      "id": "SPEC-02",
      "ok": true,
      "note": "直った（S\\cv2\\spec02.log）。\n- scratch の外側のリポジトリ outer_a〜c に、次のどれかを向けて gate.test.js を回した: GIT_DIR、GIT_INDEX_FILE、GIT_DIR＋GIT_WORK_TREE。\n- どれも 26/26 合格で exit 0。\n- 外側の git log --all・git status（A staged.txt）・.git/index の sha256 は、前後で変わらなかった。"
    },
    {
      "id": "SPEC-03",
      "ok": true,
      "note": "直った。iconSvg() の出力は 04 §2.6 と一致する。\n- 180 の角丸（rx 36）の --bg-0（#0D1016）\n- --rope（#E8ECF2）のロープ 3 本\n- --self の折れ線: 左下から 3 回ジグザグし、終わりが y=7。太さ 14 の丸い端が上端に触れる\n- 文字は無い\n- PNG は角丸なしの全面塗り（申告済み）。"
    },
    {
      "id": "SPEC-06",
      "ok": true,
      "note": "直った。build() にアイコンを注入できる（icons の引数）。カバレッジ付きの 1 本ずつの時間（S\\cv2\\spec06_2.log・spec06.log）:\n- 静かなとき: build.test.js 7.9〜8.9 秒、icon.test.js 8.1〜8.3 秒、build.check 4.5 秒、build.cli 5.0 秒\n- 変異の実行と並行したとき: 14.1 秒・13.9 秒\n10 秒の線に余裕は少ない。§7.3 が道具のテストに当たるかは、テックリードの判断待ち。\n速さだけの変異（icons を無視する）はテストで見分けられないので survived（想定どおり）。"
    },
    {
      "id": "SPEC-07",
      "ok": true,
      "note": "ほぼ直った。\n- 120 字を超える行は、担当の .mjs・.js・.html・.css で 0 行。残るのは package.json の 15 行目（lint の script）の 134 字だけ（JSON の文字列なので折れない）。\n- export には、どれも直前に JSDoc がある。\n- 真偽値の名前は isDev・shouldStream・useShell・hasSvgIcon・shouldSkipBuild に直っている。残したのは spawn のオプションの shell と、build-report の dev（申告済み）。"
    },
    {
      "id": "SPEC-10",
      "ok": true,
      "note": "直った。\n- boot.js は BootError（code: missing-string・missing-root）を投げる。\n- serve・gate の UsageError は code 'usage' を持つ。\n- listServableFiles の catch に「// 意図的に無視: …」の理由がある。\n- --root no_such_dir は exit 1 で、「配信するフォルダが無い: …」と出る（S\\cv2\\serve_probe.log）。"
    }
  ],
  "checkGreen": true,
  "checkTable": "npm run check（C:\\dev\\g_boxing の作業ツリー。HEAD 3310058、CHECK_SKIP は空、E2E_PORT=5461。記録: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\cv1\\check_wt_1.log）\n\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（tsc×3・dist の検査） | 2.9 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 14.5 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 35.3 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 5461 |\n| 合計 | 52.9 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n- 終了コード 0。\n- ユニット: tests 230／pass 230／fail 0。\n- E2E: 60 passed。壊し試験の test.fail（5 件×4）は、期待どおりに落ちた。\n- 新しい clone（core.autocrlf=true、使い捨てのリポジトリから clone）でも同じ表が緑だった: 230/230・60 passed・合計 54.4 秒。",
  "coverageSummary": "# モジュール別のカバレッジ（guidelines §7.1。tools/coverage.mjs が出力）\n\n- 判定: **合格**\n- 対象は src/ の中の表の対象のファイルだけ（tools/・test/ は対象外）。lcov に無いファイルは 0% として不合格。\n\n## ファイルごとの下限\n\n対象 0 件（表に当てはまるファイルが src/ にまだ無い）。\n\n## まとめて見る下限\n\n対象 0 件（src/core/ にまだファイルが無い）。\n\n## 参考: 閾値の無いファイル（data/・platform/・app/・ui/・audio/ など。E2E・スキーマ検査で確かめる）\n\n| ファイル | 行 % | 分岐 % | 関数 % |\n|---|---|---|---|\n| src/app/boot.js | 100.0 | 81.8 | 100.0 |\n| src/config/version.js | 100.0 | 100.0 | 100.0 |\n| src/data/strings_ja.js | 100.0 | 100.0 | 100.0 |\n| src/main.js | 0（import なし） | 0（import なし） | 0（import なし） |",
  "acEvidence": [
    {
      "id": "AC-T1a-01",
      "pass": true,
      "evidence": "担当の 39 ファイルで scratch に使い捨てのリポジトリを作り、2 通りに clone した（core.autocrlf=true の crlf2 と false の lf2）。\n- npm ci --no-audit --no-fund: どちらも exit 0、「added 9 packages」（S\\cv3\\ac0102.log）。\n- package.json に dependencies は無い。\n- devDependencies は {\"@playwright/test\":\"1.58.2\",\"@types/node\":\"22.20.7\",\"esbuild\":\"0.28.2\",\"typescript\":\"7.0.2\"} で、^・~ は無い。\n- package-lock の根も同じ 4 つ（lockfileVersion 3）。"
    },
    {
      "id": "AC-T1a-02",
      "pass": true,
      "evidence": "crlf2 と lf2 で npm run build を 2 回ずつ回した。4 回とも SHA-256 は 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50、buildTime は 2026-12-04T19:10:04.000Z（git）。\n- 作業ツリーの dist の SHA も同じ。\n- dist には build-report.json と index.html だけがある。\n- git ls-files --eol:\n  - crlf2: w/lf が 36 件、w/crlf が 3 件（.editorconfig・.gitattributes・.gitignore だけ）。CR のバイトもこの 3 つだけ（15・9・14）。\n  - lf2: 39 件とも w/lf。\n- buildTime は dist に埋めていない（申告 3・DET-06）。"
    },
    {
      "id": "AC-T1a-03",
      "pass": true,
      "evidence": "dist のバイト列から、道具を使わずに確かめた（S\\cv3\\ac03.log）。\n- head の順は、meta charset=utf-8 → CSP → viewport → … → link → title → style。CSP は、どの script・style・link よりも前にある。\n- CSP は、guidelines §4.2 の原文の <ビルドで計算> を本文のハッシュにした文字列と完全に一致した（true）。\n- インラインの script は 1 本で、src は無い。本文の UTF-8 の SHA-256 は GwmkCJnwwy73iMz7SfEwFVno8202TYx5o66qZF/wJTE= で、CSP と一致する。本文には非 ASCII が 39 文字ある。</script・<!-- は残っていない。\n- viewport は width=device-width, initial-scale=1, viewport-fit=cover。\n- theme-color は #0D1016。mobile-web-app-capable と apple-mobile-web-app-capable は yes。title は「リングライン」。status-bar-style は black-translucent。\n- アイコン: SVG の icon と、apple-touch-icon（180×180）。\n- マニフェスト: name・short_name があり、display は standalone。192・512 の PNG（実寸も同じ）。"
    },
    {
      "id": "AC-T1a-05",
      "pass": true,
      "evidence": "dist/build-report.json の中身:\n- versions: node v22.23.4・esbuild 0.28.2・zlib 1.3.1-e00f703\n- dist: sha256 89ce876f…、rawBytes 20147、gzipBytes 12897\n- budget: Phase1 の 800000/1000000/300000、判定 pass\n- modules: 6 件（大きい順）、importGraph: 6 ノード\nbuild.cli.test.js:\n- 800,001 バイトは「警告」で終了コード 0。\n- 1,000,001 バイトは「不合格」で 1。gzip 超えも「不合格」で 1。\n変異 BD1（Phase3 の予算）と BD2（警告でも 1）は killed（S\\cv1\\mut_1.log）。"
    },
    {
      "id": "AC-T1a-06",
      "pass": true,
      "evidence": "作業ツリーの npm test は exit 0、6.6 秒、tests 230/pass 230（S\\cv1\\npmtest_wt.log）。\n- テストのファイルは test/unit が 3 本、test/tools が 10 本。\n- check の ② の引数は、同じ 2 つの glob（UNIT_QUICK_ARGS）。\n- test/tools/fixtures/ は無い。\nカバレッジのテスト:\n- 「表の対象のファイルをテストが import しない（lcov に無い）と、0% として不合格」\n- 「lcov の SF が \"\\\" 区切りでも、表の対象のファイルに当たる」\n- 「行が 100% でも、関数が下限より下なら不合格」\n実地: src/core/fight/x.js を足したコピーで、summary.md に「src/core/fight/x.js | 100.0 | 100.0 | 100.0 | 90/85/95 | 合格」が出た。"
    },
    {
      "id": "AC-T1a-07",
      "pass": true,
      "evidence": "段の順と表は ① のとおり。合計 52.9 秒。\n- clone に、追跡していない src/core/fight/x.js と test/unit/fight.cv.test.js を足して check -- --skip=e2e を回した。② の備考は「TEST_TIER: quick（試合のテストは full も。試合のファイルが変わった: src/core/fight/x.js）。試合のテスト 1 本を full で合格」。子は TEST_TIER=full を受け取り、exit 0（S\\cv3\\ac07_fight.log）。\n- .git の無いコピーで SOURCE_DATE_EPOCH=1796000000 を付けると、「full に倒した: git が使えないか、リポジトリの中でない（fatal: not a git repository…）」で exit 0。\n- SOURCE_DATE_EPOCH を付けないと、① lint が「buildTime を決められない」で赤（exit 1）。これは申告 2 と、テックリードに回した AC-10・SPEC-05 のとおり（S\\cv3\\ac07_nogit.log）。\nテスト:\n- 「decideTestTier: 追跡していない src/core/fight/x.js だけでも full」\n- 「…git が失敗したら full に倒し、理由を出す」\n- 「…試合の外のファイルだけなら quick、空でも quick」\n- 本物の git での「コミットが 1 つも無い（HEAD が無い）リポジトリと、リポジトリでないフォルダは full に倒す」"
    },
    {
      "id": "AC-T1a-08",
      "pass": true,
      "evidence": "ビューポートは iphone13-webkit 390×664、pixel7-chromium 412×915、desktop-chromium 1366×768、file-chromium 1366×768（playwright.config.mjs）。\n- check の ④ で、4 プロジェクトとも smoke の 3 件が ok だった: 起動・タイトル（h1・版・document.title）、scrollWidth≤clientWidth、パースした後の head の 1・2 番目の子。\n- console の error・pageerror・外部への要求・CSP 違反・外部の resource が 0 件であることは、共通フィクスチャが自動で見る。\n- app:ready を 200ms 遅らせたコピーでも、smoke は 12 passed（S\\cv2\\ac02_delay.log）。"
    },
    {
      "id": "AC-T1a-09",
      "pass": true,
      "evidence": "壊し試験 5 種（外部への要求・WebSocket・CSP 違反・pageerror・console.error）は、test.fail で 4 プロジェクトとも期待どおりに落ちた（check の 60 passed に入る）。\n網を外す変異（S\\cv1\\mut_2.log）:\n- route を外す: 4 プロジェクトとも「確かめ: 届く宛先…」が Expected \"rejected\"・Received \"resolved\" で落ちた。\n- resource の網を外す: desktop-chromium は「網が捕まえなかった: resource…」で落ちた。WebKit は設計どおり tolerate。\nplaywright.config.mjs は、03 §11.4 の 13 プロジェクトを名前どおりに定義している。"
    },
    {
      "id": "AC-T1a-10",
      "pass": true,
      "evidence": "serve.mjs を子のプロセスとして起動し、最後に止めた（S\\cv2\\serve_probe.log）。\n- GET / と /index.html: 200（20147 バイト）、Cache-Control: no-store。\n- HEAD: 同じ Content-Length で 200、本文なし。\n- POST・PUT・DELETE・PATCH・OPTIONS・TRACE・CONNECT: 405 と Allow: GET, HEAD。\n- 次は 404: 生の /../package.json・/%2e%2e/package.json・/%252e%252e/package.json・/docs/・/.git/・/.git/config。\n- 次は 400: /%2e%2e%5cpackage.json・/index.html%00.txt。\n- 起動の案内に LAN の IPv4 が出る。\n- serve.test.js に「パスの正規化」の 5 件がある。"
    },
    {
      "id": "AC-T1a-11",
      "pass": true,
      "evidence": "S\\cv2\\ac11.log で確かめた。\n- npm run build:dev の dist には __reload・EventSource・connect-src 'self' があり、script は 2 本。\n- その dist に --check-dist --no-build を当てると exit 1（LINT-15「本番のビルドに開発用の物がある」が 3 件）。\n- 本番のビルドには、3 つとも無い。\n- テスト: 「--dev のビルド: スクリプトが 2 本で…」と「本番のビルドに __reload・EventSource・connect-src 'self' が無い」。"
    },
    {
      "id": "AC-T1a-12",
      "pass": true,
      "evidence": "- .gitignore は追記だけ（git diff --numstat: 6 0）。足したのは dist/・coverage/・.devcert/・out/ で、node_modules/・test-results/・playwright-report/ は元からある。\n- .gitattributes は仕様の 8 行。\n- 新しい clone で E2E を含む npm run check を回した後も、git status は空。無視されているのは coverage/・dist/・node_modules/・test-results/ だけ（S\\cv3\\check_clone_crlf2.log）。\n- 作業ツリーでも生成物は出ない。ただし、生成物ではない probe_tmp_ws.mjs が未追跡で残る（AC-12）。"
    },
    {
      "id": "AC-T1a-13",
      "pass": true,
      "evidence": "S\\cv3\\ac13.log で確かめた。\n- CHECK_SKIP=e2e npm run check の表は「④ E2E スモーク | — | 省略 | 省略（CHECK_SKIP=e2e）」で、exit 0。\n- --skip=e2e では「省略（--skip=e2e）」と出る。\n- reuseExistingServer は false。E2E_PORT=5563 を先に別のサーバーが使っていると、Playwright は exit 1 で終わる（「http://127.0.0.1:5563/ is already used…」）。\n- coverage/・test-results/ は、リポジトリの根の下に出る。"
    }
  ],
  "viewpoints": "| 観点 | 対応するテスト（テストの出力から写した名前） |\n|---|---|\n| U1 境界値 | budget: 「生の大きさがちょうど警告の値 800,000 なら合格、800,001 で警告」「…1,000,000 なら警告どまり、1,000,001 で失敗」「gzip がちょうど 300,000 なら合格、300,001 で失敗」「空（0 バイト）は合格」<br>CLI: 「生の大きさ 800,001 バイト…『警告』で終了コード 0」「1,000,001 バイト…『不合格』で終了コード 1」<br>coverage: 「境界: pure の行 80% は 80/100 で合格・79/100 で不合格…」「境界: core-fight の関数 95% は 19/20 で合格・18/20 で不合格…」「core 全体: 分岐を足して 31/40 = 77.5% は…不合格、32/40 = 80% は合格」<br>serve: 「長さがちょうど 2048 文字までは読み、1 文字超えると 414」<br>icon: 「1×1 でも作れる（最小）」<br>build: 「summarizeMetafiles: …上位 20 件、同じ大きさは名前順」 |\n| U2 不変条件 | 「dist には index.html と build-report.json だけができ、検査はすべて通る」<br>「出力先の守り」5 件（例「プロジェクトの中の docs・src に当たるフォルダは、何も消さずに BuildError」）<br>「外の GIT_DIR・GIT_INDEX_FILE・GIT_WORK_TREE があっても、外のリポジトリに効かない（SPEC-02）」<br>「strings_ja: レコードは凍結されていて書き換えられない」<br>「isFightPath: …」2 件 |\n| U3 決定性 | 「同じソースで 2 回ビルドすると SHA-256 が一致する」「改行が CRLF のコピーから作っても同じ SHA-256」「CRLF への変換を 2 回かけても \\r\\r\\n にならず、同じ SHA-256」「日本語と空白を含むパスのコピーから作っても同じ SHA-256」「アイコンを渡さなくても（makeIcons を中で呼んでも）同じ dist になる」「icon: 同じ大きさの PNG は 2 回作っても同じバイト列」 |\n| U4 異常系 | 「budget: 無い段階（0・4）は RangeError」<br>「どちらも無いときは今の時刻を使わずに BuildError」「SOURCE_DATE_EPOCH が整数の秒でない…と BuildError」<br>「parseBuildArgs: …誤りは UsageError」「assembleHtml: 差し込み口が無い・2 つある…と BuildError」「package.json と APP_VERSION が食い違うと BuildError」<br>「parseServeArgs: …UsageError（code は usage）」「parseGateArgs: 飛ばせるのは e2e と sim だけ。lint・unit は…UsageError」<br>「runCoverage: …lcov が無ければ例外」「icon: 大きさ 0・小数・画素の数の食い違いは RangeError」「boot: #app が無ければ code が missing-root の BootError を投げる」<br>「rev-parse が失敗…」「HEAD が無い…」「ls-files が失敗したら ok: false と理由」<br>「build.mjs --bogus: リンクの経由でも…終了コード 2」ほか 3 本<br>「quick の終了コードが 1 なら…不合格」「カバレッジを判定できない…ときも不合格」 |\n| U5 移行 | なし（T1a はセーブの形を扱わない。値だけ「version: SAVE_SCHEMA は Phase1 の 1」で確かめる） |\n| U6 式の手計算 | 「sha256Base64: 既知の値（\"\" と \"abc\"）」「sha256Base64: 日本語は UTF-8 のバイト列で計算する（\"あ\" と \"リング<\\!--\" の値は openssl で出したもの）」<br>「icon: crc32 は既知の値（\"123456789\" → 0xCBF43926…）」<br>「makeCsp: 本番の文字列は guidelines §4.2 と完全に一致する」「expectedCsp（…凍結した文字列。SEC-04）は guidelines §4.2 と一致する」<br>「budget: Phase1 は 生 警告 800,000・失敗 1,000,000、gzip 失敗 300,000 バイト」<br>「CSP の script-src のハッシュは、dist のバイト列の <script> の本文の SHA-256（node:crypto で直接計算）と一致する」 |\n| U7 検証と無害化 | build.check.test.js の違反の入力:<br>- LINT-01: 禁止 API 20 行・スキーム 5 つ、http/ws/wss/https、名前空間の前方一致、//host、data: の入れ子・復号できない %<br>- LINT-02 の 11 件、LINT-03 の 12 件、LINT-04・15、CR<br>serve: 「root の外を指す形は 400 か 404（\"..\"・%2e%2e・二重エンコード・大文字・末尾のドット）」「\"\\\"（生・%5c）・NUL・制御文字・壊れた %…は 400」「assertServableRoot: …ServeRootError」<br>icon: 「inspectPng は…CRC・IHDR・IDAT の長さ・IEND の後ろの余りを見つける」<br>E2E: fixtures.spec の壊し試験 5 種と確かめ 6 件 |\n| U8 往復 | 「icon: PNG の IDAT を復号すると、各行の先頭のフィルターは 0 で、画素は renderIconRgb と同じ」<br>「parseLcov: …CRLF でも同じ」<br>「toProjectPath: Node 22 の相対パス（\"\\\" 区切り・\"./\" 付き）を \"/\" 区切りにする」「toProjectPath: file:// の URL も読む」<br>「data: URI の 2 重の入れ子に隠した外部 URL も拒む」 |\n\nE2E（AC-T1a-08・09）は次の 2 本で、どちらも 4 プロジェクトで回す。\n- smoke.spec: 3 件\n- fixtures.spec: 12 件（確かめ 6・待ち 1・壊し試験 5）",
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
    "src/index.html",
    "src/main.js",
    "src/app/boot.js",
    "src/styles/main.css",
    "src/styles/base.css",
    "src/config/version.js",
    "src/data/strings_ja.js",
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
    "test/unit/config.version.test.js",
    "test/unit/data.strings.test.js",
    "tools/budget.mjs",
    "tools/build.mjs",
    "tools/coverage.mjs",
    "tools/gate.mjs",
    "tools/icon.mjs",
    "tools/serve.mjs"
  ],
  "outOfScopeChanges": [
    "probe_tmp_ws.mjs（未追跡。開発者が誤って作ったプローブ。コミットに入れないか、サブPM が片づける。AC-12・SPEC-11）",
    "docs/06_test_strategy.md（M。ほかのエージェントの未コミットの作業）",
    "docs/dev_log.md（M。ほかのエージェントの未コミットの作業）",
    "docs/qa/tools/repro_choice.mjs（M。ほかのエージェントの未コミットの作業）",
    "docs/test_reports/qa_repro_2026-12-05.md（M。ほかのエージェントの未コミットの作業）"
  ],
  "unresolved": [
    "未確認（BREAK-12 のスモークの半分）: スモークの版の表示は、package.json の version から期待値を組む。これはコードを読んで確かめただけで、E2E の変異（版の文言を変える）は当てていない。--dev の CSP の半分は、変異で killed を確かめた。",
    "未確認（DET-01）: 入口の判定は、ジャンクションでだけ確かめた（4 本の誤り引数で終了コード 2、壊した dist で 1、check の表）。シンボリックリンク（mklink /D）・subst・ネットワークドライブでは試していない。",
    "未確認（DET-02）: 日本語と空白を含むパス、日本語の TEMP・TMP で回したのは `npm run check -- --skip=e2e`（230/230）だけ。E2E（file:// の URL を含む）は、そのパスでは回していない。",
    "SPEC-06 の時間は 10 秒の線に近い。カバレッジ付きの 1 本ずつの時間は次のとおり。\n- 静かなとき: build.test.js 7.9〜8.9 秒、icon.test.js 8.1〜8.3 秒\n- 変異の実行と並行したとき: 14.1 秒・13.9 秒\n- check の ② の中の 1 本ずつは計っていない\nguidelines §7.3 の『1 本 10 秒以内』が道具のテストに当たるかは、テックリードの判断待ち。"
  ],
  "declaration": "# T1a-1 完了の申告（guidelines §7.5・T1_spec §0。確認役がまとめたもの）\n\n- 対象: T1_spec 0b2fb2c の §0・§1 の T1a-1 の分（AC-T1a-01〜03・05〜13）。\n- 確かめた日: 2026-12-05。作業ツリーの HEAD は前後とも 3310058。\n- 以下で S は C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1 を指す。\n- 壊す・変異を当てる・git を使う確かめは、すべて S の下のコピーと使い捨てのリポジトリで行った。\n- C:\\dev\\g_boxing で流したのは、npm run check・npm test・npm run lint の 3 つだけ。出力はどれも .gitignore の中。\n- 終わった後も、担当の 39 ファイルの sha256 は check を回した時と同じ。\n- 全文は S\\cv3\\declaration_draft.md にもある。\n\n## ① npm run check の結果（作業ツリー、E2E_PORT=5461。記録: S\\cv1\\check_wt_1.log）\n\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（tsc×3・dist の検査） | 2.9 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 14.5 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 35.3 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 5461 |\n| 合計 | 52.9 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n- 終了コード 0。\n- ユニット: 230/230。\n- E2E: 60 passed。smoke 3 件と fixtures 12 件（確かめ 6・待ち 1・壊し試験 5）を、4 プロジェクトで回した。壊し試験の test.fail（5 件×4）は、期待どおりに落ちた。\n- 新しい clone（core.autocrlf=true）でも緑: 230/230・60 passed・54.4 秒。\n\n## ② coverage/summary.md\n\n```\n# モジュール別のカバレッジ（guidelines §7.1。tools/coverage.mjs が出力）\n\n- 判定: **合格**\n- 対象は src/ の中の表の対象のファイルだけ（tools/・test/ は対象外）。lcov に無いファイルは 0% として不合格。\n\n## ファイルごとの下限\n\n対象 0 件（表に当てはまるファイルが src/ にまだ無い）。\n\n## まとめて見る下限\n\n対象 0 件（src/core/ にまだファイルが無い）。\n\n## 参考: 閾値の無いファイル（data/・platform/・app/・ui/・audio/ など。E2E・スキーマ検査で確かめる）\n\n| ファイル | 行 % | 分岐 % | 関数 % |\n|---|---|---|---|\n| src/app/boot.js | 100.0 | 81.8 | 100.0 |\n| src/config/version.js | 100.0 | 100.0 | 100.0 |\n| src/data/strings_ja.js | 100.0 | 100.0 | 100.0 |\n| src/main.js | 0（import なし） | 0（import なし） | 0（import なし） |\n```\n\n参考（判定の対象外）: Node の全体の表で、道具の行・分岐・関数（%）は次のとおり。\n\n| ファイル | 行 | 分岐 | 関数 |\n|---|---|---|---|\n| build.mjs | 96.1 | 90.3 | 97.3 |\n| gate.mjs | 93.2 | 85.6 | 76.3 |\n| coverage.mjs | 97.2 | 88.3 | 100 |\n| serve.mjs | 95.8 | 87.4 | 91.3 |\n| icon.mjs | 97.6 | 92.9 | 100 |\n| budget.mjs | 100 | 100 | 100 |\n\n## ③ 観点 U1〜U8 とテストの名前の対応表\n\n| 観点 | 対応するテスト |\n|---|---|\n| U1 境界値 | budget の 800,000/800,001・1,000,000/1,000,001・gzip 300,000/300,001・空。CLI の 800,001・1,000,001。coverage の 80/100 対 79/100、19/20 対 18/20、31/40 対 32/40。serve の 2048 文字と 414。icon の 1×1。summarizeMetafiles の上位 20 件 |\n| U2 不変条件 | 「dist には index.html と build-report.json だけができ…」、出力先の守り 5 件、「外の GIT_DIR・GIT_INDEX_FILE・GIT_WORK_TREE があっても、外のリポジトリに効かない」、strings_ja の凍結、isFightPath 2 件 |\n| U3 決定性 | 2 回ビルドの SHA の一致、CRLF のコピー、CRLF への変換を 2 回、日本語と空白のパス、アイコンを注入しても同じ dist、PNG を 2 回作っても同じバイト列 |\n| U4 異常系 | RangeError・BuildError・UsageError（code usage）・ServeRootError・BootError（missing-root）、collectChangedPaths の ok:false 3 件、リンク経由の入口 4 本（終了コード 2）、gate の ② の不合格 3 件 |\n| U5 移行 | なし（セーブの形を扱わない。「version: SAVE_SCHEMA は Phase1 の 1」だけ） |\n| U6 式の手計算 | sha256Base64 の既知の値（openssl で出したもの）、crc32 の 0xCBF43926、makeCsp・expectedCsp と guidelines §4.2 のリテラル、budget の 800,000/1,000,000/300,000、CSP のハッシュを node:crypto で独立に計算 |\n| U7 検証と無害化 | build.check.test.js の LINT-01〜04・15 の違反の入力（禁止 API 20 行とスキーム 5 つ、URL、data: の入れ子・復号できない %、LINT-02 の 11 件・LINT-03 の 12 件）、serve のパスの正規化と assertServableRoot、inspectPng、E2E の壊し試験 5 種と確かめ 6 件 |\n| U8 往復 | IDAT を復号した画素が renderIconRgb と同じ、parseLcov の CRLF、toProjectPath の \"\\\"→\"/\" と file://、data: の 2 重の入れ子 |\n\n## ④ 受け入れ基準ごとの証拠（確認役が取り直した。どれも合格）\n\n- **AC-T1a-01**\n  - clone した crlf2・lf2 の両方で、npm ci が exit 0（added 9 packages）。\n  - dependencies は無い。devDependencies は 4 つとも exact（^・~ なし）で、lock の根も同じ。\n- **AC-T1a-02**\n  - crlf2・lf2 の 2 つの clone で、npm run build をそれぞれ 2 回回した。4 回とも SHA は 89ce876f…6a50、buildTime は git。\n  - 作業ツリーの dist も同じ SHA。\n  - dist には 2 ファイルだけ。\n  - git ls-files --eol（crlf2）: 改行が CRLF になるのは .editorconfig・.gitattributes・.gitignore の 3 つだけで、ほかの 36 件は LF。\n- **AC-T1a-03**\n  - dist のバイト列から独立に確かめた。\n  - head の順は charset → CSP。CSP は、どの script・style・link よりも前にある。\n  - CSP は guidelines §4.2 の原文と完全に一致した。\n  - script は 1 本。本文の UTF-8 の SHA-256 は GwmkCJnw…wJTE= で、CSP と一致する。\n  - viewport（viewport-fit=cover）、apple-mobile-web-app-* の 3 つ、theme-color #0D1016 がある。\n  - アイコンは SVG と PNG の 180・192・512。マニフェストの display は standalone。\n- **AC-T1a-05**\n  - build-report.json に、版（node・esbuild・zlib）、dist の sha256・大きさ、予算の判定、modules 6 件、importGraph がある。\n  - CLI のテスト: 800,001 バイトは警告で 0、1,000,001 バイトと gzip 超えは不合格で 1。\n  - 変異 BD1・BD2 は killed。\n- **AC-T1a-06**\n  - npm test は 230/230、6.6 秒。test/unit と test/tools の 2 つの glob を回す。\n  - 「import しないと 0% で不合格」「\\ 区切り」「関数の下限」のテストがある。\n  - test/tools/fixtures は無い。\n- **AC-T1a-07**\n  - 試合のファイルを足した clone: ② の備考は「試合のファイルが変わった: src/core/fight/x.js」「試合のテスト 1 本を full で合格」。\n  - .git の無いコピー（SOURCE_DATE_EPOCH 付き）: 「full に倒した: git が使えないか…」で緑。\n  - SOURCE_DATE_EPOCH が無いと ① が赤になる（申告 2、AC-10・SPEC-05）。\n  - 3 つのケースのテストがある。合計 52.9 秒。\n- **AC-T1a-08**\n  - ビューポートは 390×664・412×915・1366×768・1366×768。\n  - smoke の 3 件が 4 プロジェクトで ok。\n  - app:ready を 200ms 遅らせても 12 passed。\n- **AC-T1a-09**\n  - 壊し試験 5 種の test.fail が、4 プロジェクトで期待どおりに落ちた。\n  - route を外すと、4 プロジェクトとも「届く宛先…」が resolved で落ちた。\n  - resource の網を外すと、Chromium で落ちた。\n  - プロジェクトは 03 §11.4 の 13 個。\n- **AC-T1a-10**\n  - GET / と /index.html は 200。HEAD は同じヘッダーで 200、本文なし。どれも no-store。\n  - POST・PUT・DELETE・PATCH・OPTIONS・TRACE・CONNECT は 405。\n  - dist の外を指すパス・/docs/・/.git/ は 400 か 404。\n  - 起動の案内に LAN の IPv4 が出る。\n- **AC-T1a-11**\n  - build:dev には __reload・EventSource・connect-src 'self' がある。\n  - その dist に本番の検査を当てると、LINT-15 が 3 件で exit 1。\n  - 本番のビルドには 3 つとも無い。\n- **AC-T1a-12**\n  - .gitignore は追記だけ（6 0）。.gitattributes は仕様の 8 行。\n  - clone で check を回した後も git status は空。dist・coverage・test-results・node_modules は無視される。\n- **AC-T1a-13**\n  - CHECK_SKIP=e2e と --skip=e2e のどちらでも、表に「省略」と出る。\n  - E2E_PORT のポートを別のサーバーが使っていると exit 1（already used）。reuseExistingServer は false。\n\n## ⑤ 変えたファイルの一覧（git status -uall。担当のパスの中）\n\n- package.json、package-lock.json、tsconfig.core.json・web・node、.editorconfig、.gitignore（追記）、.gitattributes、playwright.config.mjs\n- src/: index.html、main.js、app/boot.js、styles/main.css・base.css、config/version.js、data/strings_ja.js\n- test/e2e/: fixtures.mjs、fixtures.spec.mjs、smoke.spec.mjs\n- test/tools/: budget・build.check・build.cli・build・coverage・gate.stages・gate・icon・mainEntry・serve の .test.js と helpers.js\n- test/unit/: app.boot・config.version・data.strings の .test.js\n- tools/: budget・build・coverage・gate・icon・serve の .mjs\n\n担当の外で変わっていた物（消さずに書くだけ）:\n- probe_tmp_ws.mjs（未追跡）\n- docs/06_test_strategy.md・docs/dev_log.md・docs/qa/tools/repro_choice.mjs・docs/test_reports/qa_repro_2026-12-05.md（ほかのエージェントの作業）\n\n## 指摘の確認（37 件）\n\n- 直ったと確かめた: 34 件。\n  - high: DET-01\n  - medium 17 件: AC-01〜04、BREAK-01〜09・11、SPEC-01・02、DET-02\n  - low 16 件: AC-05・07・08・09・11、BREAK-12、SEC-02・04・06、DET-03・05、SPEC-03・04・06・07・10\n- 直していない low（notFixed）: AC-12・SPEC-11（probe_tmp_ws.mjs）、SPEC-08（ファイルの大きさ）。\n- 変異の再確認（S\\cv1\\mut_1.log・mut_2.log）: 81 件を当てた。killed 79、survived 2。\n  - survived の 2 件は、速さだけの変異（SPEC-06）と、WebKit の resource（設計どおり tolerate）。\n  - killed は、どれも名前の付いたテストの失敗か LINT の誤りで落ちた（構文の誤りではない）。\n\n## 申告（開発者の最初の deviations・questions。原文のまま）\n\n### deviations\n1. 誤って作ったファイル: C:\\dev\\g_boxing\\probe_tmp_ws.mjs（WebKit・Chromium の挙動を調べたときのプローブ。許可されたパスの外のリポジトリの根に cp してしまった）。消さない決まりなので残してある。どこからも参照していない（tsconfig の include の外）が、git status に未追跡で出る。消してほしい。\n2. buildTime は SOURCE_DATE_EPOCH、無ければ git log -1 の時刻。どちらも無いときは今の時刻にせず BuildError で止める。そのため git の無いコピーでは SOURCE_DATE_EPOCH を付けないと npm run build（と check の ①・④）が通らず、AC-T1a-07 の「git が使えないときは full に倒す」の道は、緑の check では SOURCE_DATE_EPOCH を付けたときにしか通らない（full に倒す判定そのものはテストで確かめた）。\n3. buildTime はまだページに埋めていない（__BUILD_TIME__ の define は渡しているが src で参照しない。T1c で __game.version.build に使う想定）。今は dist の SHA が buildTime に左右されないので、epoch を変えても SHA が一致するのは buildTime の決定性の証拠ではない。\n4. 共通フィクスチャの 03 §11.4 との違い:\n① 止める要求は route.abort('failed') で中止する（'blockedbyclient' だと WebKit で <img> の error が来ず、待つ側が止まった）。\n② WebSocket は context.routeWebSocket(/.*/) で全部横取りして記録し、つながずに閉じる。page.on('websocket') も残した。Chromium は名前を引けない宛先で websocket のイベントを出さず、routeWebSocket を外すと本当に DNS を引いていた。\n③ CSP 違反は addInitScript の securitypolicyviolation で拾う（__game.errors() は T1c）。\n④ webServer のコマンドに --host 127.0.0.1 を足し、ポートを E2E_PORT にした（既定 4173）。\n⑤ appUrl は '/'（?debug=1 なし。__game は T1c）。\n5. --dev のビルドを dev:true で検査するとき（テストと build --dev の確認）は、LINT-01 の禁止 API から EventSource だけを外す。本番の検査は LINT-01 と LINT-15 の両方で EventSource を拒む（実地で確かめた）。\n6. ② は試合のファイルが変わったとき、ユニットの全部を quick（カバレッジつき）で回してから、test/unit/fight.*.test.js をもう一度 TEST_TIER=full（カバレッジなし）で回す。今は fight のテストが無いので「まだ無い」と表に出す。\n7. tools/build.mjs は 938 行で、LINT-11 の 600 行の警告を超える。分けるには許可の外の新しいファイル（例 tools/build/check_dist.mjs）が要るので、分けていない。\n8. package.json の scripts の dev（tools/dev.mjs、T1c-2）・devcert（tools/devcert.mjs、T1c）・sim（tools/sim.mjs、T2d）の先のファイルはまだ無い（今動かすとモジュールが無いと出る）。serve.mjs の --no-reload は受け付けるだけで何もしない（/__reload の SSE は T1c-2 の dev.mjs）。\n9. strings_ja.js のレコードの形は §6.5 T-12 の {id,text,tags,vars} だと推定した（tone は持たない）。ENGINE_VERSION は '0.1.0'、APP_VERSION は package.json の 0.1.0 とそろえ、build で食い違いを止める。\n10. スモークは AC の項目に加えて、タイトルの版の行と document.title（app.shortName）も確かめる。\n11. 共通フィクスチャの壊し試験は、AC の 2 つ（外部への要求・CSP 違反）に加えて WebSocket・pageerror・console.error でも行った。\n12. アイコンの PNG（180・192・512）は T1a-1 に入れた（icon.mjs は約 0.8 秒。T1a-2 には回していない）。\n13. tsconfig.node.json の対象から外すもの（tools/model_check/**・tools/workflows/**・tools/pmo/**・tools/handover/**・test/tools/fixtures/check/**）は、今は exclude にだけ書いた。check.mjs の定数にするのは T1a-2。\n14. 道具（tools/）のテストは test/tools/ に書いたが、カバレッジの判定の対象は spec どおり src/ だけ（tools/ の数は判定しない）。\n\n### questions\n1. git も SOURCE_DATE_EPOCH も無いときに buildTime で BuildError にしてよいか。代わりに、警告を出して決まった値（例 1970-01-01T00:00:00Z）を使う案もある。こうすると、zip で展開したコピーでも check が回り、AC-T1a-07 の full に倒す道を緑の check でも通れる。\n2. tools/build.mjs（938 行）を分けたい。T1a-2 で tools/build/ の下（例 check_dist.mjs）に新しいファイルを作ってよいか。LINT-11 の扱いも合わせて決めたい。\n3. playwright.config.mjs は Playwright の決まりで default export を使う。LINT-11（または T1a-2 の静的検査の規則）で例外にしてよいか。\n4. 共通フィクスチャに context.routeWebSocket（WebSocket を全部横取りして記録し、つながずに閉じる）を足し、route.abort を 'failed' にした。03 §11.4 の書き方（②: page.on('websocket')）に反映してよいか。\n5. T1c で src から __BUILD_TIME__・__APP_VERSION__（esbuild の define）を参照するとき、型の宣言（d.ts か JSDoc の @type）をどこに置くか決めたい。tsconfig.core・web は types: [] なので、今のままだと tsc が通らない。\n6. 誤って作った C:\\dev\\g_boxing\\probe_tmp_ws.mjs を消してほしい（私はシェルで消せない）。\n\n## 直しのときに足した申告\n\n- SPEC-01: --out・--no-build は残した。--check-dist の CLI のテストが使う。仕様に無い引数なので、仕様に足すかはテックリードが判断する。\n- SEC-06 の残り: 次の 3 つはしていない。\n  - createStaticServer で root を確かめる（確かめるのは main だけ）。\n  - Host のヘッダーの検査（T1c-2 で https と一緒に決める）。\n  - dist/・out/ の下だけに限ること。\n- SPEC-03: PNG は角丸なしで、全面を --bg-0 で塗った不透明の画像（iOS は透明な部分を黒で埋めるため）。角丸は SVG だけ。\n- SPEC-07 の残り:\n  - 結果の ok と、build-report の dev は名前を残した。\n  - 行の長さを機械で見る網は T1a-2 まで無い。\n  - package.json の 15 行目（lint の script）は 134 字（確認役が見つけた。JSON の文字列なので折れない）。\n- DET-01:\n  - entryState は 4 本のファイルに同じ形で置いた（まとめる先のファイルは、作ってよいパスの外）。\n  - 名前が同じで実体が違うときは、終了コード 1 で終える。\n- SPEC-10: BootError は、app/errors.js ができるまで boot.js に置く。\n- AC-03: file のプロジェクトにも baseURL を渡した。\n- AC-04: WebKit だけ、resource の網を tolerate にした。\n- AC-08: 飛ばせる段は sim・e2e だけ。STAGE_NAMES は消した。\n- 新しいファイル: test/tools/helpers.js・build.check.test.js・build.cli.test.js・gate.stages.test.js・mainEntry.test.js、test/unit/app.boot.test.js。\n- SPEC-08（直していない）: build.mjs 1080 行、gate.mjs 557、serve.mjs 357、coverage.mjs 422。\n- 開発者が scratch に残したもの: 本体の node_modules を指すジャンクションが 3 つ（S\\mut_fix_1\\node_modules・S\\crlf_fix_1\\lf\\node_modules・S\\crlf_fix_1\\crlf\\node_modules）。消すときは unlink だけにする。\n\n## 仕様の穴としてテックリードに回した指摘（一覧だけ。どれも low）\n\n| ID | 題 |\n|---|---|\n| AC-06 | escapeInlineScript の `<!--` → `<\\!--` が、u フラグの正規表現を壊し、String.raw の値を変える。lint は緑のまま |\n| AC-10 | git の無いコピーでは、SOURCE_DATE_EPOCH が無いと check が赤。full に倒す道は赤い check の中でしか出ない |\n| BREAK-10 | 03 §10.2 の \"<!--\" の置換は、u・v フラグの正規表現の中で構文の誤りになる |\n| SEC-01 | WebRTC（webkitRTCPeerConnection・'turns:'・'stuns:'）がどの層でも止まらない |\n| SEC-03 | 遷移で外へ出る書き方（location への代入・meta refresh・open(・バックスラッシュの URL）を LINT-01 が見逃す |\n| SEC-05 | 正規表現の中の NUL や、u フラグの正規表現の <!-- の置換で、アプリが起動しない入力を --check-dist が見ない |\n| SEC-07 | build:dev が本番と同じ dist/ に書く。配置の前の検査の決まりが無い |\n| DET-04 | .git の無いコピーを別のリポジトリの中に置くと、buildTime が外側のコミットの時刻になる |\n| DET-06 | buildTime を dist に埋めていないので、buildTime の決定性を dist で確かめられない |\n| SPEC-05 | 「git が使えないときは full に倒す」道が、check の全体では緑にならない |\n| SPEC-09 | playwright.config.mjs の default export が、仕様の例外として書かれていない |\n\n## 未確認のこと\n\n- BREAK-12 のスモークの半分は、コードを読んで確かめただけ。\n- DET-01 は、ジャンクションでだけ確かめた（シンボリックリンク・subst・ネットワークドライブは試していない）。\n- DET-02 は、日本語のパスでは check -- --skip=e2e だけ回した（E2E は回していない）。\n- SPEC-06 は 10 秒の線に近い。静かなときは 7.9〜8.9 秒、並行したときは 14 秒。§7.3 が道具のテストに当たるかは、テックリードの判断待ち。\n- 担当の外（tools/workflows・pmo・handover・docs/qa/tools）から、直しで変わった入口を呼ぶ所は無かった（grep）。impl_task.js が使うのは --skip=e2e だけ。\n\n## 確認役が scratch に残した物（消していない）\n\n- ジャンクション S\\cv2\\link1 → S\\cv2\\repo。消すときは unlink だけにする。\n- コピー: S\\cv1\\repo、S\\cv2\\repo、S\\cv2\\日本語 と 空白\\repo。\n- 外側のリポジトリ: S\\cv2\\outer_a〜c。\n- 使い捨てのリポジトリと clone: S\\cv3\\origin・crlf・lf・crlf2・lf2・nogit・fight。\n- 一時フォルダ: S\\cv2\\一時 フォルダ。\n- 使ったポートに、待ち受けは残っていない。"
}
```

## 最後のテキスト

Now npm ci and build in both clones (git buildTime, twice each) and compare SHA-256.

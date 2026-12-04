# verify:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a6bfb29887f248760
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T17:56:26.893Z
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
      "reason": "再現できた。作業フォルダは C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\BREAK_verify（以下 V）。コピーは .git を含み、HEAD 3310058、npm ci 済み。ベースラインの check -- --skip=e2e は exit 0（V\\baseline_check.log）。\n- npm test: GA5〜GA11 を全部重ねても 130 件合格（V\\mut_scA_1796406416861.log の T-01）。\n- npm run check -- --skip=e2e の結果（V\\scC_run.txt、V\\mut_scC_1796406531187.log）:\n  - (a) テストを 1 本落とす → exit 1、② 不合格。\n  - (b) (a)＋GA9 → exit 0。ℹ fail 1 のまま ② 合格・合計 合格。\n  - (c) (a)＋GA8 → exit 0。表は ② 不合格・合計 不合格。\n  - (d) src/core/unimported.js を足す → exit 1。② の備考は「下限に届かない」。\n  - (d)＋GA5 → exit 0。同じ備考のまま ② 合格。\n  - (e) fight/x.js と fight.tier.test.js を足す → exit 1。備考は「試合のテスト（full）が失敗」。\n  - (e)＋GA6 → exit 0。備考は「1 本を full で合格」。\n  - (e)＋GA7 → exit 0。備考は「試合のファイルの変更なし」。\n- 重大度: stageUnit・runCheck は export されておらず、テストが無い。ゲートの合否と終了コードを壊しても何も落ちない。ほかに拾う網も無い。目安（impl_task.js 248 行: テストの穴は medium）と guidelines §7.5 の壊し試験に当たるので medium。AC-T1a-07 がテストを名指しするのは判定と収集の関数だけだが、配線は開発者が注入できる形にして確かめられる。仕様の穴ではない。"
    },
    {
      "id": "BREAK-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。2 つの半分で穴の大きさが違う。\n(a) NB3（'utf8'→'latin1'）:\n- npm test は 130 合格。--check-dist は exit 0（LINT-02 合格）。\n- dist の本文の非 ASCII は 39 文字。UTF-8 の SHA-256 は QRuqF56…5Pc= なのに、CSP は 7TVe6Bq…NI= で一致しない（V\\mut_scD_1796406655036.log の D-dist-NB3、V\\cspcheck.mjs）。lint もユニットも素通りする。\n- ブラウザでは、ライブラリのスクリプトで file:// を開くと Chromium・WebKit とも CSP 違反でスクリプトが止まった（h1 なし・app:ready=0。V\\browser_probe.log）。E2E のスモークは回していないが、check の ④ が拾う見込みは高い。\n(b) BD3（置換の前の本文で計算）:\n- npm test は 130 合格。\n- src に '<!--' を入れると --check-dist が exit 1 で止める（D-dist-lt-BD3）。'<!--' が無いと exit 0（D-dist-BD3-only）。穴はユニットの層だけ。\n- 置換の後のハッシュを見るユニットテストは無い（esbuild が '</script' を自分で直すので、置換で本文が変わるのは '<!--' のときだけ）。\nまとめ: T1_spec §1.6 が「CSP のハッシュの計算と置換」をユニットの観点に挙げているのに、壊し試験で落ちない。直しは非 ASCII の既知の値を足すだけで安い。medium のまま。"
    },
    {
      "id": "BREAK-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。\n- npm test: IC1〜IC4 を全部重ねても 130 合格（T-03）。icon.test.js と build.test.js も合格し、変異のままの --check-dist は exit 0（LINT-03 合格。D-png-IC1-test）。\n- V\\pngdump.mjs で、チャンクの CRC を zlib.crc32 と照合した（V\\mut_scD_1796406655036.log）。\n  - 元のコード: 180・192・512 とも全チャンクが OK。IHDR[8..12]=[8,2,0,0,0]、inflate の長さ＝(3w+1)h。\n  - IC1: IHDR と IDAT が NG。\n  - IC2〜4: IHDR が [8,6,…]・[16,2,…]・[8,2,0,0,1] に変わる。\n- ブラウザ（V\\browser_probe.log）: IC1 の PNG は Chromium・WebKit とも onerror で、復号を拒んだ。IC2〜4 は両方で onload が発火した（読み込みは通る。描画の中身は未確認）。\n- E2E はアイコンを読まないので、ほかに拾う網は無い。テストの穴なので medium。"
    },
    {
      "id": "BREAK-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。\n- npm test: BF02・03・04・06・07・09・10・11・13・16・17・18・19 の行を全部消しても 130 合格（T-04）。\n- 正しい dist の </body> の前に違反を 1 つ入れて checkDistHtml に通した（V\\probe.mjs、V\\mut_scB_1796406479293.log）。元のコードではどれも LINT-01 が 1 件出た。変異では次の 11 種が 0 件になった:\n  - XMLHttpRequest、WebSocket、importScripts、import(、navigator.serviceWorker、window.open、location.replace\n  - <link rel=preconnect>、RTCPeerConnection、RTCDataChannel、navigator.mediaDevices\n- 指摘のとおり、<a href=\"https\"> は URL の規則が、EventSource は LINT-15 が拾った。\n- 未確認: 'stun:'・'turn:'・'mailto:'・'sms:' を正規表現の選択肢から 1 つずつ消す変異は、レビュアーも私も試していない。行を残したままなら、'mailto:' と 'stun:' は拾われる。\n- CSP の connect-src 'none' が実行時の網になるが、DATA-12 で足した規則の検査そのものにテストが無い。medium。"
    },
    {
      "id": "BREAK-05",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。\n- npm test: BL1〜BL8 を全部重ねても 130 合格（T-05）。\n- 次の 8 つの違反を checkDistHtml に通した（V\\mut_scB_1796406479293.log の P-base・P-05-BL1..8）。元のコードではどれも LINT-03 が 1 件、変異では 0 件:\n  - mobile-web-app-capable が無い\n  - apple-mobile-web-app-capable が無い\n  - apple-mobile-web-app-title が無い\n  - apple-mobile-web-app-status-bar-style が無い\n  - マニフェストの name が空\n  - マニフェストの short_name が無い\n  - マニフェストの display が browser\n  - viewport に width=device-width が無い\n- どれも AC-T1a-03 が名指しする項目で、E2E は見ていない。medium。"
    },
    {
      "id": "BREAK-06",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。\n- npm test: BD5＋BD7 を重ねても、BD6 だけでも 130 合格（T-06a・T-06b）。\n- 元のコードでは、次の 4 つの入力がどれも LINT-01 で 1 件になる: http://evil.example/x、\"ws://…\"、\"wss://…\"、\"http://www.w3.org/2000/svg.evil.example/x\"。\n- 変異を当てると素通り（0 件）になる（V\\mut_scB_1796406479293.log の P-06-*）:\n  - BD5: http と svg.evil\n  - BD6: ws と wss\n  - BD7: svg.evil\n- guidelines §4.1 N2 の外部 URL の網そのもののテストの穴なので medium。"
    },
    {
      "id": "BREAK-07",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。V\\pad.mjs で out_base を水増しし、生 800,001、生 1,000,001、生 657,733（gzip 358,336）の 3 つの dist を作った。\n- 元のコードの --check-dist --no-build: 警告・exit 0、不合格・exit 1、gzip 不合格・exit 1（V\\mut_scE_1796406738596.log）。\n- BD2: 警告の dist が exit 1 になる。\n- BD1（sizeBudgetFor(3)）: 3 つとも LINT-15 合格・exit 0。\n- どちらの変異でも build.test.js と budget.test.js は exit 0。\n- AC-T1a-05 は「--check-dist が落ち、警告の値で警告を出す（テストで確かめる）」と書いている。それなのに CLI の終了コードと PHASE の配線を見るテストが無い。BD1 では予算超えが黙って通る。medium。"
    },
    {
      "id": "BREAK-08",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。\n- npm test: BD8＋BD11＋BD13 を重ねても 130 合格（T-08）。\n- 元のコードでは、次の 3 つがどれも 1 件になる: %ZZ の入力（LINT-01「復号できない」）、2 重の入れ子（LINT-01「外部 URL」）、data:video（LINT-04）。\n- 変異は 1 つずつ当てた（V\\mut_scB_1796406479293.log の P-08-*）。BD11 では %ZZ が、BD13 では入れ子が、BD8 では video が 0 件になる。ほかの 2 つは捕まったまま。\n- 外部 URL の隠し場所の網のテストの穴なので medium。"
    },
    {
      "id": "BREAK-09",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた（V\\covprobe.mjs、V\\mut_scD_1796406655036.log）。\n- 元のコードの evaluateCoverage（src/core/util.js 1 つ、分岐の下限 80%）:\n  - 分岐 20/40 と 31/40 → 不合格（理由「分岐 50.0% < 80%」「77.5% < 80%」）\n  - 32/40 → 合格\n- CV4: 3 つとも合格になる。\n- CV12: listSourceFiles が src/ui/x.calc.js を落とす。\n- 両方を重ねても coverage.test.js は合格、npm test は 130 合格（T-09）。\n- 今は src/core/ にファイルが無いので、効いてくるのは T1b から。それでも guidelines §7.1 の判定の道具のテストの穴なので medium。"
    },
    {
      "id": "BREAK-10",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。\n- src/main.js に `document.documentElement.dataset.probe = String(/<!--x/u.test(location.hash));` を足すと、--check-dist は exit 0（LINT-01〜04 合格）。\n- dist の本文は new Function で「Invalid regular expression: /<\\!--x/u: Invalid escape」になる（D-dist-u。V\\cspcheck.mjs）。\n- ブラウザ（file://）では Chromium・WebKit とも pageerror で、h1 なし・app:ready=0（V\\browser_probe.log）。スモーク自体は回していないが、E2E が拾う見込み。\n- 原因は仕様にある。03 §10.2 の手順 3（docs/03_tech_design.md 1934 行）が \"<!--\" を \"<\\!--\" にすると指定している。開発者は仕様どおりに作っているので、テックリードに回す。\n- 指摘の suggestion は文字化けしている。レビュアーの案の実物は \\u003C!-- と \\u003C/script への置き換え（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\BREAK\\exp1\\run3.mjs）。String.raw やタグ付きテンプレートの raw では値が変わるので、その扱いもあわせて決める必要がある。\n- u・v フラグの正規表現に '<!--' を書く可能性は低く、E2E が網になるので low。"
    },
    {
      "id": "BREAK-11",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。\n- npm test: BD10＋BD14＋NB5 を重ねても 130 合格（T-11）。\n- 元のコードでは、次の 3 つがどれも LINT-02 で 1 件になる。\n  - CSP のメタが 2 つ\n  - 先頭が charset でない meta\n  - <head> の前に <link>\n- 変異は 1 つずつ当て、対応する入力だけが 0 件になった（V\\mut_scB_1796406479293.log の P-11-*）。\n- 重大度は low から medium に上げた。\n  - charset が最初であることと、CSP が「どの script・style・link よりも前」であることは、AC-T1a-03 が名指しする条件。\n  - 既存の「charset が最初でない」のテストは、先頭を <style> にするので別の理由で落ちている。\n  - BREAK-05・06 と同じ種類の穴（AC の条件の検査を消しても落ちない）で、区別する理由が無い。目安でもテストの穴は medium。\n  - CSP のメタが 2 つになっても、ブラウザは制限を重ねるだけなので実害は小さい。"
    },
    {
      "id": "BREAK-12",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "半分だけ成り立つ。\n- --dev の半分は再現できた。build.test.js 250 行は、期待値を実装と同じ inlineScripts・sha256Base64・makeCsp で作っている。NB3（latin1）でもこのテストを含む npm test は 130 合格（T-02a）。ただし BREAK-02 (a) と同じ穴で、非 ASCII の既知の値を足す 1 つの直しで両方ふさがる。\n- スモークの半分は弱い。\n  - 期待値の 'バージョン 0.1.0' を literal にしても、APP_VERSION と ENGINE_VERSION がどちらも '0.1.0' の間は取り違えを見分けられない。\n  - 差し込みの食い違いは test/unit/data.strings.test.js の「{名前} と vars がちょうど一致する」が見ている。\n  - E2E はコードを読んだだけで、回していない。\n- 書き方の改善として low。\n- 作業フォルダの残り物（すべて V の下で、C:\\dev\\g_boxing には書いていない）:\n  - 最初のコピー（V\\repo）には、元のツリーの node_modules・dist・coverage・test-results が紛れ込んだ（node_modules は npm ci で入れ直した）。\n  - V\\repo2 に空の src/core/fight が残った。\n  - V の下に trash_*・covtmp_*・out_*・png_*.json が残った。\n  - 2 つのコピーとも、sha256sum で BREAK\\pristine.sha と一致する状態に戻したことを確かめた。"
    }
  ]
}
```

## 最後のテキスト

Now batch D (artifacts and CLI checks) on repo.

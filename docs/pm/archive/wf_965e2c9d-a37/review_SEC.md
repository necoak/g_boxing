# review:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a4491ad3f8e9c0e16
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T17:22:30.383Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）
- 同じラベルの試み: 2 回（このファイル名に __attempt が無ければ、最終回答の時刻が最も新しいもの）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SEC-01",
      "severity": "medium",
      "title": "WebRTC はどの層でも止まらない: dist の LINT-01 は接頭辞つきの webkitRTCPeerConnection と 'turns:'・'stuns:' を見逃し、CSP と E2E の網には WebRTC がそもそも映らない",
      "where": "tools/build.mjs:494・497（DIST_FORBIDDEN_APIS の /\\bRTCPeerConnection\\b/ と /[\"'`](?:stun|turn|mailto|sms|tel):/i）、test/e2e/fixtures.mjs（route・request の網）、guidelines §4.1 N1〜N3、T1_spec §1.4 LINT-01（DATA-12）",
      "evidence": "src/main.js の末尾に次を足してビルドした（probe2\\add_webrtc.js）: new webkitRTCPeerConnection({iceServers:[{urls:'turns:127.0.0.1:5230?transport=tcp',…}]}) と createDataChannel・createOffer。\n- dist の検査は LINT-01・02・03・04・15 がすべて「合格」（mut2\\m7_webrtc）。dist の中には webkitRTCPeerConnection と turns:127.0.0.1:5230 がそのまま残る。\n- \\bRTCPeerConnection\\b は「webkit」と「RTC」の間に語の区切りが無いので当たらない。'turns:' は stun|turn の直後が「:」でないので当たらない。\n- webrtc_probe.mjs（Playwright の Chromium、file://、本番の CSP の connect-src 'none' のまま）の結果:\n  - ページの CSP 違反 []、console []\n  - route で見えた要求は file:// の文書だけ。page.on('request') も同じ\n  - 127.0.0.1:5230 への TCP 接続が 2 回。最初のバイトは 0x16（TLS の ClientHello）\n- csp_probe の結果: typeof webkitRTCPeerConnection は Chromium で 'function'、Playwright の WebKit では 'undefined'。\n- 本番の CSP・共通フィクスチャの route・resource の検査のどれも捕まえず、外への接続ができた（外部通信ゼロ〔REQ-009〕の網の穴）。\n- 今の dist には WebRTC は無い（実害は今は無い）。\n- docs/qa/dor_backlog.md の DATA-12 にも guidelines §4.1 にも、CSP が WebRTC を止めないことは書かれていない。",
      "repro": "S=C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\SEC とする。\n1) cd %S%\\probe2 && node mutate.mjs %S%\\repo2 %S%\\mut2 <新しい名前、例 m7b_webrtc> add_webrtc.js -\n   - mutate.mjs は同じ名前のフォルダがあると止まる。\n   - LINT が全部「合格」と出る。\n2) ポート 5230 を空けてから node webrtc_probe.mjs %S%\\repo2 %S%\\mut2\\<1 の名前>\\index.out.html\n   →「127.0.0.1:5230 への TCP 接続」に時刻と 0x16 が出て、route と CSP は空。",
      "suggestion": "実装:\n- LINT-01 の名前の検査で、先頭の \\b を外すか接頭辞を許す。例 /(?:\\b|webkit|moz)RTC(?:PeerConnection|DataChannel)\\b/。\n- 図式は /[\"'`](?:stuns?|turns?|mailto|sms|tel):/i にする。\n- 共通フィクスチャの addInitScript で、RTCPeerConnection・webkitRTCPeerConnection・RTCDataChannel を、呼ばれたら記録して投げる関数に差し替える。こうすると E2E の網が WebRTC にも掛かる。\n\n仕様の直し:\n- guidelines §4.1 N2 と T1_spec §1.4 LINT-01（DATA-12）に 'stuns:'・'turns:' と接頭辞つきの名前を足す。\n- 「CSP（connect-src）は WebRTC を止めない。WebRTC は静的検査と E2E の差し替えだけで守る」と明記する。\n- T1a-2 のソースの LINT-01 も同じ一覧にする。"
    },
    {
      "id": "SEC-02",
      "severity": "medium",
      "title": "LINT-02 は CSP のメタがパース後に本当に <head> の子になるかを見ない。<head> の前の要素や head の中の 1 文字で CSP が無効になっても、lint は合格する",
      "where": "tools/build.mjs:602-643（checkCsp。生の文字列の正規表現 <head…>…</head> の中のタグだけを数え、文字や head の前の要素を見ない）、AC-T1a-03、guidelines §4.1 N1",
      "evidence": "src/index.html を次の 2 通りに変えてビルドした。どちらも dist の検査は LINT-01〜04・15 がすべて「合格」:\n- (a) <html> と <head> の間に <div id=\"early-notice\" hidden></div> を置く（mut2\\m3_div_before_head）\n- (b) <head> の直後に U+200B と x の 1 行を置く（mut2\\m6_text_in_head）\n\ncsp_probe.mjs（file://）の結果:\n- (a)・(b) とも、Chromium と WebKit の両方で次のとおり:\n  - metaParent が \"body\"\n  - inlineHandlerRan が true（onclick 属性が動いた＝CSP が効いていない）\n- 元の dist は metaParent \"head\"、inlineHandlerRan false。\n- Chromium だけ console に「The Content Security Policy … (meta の位置)」の error が出る。WebKit は何も出さない。\n\nE2E は回していない。Chromium のプロジェクトはこの console の error で落ちると見込むが、WebKit のプロジェクトは何も出ないので通ると見込む（csp_probe からの推定）。",
      "repro": "S は SEC-01 と同じ。\n1) cd %S%\\probe2 && node mutate.mjs %S%\\repo2 %S%\\mut2 <新しい名前> - index_div_before_head.html\n   → LINT は全部「合格」。\n2) node csp_probe.mjs %S%\\repo2 %S%\\mut2\\<1 の名前>\\index.out.html\n   → chromium・webkit とも {\"metaParent\":\"body\",\"inlineHandlerRan\":true}。\n(b) は index_text_in_head.html で同じ手順。",
      "suggestion": "実装:\n- --check-dist で次を検査する:\n  - 文書の先頭から <head> までに、空白・<!doctype>・<html>・コメント以外が無い\n  - <head> から CSP のメタまでに、空白と <meta charset> 以外（文字を含む）が無い\n- 上の (a)・(b) を違反の入力にしたユニットテストを足す。\n- スモーク（または共通フィクスチャの終わり）で document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]').parentElement === document.head を確かめる。WebKit でも捕まえるため。\n\n仕様の直し: AC-T1a-03・LINT-02 の文を「パースした後に head の子として 2 番目」にする。"
    },
    {
      "id": "SEC-03",
      "severity": "medium",
      "title": "遷移で外へ出る書き方を LINT-01（dist）が見逃す（location への直接の代入、meta refresh、self.open・open(、バックスラッシュの URL）。遷移は CSP では止まらない",
      "where": "tools/build.mjs:477-498・579-586（DIST_FORBIDDEN_APIS と URL の正規表現）、guidelines §4.1 N2 の一覧",
      "evidence": "inject2.mjs（本物の dist の </body> の前に 1 つずつ差し込む）で LINT-01 が「素通り」したもの:\n- location=\"x\"\n- self.open(u)\n- ;open(u)\n- <meta http-equiv=\"refresh\" content=\"0;url=https:\\\\evil.example/\">\n- <a href=\"\\\\evil.example/x\">・<a href=\"/\\evil.example/x\">\n- \"//intranet/x\"（ドットの無いホスト）\n（参考: <a href=\"https://…\">・//evil.example・<a href=\"https:\\\\…\"> は拾った）\n\nブラウザでの確かめ（Playwright の Chromium、本番の CSP のまま）:\n- (1) nav_probe.mjs: meta refresh の https:\\\\evil.example/c で、route に https://evil.example/c が来た（外へ遷移しようとした）。LINT-01 の誤りは 0 件、CSP のメッセージは無し。\n- (2) src に setTimeout(() => { location = 'https:\\\\evil.example/d'; }, 0) を足した（mut2\\m8_location）:\n  - dist の検査は全部「合格」。dist には location=\"https:\\\\evil.example/d\" が残る。\n  - load_probe.mjs で、route に https://evil.example/d が来た。CSP のメッセージは無し。\n\nURL の解析では、特別なスキームの「\\」は「/」と同じに読まれる。CSP の navigate-to は実装されていないので、遷移を止める静的な層は LINT-01 だけ。E2E の route は、その道を通ったときだけ捕まえる。\n\n<a href=\"\\\\host\"> は Windows の Chromium では file://evil.example/a（UNC）に解かれた（nav_probe2）。外の https への遷移かは環境で変わるので、根拠にはしない。",
      "repro": "S は SEC-01 と同じ。\n1) cd %S%\\probe2 && node inject2.mjs %S%\\repo2\n   → 各行の「素通り」を見る。\n2) node mutate.mjs %S%\\repo2 %S%\\mut2 <新しい名前> add_location.js -\n   → LINT が全部「合格」。\n3) node load_probe.mjs %S%\\repo2 %S%\\mut2\\<2 の名前>\\index.out.html\n   →「route で止めた要求: [\"https://evil.example/d\"]」。\n4) node nav_probe.mjs %S%\\repo2 %S%\\mut2\\<新しい名前>\n   → meta_refresh の行に https://evil.example/c。",
      "suggestion": "実装:\n- URL の検査の前に「\\」を「/」とみなす。例 /\\b(?:https?|wss?):[\\\\/]{1,2}/i と /[\\\\/]{2}[a-z0-9-]+/。\n- 次を足す: /\\blocation\\s*=(?!=)/・/\\b(?:document|top|parent|self|globalThis)\\.location\\b/・/(?:^|[^.\\w])open\\s*\\(/・/\\.open\\s*\\(/（window 以外も）・/http-equiv\\s*=\\s*[\"']?refresh/i。\n- 各規則に違反の入力のテストを足す。\n\n仕様の直し: guidelines §4.1 N2 の一覧（今は location.assign/replace・location.href = と window.open だけ）に、location への直接の代入・document.location・open(・meta refresh・バックスラッシュの URL を足す。T1a-2 のソースの LINT-01 も同じにする。"
    },
    {
      "id": "SEC-04",
      "severity": "low",
      "title": "lint の CSP の検査は期待値を makeCsp から作るので、makeCsp を壊しても npm run lint は緑（守っているのは npm test の 1 件だけ）",
      "where": "tools/build.mjs:632-640（checkCsp が makeCsp を呼んで期待値を作る）、guidelines §4.2「lint は dist の CSP が本番の文字列と完全に一致することを検査する」、AC-T1a-11",
      "evidence": "mut2\\csp_self で tools/build.mjs の makeCsp だけを変えた（connect-src 'none' → *、\"script-src-elem *\" を足す）。\n- SOURCE_DATE_EPOCH=1796000000 node tools/build.mjs --check-dist の結果:\n  - LINT-01〜04・15 がすべて「合格」、exit 0\n  - dist の CSP は「default-src 'none'; script-src-elem *; …; connect-src *; …」\n- 同じコピーで node --test --test-name-pattern=makeCsp test/tools/build.test.js を回すと「not ok 1 - makeCsp: 本番の文字列は guidelines §4.2 と完全に一致する」。\n- npm run check（② があるので）は落ちるが、lint 単体と --check-dist の網にはならない。",
      "repro": "S は SEC-01 と同じ。\ncd %S%\\mut2\\csp_self && set SOURCE_DATE_EPOCH=1796000000 && node tools/build.mjs --check-dist\n→ exit 0。tools/build.mjs の 111・116 行目が変えた所（diff %S%\\repo2\\tools\\build.mjs tools\\build.mjs）。\n\n作り直すときは:\n- 新しいフォルダに src・package.json・tools/budget.mjs・icon.mjs をコピーする。\n- node_modules の esbuild と @esbuild をコピーする。\n- build.mjs を sed で変える。",
      "suggestion": "checkCsp の期待値を、makeCsp と別の凍結した文字列にする。例: PRODUCTION_CSP_TEMPLATE = \"default-src 'none'; script-src {hashes}; …\" に {hashes} だけを差し込む。または、指令ごとの許可表と 1 つずつ照らす。こうすると makeCsp の誤りで lint も落ちる。"
    },
    {
      "id": "SEC-05",
      "severity": "low",
      "title": "インライン化した本文をブラウザが別に読む入力を --check-dist が見ない: 正規表現の中の生の NUL で CSP のハッシュが合わず、u フラグの正規表現の <!-- の置換で構文誤りになる。どちらも lint は合格で、アプリは起動しない",
      "where": "tools/build.mjs:89-91（escapeInlineScript の \"<!--\" → \"<\\!--\"）・788-791（checkDistHtml は CR だけを拒む）、03 §10.2 の 3",
      "evidence": "(a) src に /a<NUL>b/ を含む行を足した（probe2\\add_nul.js、mut2\\m5_nul）:\n- esbuild は文字列とテンプレートの NUL を \\0 にするが、正規表現の中の NUL は生のまま残す（本文の NUL は 1 個）。\n- dist の検査は全部「合格」。\n- csp_probe の結果: Chromium は「Executing inline script violates … script-src 'sha256-…'」、WebKit は「Refused to execute a script because its hash…」。どちらも appReady 0。HTML のパーサーが NUL を U+FFFD に替えるので、ハッシュが合わない。\n\n(b) const re = /<!--x/u を足した（mut2\\m4_regex_u）:\n- dist は /<\\!--x/u になる。u フラグでは \\! は構文誤り。\n- dist の検査は全部「合格」。csp_probe では Chromium・WebKit とも appReady 0。\n\nE2E は回していない。スモークでは app:ready を待つ所で落ちると見込む。",
      "repro": "S は SEC-01 と同じ。\ncd %S%\\probe2 && node mutate.mjs %S%\\repo2 %S%\\mut2 <新しい名前> add_nul.js -\n→ LINT が全部「合格」。続けて node csp_probe.mjs %S%\\repo2 %S%\\mut2\\<名前>\\index.out.html → appReady 0 と CSP の拒否。\nadd_regex_u.js も同じ手順。",
      "suggestion": "実装:\n- checkDistHtml で、スクリプトの本文に U+0000 があれば CR と同じく誤りにする。\n- 置換は \"<!--\" → \"\\x3C!--\"、\"</script\" → \"\\x3C/script\" にする。\\x3C は文字列・テンプレート・正規表現（u・v フラグを含む）のどれでも同じ意味になる。\n- 上の 2 つをユニットテストにする。\n\n仕様の直し: 03 §10.2 の 3 の「<\\!--」を直す。"
    },
    {
      "id": "SEC-06",
      "severity": "low",
      "title": "serve.mjs の --root に制限が無い: --root . でリポジトリの根のファイル（CLAUDE.md・package.json・package-lock.json など）を配信する（既定は 0.0.0.0 で LAN へ出る）。Host のヘッダーも見ない",
      "where": "tools/serve.mjs:191-211（parseServeArgs の --root）・112-143、guidelines §4.8「dist/ だけを配信…リポジトリのルートは配信しない」",
      "evidence": "repo2 で node tools/serve.mjs --port 5230 --host 127.0.0.1 --root . を起動した。\n- 200 になったもの: /package.json（933 バイト）、/CLAUDE.md（9978 バイト、本文は「# プロジェクト: グラフ式ボクシング…」）、/README.md、/probe_tmp_ws.mjs、/package-lock.json\n- 404 になったもの: /.gitignore と /docs/（先頭のドットとディレクトリは出さない）\n- dist を root にしたときに Host: evil.example を送ると 200（Host を見ない＝DNS の再結合で、配信しているものを他のサイトから読める）。\n\nbuild.mjs の --out には assertSafeOutDir（根・package.json・.git を拒む）があるが、serve には同じ守りが無い。",
      "repro": "S は SEC-01 と同じ。\n1) cd %S%\\repo2 && node tools/serve.mjs --port 5230 --host 127.0.0.1 --root .\n2) 別の端末で curl -s -o NUL -w \"%{http_code}\\n\" http://127.0.0.1:5230/CLAUDE.md → 200\n3) curl -s -H \"Host: evil.example\" -o NUL -w \"%{http_code}\\n\" http://127.0.0.1:5230/ → 200（root が dist のとき）",
      "suggestion": "実装:\n- serve の root にも assertSafeOutDir と同じ検査を入れる。リポジトリの根・その上・package.json か .git のあるフォルダは拒む。\n- できれば dist/ と out/ の下だけを許す。\n- 任意: Host が localhost・127.0.0.1・LAN の IPv4 のどれでもなければ 400 にする（T1c-2 の dev.mjs と https も同じ）。\n\n仕様の直し: guidelines §4.8 に「--root はリポジトリの根を指せない」を足す。"
    },
    {
      "id": "SEC-07",
      "severity": "low",
      "title": "npm run build:dev が本番と同じ dist/ に書くので、開発用のビルド（EventSource('/__reload')・connect-src 'self'・ソースの全文が入ったインラインのソースマップ）が、次の本番のビルドまで dist/index.html に残る。配置の前の検査の決まりが無い",
      "where": "tools/build.mjs:860-861（parseBuildArgs の outDir の既定は --dev でも dist）、package.json の build:dev、03 §10.1・§10.4（配置の手順が無い）",
      "evidence": "node tools/build.mjs --dev --out <フォルダ>（out_dev2）の結果:\n- index.html は 27,272 バイト\n- CSP は script-src のハッシュが 2 つと connect-src 'self'\n- 末尾に sourceMappingURL=data:application/json;base64,…（sources は ../src/… の相対パス）\n\n既定の出力先は dist なので、npm run build:dev だけで dist/index.html がこの中身になる。npm run serve はそのまま LAN に配信する。\n\n守りの状況:\n- --check-dist --no-build はこれを exit 1 で拒む（LINT-01 EventSource、LINT-02、LINT-15 の 3 つ）。\n- npm run lint・check の ④（gate.mjs:361）・npm run e2e は先に本番をビルドし直すので、そこへは入らない。\n- dist/index.html を手で静的ホスティングに置く経路では、何も確かめない。HTML の中に開発用の印（build-report.json の dev:true 以外）も無い。",
      "repro": "S は SEC-01 と同じ。\n1) cd %S%\\repo2 && node tools/build.mjs --dev\n2) dist/index.html に EventSource・connect-src 'self'・sourceMappingURL がある（findstr で確かめる）。\n3) node tools/build.mjs --check-dist --no-build → exit 1。この検査を回さなければ、そのまま置けてしまう。",
      "suggestion": "実装:\n- --dev の既定の出力先を out/dev/ にする（または dev.mjs がメモリから配信する）。\n- 開発のビルドでは、画面の隅に「開発用のビルド」の印を出す。\n\n仕様の直し:\n- 03 §10 に配置の手順を書く:「本番に置くのは npm run build --check-dist が緑の dist/index.html だけ」。\n- 配置のときは build-report.json の dev:false と SHA-256 を照らす。"
    }
  ],
  "checked": [
    "コピーは C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-1\\SEC\\repo2 に作った。\n- HEAD 840e979。node_modules・dist・coverage・test-results を除いて tar でコピーし、npm ci で 9 個のパッケージを入れた。\n- SEC\\repo は前の回の残りで、消さずに使わなかった（中のコードは今の本体と同じ）。\n- npm run check -- --skip=e2e は緑（① 4.4 秒、② 62.0 秒、③ 省略、④ 省略〔--skip=e2e〕、合計 66.8 秒）。ログは SEC\\check_skip_e2e_r2.log。",
    "本番の dist/index.html の CSP。\n- guidelines §4.2 のコードブロック（改行を空白にしたもの）の <ビルドで計算> に、インラインの <script> 1 本の本文の SHA-256（base64）を入れた文字列と完全に一致した。\n- <script> は 1 本で、ハッシュも一致。head は <meta charset> が最初で CSP が 2 番目。\n- dist の SHA-256 は 52720d76…fe7fbc で、開発者の申告と同じ（HEAD が変わっても同じなのは buildTime を埋めていないため。開発者の deviations のとおり）。",
    "本番の dist に次の文字列が 0 件: __reload・EventSource・connect-src 'self'・sourceMappingURL・__DEV__。\n本番の HTML（%エンコードの data URI を復号したものを含む）にある URL は、SVG の http://www.w3.org/2000/svg だけ。",
    "開発のビルド（--dev --out SEC\\out_dev2）。\n- --check-dist --no-build --out で検査すると exit 1。LINT-01 の EventSource、LINT-02 のスクリプト 2 本と CSP の不一致、LINT-15 の __reload・EventSource・connect-src 'self' を拒んだ。\n- --dev と --check-dist の組は UsageError になる。",
    "dist/index.html・build-report.json・開発のビルドに、絶対パスや利用者の名前（C:\\・Users・ユーザー名）が入っていない。\n開発のソースマップの sources は ../src/… の相対パス。",
    "gate.mjs の ④（361 行目）と npm run e2e は、Playwright の前に本番をビルドし直す。開発のビルドが E2E に渡ることは無い。",
    "serve.mjs（127.0.0.1:5230、root は dist）に生の要求を送った（probe2\\raw.mjs・raw2.mjs。要求の一覧は raw2.mjs の中で作り、\\ も実際に送った）。\n- GET / と /index.html は 200（text/html、Cache-Control: no-store、nosniff）。HEAD は同じヘッダーで本文 0。\n- POST・PUT・DELETE・PATCH・OPTIONS（* と /）・TRACE・PROPFIND・MKCOL は 405 と Allow: GET, HEAD。\n- 小文字の get と、/ で始まらない要求はパーサーが 400。\n- CONNECT は応答なしで接続が閉じる（何も配信しない）。\n- Upgrade: websocket つきの GET は普通の 200（アップグレードはしない）。",
    "serve.mjs のパスの抜けは 400 か 404 で、dist の外のファイルを返さない。試したもの:\n- ..・%2e%2e・%2E%2E\n- %5c・%5C・生の \\（/..\\package.json・/\\..\\・/index.html\\）\n- 二重エンコード（%252e・%255c）\n- 過長 UTF-8 の %c0%ae\n- 全角や句点のドット\n- NUL（%00）\n- 大文字小文字（/INDEX.HTML）、末尾のドット・%2e・%20、::$DATA、8.3 の短い名前 INDEX~1.HTM\n- //index.html、/./index.html、/%2findex.html\n- 絶対形式（GET http://…）、/C:/Windows/win.ini\n\nほかに:\n- /docs/・/.git/・/.git/HEAD・/dist/ は 404（ディレクトリの一覧は出ない）。\n- 長さ 2048 は 404、2049 は 414。\n- 名前は readdir の名前と完全に一致させ、Dirent.isFile() で通常のファイルだけを返す実装であることをコードで確かめた。",
    "playwright.config.mjs の webServer は --host 127.0.0.1 で、E2E_PORT を 1024〜65535 の数として検査する。reuseExistingServer は false。",
    "共通フィクスチャ（test/e2e/fixtures.mjs）をコードで読んだ。\n- context.route('**/*') と routeWebSocket が context 単位でかかる（ポップアップも対象）。\n- CSP の記録は addInitScript で capture のリスナーを付ける。終わりに resource を検査する。\n- http の「配信元」を同じオリジン全体と読んでいる。N3 ①「配信元の文書」の読み方の違いだが、同じオリジンの部分資源は CSP（script-src のハッシュ・img-src data: blob:・connect-src 'none'）で止まるので、指摘にはしない。",
    "LINT-01（dist）が拾うもの（inject2.mjs の参考の行）: <a href=\"https://…\">、<img src=\"//evil.example/…\">、<a href=\"https:\\\\…\">（<a href=\"http の規則）。\nbase64 の SVG の中の外部 URL は検査しないが、<img>・アイコンの SVG は外を読まない。<object>・<iframe> は CSP の object-src・frame-src で止まるので、指摘から外した。",
    "子のプロセスの起動: build.mjs と gate.mjs の git は shell なしの spawnSync。gate.mjs の shell:true の道は、固定の文字列（npm run lint など）だけ。",
    "src の中身: 外部 URL・innerHTML・@import url() は無い。表示は textContent だけ（boot.js）。CSS は ./base.css の @import だけ。",
    "makeCsp の文字列は test/tools/build.test.js の literal（本番と開発）と照らされていて、makeCsp を変えると npm test が落ちる（SEC-04 で確かめた）。"
  ],
  "notChecked": [
    "E2E の一式（Playwright のテスト）は指示どおり回していない。SEC-02・SEC-05 の「E2E の Chromium では落ちる、WebKit では通る」は、単体のブラウザでの csp_probe の結果からの推定。",
    "WebRTC（SEC-01）は Playwright の Chromium でだけ確かめた。\n- Playwright の WebKit には webkitRTCPeerConnection が無い。\n- 接頭辞の無い RTCPeerConnection が CSP の下で外へつながるかは、WebKit・実機の Safari・Android の Chrome では試していない。\n- 試したのは TURN over TCP（turns:）の接続だけ。UDP の STUN は試していない。",
    "dist の中のシンボリックリンク・ジャンクション・ハードリンクの扱い。Windows でのリンクの作成は試さず、Dirent.isFile() のコードを読んだだけ。",
    "0.0.0.0 で待ち受けたときに、LAN の別の端末から開く確かめと、本当に DNS の再結合で読む確かめ。Host のヘッダーを見ないことだけを確かめた。",
    "Firefox・Edge（file-edge）・実機での CSP の働き。",
    "T1a-2 の範囲（tools/check.mjs のソースの LINT-01）は作られていないので見ていない。SEC-01・SEC-03 の一覧の直しは、T1a-2 でもそろえる必要がある。",
    "<a href=\"\\\\host\"> を押したときの行き先は、Windows の Chromium では file://evil.example/a（UNC）に解かれ、遷移したかは決められなかった。SEC-03 の根拠からは外した。",
    "作業の記録として: 前の回の SEC\\repo・SEC\\mut・SEC\\probe・SEC\\out_dev1・SEC\\victim_desktop は消していない（消さない決まり）。今回の作業は SEC\\repo2・SEC\\probe2・SEC\\mut2・SEC\\out_dev2 と、ログの SEC\\check_skip_e2e_r2.log・serve_5230_*.log にある。"
  ]
}
```

## 最後のテキスト

まず仕様と実装を読みます。

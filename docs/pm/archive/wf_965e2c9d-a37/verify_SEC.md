# verify:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a3a415343582d22f4
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T17:38:29.007Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SEC-01",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。作業用のコピーは SEC_verify\\repo（npm ci 済み。npm run check -- --skip=e2e は緑で 29.5 秒、check_base.log）。\n\n再現の結果:\n- src/main.js に (globalThis を any にした) G.webkitRTCPeerConnection と 'turns:127.0.0.1:5235' を足した（out\\v01_webrtc_any2）。dist の検査は LINT-01〜04・15 がすべて合格で、tsc -p tsconfig.web.json も exit 0。\n- Chromium（file://、本番の CSP の connect-src 'none'）では、127.0.0.1:5235 への TCP 接続が 2 回あった。最初のバイトは 0x16（TLS）。route・request・CSP 違反はどれも空だった（probe_sec01.log）。\n- 対照: 接頭辞なしの RTCPeerConnection は turns: でも LINT-01 が拾う（v01_unpref）。\n\n指摘より狭い点（重大度を medium から low に下げる理由）:\n- 裸の new webkitRTCPeerConnection は tsc が TS2552 で落とすので、npm run lint は赤になる（mutants_r1.log）。すり抜けるのは any にキャストした、わざとの書き方だけ。\n- WebKit には webkitRTCPeerConnection が無く pageerror になるので、iphone13-webkit の E2E のフィクスチャが落とすと推定する（E2E は回していない）。\n- 今の dist に WebRTC は無い。コードレビュー（N6）もある。\n\n原因は仕様:\n- 正規表現の一覧は T1_spec §1.4 の LINT-01（DATA-12）の文言（RTCPeerConnection・'stun:'・'turn:'）にそのまま合っている。\n- guidelines §4.1 N3 に WebRTC の差し替えが無い。CSP が WebRTC を止めないことも、どこにも書かれていない。\n- T1a-2 のソースの LINT-01 と一覧をそろえる必要があるので、テックリードに回す。\n- 正規表現を広げること自体は開発者にもできる。"
    },
    {
      "id": "SEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（mutants_r1.log・probe_sec02_05.log）。\n\n再現の結果:\n- 次の 2 通りとも、dist の検査は全部合格で、tsc も exit 0 だった。\n  - (a) <html> と <head> の間に <div>（out\\v02_div）\n  - (b) <head> の直後に U+200B と x（out\\v02_text）\n- Chromium・WebKit とも metaParent は body、inlineHandlerRan は true（CSP が効いていない）。\n- Chromium は console に type=error で「The Content Security Policy …」を出す。WebKit は何も出さない。\n\n重大度を medium から low に下げる理由:\n- フィクスチャは console の error を記録する。なので check の ④ では pixel7・desktop・file-chromium の 3 つのスモークが落ちると推定する（E2E は回していない）。\n- 起きるのは src/index.html の雛形を不自然に変えたときだけ。\n- 網の穴は lint 単体と WebKit の E2E だけ。\n\n開発者が直せる: 「パースした後の head の子として 1 番目・2 番目」を確かめる検査は、AC-T1a-03（dist の head）と N1 の文の中に収まる。"
    },
    {
      "id": "SEC-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。\n\n静的検査（sec03_inject.log。本物の dist に差し込んで checkDistHtml、バックスラッシュは fromCharCode(92)）:\n- 対照（https://・//evil.example・window.open(・RTCPeerConnection・'turn:'）は拾う。\n- 次は素通りする: location=\"x\"、document.location=\"x\"、self.open(、;open(、meta refresh の url=https:\\\\、<a href=\"\\\\host\">、\"//intranet/x\"、文字列の \"https:\\\\evil.example\"。\n\nブラウザ（sec03_bs2.log。値が https:\\\\evil… の正しい形）:\n- document.location への代入（out\\v03b_doc）、self.open と open(（out\\v03b_open）、meta refresh（out\\v03b_refresh）を作った。どれも dist の検査は全部合格、tsc も exit 0。\n- Chromium・WebKit とも、route に https://evil.example/{d,e,c} が来た。CSP のメッセージは無かった。\n- 追加で分かったこと: 最初のプローブはヒアドキュメントで「\\\\」が「\\」に潰れ、値が 'https:evil.example/d'（スラッシュ無し）になった。それでも https://evil.example/d へ遷移した。スラッシュ無しの形も URL の正規表現をすり抜ける（probe_sec03.log）。\n\n指摘より狭い点（重大度を medium から low に下げる理由）:\n- location = '文字列' と window.location = '文字列' は tsc が TS2322 で落とす。レビュアーの m8（location =）は npm run lint では赤になる。\n- 普通の https:// の URL は、API の形に関係なく URL の検査が拾う。すり抜けには、変わった形の URL か組み立てた URL と、一覧に無い API の組み合わせが要る。\n- 起動時に動く遷移は、E2E の route が捕まえると推定する（E2E は回していない）。\n\n原因は仕様:\n- API の一覧は guidelines §4.1 N2（window.open・location.assign/replace・location.href =）の文言どおりになっている。足すなら N2 と T1a-2 のソースの LINT-01 を一緒に直す必要がある。\n- 例外: ドットの無い //intranet を見逃すのは、N2 の「//ホスト」を実装が狭めたもの（正規表現がドットを必須にしている）。ここは開発者が直せる。"
    },
    {
      "id": "SEC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（sec04_csp.log、out\\v04_csp）。\n\n- tools/build.mjs の makeCsp だけを変えた（connect-src を * に、script-src-elem * を足す）。\n- SOURCE_DATE_EPOCH=1796000000 node tools/build.mjs --check-dist は LINT-01〜04・15 がすべて合格で、exit 0。dist の CSP にも変えた中身がそのまま出る。\n- 同じコピーで node --test --test-name-pattern=makeCsp test/tools/build.test.js を回すと、makeCsp のテストが 2 件 not ok になる。\n\n評価:\n- check の ②（npm test）では捕まるが、lint 単体と --check-dist は網にならない。guidelines §4.2 の「lint は dist の CSP が本番の文字列と完全に一致することを検査する」に届いていない。\n- 期待値を makeCsp と別の凍結した文字列にすれば直るので、実装で直せる。\n- 重大度は low で妥当。"
    },
    {
      "id": "SEC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（mutants_r2.log・probe_sec02_05.log）。\n\n- (a) 正規表現の中の生の NUL（out\\v05_nul2）:\n  - dist の検査は全部合格、tsc も exit 0。\n  - Chromium・WebKit とも script-src のハッシュで拒否し、appReady は 0。\n- (b) /<!--x/u（out\\v05_regex_u2）:\n  - dist は /<\\!--x/u になる。\n  - 両方のブラウザで pageerror「Invalid regular expression … Invalid escape」が出て、appReady は 0。\n\n評価:\n- どちらも閉じる側に倒れる（起動しない）ので、外部通信の穴ではなく可用性の問題。\n- スモークの app:ready の待ちと pageerror・console の網で捕まると推定する（E2E は回していない）。\n- 入力もかなり珍しいので、low で妥当。\n\n原因:\n- (b) は 03 §10.2 の 3 が「<!--」を「<\\!--」に置換すると文字どおりに決めていることから来る。開発者が仕様どおりに作ると直らないので specIssue にした。\n- (a) の NUL を checkDistHtml で拒むことは開発者にもできる。テックリードが (b) の置換の直しと一緒に指示するとよい。"
    },
    {
      "id": "SEC-06",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（sec06_serve.log。127.0.0.1:5235 で serve.mjs を子プロセスとして起動し、最後に止めた。ポートが空いていることも確かめた）。\n\n--root をリポジトリの根にしたとき:\n- /package.json・/CLAUDE.md・/README.md・/package-lock.json が 200 になった。\n- /docs/・/docs/00_requirements.md・/.git/config・/.gitignore は 404 だった。\n\n既定の dist のとき:\n- /../・%2e%2e・%2e%2e%5c・%252e%252e・%00・大文字・末尾のドットはどれも 400 か 404 になった。\n- HEAD は 200、POST と PUT は 405。\n- Host: evil.example でも 200（配信するのは dist だけ）。\n\n評価:\n- 根を誤って指すのは --root . を明示したときだけ。\n- guidelines §4.8 が例に挙げた docs/ と .git/ は、そのときでも出ない。\n- Host の検査が無いことの実害はほぼ無い（dist は公開する物と同じ）。\n- 重大度は low のまま。\n\n開発者が直せる:\n- 03 §10.4 は --root dist という選択肢を挙げているだけで、制限は書いていない。\n- playwright.config.mjs とテストは --root dist しか使っていない。\n- なので、根・その上・package.json か .git のあるフォルダを拒む守りは、仕様（dist だけを配信）と食い違わずに足せる。"
    },
    {
      "id": "SEC-07",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（sec07_dev.log、out\\v07_dev）。\n\n- node tools/build.mjs --dev は既定の dist に書いた。中身は次のとおり:\n  - 27,272 バイト\n  - EventSource('/__reload')\n  - connect-src 'self'\n  - sourceMappingURL=data:application/json;base64\n  - build-report の dev は true\n- --check-dist --no-build は exit 1 で拒んだ（LINT-01 の EventSource、LINT-02、LINT-15 の 3 つ）。\n\n原因は仕様:\n- 03 §10.1 は build:dev を「node tools/build.mjs --dev」と決めていて、出力先を分けていない。\n- 03 §10.4 は serve が dist を配信すると決めている。\n- 03 §10 に配置の手順（本番に置くのは --check-dist が緑の dist だけ、など）が無い。\n- 開発者は仕様どおりに作っているので、出力先と配置の手順はテックリードの判断になる。\n\n重大度: 開発用のビルドを手で本番に置いたとき、実際のホストでどう振る舞うかは確かめていない。CSP 上の追加は connect-src 'self'（同じオリジン）だけなので、low で妥当。"
    }
  ]
}
```

## 最後のテキスト

Baseline is green. Now run the mutants.

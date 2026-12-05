# verify:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-a862274044303069a
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T23:02:29.794Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SEC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。作業フォルダ V＝C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-2\\SEC_verify。レビュアーのスクリプトは使わず、自分で書いたスクリプトで確かめた。(1) V\\csp_variants.log: 正しい dist の <head> の直後に <!-->＋U+200B＋<!-- -->、<!--->、<!-- a --!>、<head> より前に置く形、見える x の形を入れると、build.mjs --check-dist --no-build はどれも exit=0・LINT-02 合格。対照（U+200B だけ）は exit=1。(2) V\\csp_browser.log（Chromium、file://）: 5 つとも CSP のメタの親が BODY で、DOM で足した onerror が動いた（title=INLINE-RAN）。正しい dist は HEAD で動かない。(3) V\\sec01_src_lint.log: src/index.html の <head> を <head><!-->x<!-- --> に変えると npm run lint は exit 0（LINT-02 合格）。その dist もブラウザで BODY・INLINE-RAN になった。原因は check_dist.mjs の正規表現 <!--[\\s\\S]*?--> が、HTML の字句の規則（<!--> と <!---> はその場で閉じ、--!> でも閉じる）と違う読み方をすること。check.mjs の stripHtmlComments も同じ形。開発者が直せるので specIssue=false。重大度を medium から low に下げた理由: V\\console_types.log では、Chromium はこの 5 つの形すべてで console の error「…was delivered via a <meta> element outside the document's <head>, which is disallowed. The policy has been ignored.」を出す。正しい dist は 0 件。test/e2e/fixtures.mjs の 135〜167 行は console の error をすべて記録し、tolerate を宣言しない限り除かない。したがって E2E スモークの Chromium の 3 つのプロジェクトで落ちるはず。ただし、E2E は指示どおり実行しておらず、これはフィクスチャのコードと単体の Chromium から推した結果である。WebKit（V\\csp_webkit.log）は何も出さないので、iphone13-webkit は通り抜ける。指摘の対象の npm run lint（と check の --skip=e2e）が緑のままなのは事実。前提として、index.html に不正な形のコメントと文字を両方置く必要がある。"
    },
    {
      "id": "SEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。V\\patterns.log（lintFile('src/app/x.js') と、build と同じ target で minify した出力への scanExternal）では、A window.open.call・B window?.open・C window.open?.()・D 別名・E location?.assign・F location.replace.call・G globalThis.location?.replace・H document.defaultView.open・I location.href &&= u が、ソースと dist の両方で MISS。対照の window.open(u) と location.href = u は両方で HIT した。V\\sec02_lint.log: open?.・assign.call・href &&=・テンプレートの URL・DOM の meta refresh を src/app に入れると、npm run lint は exit 0。dist に window.open?.(e)・location.assign.call(location,e)・location.href&&=e がそのまま残った。V\\sec02_nav.log（Chromium）: CSP のメタが HEAD にあって効いている dist で、#open・#assign・#meta のどれでも https://evil.example/probe への navigation が出た（route で止めた。対照の none は 0 件）。specIssue=false とした理由: guidelines §4.1 N2 の元の一覧は window.open・location.assign/replace を括弧なしで挙げ、location.href = と location への直接の代入も禁止している。A・C・D・F は文言のとおりに当たる形で、実装が \\( を求めて狭めたもの。B・E・G（?.）と I（&&=）は、文言の「代入」「呼び出し」の読み方の範囲で開発者が直せる。ただし H の document.defaultView（と frames・opener）の接頭辞は N2 ② に無い。この分だけはテックリードが N2 ② に足す必要がある。CSP は遷移を止めないので、静的検査が主な網になる。重大度は medium のまま。"
    },
    {
      "id": "SEC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。V\\patterns.log: SC1 `${sc}://evil.example/`・SC2 sc + '://evil.example/'・O intent://evil.example/…・P googlechromes://evil.example/ が、ソースと dist の両方で MISS。対照の '//evil.example/' は両方で HIT。V\\sec02_lint.log: テンプレートの形を src に入れても npm run lint は exit 0 で、dist に ${n}://evil.example/link が残った。原因は SCHEMELESS_HOST が、直前が「:」の // を一律に数えないこと。許す名前空間（http://www.w3.org/…）を二重に数えないためだが、外す条件が広すぎる。N2 ③ は「//ホスト」の文字列を禁止にしているので、://evil.example の中の //evil.example は文言どおり対象になる。直前が https?:・wss?: のときだけ外せば intent:// なども拾えるので、開発者が直せる（specIssue=false）。汎用の「スキーム://」の禁止を N2 ③ に足す案は任意の追加の仕様。重大度は medium のまま。"
    },
    {
      "id": "SEC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。V\\sec04_lint.log: src/app/sink.cjs（// @ts-check なし。innerHTML の代入・postMessage(s,'*')・eval・Math.random）を boot.js から import すると、npm run lint は exit 0。対象は 35 ファイルのまま変わらず、LINT-09・10・14 も合格。dist に innerHTML=s・postMessage(s,\"*\")・eval(s)・Math.random() が入った。LINT-08 の分も確かめた。V\\sec04_core_lint.log: src/core/rng.cjs（Math.random()+Date.now()）を import すると、lint は exit 0（LINT-07・08 合格）で、dist に Math.random()+Date.now() が入った。V\\probe\\pure.mjs の出力では、listLintTargets に .cjs は入らない。isPureModule('src/core/rng.cjs') は false（/\\.m?js$/ のため）。対照の src/core/rng.js では LINT-08 が Date.now と Math.random を拾った。原因は check.mjs の TEXT_EXTENSIONS と isPureModule の拡張子の絞り込み。T1_spec §1.4 は製品の規則の範囲を src/** としているので、拡張子で狭めたのは実装の側。知らない拡張子を誤りにするか、metafile の inputs を対象に含めれば直せる（specIssue=false）。確かめた後、コピーは元に戻した（git status の src は空。空の src/core のフォルダだけ残る）。"
    },
    {
      "id": "SEC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した。V\\patterns.log の J（m.httpEquiv = 'refresh'）と J2（setAttribute('http-equiv','refresh')）は、ソースと dist の両方で MISS。minify の後も e.httpEquiv=\"refresh\" が残る。V\\sec02_nav.log の #meta: CSP が効いている本番の dist で、DOM で作った meta refresh から https://evil.example/probe への navigation が出た（route で止めた）。V\\sec02_lint.log: この形を src に入れても lint は exit 0。specIssue=true とした理由: guidelines §4.1 N2 ② が挙げるのはタグの文字列の形 `<meta http-equiv=\"refresh\"` だけで、実装はその文言どおり（check_dist.mjs 113 行）。DOM で組む形（httpEquiv のプロパティ、'http-equiv' の属性名、h('meta', {httpEquiv}) の形）は仕様の一覧に無い。開発者が仕様どおりに作っても拾えないので、テックリードが N2 ② に足す必要がある。CSP は遷移を止めないので、重大度は medium のまま。"
    },
    {
      "id": "SEC-06",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。V\\patterns.log: K（実行時の値が /\\evil-example）・L（\\/evil-example）・M //[2001:db8::1]/x・N //%65vil.example/x・AB //_evil.example/・FW 全角の //ｅｖｉｌ.example/x が、ソースと dist の両方で MISS。対照の '//evil.example/' と '\\\\evil-example' は HIT。V\\urlparse.log（https://game.example/ を基準にした new URL）で解析した先: https://evil-example/、https://evil-example/、https://[2001:db8::1]/x、https://evil.example/x、https://_evil.example/、https://evil.example/x（全角は IDNA の写像で ASCII になる）。どれも外のホストになる。N2 ③ は「//ホスト」「\\\\ホスト」（ドットの無いホストも）を禁止にしているので、ホストの文字種を [a-z0-9-] に限ったのは実装の側（specIssue=false）。/ と \\ が混ざった始まりは文言にはっきり無いが、同じ ③ の「\\ を / と同じに読む」の趣旨で開発者が直せる。わざと書かないと出ない形なので、重大度は low のまま。"
    },
    {
      "id": "SEC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。V\\patterns.log: U の行 if (s) /'/.test(s) && '//'; el.innerHTML = s; と V の行 el.innerHTML = s; は、ソースの LINT-09 で MISS。対照の el.innerHTML = s は LINT-09 で HIT した。esbuild はこの入力を正しい JS として受け付け（出力 i&&/'/.test(i),e.innerHTML=i と n.innerHTML=l）、innerHTML に戻す。dist の検査に LINT-09 は無いので、本番まで残る。原因は scanJs が「)」の後の / を必ずわり算とみなすこと（check.mjs 263 行）。続く '…' を文字列と読み、//'; 以降を行末までのコメントと読むので、code の形から innerHTML が消える。if・while・for・with の閉じ括弧の後に正規表現を許すこと、識別子の \\u エスケープを誤りにすることは、開発者が直せる（specIssue=false）。D1・D5 を dist の検査にも足す案は、T1_spec §1.4 の規則の割り当ての変更になるので、仕様側で別に決めること。わざと書かないと出ない形なので、重大度は low のまま。"
    },
    {
      "id": "SEC-08",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。V\\patterns.log: X el.setHTMLUnsafe(s) と Y document.body.append(Document.parseHTMLUnsafe(s).body) は、ソースの LINT-09 で MISS。dist の側にも検査は無い。対照の innerHTML は HIT した。specIssue=true とした理由: guidelines §4.3 D1 と T1_spec §1.4 の LINT-09 は禁止の API を列挙しており（innerHTML・outerHTML・insertAdjacentHTML・document.write・createContextualFragment・DOMParser）、setHTMLUnsafe・parseHTMLUnsafe はどちらにも無い。DOM_FORBIDDEN はその一覧どおりなので、開発者が仕様どおりに作っても拾えない。テックリードが D1 の一覧に足し、それに合わせて DOM_FORBIDDEN に足す。どちらの API も下限（iOS 16.4・Chrome 120）より新しく、今の src にも無いので、重大度は low のまま。"
    }
  ]
}
```

## 最後のテキスト

Now SEC-01: build a correct dist, then create comment-trick variants and run the dist check against each.

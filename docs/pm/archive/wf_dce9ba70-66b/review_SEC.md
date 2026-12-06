# review:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-a985d829f394bf8ac
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T08:56:06.720Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SEC-01",
      "severity": "high",
      "title": "② の作業で、正規表現と読んだ所の中身を LINT-01 で見なくなった。字句が \"}\" の後の \"/\" を正規表現と読み違えると、実際に動くコードの API（RTCPeerConnection・'turn:'・fetch( など）がソースと dist の両方の網から消える。T1a-3 の前は両方で拾っていた（後退）",
      "where": "tools/check_lex.mjs:349（jsRuntimeView が正規表現の中身を空白にする）、:263（\"}\" の後の \"/\" を正規表現と読む）、tools/check.mjs:387-389、tools/check_dist.mjs:284-293",
      "evidence": "入力 `x = {} / 1, new RTCPeerConnection({ iceServers: [{ urls: 'turn:evil.example:3478', username: 'u', credential: 'c' }] }), 2 / 1;` では、scanJs が `/ 1, new RTC…, 2 /` を正規表現と読み、jsRuntimeView がその範囲を空白にする。probe_head.mjs の結果: [head] はソースでも dist でも『RTCPeerConnection』と『'turn:'』を拾う。[repo] は両方とも何も出ない（通る）。`fetch(globalThis.q)` を挟んだ形も同じ（head は両方で fetch( を拾い、repo は両方とも通る）。\nend-to-end でも確かめた。inject_sec01.cjs で src/app/boot.js（コピー）の末尾にこの形だけを足し、npm run lint を流した。終了コードは 0 で、ソースの LINT-01 も dist の LINT-01 も合格。dist/index.html に `x={}/1,new RTCPeerConnection({iceServers:[{urls:\"turn:evil.example:3478\",…` が残る（esbuild の minify はこの形を保つ）。\nCSP は WebRTC を止めない（guidelines §4.1 の注）。隠れる文字は実際に動くコードなので、既知の見逃しの『正規表現のリテラル』とは別物（esbuild の出力で動くことが分かる）。ただし、わざと書いた形（\"}\" か識別子 of の後の \"/\"）が要る。识別子 of の形（`of / 1, '…', 3 / 1`）はソースだけを抜ける。dist では minify が名前を変えるので拾う。",
      "repro": "根を B=C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\SEC とする。B\\repo は作業ツリーのコピー（npm ci 済み）。B\\head\\tools は `git -C repo show HEAD:tools/<名前>` で作った T1a-3 の前の道具。\n(1) B\\probe で `node probe_head.mjs head` と `node probe_head.mjs repo` を流し、B3 と B7 の行を比べる（入力の \"¤\" はバックスラッシュ 1 文字に置き換わる）。\n(2) B\\repo で `node ../probe/inject_sec01.cjs src/app/boot.js && npm run lint` を流すと、終了コードは 0。続けて `grep -o '.\\{0,10\\}evil.example.\\{0,10\\}' dist/index.html` で dist に残っていることを見る。後片付けは `git show HEAD:src/app/boot.js > src/app/boot.js`（コピーの中だけ）。",
      "suggestion": "EXTERNAL_FORBIDDEN のうち API と入口の行（fetch(・RTCPeerConnection・'turn:'・open( など）は、正規表現の中身を残した形（view.code を cookJs した形で、② の前と同じ範囲）にも当てる。URL の形の行（URL_WITH_SCHEME・SCHEMELESS_HOST）だけを、中身を空白にした今の形に当てる。\n正規表現の中身を書いたとおりに残すだけの直しは取らない。試したところ、/\\//g などが誤検知になり、5 件のテストが落ちた。\ndist の側も同じにする。これが開発者の質問 ③ への答えになる: dist の script の正規表現の中身は、少なくとも API の行では見続ける。\n上の 2 つの入力を、ソースと dist の落ちる入力としてテストに足す。"
    },
    {
      "id": "SEC-02",
      "severity": "high",
      "title": "String.raw 以外のタグ付きのテンプレートを書いたとおりにだけ数えるため、https\\x3a// や \\x5c\\x5c で書いた外部 URL がソースと dist の両方を抜ける。仕様の『安全の側に倒す』が安全の側になっていない",
      "where": "tools/check_lex.mjs:351（if (lit.isTagged) continue）。T1_spec §1.1 T1a-3 ② の AC-05 の文「ほかのタグは確かめられないので安全の側に倒す」。guidelines §4.1 N2 ③",
      "evidence": "タグの関数は、第 1 引数で実行時の文字（エスケープを戻した文字）を受け取る。書いたとおりの文字になるのは s.raw だけ。そのため `const firstOf = (s) => s[0]; firstOf`https\\x3a//evil.example`` は、実行時に 'https://evil.example' になる。\nprobe2.mjs の結果: A1（\\x5c\\x5cevil.example）・A2（https\\x3a//）・A3（//）・A3b（mk()`…`）は、どれも何も出ない（通る）。E4 `m.setAttribute(id`http\\x2dequiv`, 'refresh')` も通るので、SEC-05 の網も抜ける。G6（タグの無いテンプレートの ${} の中のタグ付き）も通る。\nesbuild の minify はタグ付きのテンプレートの書いた文字を保つ。dist の中身は `f`https\\x3a//evil.example``。\ninject_sec02.cjs だけを足して npm run lint を流すと、終了コードは 0 で、LINT-01 はソースも dist も合格。HEAD でも通る（T1a-3 の前からの穴）が、② の仕様はまさにこの形を扱っている。",
      "repro": "B\\probe で `node probe2.mjs` を流し、A1〜A3b・E4・G6 の行を見る。\"¤\" はバックスラッシュ。\n次に B\\repo で `node ../probe/inject_sec02.cjs src/app/boot.js && npm run lint` を流すと、終了コードは 0。`grep -o 'ttps.x3a//evil.example' dist/index.html` で dist に残っていることを見る。後片付けは `git show HEAD:src/app/boot.js > src/app/boot.js`。",
      "suggestion": "仕様の直し（T1_spec AC-05 と guidelines N2 ③）。タグ付きのテンプレートは、書いたとおりの形と、実行時の文字に戻した形の両方で当てる（どちらかに当たれば落とす）。こうすると String.raw の \\\\ も、ほかのタグの \\x5c も拾える。誤検知になるのは String.raw`\\x5c\\x5chost` のような形だけで、安全の側に倒れる。\nテストには、id`https\\x3a//evil.example`・id`\\x5c\\x5cevil.example`・id`http\\x2dequiv` を落ちる入力として足す。"
    },
    {
      "id": "SEC-03",
      "severity": "high",
      "title": "HTML の部分（src の .html と dist の script の外）は書いたとおりに数えるため、文字参照で書いた meta refresh と外部 URL がソースと dist の両方を抜け、npm run lint が緑のまま dist に入る",
      "where": "tools/check.mjs:374・388（html は stripHtmlComments の結果のまま当てる）、tools/check_dist.mjs:284-293（outside）。T1_spec AC-05 の文「HTML と CSS の本文は、書いたとおりの文字で数える」",
      "evidence": "コピーの src/index.html の body に次の 2 行を足して npm run lint を流した: `<meta http-equiv=\"&#114;efresh\" content=\"0;url=&#104;ttps&#58;&#47;&#47;evil.example\">` と `<a href=\"&#104;ttps&#58;&#47;&#47;evil.example\">x</a>`。\n終了コードは 0 で、ソースの LINT-01 も dist の LINT-01 も合格（B\\lint_inject2.log）。dist/index.html の 22・23 行にそのまま残る。\nHTML の属性値の文字参照は、パースのときに戻る（http-equiv の値は refresh、href と url は https://evil.example）。probe5.mjs の T7 では、HEAD も今も通る。LINT-02 は CSP のメタだけを見るので、body の meta refresh は見ない。CSP は画面の遷移を止めない。",
      "repro": "B\\repo で次の 1 行を流す: `node -e \"const fs=require('fs');const f='src/index.html';let s=fs.readFileSync(f,'utf8');s=s.replace('<div id=\\\"app\\\"></div>','<div id=\\\"app\\\"></div>\\n<meta http-equiv=\\\"&#114;efresh\\\" content=\\\"0;url=&#104;ttps&#58;&#47;&#47;evil.example\\\">');fs.writeFileSync(f,s)\" && npm run lint; grep -n evil dist/index.html`。後片付けは `git show HEAD:src/index.html > src/index.html`。\nソースの側だけなら、B\\probe で `node probe5.mjs repo` を流し、T7 の行を見る。",
      "suggestion": "仕様の直し。AC-05 の「実行時の文字で数える」を HTML にも広げる。HTML の部分は、文字参照（&#NN;・&#xHH;・&colon;・&sol;・&period;・&Tab; など。最後の ; が無い形も含む）を戻した形でも当てる（書いたとおりの形と、どちらかに当たれば落とす）。\nAC-T1a-15 の dist の側とソースの HTML に、落ちる入力として上の 2 行を足す。"
    },
    {
      "id": "SEC-04",
      "severity": "medium",
      "title": "\"...\"（スプレッド）の後のタグの無いテンプレートをタグ付きと読むため、エスケープで書いた URL がソースの LINT-01 を抜ける",
      "where": "tools/check_lex.mjs:118-122（isTagPosition の /^[.\\]`]/ が \"...\" の最後の \".\" にも当たる）、:15-18（REGEX_AFTER_WORDS に default が無い）",
      "evidence": "probe2.mjs の結果: A5 `export const u = [...`https\\x3a//evil.example`].join('');` と A4（\\x5c\\x5c）は、何も出ない（通る）。A7 `export default `https\\x3a//evil.example`` も通るが、こちらは LINT-11 が default export として落とす。\nprobe_dist.mjs の A4 では、esbuild がこのテンプレートを文字列に畳むので、dist では拾う。抜けるのはソースの層だけ。HEAD でもソースは通る（probe5 の A4・A5）。\nテスト「タグの見分け」には、スプレッドの入力が無い。",
      "repro": "B\\probe で `node probe2.mjs` を流し、A4・A5・A7 の行を見る。`node probe5.mjs head` と `node probe5.mjs repo` で、HEAD と今を比べられる。",
      "suggestion": "isTagPosition で、\".\" 1 文字（\"...\" と \"?.\" の後）はタグにしない。last が \".\" で始まり 2 文字以上のとき（.名前）だけを、プロパティの名前とみなす。REGEX_AFTER_WORDS には default と extends を足す。\nタグの見分けのテストに、'[...`a`]' と 'f(...`b`)' を false として足す。"
    },
    {
      "id": "SEC-05",
      "severity": "medium",
      "title": "行のコメントを \"\\n\" だけで閉じるため、U+2028・U+2029 の後ろのコードがソースのどの規則にも掛からない。LINT-08・09・10 は dist の網が無いので、完全に抜ける",
      "where": "tools/check_lex.mjs:131（lexComment）",
      "evidence": "probe5.mjs の結果: K1 `// c el.innerHTML = s;`（src/ui）、K2 `// c return Math.random();`（src/core）、K3 `// c return eval(s);` は、HEAD も今も何も出ない（通る）。\nNode は U+2028 の後ろを実行する（data: URL で読んで globalThis.hit が 1 になった）。\nLINT-01 だけは、esbuild が書き直した dist で拾う（probe_head.mjs の C1: ソースは通り、dist は fetch( と URL を拾う）。LINT-08・09・10 には dist の検査が無いので、どこでも止まらない。T1a-3 の前からの穴。",
      "repro": "B\\probe で `node probe5.mjs repo` を流し、K1〜K3 の行を見る。`node probe4.mjs` では、同じ文を改行で書いた K4 が LINT-09 で落ちることも分かる（比べるための入力）。",
      "suggestion": "lexComment で、行のコメントの終わりを \\n・ ・  のうち最も早い所にする（lintFile は CR を LF に直してあるので、CR は要らない）。K1〜K3 を落ちる入力としてテストに足す。"
    },
    {
      "id": "SEC-06",
      "severity": "medium",
      "title": "LINT-09 は、エスケープで書いたキーの添字（el['set\\x48TMLUnsafe']・el['setHTMLUnsafe']・Document['parse\\x48TMLUnsafe']・el['inner\\x48TML']）を見ない。dist には LINT-09 の網が無い",
      "where": "tools/check.mjs:467（scanTable(view.code, DOM_FORBIDDEN)。view.code の文字列は書いたとおりの文字のまま）",
      "evidence": "probe5.mjs の D1・D3・D4 は、何も出ない（通る）。HEAD も innerHTML で同じ。setHTMLUnsafe などは ② で足した名前。\nエスケープの無い el['setHTMLUnsafe'] と el[`setHTML`] は落ちる（probe1 の D2、probe2 の D5）ので、AC-T1a-15 に書いた分は満たしている。\ncheck_dist.mjs には DOM_FORBIDDEN の検査が無いので、ソースの層だけが網になる。",
      "repro": "B\\probe で `node probe5.mjs repo` を流し、D1・D3・D4 の行を見る。\"¤\" はバックスラッシュ。",
      "suggestion": "DOM_FORBIDDEN を、jsRuntimeView の形（エスケープを戻した形）にも当てる（今の形と、どちらかに当たれば落とす）。LINT-10 の EVAL_FORBIDDEN も同じにする。\nこの穴を仕様に残すなら、guidelines §4.3 D1 に既知の見逃しとして書く（仕様の直し）。\nD1・D3・D4 を LINT-09 の落ちる入力としてテストに足す。"
    },
    {
      "id": "SEC-07",
      "severity": "medium",
      "title": "LINT-08 は Math・Date・Intl を、プロパティの名前としては見ない。window の別名の top・parent・frames も禁止していない。そのため top.Math.random()・frames['Date'].now()・new parent.Intl.Collator('ja') が純粋な層で通る",
      "where": "tools/check_graph.mjs:99（(?<![\\w$.]) で、\".\" の後の名前を除く）、:31-42（PURE_FORBIDDEN に top・parent・frames・opener が無い）",
      "evidence": "次の入力は、どれも何も出ない（通る）: probe1.mjs の F1 `top.Math.random()`・F2 `frames['Date'].now()`・F3 `new parent.Intl.Collator('ja')`、probe3.mjs の I4 `top['Math']['random']()`・I5 `parent.Date.now()`（src/match）。m-15 の狙い（文字列のキーでグローバルを引く形を塞ぐ）が、top などを使うと抜ける。\n補足の証拠: dist の IIFE には \"use strict\" が無い（dist/index.html で 0 件）。そのため function g(){return this} の g() は、ブラウザでは window になる。probe1 の F8 `g().Math.random()` も通り、probe_dist でも LINT-01 は何も言わない。\nNode の ESM には top も無く、this は undefined になる。typeof で場合を分けて書くと、Node のユニットテストは通り、ブラウザでだけ乱数や時刻が入る。",
      "repro": "B\\probe で `node probe1.mjs` を流し、F1〜F3・F8 の行を見る（このスクリプトの \\ の入った入力は崩れているが、この 4 つにはバックスラッシュが無いので有効）。続けて `node probe3.mjs` で I4・I5 の行を見る。",
      "suggestion": "純粋な層では top・parent・frames・opener・content も禁止する。Math・Date・Intl は、\".\" や \"?.\" の後（プロパティの名前）でも当てる。純粋な層には正当な使い道が無い。\n別の直し方として、許すグローバルの識別子を並べる方式もある（SEC-11）。\ndist に \"use strict\" が無い件は build.mjs の問題で、T1a-3 の範囲の外なので、テックリードに申し送る。\nF1〜F3・I4・I5 を、AC-T1a-15 の LINT-08 の落ちる入力としてテストに足す。"
    },
    {
      "id": "SEC-08",
      "severity": "medium",
      "title": ".normalize の網は \".\" の後だけを見るので、分割代入（const { normalize } = String.prototype・const { normalize: n } = ''）を使うと、text.js の外でも normalize が使える",
      "where": "tools/check_graph.mjs:112-114",
      "evidence": "probe1.mjs の F4 と probe3.mjs の I10 は、何も出ない（通る）。\n仕様（T1_spec §1.1 BREAK-09、guidelines §5.2）は「.normalize は、呼ばない参照と ?. を含めて text.js だけ」と決めている。分割代入は、Math で誤りにしている「分割代入・別名・引数」と同じ類の形。同じ分割代入でも localeCompare は \\b で拾う（I11）。\n文字列のキーの添字 s['normalize'] は、開発者の質問 ① のとおり抜ける。n['toLocaleString']() と s['localeCompare']('a') も同じ穴（probe3 の I12・I13 は通る）。",
      "repro": "B\\probe で `node probe1.mjs` を流して F4 の行を見る（バックスラッシュの無い入力なので有効）。`node probe3.mjs` を流して I10〜I13 の行を見る。",
      "suggestion": "純粋な層（text.js を除く）では、語の normalize を \".\" の後に加えて、分割代入のキー（`{ normalize`・`normalize:`）でも当てる。localeCompare と同じく \\bnormalize(?![\\w$]) で当て、関数の名前に normalize を使わない決まりにする手もある。\n文字列のキーの添字は、jsRuntimeView の形で ['normalize']・['localeCompare']・['toLocale…'] を当てる（質問 ① への答えの案）。"
    },
    {
      "id": "SEC-09",
      "severity": "medium",
      "title": "URL の解析は TAB・LF・CR を取り除くのに、LINT-01 は取り除く前の形で当てる。そのため '/\\t/evil.example'（実行時はタブ）や HTML の href=\"/&#9;/evil.example\" は外部 URL になるのに、ソースと dist の LINT-01 を抜ける",
      "where": "tools/check_dist.mjs:149・158-162（URL_WITH_SCHEME と SCHEMELESS_HOST は、間に TAB・LF・CR を許さない）、guidelines §4.1 N2 ③",
      "evidence": "probe5.mjs の結果: T1 '/\\t/evil.example'、T3（生のタブ）、T4 '/\\n/evil.example'、T5（HTML の &#9;）、T6（HTML の生のタブ）は、HEAD も今も何も出ない（通る）。probe_tab.mjs で dist も確かめた（T1・T5 とも、HEAD も今も通る）。\nNode で new URL('/\\t/evil.example', 'https://app.example/').href を求めると 'https://evil.example/' になる。\n② で cookJs が \\t を実際のタブに戻すようになったので、この形は「実行時の文字で数える」の続きにあたる。'ht\\ttps:evil.example' は、https のページからは同じ源の相対になるが、file:// で開いたときは外部の URL になる（実ブラウザでは未確認）。",
      "repro": "B\\probe で `node probe5.mjs repo` を流して T1・T3〜T6 の行を見る。`node probe_tab.mjs repo` で、dist の側と URL の解析の結果を見る。",
      "suggestion": "仕様の直し（N2 ③）。URL の形を当てる前に、文字列（実行時の文字）と HTML の属性値から TAB・LF・CR を除いた形を作り、その形にも当てる（元の形と、どちらかに当たれば落とす）。T1・T5 を落ちる入力としてテストに足す。"
    },
    {
      "id": "SEC-10",
      "severity": "low",
      "title": "<a> や URL オブジェクトの部品への代入（a.host = 'evil.example'・u.hostname = …）で外部へ移る形を、LINT-01 は見ない（見るのは location の部品だけ）",
      "where": "tools/check_dist.mjs:116-123（location.<部品> への代入だけを見る）、guidelines §4.1 N2 ②",
      "evidence": "probe3.mjs の結果: H1 `const a = doc.createElement('a'); a.href = ''; a.host = 'evil.example'; a.click();` と H2（new URL(href) の hostname を書き換え、a.href に入れる形）は、何も出ない（通る）。\nこの形には '//' も 'https:x' も出てこない。CSP は画面の遷移を止めない。T1a-3 で変えた所の外にあり、前からの穴。",
      "repro": "B\\probe で `node probe3.mjs` を流し、H1・H2 の行を見る。",
      "suggestion": "仕様の直し。src の JS では、.host・.hostname・.protocol・.port への代入を、location に限らず LINT-01 で禁止する。そうしないなら、N2 ② の既知の見逃しに書き、N3 の E2E の網（route）で見ると明記する。"
    },
    {
      "id": "SEC-11",
      "severity": "low",
      "title": "LINT-08 は禁止する名前を並べる方式なので、並べていない非決定的な API（crypto.getRandomValues・crypto.randomUUID・WeakRef・setTimeout・process.hrtime など）が純粋な層で通る",
      "where": "tools/check_graph.mjs:31-42、guidelines §5.2、03 §3.2",
      "evidence": "次の入力は、どれも何も出ない（通る）: probe1.mjs の F7（crypto.getRandomValues）・F12（process.hrtime）、probe3.mjs の I1（crypto.randomUUID）・I2（new WeakRef(o).deref()）・I3（setTimeout）。\n開発者の質問 ② の ({}).constructor.constructor('return Math.random()')()（F6）も、LINT-08 と LINT-10 を抜ける。ブラウザでは CSP に 'unsafe-eval' が無いので止まるが、Node のユニットテストでは動く。",
      "repro": "B\\probe で `node probe1.mjs` を流して F6・F7・F12 の行を見る。`node probe3.mjs` を流して I1〜I3 の行を見る。",
      "suggestion": "仕様の直し。純粋な層で使ってよいグローバルの識別子を並べる方式にする（Math の 18 個と同じ考え方）。決まった一覧（Object・Array・Number・String・Map・Set・Error の派生・Symbol・Uint32Array など）と、JSDoc の型だけに出る名前を許す。\nT1a-3 で入れないなら、guidelines §5.2 に既知の見逃しとして crypto・WeakRef・タイマー・process・constructor.constructor を書く。"
    },
    {
      "id": "SEC-12",
      "severity": "low",
      "title": "test/unit の LINT-07 は import( だけを見るので、createRequire(import.meta.url)(u) を使うと、計算したパスのモジュールを読める（例外を定数 1 か所に置いた網の外になる）",
      "where": "tools/check.mjs:380-382・412-420",
      "evidence": "probe3.mjs の J8 `import { createRequire } from 'node:module'; … createRequire(import.meta.url)(u)` は、何も出ない（通る）。node:module は、test/unit から使ってよい組み込みに含まれる。\nDYNAMIC_IMPORT_ALLOWED は完全一致で比べるので、似たパスは例外にならない。J1〜J6（テンプレートの式・コメント・import.meta.url から作った URL・連結）は落ちる。リテラルにオプションを付けた形（J7）は通る（正しい）。\nなお、rel の前置きの判定は大文字と小文字を区別するので、test/Unit/… のパスには test/unit の規則が掛からない（J9 は通る）。Windows では同じフォルダになる。",
      "repro": "B\\probe で `node probe3.mjs` を流し、J1〜J9 の行を見る。",
      "suggestion": "test/unit では、createRequire と require( の呼び出し（node:module の import）も LINT-07 の誤りにする。例外は DYNAMIC_IMPORT_ALLOWED と同じ定数にまとめる。そうしないなら、guidelines §5.2 に既知の見逃しとして書く（仕様の直し）。"
    }
  ],
  "checked": [
    "コピー（B\\repo）で npm ci をし、`npm run check -- --skip=e2e` を流した。結果は緑で、tests 552・suites 65・pass 552・fail 0。ソースの LINT-01・05〜14 と、dist の LINT-01・02・03・04・15 は、どれも合格だった（B\\check_baseline.log）",
    "AC-T1a-14 ③: コピーで SOURCE_DATE_EPOCH=86400 にしてビルドし直すと、dist/index.html の SHA-256 は 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50 だった。開発者の申告と同じ（壊し試験の後に戻してから確かめた）",
    "check_dist.mjs のコードの差分を HEAD と比べた（コメントの行を除いて diff を取った）。変わったのは、LINT-01 の部分（SCRIPT_RE・checkExternal・SCHEMELESS_HOST・httpEquiv の行）と、blankHtmlComments を check_lex.mjs に移して export し直した所だけ。CSP_TEMPLATES・expectedCsp・checkCsp（LINT-02 の CSP の文字列とハッシュ）、LINT-03・04、LINT-15（__reload・EventSource・connect-src 'self'）のコードは HEAD と同じ",
    "SEC-05（httpEquiv）の網: 次の形は、どれも LINT-01 で落ちた。m['httpequiv']、Reflect.set(m, 'http\\x45quiv', …)、setAttributeNS(null, 'Http-Equiv', …)、Object.assign(m, { httpEquiv })、'http\\u{2d}equiv'、String.raw`http-equiv`、識別子のエスケープ m.httpEquiv（probe1・probe2）",
    "LINT-01 で実行時の文字に戻す処理（AC-05）: 次の形は落ちた。'https:\\\\evil.example'、'/\\\\evil.example'、行の継続 '/\\<改行>/evil.example'、String.raw`\\\\evil.example`、'w\\x73s://evil.example'、data: の HTML の中の meta refresh。'/\\evil.example' は通った（仕様どおり。probe2 の G1〜G8）",
    "LINT-09: el['setHTMLUnsafe'] と el[`setHTML`]（エスケープの無い添字）は落ちた",
    "LINT-08: 識別子のエスケープ（Math.random・s.normalize・D\\u{61}te.now）は、HEAD も今も落ちた（probe5 で入れ直して確かめた）。ほかに次の形も落ちた。Math/*x*/.random()、テンプレートの式の中の Math.random()、{ Math }、引数の既定値 m = Math、text.js での const { Segmenter } = Intl、分割代入の localeCompare",
    "test/unit の動的 import の例外: DYNAMIC_IMPORT_ALLOWED は完全一致で比べる。テンプレートの式・コメント・import.meta.url から作った URL・連結の形は LINT-07 で落ち、リテラルにオプションを付けた形は通った。大文字と小文字・区切り（\\）の違う似たパスは、rel を '/' でつないで作るので、例外にならない",
    "既知の見逃しの類なので、指摘にはしなかったもの: 正規表現のリテラルの .source（probe2 の B6）、文字列の連結、テンプレートの式で組む `http-${'equiv'}`（probe2 の E1）。E1 は連結と同じ類だが、注には「文字列の連結」としか書いていない。注を「計算した文字列（連結・テンプレートの式・String.fromCharCode など）」に広げる案を添える",
    "開発用のサーバー（serve.mjs。T1a-3 での変更は無い）を 127.0.0.1:5230 で起動して調べた。/../・%2e%2e・%252e%252e・INDEX.HTML・末尾のドット・%20・::$DATA・//・/./・末尾の / は 404 を返し、%5c と %00 は 400 を返した。POST・PUT・DELETE・OPTIONS・TRACE は 405 を返した。応答には Cache-Control: no-store と X-Content-Type-Options: nosniff が付いていた",
    "dist の script のコメントは、書いたとおりの形で見ている（legalComments: 'none' なので、本番の dist にコメントは残らない）。開発者の質問 ② の判断は妥当と考える",
    "作業の跡: 壊し試験で書き換えたコピーの src/app/boot.js と src/index.html は、コピーの中で git show HEAD: を使って元に戻した。tools/check_lex.mjs は B\\backup から戻し、作業ツリーのものと一致することを cmp で確かめた。C:\\dev\\g_boxing には何も書いていない"
  ],
  "notChecked": [
    "E2E（指示どおり回していない）。実ブラウザでは次の 3 つを確かめていない: 文字参照で書いた meta refresh を body に置いたときに実際に遷移すること（SEC-03。HTML の仕様からの判断）、'turn:' の RTCPeerConnection が実際につながること（SEC-01）、タブを挟んだ URL の解析（SEC-09。Node の URL で確かめただけ）",
    "大文字と小文字を区別するファイルシステム（Linux の CI など）で、node --test \"test/unit/**/*.test.js\" が test/Unit/… を拾うかどうか（Windows では同じフォルダになる）",
    "開発用のビルド（--dev。EventSource を数えない側）の dist の検査に、壊し試験の入力を入れていない",
    "CSS のエスケープ（<style> と src の .css の url(\"\\2f\\2f evil\")）を試していない。CSP の img-src・font-src・style-src が止める見込み",
    "AC-T1a-14 ② のテストの名前の一覧の差、テストの観点（U1〜U8）の充足、行数（AC-T1a-14 ①）は、この観点（SEC）の外なので確かめていない",
    "\\ を含む入力をシェルで書くと、\\\\ が \\ に縮む。そのため最初の B\\probe\\probe1.mjs の \\ の入った入力は崩れている（A1〜A5・B1〜B3・D1〜D3・E2・E4・E7・F15〜F17）。これらは \"¤\" を使って probe2.mjs と probe5.mjs で入れ直した。probe1.mjs の結果のうち証拠に使ったのは、バックスラッシュの無い入力だけ"
  ]
}
```

# review:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-ab424fdcc70a159a7
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T22:50:19.774Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SEC-01",
      "severity": "medium",
      "title": "LINT-02 の「CSP のメタより前に何も無いか」の検査は、HTML のパーサーと違う読み方のコメント（<!-->・<!--->・--!>）でだませる。npm run lint は緑のまま、ブラウザでは CSP のメタが body に入って CSP 全体が効かない",
      "where": "tools/check_dist.mjs 280〜297 行（checkCsp の beforeHead・beforeCsp。正規表現 <!--〜--> の最短一致でコメントを除いてから、空白以外の文字を探す）。T1a-1 の build.mjs（HEAD の 699〜713 行）から同じ形のまま移したもの。tools/check.mjs 300〜302 行の stripHtmlComments も同じ正規表現",
      "evidence": "csp_comment.log: 正しい dist の <head> の直後に「<!-->＋U+200B（見えない文字）＋<!-- -->」を入れると、build.mjs --check-dist --no-build は exit=0・LINT-02 合格。<!---> の形、<!-- a --!> の形、<head> より前に置く形も exit=0。対照（U+200B だけ）は exit=1。正規表現は <!--> を閉じたコメントと読まず、次の --> までをまとめて消すので、間の文字が消える。csp_browser.log（ヘッドレスの Chromium、file://）: 4 つとも「CSP のメタの親=body」「title=INLINE-RAN」（DOM で足した img の onerror 属性が動いた＝CSP が効いていない）。正しい dist は「親=head」で、属性は動かない。src から通した確かめ: src/index.html の <head> の行を「<head><!-->＋U+200B＋<!-- -->」に変えると、npm run lint は exit 0（inject_lint.log。ソースの検査・tsc×3・dist の検査はすべて合格）。その dist も Chromium で「親=body・INLINE-RAN」（csp_browser_injected.log）。今の src と dist には、この形は無い。",
      "repro": "P＝C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/SEC、R＝C:/dev/g_boxing のコピー（npm ci 済み、.git も入れる）。(1) R で node tools/build.mjs を実行する。(2) node P/probe/csp_comment.mjs R <新しい作業フォルダ> を実行すると、v1〜v4 が exit=0・LINT-02 合格になる（v0 の対照は 1）。(3) node P/probe/csp_browser.mjs R R/dist <作業フォルダ>/v1 <作業フォルダ>/v2 <作業フォルダ>/v3 <作業フォルダ>/v4 を実行すると、v1〜v4 は「CSP のメタの親=body title=INLINE-RAN」、dist は head になる。手で確かめるときは、正しい dist/index.html の <head> を <head><!-->x<!-- --> に書き換え（x は見える文字でもよい）、そのフォルダに対して node tools/build.mjs --check-dist --no-build --out <フォルダ> を流す。結果は LINT-02 合格。",
      "suggestion": "HTML の字句の規則どおりにコメントを読む（<!--> と <!---> はその場で閉じ、--!> でも閉じる）。もっと簡単なのは「<head> より前と、head の中で CSP のメタより前に <!-- が 1 つでもあれば誤り」にすること（ビルドの出力では、CSP のメタより前にコメントは無い）。違反の入力（3 つの形）のテストを build.check.test.js に足す。check.mjs の stripHtmlComments も同じ読み方にそろえる（ソースの LINT-01・09 で、間に置いた <iframe> などが隠れる。LINT-01 は dist の検査がコメントを除かずに見るので拾える）。"
    },
    {
      "id": "SEC-02",
      "severity": "medium",
      "title": "画面の遷移の検査が「呼び出しの括弧が直後にある形」しか見ない。window.open?.(u)・window.open.call・別名（const go = window.open）・location.assign.call・location?.assign・document.defaultView.open・location.href &&= u は、ソースと dist の両方をすり抜ける（CSP は遷移を止めない）",
      "where": "tools/check_dist.mjs 96〜105 行（EXTERNAL_FORBIDDEN の open(・location.assign/replace(・location.href などへの代入・location への代入）。guidelines §4.1 N2 の元の一覧は「window.open」「location.assign/replace」を括弧なしで挙げている。T1a-1 の一覧も window.open( の形だったので、前からある狭め方",
      "evidence": "bypass1.log・bypass2.log（ソースは lintFile('src/app/x.js')、dist は build と同じ target で minify した出力を scanExternal に通す）で、次の形が両方とも MISS: window.open.call(window, u)、window?.open(u)、window.open?.(u)、const o = window.open; o(u)、location?.assign(u)、location.replace.call(location, u)、globalThis.location?.replace(u)、document.defaultView.open(u)、location.href &&= u。src/app/boot.js にこれらを入れても（inject_e2e.mjs。index.html は元のまま）npm run lint は exit 0（inject_lint_csp_intact.log）で、dist には window.open?.(e)・location.assign.call(location,e)・location.href&&=e がそのまま残る。その dist を Chromium で ?https://evil.example/probe#sec-probe を付けて開くと、CSP のメタは head にあって効いているのに、外への navigation の要求が 3 件出た（nav_probe2.log。route で止めたので通信はしていない）。location.href &&= u は条件が成り立たない形で入れたので、ブラウザでは動かしていない。location &&= u は tsc が TS2322 で止めた。参考: fetch.call(null, u) も両方で MISS だが、CSP の connect-src 'none' が止める。今の src には、この形は無い。",
      "repro": "P＝C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/SEC。(1) node P/probe/bypass1.mjs C:/dev/g_boxing と node P/probe/bypass2.mjs C:/dev/g_boxing を実行する（リポジトリは読むだけで、何も書かない）。A〜F・H・I・AC2 の行が「MISS | MISS」になる。(2) コピー R で node P/probe/inject_e2e.mjs R C:/dev/g_boxing inject を実行し、cp C:/dev/g_boxing/src/index.html R/src/index.html で JS の分だけにする。R で npm run lint を流すと exit 0。R/dist の 2 ファイルを別のフォルダ D に写し、node P/probe/nav_browser.mjs R D probe を流すと「navigation https://evil.example/probe」が 3 件出る。最後に node P/probe/inject_e2e.mjs R C:/dev/g_boxing restore で戻す。最小の確かめ: src/app/x.js（先頭は // @ts-check）に export function f(u) { window.open?.(u); } を書き、node tools/check.mjs を流すと LINT-01 は合格になる。",
      "suggestion": "呼び出しではなく参照を見る。window・self・globalThis・top・parent の後の .open と ?.open は、括弧を求めずに拾う。素の open は open( に加えて open?.( も拾う。location の後の .assign・.replace は、?. を含め括弧を求めずに拾う。代入の演算子は =・+= に &&=・||=・??= を足す。各形に違反の入力のテストを置く。document.defaultView・frames・opener の接頭辞は N2 ② の一覧に無いので「仕様の直し」（N2 ② に足す）。"
    },
    {
      "id": "SEC-03",
      "severity": "medium",
      "title": "「//ホスト」は直前が「:」なら必ず数えないので、スキームを変数で組んだ URL（`${scheme}://evil.example/`・s + '://evil.example/'）や intent://・googlechromes:// のホストが、ソースと dist の両方をすり抜ける",
      "where": "tools/check_dist.mjs 129 行（SCHEMELESS_HOST は、// の直前が語の文字・「:」・「/」・「\\」なら数えない）と 124 行（URL_WITH_SCHEME が見るのは http・https・ws・wss の 4 つだけ）。guidelines §4.1 N2 ③ は「//ホスト」の文字列を禁止にしている",
      "evidence": "bypass2.log: テンプレートの `${scheme}://evil.example/`（scheme は 'https' か 'http' を入れた変数）、s + '://evil.example/'、'://evil.example/' だけの文字列が、ソースと dist の両方で MISS。bypass1.log: 'intent://evil.example/#Intent;scheme=https;end' と 'googlechromes://evil.example/' も両方で MISS（x-safari-https:// は https: の部分で当たる）。テンプレートの形を inject_e2e.mjs で src/app/boot.js に入れると、npm run lint は exit 0 で、dist に ${r}://evil.example/ が残った（inject_lint_csp_intact.log）。<a> の href に入れれば、利用者が押したときに外へ移る。今の src には、この形は無い。",
      "repro": "P＝C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/SEC。node P/probe/bypass2.mjs C:/dev/g_boxing を実行すると、SC1〜SC3 の行が「MISS | MISS」になる。node P/probe/bypass1.mjs C:/dev/g_boxing では O・P の行が「MISS | MISS」になる。src を通した確かめは SEC-02 の (2) と同じ手順（inject_e2e.mjs）で、lint は緑、grep -o 'evil.example' R/dist/index.html で見つかる。最小の確かめ: src/app/x.js に export const f = (sc) => `${sc}://evil.example/`; を書き、node tools/check.mjs を流すと LINT-01 は合格になる。",
      "suggestion": "// を数えないのは、直前が https?: か wss?: のとき（URL_WITH_SCHEME が既に数えた場合）だけにする。「:」一般では外さない。あわせて「仕様の直し」: N2 ③ に、許す物以外の「スキーム://」（intent:・googlechrome:・googlechromes:・itms-apps: など）を一般に禁止する形を足す（例: [a-z][a-z0-9+.-]*:// を、許可リスト以外はすべて誤りにする）。違反の入力のテストを置く。"
    },
    {
      "id": "SEC-04",
      "severity": "medium",
      "title": "src の下の .cjs など（.js・.mjs・.css・.html 以外）は、ソースの検査の対象に入らない。一方で esbuild は束ねるので、LINT-08・09・10・14 を丸ごとすり抜けて dist に入る（dist の側にこれらの検査は無い）",
      "where": "tools/check.mjs 61 行（TEXT_EXTENSIONS）と 120 行（listLintTargets がこの拡張子のファイルだけを拾う）。T1_spec §1.4 は、製品のコードの規則の範囲を「src/**」としている",
      "evidence": "cjs_lint2.log: src/app/sink.cjs（innerHTML の代入・eval・文字列の setTimeout・postMessage・Math.random が入っていて、先頭に // @ts-check が無い）を boot.js から import しても、npm run lint は exit 0。対象は 35 ファイルのまま変わらず、LINT-09・10・14 も合格。dist には innerHTML=s・eval(s)・postMessage(s,\"*\") が入る。cjs_core_lint.log: src/core/rng.cjs（Math.random()+Date.now()）を import しても exit 0（LINT-07・08 合格）で、dist に Math.random()+Date.now() が入る。eval と文字列の setTimeout は CSP が止めるが、innerHTML（D1）・postMessage（D5）・Math.random（決定性）は止まらない。今の src に該当するファイルは無い。",
      "repro": "P＝C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/SEC、R＝C:/dev/g_boxing のコピー（npm ci 済み。.git が無ければ SOURCE_DATE_EPOCH=86400 を付ける）。(1) node P/probe/cjs_case.mjs R C:/dev/g_boxing inject を実行し、R で npm run lint を流すと exit 0。grep -o 'innerHTML=s' R/dist/index.html で見つかる。(2) node P/probe/cjs_core_case.mjs R C:/dev/g_boxing inject のあと npm run lint を流すと exit 0 で、dist に Math.random()+Date.now() が入る。戻すときは、それぞれ restore を付けて流す（.cjs の中身はコメントだけになる）。",
      "suggestion": "検査する集合を「src の下の全部のファイル」にして、読めない拡張子があれば誤りにする。または、LINT-07 で esbuild が作る metafile の inputs を lint の対象に必ず含め、拡張子が .js・.mjs・.css・.html 以外なら LINT-07 の誤りにする。esbuild が既定で束ねる .cjs・.jsx・.ts・.tsx・.json を、違反の入力としてテストに置く。"
    },
    {
      "id": "SEC-05",
      "severity": "medium",
      "title": "DOM で作った <meta http-equiv=refresh>（m.httpEquiv = 'refresh'）は、本番の CSP の下でも外へ移るのに、ソースと dist の両方で拾われない。一覧にあるのはタグの文字列の形だけで、製品のコードはタグを書かない（D1 で DOM を h() で組む）",
      "where": "tools/check_dist.mjs 113 行（<meta …http-equiv=…refresh のタグの形だけを見る）、guidelines §4.1 N2 ②",
      "evidence": "bypass1.log の J の行: const m = document.createElement('meta'); m.httpEquiv = 'refresh'; m.content = '0;url=' + u; document.head.append(m); は、ソースと dist の両方で MISS（minify の後も httpEquiv=\"refresh\" が残る）。inject_e2e.mjs で src に入れても npm run lint は exit 0。nav_meta.log: 本番の dist（CSP のメタは head にあって効いている）を Chromium で開き、ページの中で同じ DOM の操作をすると、外への navigation（https://evil.example/meta）が出た（route で止めた）。今の src には、この形は無い。",
      "repro": "P＝C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/SEC。(1) node P/probe/bypass1.mjs C:/dev/g_boxing を実行すると、J の行が「MISS | MISS」になる。(2) 本番の dist があるコピー R で node P/probe/nav_browser.mjs R R/dist meta を流すと、「(CSP のメタの親=head)」と「navigation https://evil.example/meta」が出る。",
      "suggestion": "「仕様の直し」: N2 ② に DOM で作る形を足す（httpEquiv のプロパティ、'http-equiv' の属性名の文字列、h('meta', {httpEquiv: …}) の形）。check_dist の共有の一覧に、httpEquiv の語と、引用符で囲んだ http-equiv の文字列を足す（dist では minify の後もプロパティ名が残るので、そのまま拾える）。違反の入力のテストを置く。"
    },
    {
      "id": "SEC-06",
      "severity": "low",
      "title": "プロトコル省略の URL の形のすき間: / と \\ が混ざった始まり・IPv6 のリテラル・%エンコードのホスト・下線・全角のホストを拾わない。WHATWG の URL では、どれも外のホストになる",
      "where": "tools/check_dist.mjs 129 行（SCHEMELESS_HOST。始まりは // か \\\\ の繰り返しだけで、ホストの文字は [a-z0-9-] とドットに限る）",
      "evidence": "bypass1.log の K・L・M・N・AB の行: 実行時の値が /\\evil-example と \\/evil-example の文字列（ソースではバックスラッシュを 2 つ重ねて書く）、'//[2001:db8::1]/x'、'//%65vil.example/x'、'//_evil.example/' が、ソースと dist の両方で MISS。fullwidth.log: 全角の //ｅｖｉｌ.example/x も scanExternal・lintFile のどちらも []。urlparse.mjs（https://game.example/ を基準にした new URL）では、順に https://evil-example/、https://evil-example/、https://[2001:db8::1]/x、https://evil.example/x、https://_evil.example/、https://evil.example/x になる。/ と \\ の混ざった形は、開発者が questions 6-(1) で申告している。今の src と dist には無い。",
      "repro": "P＝C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/SEC。node P/probe/bypass1.mjs C:/dev/g_boxing を実行すると、K・L・M・N・AB の行が「MISS | MISS」になる。node P/probe/fullwidth.mjs C:/dev/g_boxing では scanExternal が [] になる。node P/probe/urlparse.mjs で、解析した先が出る。",
      "suggestion": "プロトコル省略の始まりを「/ と \\ の任意の 2 文字の並び」（JS の文字列のエスケープの形も含める）にする。ホストは、区切りの文字（空白・引用符・<・>・/・\\・?・#・)）までの任意の文字とする。開発者の questions 6-(1) への答えは「直す」（N2 ③ は \\ を使う形と、ドットの無いホストを挙げている）。違反の入力のテストを置く。"
    },
    {
      "id": "SEC-07",
      "severity": "low",
      "title": "ソースだけの規則（LINT-09・10）は、字句の取り違えと Unicode エスケープの識別子ですり抜ける。「)」の後の正規表現がわり算と読まれ、続く文字列の // からが行末までコメント扱いになる。dist の側に D1・D5 の検査が無いので、本番まで残る",
      "where": "tools/check.mjs 263 行（「)」と「]」の後の / を必ずわり算とみなす）、382〜393 行（DOM_FORBIDDEN を code の形の文字の並びで見る）",
      "evidence": "lex_run.log: P/probe/lex_case.js の 9 行目 if (s) /'/.test(s) && '//'; el.innerHTML = s; は、scanJs の code の形で if (s) /'/.test(s) && ' より後ろが全部空白になる（'/.test(s) && ' を文字列、//'; el.innerHTML = s; をコメントと読む）ので、LINT-09 は []。16 行目の、Unicode エスケープ（バックスラッシュ u0069）で書いた innerHTML も []。bypass1.log の U・V の行: minify の出力では n.innerHTML=l に戻るが、dist の検査に LINT-09 が無いので両方で MISS。LINT-01 は、同じ字句の取り違え（W）や Unicode エスケープ（S・T）、location['href'] = u（G）でも、dist の側が拾う（esbuild が書き直すため）。今の src には、この形は無い。",
      "repro": "P＝C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/SEC。node P/probe/lex_run.mjs C:/dev/g_boxing P/probe/lex_case.js を流すと、「LINT-09: []」と、9 行目の code の形（innerHTML が消えている）が出る。node P/probe/bypass1.mjs C:/dev/g_boxing では、U・V の行が「MISS | MISS」になる。",
      "suggestion": "scanJs で if・while・for・with の閉じ括弧の後は、正規表現を許す（開き括弧の前のキーワードを覚えておく）。文字列の外の識別子にある \\u エスケープは、誤りにするか、復号してから見る。または、D1・D5 の名前（innerHTML・outerHTML・insertAdjacentHTML・createContextualFragment・postMessage など）を dist の検査にも足す（minify の後もプロパティ名は残る）。"
    },
    {
      "id": "SEC-08",
      "severity": "low",
      "title": "D1 の禁止の一覧に setHTMLUnsafe・Document.parseHTMLUnsafe（HTML の文字列を解析して入れる新しい API）が無く、LINT-09 で拾わない",
      "where": "tools/check.mjs 381〜394 行（DOM_FORBIDDEN）、guidelines §4.3 D1",
      "evidence": "bypass1.log の X・Y の行: el.setHTMLUnsafe(s) と document.body.append(Document.parseHTMLUnsafe(s).body) は、ソースの LINT-09 で MISS（dist の側にも検査が無い）。どちらも innerHTML と同じく HTML の文字列を DOM に入れる API（Chrome 124・Safari 17.4 から）。LINT-06 の下限の表にも無い。今の src には無い。",
      "repro": "P＝C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1a-2/SEC。node P/probe/bypass1.mjs C:/dev/g_boxing を実行すると、X・Y の行が「MISS | MISS」になる。最小の確かめ: src/app/x.js（先頭は // @ts-check）に export function f(el, s) { el.setHTMLUnsafe(s); } を書き、node tools/check.mjs を流すと LINT-09 は合格になる。",
      "suggestion": "「仕様の直し」: guidelines §4.3 D1 の禁止の一覧に setHTMLUnsafe・parseHTMLUnsafe（と、将来の setHTML）を足し、DOM_FORBIDDEN にも足す。違反の入力のテストを置く。"
    }
  ],
  "checked": [
    "npm run check -- --skip=e2e（コピー、SEC/check_skip_e2e.log）: ① lint 7.2 秒合格・② ユニット 21.2 秒合格・合計 28.8 秒、exit 0",
    "dist の SHA-256: コピーで作った dist は 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50 で、C:/dev/g_boxing/dist と一致。壊し試験の後に src を元に戻して作り直しても同じ値",
    "LINT-01 の一覧は 1 つの定数を共有している: check.mjs は check_dist.mjs の scanExternal（EXTERNAL_FORBIDDEN・URL の形）を import して、ソースの LINT-01 に使う（コードを読んで確かめた）",
    "LINT-01 が当たったもの（ソースと dist の両方）: x-safari-https://、https: の後にタブを置いた URL、ws:evil.example（// なし）、webkitRTCPeerConnection、テンプレートの turns:、location.protocol + '//evil.example/'。dist だけで当たったもの（esbuild が書き直すため）: location['href'] = u、Unicode エスケープで書いた fetch・open、'https:' + '//' + s（bypass1.log・bypass2.log）",
    "serve.mjs（createStaticServer をこのプロセスの中で 127.0.0.1:5230 に立て、生のソケットで送った。serve_battery.log）: ..・%2e%2e・%2e%2e%2f・二重エンコード %252e・生の \\・%5c・%00・INDEX.HTML・末尾のドット・%20・::$DATA・//・/./・サブフォルダ・.hidden・8.3 の短い名前・C: のパス・%u002e・%c0%ae・é は、どれも 400 か 404。root の外のファイル・サブフォルダ・隠しファイルは漏れない。absolute-form と * は 400。POST・PUT・DELETE・OPTIONS・TRACE・CONNECT は 405（Allow: GET, HEAD）。HEAD は本文なし、小文字の get は 400。ディレクトリの一覧は出ない",
    "serve の入口（canonicalPath を entry.mjs に移した後）: node tools/serve.mjs に --root .・--root src/..・--root nonexist を付けると、どれも終了コード 1（リポジトリの根・無いフォルダを拒む）",
    "--dev の出力先: npm run build:dev は out/dev/index.html（5b1701cc…）を作り、dist は 89ce876f… のまま変わらない。out/dev の 2 ファイルを --check-dist --no-build にかけると、LINT-01（EventSource）・LINT-02（script が 2 本・connect-src 'self'）・LINT-15 で不合格（exit 1）。開発用のビルドが dist の検査を通る道は見つからなかった（--dev --out dist の明示は、決定どおりの許可）",
    "変異 20 個（stuns/turns を外す、\\\\ホストの枝を外す、ドットを必須にする、// を必須にする、接頭辞つき open の枝を外す、script の本文の NUL・<!-- の検査を外す、build の <!-- の BuildError を外す、RTCPeerConnection に \\b を戻す、location の接頭辞を外す、meta refresh を外す、data: の復号を外す、base64 を伏せない、location の項目を href だけにする、mediaDevices を外す、ソースの LINT-01 を bare の形で見る、名前空間を前方一致にする、connect-src 'self' の検査を外す、location.assign/replace を外す、--dev の既定を dist にする）を check・build.check・build・build.cli のテストに当てた。20 個とも killed。変異なしの基準は exit 0（mutate_sec.log・mutate_baseline.log）。書き戻した後、3 ファイルが元と同じことも確かめた",
    "CSP の文字列とハッシュ: 正しい dist は Chromium（file://）で CSP のメタが head にあり、DOM で足したインラインのイベント属性は動かない（csp_browser.log の dist の行）。<!-- の BuildError と、script の本文の NUL・<!-- の検査は、テストが守っている（変異で確かめた）"
  ],
  "notChecked": [
    "プロジェクトの E2E（npm run check の ④・playwright test）は、指示どおり回していない。ブラウザでの確かめには、コピーの node_modules の Playwright を使い、ヘッドレスの Chromium で file:// を開いた。file:・data:・blob: 以外の要求は全部 route で止めて記録した（ポートと test-results は使っていない。外への通信もしていない）",
    "WebKit（Safari）では確かめていない。CSP のメタが body に入ったときの扱い（SEC-01）と、DOM で足した meta refresh（SEC-05）を見たのは Chromium だけ",
    "実機の Android・iOS での intent:・googlechromes: の動き（SEC-03 の後半）は確かめていない",
    "SEC-04 で試したのは .cjs だけ。.ts・.tsx・.jsx・.json は、tsc と esbuild の扱いを確かめていない",
    "SEC-02 の location.href &&= u は、ブラウザでは動かしていない（条件が成り立たない形で入れた）。location &&= u は tsc が TS2322 で止める",
    "serve の --root を dist・out に限る件（AC-T1c-18、T1c-2）、Host のヘッダー（DNS の付け替え）、E2E の WebRTC の網（T1c-1）は、決定どおり後のタスクの分なので見ていない",
    "gate.mjs の TL-01（DEF-001）は、SEC の観点の外なので見ていない",
    "スクラッチに残したもの（消していない。すべて impl_T1a-2 の下）: sec_head_build.mjs（HEAD の build.mjs の写し）、SEC/repo（out/dev ができている）、SEC/repo2/src/app/sink.cjs と SEC/repo2/src/core/rng.cjs（中身はコメントだけで、import されない）、SEC/serve_area（secret.txt を含む）、SEC/csp_area、SEC/injected_dist・injected_dist2、SEC/devcheck、SEC/probe の下の _tmp_head.mjs・boot.js.orig2。C:/dev/g_boxing には何も書いていない（git status は始めたときと同じ）"
  ]
}
```

## 最後のテキスト

Let me read the rest of check.mjs while considering the approach.

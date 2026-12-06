# review:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-af17193ff0aa9e84f
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:34:58.041Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SEC-01",
      "severity": "medium",
      "title": "WebRTC の網（N3 ⑥・AC-T1c-17）が、読み直しの前の呼び出しと子の文書の呼び出しを記録しない。アプリが例外を捕まえると、そのテストは落ちない",
      "where": "test/e2e/fixtures.mjs:46-56（RTC_TRAP。記録をその文書の window.__e2eRtcCalls に持つ）と :62-77・:170-176（READ_PAGE_SIDE。終わりに、主の枠の今の文書だけを読む）。AC-T1c-17",
      "evidence": "罠は投げるので、接続そのものはできない。困るのは、アプリが例外を捕まえて握りつぶすときだけ。fixtures.mjs の RTC_TRAP と READ_PAGE_SIDE を写した実験 exp2.mjs の出力（exp2_1.log。Chromium・WebKit とも同じ）:\n- 主の文書で try { new RTCPeerConnection() } catch {} を実行した直後は ['RTCPeerConnection']（b_beforeReload）。page.reload() の後に READ_PAGE_SIDE と同じ式で読むと []（b_afterReload_READ）。\n- about:blank の iframe（createElement('iframe')。LINT の N2 は '<iframe' の文字列だけを禁止し、frame-src 'none' は about:blank を止めない）で new f.contentWindow.RTCPeerConnection() を実行すると、罠は投げる（Playwright が子の枠にも注入する）。記録は子の配列 childCalls=['RTCPeerConnection'] に入り、主の枠の topCalls は []、a_READ も []。\n- どちらの場合も、Node の側の console の error と pageerror は 0 件。\n今の T1c-1 のテストにも同じ形がある。selftest.spec.mjs の AC-T1c-14 のテストは openSelftest で 2 回 goto するので、1 つ目の文書の記録は網に届かない。網④（CSP）と網⑤（resource）も同じく文書ごとの作りだが、ここは作りから言えるだけで、実行では確かめていない。CSP の違反は、どちらのエンジンでも console の網が拾うことを exp1 で確かめた（A_console）。",
      "repro": "S=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1\n1) T1c-1 の作業ツリーの写し $S/SEC/repo（npm ci 済み）で node tools/build.mjs を実行し、dist/index.html を $S/SEC/www1/index.html に写す。\n2) node tools/serve.mjs --port 5230 --host 127.0.0.1 --root $S/SEC/www1 を別に起動する。\n3) cd $S/SEC/repo && node $S/SEC/tools/exp2.mjs $S/SEC/repo を実行し、出力の b_afterReload_READ=[]、a_iframe.childCalls=['RTCPeerConnection']、a_READ=[]、nodeSide が空であることを見る。\nspec で確かめる場合: fixtures.spec.mjs に次の壊し試験を足して回す。test('壊し試験: 捕まえた後に読み直す', async ({ page, appUrl }) => { test.fail(); await openApp(page, appUrl); await page.evaluate(\"(() => { try { new RTCPeerConnection(); } catch {} })()\"); await page.reload(); await waitForMark(page, 'app:ready'); }); 落ちるはずのテストが通るので、test.fail が「失敗するはずが通った」と報告する。iframe の版（document.body.appendChild(document.createElement('iframe')).contentWindow の RTCPeerConnection を try で呼ぶ）も同じ。",
      "suggestion": "罠から Node の側へすぐに報告する。例: guard の中で、移動の前に await page.context().exposeBinding('__e2eRtcReport', (_src, name) => records.webrtc.push(name)) を置き、罠の中で window.__e2eRtcReport?.(name) を呼ぶ。これなら全部の枠・全部の文書に効く。あるいは罠の中で、決まった接頭辞を付けて console.error も出す。罠は page.addInitScript ではなく context.addInitScript で入れ、ポップアップにも効かせる。壊し試験に「捕まえて読み直す」と「iframe の中で捕まえる」の 2 本を足す。網④・⑤も、読み直しの前の分を framenavigated で読むかを、テックリードが判断する。"
    },
    {
      "id": "SEC-02",
      "severity": "medium",
      "title": "build.test.js の git（init・add・commit）と build.mjs の runGitDefault が GIT_DIR などの環境変数をそのまま引き継ぐ。GIT_DIR があると、外の別のリポジトリにコミットを作る",
      "where": "test/tools/build.test.js:460-475（env = { ...process.env, ... } で spawnSync('git', ..., { cwd: repo, env })）。tools/build.mjs:139-146（runGitDefault は env を渡さず、親の環境を継ぐ）",
      "evidence": "捨て用のリポジトリ $S/SEC/victim1（git init と空のコミット 705cbec）を作り、GIT_DIR をそこに向けて、このテストの describe だけを回した。\nGIT_DIR=\"$V/.git\" node --test --test-name-pattern=\"buildTime の git の道\" test/tools/build.test.js の結果:\n- 終了コード 1。(c) が actual ['git','2026-01-02T03:04:05.000Z']、expected ['none','1970-01-01…'] で落ちた。runGitDefault も GIT_DIR を継いで、外のリポジトリの時刻を拾ったため。\n- git -C $V log --stat の先頭に「7b6b142 buildTime の試験」が増え、app/package.json・app/src/app/boot.js ほか、写しのソース全部がコミットされた（gitdir_leak_1.log）。\nGIT_DIR が C:\\dev\\g_boxing\\.git を指す環境（git のフックの中・それを書き出す道具など）で npm test を回すと、本物のリポジトリの今の枝に、コミットと index の変更が入る。GIT_INDEX_FILE だけが設定された環境（pre-commit のフック）でも、git add が外の index を書き換える形になる。なお今のリポジトリにはフックが無く（.git/hooks に sample 以外なし、core.hooksPath なし）、普段の実行では起きない。",
      "repro": "S=上と同じ\n1) V=$S/SEC/victim2 として mkdir -p $V && cd $V && git init -q && git -c user.name=v -c user.email=v@example.invalid -c commit.gpgsign=false commit -q --allow-empty -m init を実行する。C:\\dev\\g_boxing は使わない。\n2) cd $S/SEC/repo && GIT_DIR=\"$V/.git\" node --test --test-reporter=spec --test-name-pattern=\"buildTime の git の道\" test/tools/build.test.js を実行する。\n3) git -C $V log --oneline --stat | head で「buildTime の試験」のコミットと app/** のファイルを見る。",
      "suggestion": "テストの env を作るときに、GIT_DIR・GIT_WORK_TREE・GIT_INDEX_FILE・GIT_OBJECT_DIRECTORY・GIT_ALTERNATE_OBJECT_DIRECTORIES・GIT_COMMON_DIR・GIT_NAMESPACE・GIT_CEILING_DIRECTORIES・GIT_PREFIX を消す。git -C repo で呼び、init の後に git rev-parse --absolute-git-dir が repo/.git であることを確かめてから add・commit する。build.mjs の runGitDefault も同じ変数を消した env で git log を呼び、根の自分のリポジトリの時刻だけを読むようにする（AC-T1c-16 ②「外側のリポジトリの時刻を拾わない」と同じ趣旨）。"
    },
    {
      "id": "SEC-03",
      "severity": "medium",
      "title": "自己診断のボタンの処理で起きた想定外の例外を、画面の注記に出すだけで握りつぶしている。errors()・console・pageerror のどこにも出ないので、E2E の「例外 0」の網から見えない",
      "where": "src/app/selftest.js:114-129（button の .catch は note.textContent だけ。:123 のコメント「__game.errors() にも残す」と食い違う）、src/app/errors.js（kind 'caught' を足す口が無く、どこからも push されない）。guidelines §5.6（プログラムの誤りは境界で捕まえて app/errors.js に記録し、console.error に出す）。AC-T1c-02・14・15（WebKit では例外 0 だけを見る）",
      "evidence": "exp3.mjs（exp3_1.log）。?selftest=1&spike=1 を開いた後に JSON.stringify を投げる関数に差し替え、「印を書く」を押した。Chromium・WebKit とも次のとおり:\n- 注記は「誤り: TypeError: 壊した stringify」。\n- __game.errors() は []。\n- Node の側の console の error と pageerror も 0 件。\nそのため、ボタンの処理の誤りでは E2E の共通の網が落ちない。selftest.spec.mjs の音の WebKit の分は、例外 0 を網に任せ、audio.state が「未作成」でないことだけを見ている。src を grep しても、kind 'caught' を push する箇所は 0 件。",
      "repro": "S=上と同じ。SEC-01 の 1)・2) の後で cd $S/SEC/repo && node $S/SEC/tools/exp3.mjs $S/SEC/repo を実行し、出力の noteAfterThrow・errorsAfterThrow=[]・nodeSide を見る。\n手で確かめる場合: ?selftest=1 を開き、開発者ツールで JSON.stringify=()=>{throw new TypeError('x')} を実行してから「印を書く」を押す。__game.errors() が空のままであることを見る。",
      "suggestion": "boot から自己診断に「捕まえた誤りを記録する関数」を渡す。中身は errors に {kind:'caught', message} を push し、log.error（console.error）にも出すもの。ボタンの .catch はそれを呼ぶ（guidelines §5.6 の境界の扱い）。E2E の網に掛かるようにしたうえで、例外が想定内のものは Result で返す形に寄せる。selftest.js:123 のコメントを実際の動きに合わせる。"
    },
    {
      "id": "SEC-04",
      "severity": "low",
      "title": "errors() に文書の完全な URL（file:// では OS のユーザー名を含むパスと問い合わせ）が入る。自己診断の書き出し（送ってもらう JSON）には、選んだファイルの名前と、ほかのページの localStorage のキーの名前が入る",
      "where": "src/app/errors.js:61-64（e.filename をそのまま message に入れる）、src/app/selftest.js:487（S-4 の file.name を results に入れる）・:382-389（書き出しに lifecycle.log を入れる）、src/platform/lifecycle.js:63（storage の出来事の key）",
      "evidence": "exp2.mjs の fileErrors（Chromium、file:// で ?selftest=1。fillRect を関数でなくして、アプリの中で TypeError を起こした）の結果: {kind:'error', message:'TypeError: a.fillRect is not a function @ file:///C:/Users/necoak/AppData/Local/Temp/…/SEC/repo/dist/index.html?selftest=1:22:31754'}。WebKit の file:// では 'Script error.' だった。errors() は外に送られず、今の書き出しにも入らない。ただし guidelines §5.7 は「端末診断で見られる」としており、DR-0 で利用者に送ってもらう前提とつながる。S-4 の『選んだ: <ファイル名>…』は results に入って書き出される。file:// では localStorage がほかの HTML と共通なので（guidelines §2.4）、ほかのページが書いたキーの名前が、storage の出来事として書き出しの lifecycle.log[].key に入りうる。",
      "repro": "S=上と同じ。cd $S/SEC/repo && node $S/SEC/tools/exp2.mjs $S/SEC/repo を実行し、出力の fileErrors を見る（file:// は $S/SEC/repo/dist/index.html を開く）。S-4 は ?selftest=1&spike=1 で JSON のファイルを選び、書き出しの items['spike.s4'].text にファイルの名前が入ることを見る。",
      "suggestion": "errors の filename は、最後のパスの部分（index.html:行:列）だけにし、問い合わせを外す。CSP の blockedURI も同じ扱いにする。S-4 はファイルの名前を出さず、大きさと文字数だけにする。書き出しの lifecycle の storage の出来事は、キーの名前を ringline. で始まるものだけにするか、出さない。"
    },
    {
      "id": "SEC-05",
      "severity": "low",
      "title": "WebKit では、自己診断を開いて印を読むだけで DB ringline-mark（版 0）ができて残る。AC-T1c-14 の「読むだけで書かない」の E2E は Chromium でしか確かめていない",
      "where": "src/platform/images/store.js:228-249（readIdbMark。onupgradeneeded で transaction.abort() して「無い」にする）、test/e2e/selftest.spec.mjs:28-41（DB の一覧は Chromium だけで見る）。AC-T1c-14",
      "evidence": "exp2（exp2_1.log）と exp3（exp3_1.log）の Playwright の WebKit: タイトルだけを開いた後は ['ringline@1']。?selftest=1 を開いて読むだけ（ボタンは押さない）の後は ['ringline-mark@0','ringline@1']。同じ文脈の別のページで開き直しても ringline-mark@0 が残る。Chromium は残らない。表示は「なし」のまま。iOS の実機は確かめていない（Playwright の WebKit での観察）。",
      "repro": "S=上と同じ。SEC-01 の 1)・2) の後で cd $S/SEC/repo && node $S/SEC/tools/exp3.mjs $S/SEC/repo を実行し、webkit の afterSelftestRead・otherPageLater を見る。",
      "suggestion": "無い DB を開かずに済ませる。indexedDB.databases() があれば、それで有無を見てから開く。中止した後（isAbsent のとき）に deleteDatabase(STORAGE.markDb.name) を呼んで後を残さない手もある。selftest.spec の「読むだけでは DB を作らない」を WebKit にも広げる（databases() は WebKit にもある）。"
    },
    {
      "id": "SEC-06",
      "severity": "low",
      "title": "log.js は console を値として受け取って console.error に届いており、LINT-11 を別名で避けている（§4.9 の類 A の形）。仕様の直しが要る",
      "where": "src/app/boot.js:108（(win).console を型の変換で取り出して createLogger に渡す）、src/app/log.js:63（sink.error(...)）。tools/check.mjs:449-475（LINT-11 は src の console.* を例外なく禁止する）",
      "evidence": "開発者は deviations で申告している（「LINT-11 の console の直接の呼び出しを避けるため」）。guidelines §5.6 は、プログラムの誤りを console.error に出すことを求めている。一方 §5.7 と LINT-11 は、app/log.js にも例外を置いていない。そのため、受け手を変数に入れて網の外から呼ぶ形（§4.9 の類 A）になっている。網が見ない形なので、ほかのファイルが同じやり方で console を使っても、網は止めない。",
      "repro": "grep -n \"console\" src/app/boot.js src/app/log.js tools/check.mjs で、boot.js:108 の取り出し、log.js:63 の呼び出し、LINT-11 の CONSOLE_RE（:475）に log.js の例外が無いことを見る。",
      "suggestion": "仕様の直し: LINT-11 の例外として src/app/log.js の 1 ファイルを check.mjs の定数に置き（例外の一覧は 1 か所）、log.js では console.error を直接呼ぶ。あるいは「出力先は boot が値で渡す」を guidelines §5.7 に正式な道として書き、ほかのファイルで console を値として受けることを禁止する。どちらにするかはテックリードが決める。"
    },
    {
      "id": "SEC-07",
      "severity": "low",
      "title": "AC-T1c-16 の (b)・(c) の一時の git のリポジトリとコピーを、指示の out/test/ ではなく os.tmpdir() に作っている。申告には無い",
      "where": "test/tools/build.test.js:460-475（useTempDirs('ringline-buildtime-test-')）、test/tools/helpers.js:22-32（mkdtempSync(path.join(os.tmpdir(), prefix))）",
      "evidence": "ワークフローの指示（DoR の補足）は「テストの (b) の一時の git のリポジトリと (c) のコピーは out/test/ の下に実行ごとに一意の名前で作る」。実装は OS の一時フォルダに作り、after で rmSync している。(c) の「外側のリポジトリ」も g_boxing ではなく、その一時のリポジトリ自身になる。性質（-- . で根の下だけを見る）は確かめられており、g_boxing の中に入れ子のリポジトリを作らない分、安全とも言える。ただし指示との違いが返り値に書かれていない。",
      "repro": "test/tools/helpers.js:22-32 と test/tools/build.test.js:460-475 を読む。",
      "suggestion": "申告（deviations）に足して、テックリードに判断を仰ぐ。out/test/ に移すなら、SEC-02 の GIT_* を消す直しと一緒に行う（g_boxing の作業ツリーの中の入れ子になり、GIT_DIR が漏れたときの害が大きくなるため）。"
    }
  ],
  "checked": [
    "npm run check -- --skip=e2e を写し（$S/SEC/repo。npm ci 済み）で実行して緑（① lint 6.2 秒・② ユニットとカバレッジ 35.0 秒、合計 41.6 秒、終了コード 0。$S/SEC/check_1.log）。S=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1",
    "本番の dist の CSP: 文字列が guidelines §4.2 と一致し、script-src の sha256（GLihT21p…）がインラインの script 1 本の SHA-256 と一致。dev（out/dev）は 2 本のハッシュ（ライブリロードと本体）がどちらも一致し、connect-src 'self'（$S/SEC/tools/inspect_dist.mjs）",
    "開発用の残りが本番に入る経路: 本番の dist に EventSource・__reload・__DEV__・__BUILD_TIME__・__APP_VERSION__ の名前が無く、isDev は define の値で固定の false（isDev:!1。実行時の大域の名前は読まない）。dev の出力先は既定で out/dev",
    "AC-T1c-03 の偽装の口（Chromium・WebKit、exp1）: ?debug=1 が無い場合（無し・?debug=true・?Debug=1・#?debug=1）は __GAME_ENV__ が重ならず、debug も生えない。?debug=1・?debug=%31・?x=1&debug=1・?debug=1# では重なる（利用者が URL に付けたときだけ。guidelines §6.2 の設計どおり）。dev のビルドでも __GAME_ENV__ は ?debug=1 のときだけ読む。applyEnvOverride は自分の名前の 8 つの真偽値だけを受け、__proto__ などは捨てる",
    "CSP 違反の網を __game.errors() に切り替えた影響: 起動の前（body の先頭の <img src=\"/early.png\">）の違反も、アプリの記録係が拾う（Chromium・WebKit とも、旧の addInitScript の記録係と同じ 1 件）。console の網も、両方のエンジンで同じ違反を拾う（exp1 の A_early・A_console）。__game が無い・errors が投げるときは記録に残す（fail-closed）",
    "persist() の自動の呼び出しは無い: Chromium で、タイトル・?selftest=1・?selftest=1&spike=1&debug=1 のどれでも 0 回（persisted・estimate だけ。exp1 の C）。呼び出し元は selftest.js:203 のボタンだけ（grep）。WebKit は navigator.storage の差し替えが記録されなかったので、呼び出し元が 1 か所であることで確かめた",
    "自己診断の DOM: 値は textContent（el()・row.set）・textarea.value・定数の dataset だけで入る。innerHTML・outerHTML・insertAdjacentHTML・DOMParser・document.write・postMessage・eval・new Function は src に無い（grep）",
    "src の window・document・navigator の別名（win・doc・nav・idb・m・store）で届くメンバーを全部挙げた。禁止の一覧（open・write・location の代入・postMessage・mediaDevices・serviceWorker・sendBeacon）に届くものは無い。location は .search・.protocol の読みだけ。外への API は navigator.share（S-4、ボタンだけ）と <a download>（blob:、1 秒後に revoke）だけ",
    "T1a-5b で塞ぐ形と §4.9 の類 G: src に Function・.constructor(・Temporal・ownerDocument・Document.prototype・document.open(・navigation.・frames.location／frames.open・遷移の添字のキー・/// <reference・@ts-nocheck／@ts-expect-error・.mjs・URL の部品（host など）への代入が無い。globals.d.ts は declare const の 3 行だけ。src/index.html にイベント属性・noscript・svg・math が無い（selftest.js の frames はローカルの数の変数）",
    "共通フィクスチャ: route.abort('failed') と routeWebSocket(/.*/) が残る。RTC_TRAP は主の文書では、3 つの名前の呼び出しを記録して投げる（exp1・exp2）",
    "開発用サーバー（T1c-1 では変えていない tools/serve.mjs）をポート 5230 で試した: ..%2f・%2e%2e・%5c・..\\・%252e%252e・大文字・末尾のドット・%20・%00・::$DATA・%3A%3A%24DATA・/./・//・con・build-report.json は 400 か 404。2,100 文字は 414。POST・PUT・OPTIONS・TRACE は 405。ディレクトリの一覧は出ない。nosniff・no-store が付く",
    "buildTime の値の経路: SOURCE_DATE_EPOCH は ^\\d{1,12}$ で検査し、git の出力も同じ形に限る。define の値は JSON.stringify で入り、build_info.js の 1 か所だけが typeof で確かめて読む（grep で、__DEV__ などの使用は build_info.js と globals.d.ts だけ）",
    "ログ（log.js）は端末内のリングだけで、__game からは出ない。kv の失敗の detail は name・code・message だけで、保存した値は入れない（describeError）"
  ],
  "notChecked": [
    "E2E のスイート（4 プロジェクト・13 プロジェクト）は回していない（指示により）。開発者の申告にある「外部要求 0・CSP 違反 0」は鵜呑みにしていない。自分の実験で見たのは、タイトルと自己診断の起動、一部のボタン（印を書く・S-1）だけ。自己診断の全部のボタンの流れ（音・S-2・S-4 の share・S-5）で、外部への要求の記録は取っていない",
    "リードQA の DoD の道具 docs/qa/tools/dod_t1c1_forms.mjs は再実行していない（開発者のログ $S/dod_forms_1.log の「計 0 件」を見ただけ）",
    "iOS・Android の実機（SEC-05 の ringline-mark@0 は、Windows の Playwright の WebKit での観察）",
    "網④（CSP）と網⑤（resource）が読み直しの前の分を失うことは、作りから言えるだけで、実行では確かめていない（CSP は console の網が拾うことを exp1 で確かめた）",
    "AC-T1c-08 のオフラインは、開発者のテストを読んだだけ（読み込んだ後に setOffline にしてから、読み直しをしない形）。実行はしていない",
    "作ったもの（どれも消していない。ジャンクションは作っていない）: $S/SEC/repo（作業ツリーの写し。中で npm ci・dist・out/dev を作った）、$S/SEC/www1（dist の写しと、早い CSP 違反の early.html）、$S/SEC/victim1（SEC-02 の実験で GIT_DIR を向けた捨て用のリポジトリ。コミット「buildTime の試験」が 1 つ増えた）、$S/SEC/tools（inspect_dist.mjs・exp1.mjs・exp2.mjs・exp3.mjs）、ログ（$S/SEC/npm_ci_1.log・check_1.log・build_dev_1.log・serve_1.log・exp1_1.log・exp2_1.log・exp3_1.log・gitdir_leak_1.log）。ポート 5230 の tools/serve.mjs はバックグラウンドで起動したままで、このエージェントが返り値を返した時点で止まる。C:\\dev\\g_boxing には何も書いていない"
  ]
}
```

## 最後のテキスト

Let me start the copy into the scratch area in the background while I read code.

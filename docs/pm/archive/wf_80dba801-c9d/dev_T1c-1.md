# dev:T1c-1（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-a87fe9d5c157f435b
- フェーズ: Implement
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:11:37.920Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "status": "done",
  "checkGreen": true,
  "checkTable": "npm run check の結果（最終のツリーで実行。終了コード 0。ログは C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/check_3.log）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 5.9 秒 | 合格 | — |\n| ② ユニット quick＋カバレッジ | 33.6 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | T2d から有効 |\n| ④ E2E スモーク | 52.5 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 4173（既定）。76 passed (45.2s) |\n| 合計 | 92.4 秒 | 合格 | 目標 5 分・上限 7 分の内 |\n\n参考（どれも check の外で回したもの）:\n- npm test（unit と tools）: 740 件中 740 件合格、失敗 0。\n- 全 13 プロジェクトで全 spec（npx playwright test）: 430 passed・12 skipped・0 failed（3.6 分）。ログは C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/e2e_all_projects_4.log\n- 新しい spec 2 本を 4 プロジェクトで --repeat-each=3: 174 passed・6 skipped・0 failed（2.4 分）。不安定なテストは出ていない。ログは C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/e2e_repeat3_5.log\n- カバレッジ: C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/coverage_summary_3.md（行/分岐/関数: env.calc.js 100/100/100、kv.calc.js 100/97.9/100。閾値は 80/70/85）",
  "filesChanged": [
    "src/app/boot.js",
    "src/main.js",
    "src/config/storage.js",
    "src/styles/main.css",
    "tools/build.mjs",
    "tsconfig.core.json",
    "tsconfig.web.json",
    "test/e2e/fixtures.mjs",
    "test/e2e/fixtures.spec.mjs",
    "test/e2e/smoke.spec.mjs",
    "test/tools/build.test.js",
    "test/unit/app.boot.test.js",
    "src/app/debug.js",
    "src/app/errors.js",
    "src/app/log.js",
    "src/app/selftest.js",
    "src/audio/probe.js",
    "src/config/build_info.js",
    "src/data/selftestGolden.js",
    "src/platform/env.calc.js",
    "src/platform/env.js",
    "src/platform/viewport.js",
    "src/platform/kv.calc.js",
    "src/platform/kv.js",
    "src/platform/lifecycle.js",
    "src/platform/images/store.js",
    "src/styles/selftest.css",
    "src/types/globals.d.ts",
    "test/e2e/platform.spec.mjs",
    "test/e2e/selftest.spec.mjs",
    "test/unit/env.calc.test.js",
    "test/unit/kv.calc.test.js",
    "test/unit/selftestGolden.test.js"
  ],
  "acEvidence": [
    {
      "id": "AC-T1c-01",
      "pass": true,
      "evidence": "npm run check の ④（4 プロジェクト）で、smoke.spec.mjs の『スモーク: __game v1 の T1 の分（apiVersion・version・ready・scene・errors。debug は ?debug=1 が無いと無い。AC-T1c-01）』が合格。期待は toEqual で次のとおり: apiVersion 1。version は app・engine・schema・phase・build で、build は dist/build-report.json の buildTime（2026-12-06T09:34:51.000Z、buildTimeSource は git）。scene は title、errors は []、hasDebug は false。await g.ready も解決する。CSP 違反の網は fixtures.mjs の READ_PAGE_SIDE で __game.errors() の kind csp を読む形に切り替えた。__game が無いときや errors が投げたときも記録に残す。切り替えた網が実際に捕まえることは fixtures.spec.mjs で確かめた: 『確かめ: インラインのイベント属性は CSP で止まり、違反を記録する』（expectCaught csp /^script-src/）と、壊し試験『CSP 違反があるとテストが落ちる』（test.fail）がどちらも 4 プロジェクトで合格（check_3.log: 76 passed）。"
    },
    {
      "id": "AC-T1c-02",
      "pass": true,
      "evidence": "smoke.spec.mjs の『スモーク: ?selftest=1 が例外 0 で表示され、全項目に値か「未対応」「未実装（T○）」が出て、決定性の代表の点が OK（AC-T1c-02・19）』が check の 4 プロジェクトで合格。§3.4 の行の data-item の並び（版・環境・画面・保存・保存領域の印・決定性・音・性能・ライフサイクル）を toEqual で比べた。各行について、pending が無く値が空でないこと、na なら『未対応』を含むこと、todo なら『未実装（T〇）』の形であることを確かめた（det.fights は 未実装（T2a）、perf.forecast は 未実装（T2c））。perf.boot は『数字ms（読み込みの始まりから 数字ms）』の形。書き出しの JSON の items のキーも同じ並び。例外 0 は共通フィクスチャの網が見た。&spike=1 の行（S-1・S-2・S-4・S-5・S-8）の表示は selftest.spec.mjs の『スパイク S-4・S-5・S-8: …』で確かめた。全 13 プロジェクトでも合格（e2e_all_projects_4.log: 430 passed）。"
    },
    {
      "id": "AC-T1c-03",
      "pass": true,
      "evidence": "platform.spec.mjs（gate の外。npx playwright test test/e2e/platform.spec.mjs test/e2e/selftest.spec.mjs を 4 プロジェクトで、および全 13 プロジェクトで合格。e2e_extra_2.log・e2e_all_projects_4.log）の 3 つのテスト。(1)『?debug=1 のとき、__GAME_ENV__ が <html> の data-* と debug.env() に重なる』: addInitScript で {ios:true, standalone:true} を置くと、html の data-ios と data-standalone が true になり、debug.env() も同じ値。(2)『?debug=1 が無いと重ならない（standalone・inApp は本物の false のまま。debug も無い）』。(3)『debug.env({...}) で偽装し直すと data-* も付け直す（真偽値でない値・知らない名前は捨てる）』。ユニットは env.calc.test.js の applyEnvOverride の 4 件。"
    },
    {
      "id": "AC-T1c-04",
      "pass": true,
      "evidence": "env.calc.test.js の『env.calc: parseUserAgent の UA の表（AC-T1c-04。G0 r2 DATA-09）』の 22 行が npm test で合格。行の中身: iPhone の Safari と Chrome（CriOS）、iPad の古い UA、iPadOS の Safari（Macintosh かつタッチ点 5）、iPadOS の下限（タッチ点 2 は iPad）、macOS の Safari（タッチ点 0 と 1 は iPad にしない）、macOS の Chrome・Firefox・Edge、Android の Chrome、Windows の Chrome・Edge（タッチの PC を含む）・Firefox、iPhone と Android の LINE、iPhone と Android の Instagram、iPhone の Facebook、Android の WeChat、空の UA。抜き取りの壊し試験もした: iPadOS の判定を maxTouchPoints > 0 に変えると、この describe が落ちた（その場で壊して元に戻し、cmp で一致を確認）。"
    },
    {
      "id": "AC-T1c-05",
      "pass": true,
      "evidence": "ユニット（kv.calc.test.js）: 『kv.calc: classifyStorageError（guidelines §4.6 S2 の 3 種）』で、QuotaExceededError・NS_ERROR_DOM_QUOTA_REACHED・code 22・code 1014 が quota になり、SecurityError などが unavailable、それ以外が unknown になる。壊し試験: QUOTA_CODES から 1014 を外すと落ちた。プローブの後片付け: 『probeStore: 書く → 読む → 消すの順で、成功なら ok:true、試験用のキーは残らない』と、setItem・getItem・removeItem が投げる各ケース（消すのは finally）。E2E（platform.spec.mjs、gate の外）: 『localStorage の setItem が投げても例外 0 で起動し、kv はメモリ（mem）に縮退する』で、__game.debug.storage.mode().kv が mem になる。『ふつうに起動すると kv は ls、プローブの後に ringline. のキーが残らず…』で、プローブの後に ringline.probe が無いことを確かめた。キーの名前は config/storage.js の STORAGE.kvKeys.probe（ringline.probe）。"
    },
    {
      "id": "AC-T1c-06",
      "pass": true,
      "evidence": "platform.spec.mjs（gate の外。4 プロジェクトと全 13 プロジェクトで合格）の 5 つのテスト。(1) ふつうの起動: Chromium の http では idb。プローブの後に ringline. のキーが無く、DB ringline の images が 0 件。(2) IndexedDB を使えなくすると ls になり、ls の試験用のキー ringline.img.__probe__ は残らない。(3) IndexedDB と localStorage の両方がだめなら mem。(4) IndexedDB の open が返らない場合: app:ready の印が images:probed より先に付き（起動を待たせない）、2 秒×2 回で打ち切って ls になる（経過は 3900ms 以上）。(5) ブラウザごとの値。自己診断の値（selftest_values_2.log）: file:// の Chromium で idb（348ms・open 1 回）、file:// の WebKit で idb（329ms・open 1 回）。"
    },
    {
      "id": "AC-T1c-07",
      "pass": true,
      "evidence": "debug.js の __game.debug.hashFights({seeds, R}) は async。今は kind golden-t1 で、T1b のゴールデン値の計算（rng・digest・hash32・checksum32・names）を返す。platform.spec.mjs の『hashFights の乱数・digest・hash32・checksum32 が golden_rng.json と一致する』で、ページの中の値を Node で読んだ test/fixtures/golden_rng.json と比べ、WebKit（iphone13-webkit と全 13 プロジェクトの webkit 系）と Chromium の両方で合格。自己診断でも det.digest.0〜3・det.hash32.0〜2・det.checksum32.0〜1・det.rng.1 がすべて ok（smoke で確認）。"
    },
    {
      "id": "AC-T1c-08",
      "pass": true,
      "evidence": "platform.spec.mjs の『オフラインの起動版: 読み込んだ後に setOffline(true) にしても hashFights とタイトルが動き、外部への要求 0（AC-T1c-08）』が 4 プロジェクトと全 13 プロジェクトで合格。外部への要求が 0 であることは共通フィクスチャの網が見た。"
    },
    {
      "id": "AC-T1c-11",
      "pass": true,
      "evidence": "npm run check の ② が出した coverage/summary.md（写しは coverage_summary_3.md）: src/platform/env.calc.js は行・分岐・関数が 100.0/100.0/100.0、src/platform/kv.calc.js は 100.0/97.9/100.0。閾値 80/70/85 で、どちらも合格。"
    },
    {
      "id": "AC-T1c-14",
      "pass": true,
      "evidence": "selftest.spec.mjs（gate の外）の『保存領域の印: 書く → 読み直した後に表示される → 消す → 無いと表示される（AC-T1c-14。Chromium）』が、Chromium 系の全プロジェクトで合格（file-chromium と file-edge を含む）。開いた直後は mark.kv も mark.idb も なし。読むだけでは DB ringline-mark を作らない（indexedDB.databases() で確認）。書いた後に読み直すと、どちらも『あり: ISO の時刻・where（tab か file）・ブラウザの短い名（Chrome か Edge）』と出る。localStorage に ringline.mark がある。消すと両方 なし になり、DB ringline-mark も無くなる。製品の DB ringline には書かない（images/store.js の writeIdbMark は STORAGE.markDb を使う）。S-1 と S-2 が印を消さないことは『スパイク S-2・S-1: …』で確かめた（ringline.mark だけが残り、DB ringline-spike は消える）。"
    },
    {
      "id": "AC-T1c-15",
      "pass": true,
      "evidence": "selftest.spec.mjs の『音: 「鳴らす」で例外 0。Chromium では state が running、statechange の記録が 1 件以上、audioSession は未対応（AC-T1c-15）』が全 13 プロジェクトで合格。Chromium では audio.state が running、audio.log が『数字.3桁s running』で始まる、audio.session が 未対応、playback のボタンを押しても 未対応 のまま、書き出しの JSON の audio.stateLog が 1 件以上。WebKit では例外 0 と、結果が出るまで待つことだけを見る。試験音は audio/probe.js の TEST_TONE（440Hz の正弦波・0.3 秒・フェード 0.01 秒・音量 0.2。OscillatorNode と GainNode）。記録は最新 20 件（AUDIO_STATE_LOG_SIZE）。画面に『既定と比べるときはページを読み直してから』の注を出す。音声ファイルは使わない（check の ① の LINT-04 に合格）。"
    },
    {
      "id": "AC-T1c-16",
      "pass": true,
      "evidence": "build.test.js（npm test で合格。単独では 41 件合格）。tools/build.mjs の resolveBuildTime の 3 つの道をテストした: 『SOURCE_DATE_EPOCH があればそれを使う（0 は 1970-01-01）』、『SOURCE_DATE_EPOCH が無い・空なら、根で git log -1 --format=%ct -- . を実行した時刻（AC-T1c-16 ②）』、『どちらも無い（git が失敗・出力が空）ときは今の時刻を使わずに 0 で none（AC-T1c-16 ③）』。警告は『none のときだけ、ビルドの表示に警告の行が出る』。(a)『SOURCE_DATE_EPOCH を変えると dist の SHA-256 が変わり、buildTime の文字列が dist に入る』。(b)『コミットのある一時のリポジトリで 2 回ビルドすると、SHA-256 と buildTime（git・手で換算した時刻）が一致』: コミットの日時 1767323045 から 2026-01-02T03:04:05.000Z を手で換算した。(c)『外側のリポジトリの中に置いた .git の無いコピーは none で 0』。src/types/globals.d.ts は declare const の 3 行だけで、tsconfig.core と web の include に足した。__DEV__・__APP_VERSION__・__BUILD_TIME__ を読むのは src/config/build_info.js の 1 か所だけ（grep で確認）で、typeof で確かめてから使う。__game.version.build との一致は AC-T1c-01 のスモークで確かめた。"
    },
    {
      "id": "AC-T1c-17",
      "pass": true,
      "evidence": "fixtures.mjs の RTC_TRAP（addInitScript）が、RTCPeerConnection・webkitRTCPeerConnection・RTCDataChannel を『記録して投げる』関数に差し替える。テストの終わりに window.__e2eRtcCalls を読み、1 件でもあればそのテストを落とす。網が動いていないときも記録に残す。fixtures.spec.mjs の『確かめ: RTCPeerConnection・webkitRTCPeerConnection・RTCDataChannel の呼び出しを記録し、作らせない』（3 つとも expectCaught）と、壊し試験『ページの中で new RTCPeerConnection() を呼ぶとテストが落ちる』（test.fail。例外はページの中で捕まえるので、落ちる理由は網の記録だけ）が、check の 4 プロジェクトで合格（check_3.log）。"
    },
    {
      "id": "AC-T1c-19",
      "pass": true,
      "evidence": "期待値は src/data/selftestGolden.js に置いた。selftestGolden.test.js で、golden_rng.json と Node の core/text.js に一致することを確かめた: 『digest の hex は AC-T1c-19 ③ の 4 つ（手で書いた値）』、『① a＋U+D800＋U+FEFF＋b を normalizeName すると ab』、『① a＋U+FEFF は isStoredNameValid が false』、『② の範囲は U+FC00〜U+FFFF の 1,024 通り』、『② の代表の点（FC00・FEFF・FFFF）の期待は、Node の normalizeName の出力と同じ』。E2E（platform.spec.mjs、gate の外）の『名前の正規化: ① の 2 つの例と、② … 1,024 通りが Node と同じで…』で、WebKit と Chromium の 1,024 通りすべてを Node の normalizeName と比べて一致した。自己診断の代表の点（det.names の 2 つ、sweep.fc00・feff・ffff、det.digest.0〜3）は smoke で、4 プロジェクトとも ok（例: det.names.sweep.feff は OK 0061 0062）。"
    }
  ],
  "viewpoints": "| 観点 | テストの名前（ファイル） |\n|---|---|\n| U1 境界値 | 『iPadOS の判定の下限: タッチ点 2 は iPad』『macOS の Safari（タッチ点 1 は iPad にしない）』（env.calc.test.js の UA の表）。『容量 250 文字: 100・100 を書き、3 つ目の 100 であふれ、50 を書き、50・25・12・10 であふれて止まる』『最初の 1 文字も書けない保存先は chars 0・keys 0・quota』『上限 maxChars に達したら cap で止まる（メモリの保存先）』（kv.calc.test.js）。『② の範囲は U+FC00〜U+FFFF の 1,024 通り』『② の代表の点（FC00・FEFF・FFFF）…』（selftestGolden.test.js）。『IndexedDB の open が返らなくても起動を待たせず（app:ready が先）、2 秒×2 回で打ち切って ls になる』（platform.spec.mjs） |\n| U2 不変条件 | 『真偽値の項目だけを重ね、元のオブジェクトは変えない』（env.calc）。『作るたびに別の保存先（状態を共有しない）』『ほかのキーは消さない（自分が書いた ringline.spike.0〜 だけを消す）』『書く → 読む → 消すの順で、成功なら ok:true、試験用のキーは残らない』（kv.calc）。『凍結されている（実行時に書き換えない）』（selftestGolden）。『ふつうに起動すると kv は ls、プローブの後に ringline. のキーが残らず、images は 0 件』（platform.spec）。『スパイク S-2・S-1: 測った後に ringline.spike.* と DB ringline-spike が残らず、印と製品の DB に触れない』（selftest.spec） |\n| U3 決定性 | 『digest の 4 つは JSON の digest と同じ作り方・同じ hex』『rng の最初の 5 つは JSON の rng.first5 と同じ』『hash32 の組は JSON の hash32 にある』（selftestGolden）。『hashFights の乱数・digest・hash32・checksum32 が golden_rng.json と一致する』『名前の正規化: … 1,024 通りが Node と同じ…』（platform.spec。WebKit と Chromium）。『コミットのある一時のリポジトリで 2 回ビルドすると、SHA-256 と buildTime … が一致（(b)）』（build.test.js） |\n| U4 異常系 | 『文字列でない UA は空の UA と同じ（例外にしない）』『%xx は戻してから比べ、壊れた %xx は一致しないだけ（例外にしない）』『オブジェクトでない上書き（null・配列・文字列・undefined）は…』（env.calc）。『setItem が SecurityError を投げる → unavailable…』『getItem が投げる → 分類した失敗』『removeItem が投げても…』『容量不足でない誤りは error で止まり、書いた分は消す』『消せなかったキーがあれば isCleaned は false』（kv.calc）。『SOURCE_DATE_EPOCH が整数の秒でない（負・小数・文字）と BuildError』『どちらも無い（git が失敗・出力が空）ときは…none』（build.test.js）。『boot: #app が無ければ code が missing-root の BootError を投げる』（app.boot.test.js）。『localStorage の setItem が投げても例外 0 で起動し…』『IndexedDB と localStorage の両方がだめなら ImageStore は mem』（platform.spec） |\n| U5 移行 | なし。理由: T1c-1 はセーブ（SAVE_SCHEMA）を読み書きしない（T4 の範囲）。config/storage.js の DB の版は 1 だけで、移行の道が無い |\n| U6 式の手計算 | 『容量 250 文字: … 50・25・12・10 であふれて止まる』（半分にしていく流れを手でたどった期待値）。『digest の hex は AC-T1c-19 ③ の 4 つ（手で書いた値）』『① a＋U+D800＋U+FEFF＋b を normalizeName すると ab（手で書いた期待とコード単位の配列が一致）』（selftestGolden）。『SOURCE_DATE_EPOCH があればそれを使う（0 は 1970-01-01）』と (b) の『buildTime（git・手で換算した時刻）』: 1767323045 秒は 2026-01-02T03:04:05.000Z（build.test.js）。テストの中で同じ式を計算し直していない |\n| U7 検証と無害化 | 『知らない名前・真偽値でない値・継いだ名前は捨てる』（env.calc の applyEnvOverride。__proto__ などの継いだ名前を含む）。『値が 1 でない・値が無い・名前が違う・空は false』（hasQueryFlag）。『?debug=1 が無いと重ならない（本番で偽装できない）』『debug.env({...}) で偽装し直すと data-* も付け直す（真偽値でない値・知らない名前は捨てる）』（platform.spec）。セーブ・テキスト・画像の検証は範囲外（T4・T6） |\n| U8 往復 | 『書いた値を読め、消すと null、無いキーは null』『値は文字列にして持つ（localStorage と同じ）』（kv.calc の createMemoryStore）。『保存領域の印: 書く → 読み直した後に表示される → 消す → 無いと表示される』（selftest.spec）。セーブの書き出しと読み込みの往復は範囲外（T4） |",
  "deviations": [
    "03 §5.1 手順 3 の『保存できない環境です』の常時表示は作っていない。03 §5.1 の注では T1 の boot.js が手順 1〜3 を受け持つ。しかし画面の文言は data/strings_ja.js に置く決まり（guidelines の Result の reason の項）で、strings_ja.js は許可パスの外。kv の縮退は log.info、__game.debug.storage.mode().kv === 'mem'、自己診断の storage.kv で見える。どの AC にもこの表示は無い（AC-T1c-05 は例外 0 と mode() だけ）。",
    "AC-T1c-19 の E2E の 1,024 通りは、debug.hashFights() の戻り値の names で取る（§3.7 に無い debug の口を増やさないため。kind は golden-t1、T2a が試合の計算に差し替える）。",
    "保存領域の印（writeIdbMark・readIdbMark・deleteDb）と S-1 のスパイク（runIdbSpike）を src/platform/images/store.js に置いた。許可パスの中で IndexedDB を扱えるファイルはここだけだったため、許可の『プローブだけ』を越えている。印は DB ringline-mark、スパイクは ringline-spike を使い、製品の DB ringline には書かない。",
    "navigator.storage の persisted・estimate・persist の包み（estimateStorage・storagePersisted・requestStoragePersist）を src/platform/kv.js に置いた（専用のファイルの許可が無いため）。persist() は自己診断のボタンを押したときだけ呼ぶ。",
    "log.js の出力先（console）は、boot.js が window.console を値として createLogger に渡す（LINT-11 の console の直接の呼び出しを避けるため）。",
    "定数（VIEWPORT_THROTTLE_MS・TEST_TONE・AUDIO_STATE_LOG_SIZE・ERROR_RING_SIZE・LOG_RING_SIZE・fps の測定の時間など）は各モジュールに置いた。config/storage.js に置いたのは、保存のキー・DB の名前と版・IDB の open のタイムアウト 2000ms と再試行 1 回だけ。",
    "自己診断の画面の文言は selftest.js に直接書いた（開発者向けの画面で、strings_ja.js が許可パスの外のため）。",
    "debug.env(override) が受けるのは ENV_FLAG_NAMES の 8 つの真偽値だけ。guidelines §6.2 の lastExportAt・persist は捨てる。T1 には meta も backupAdvice も無いためで、T1_spec §3.7 の『ほかの項目は後のタスクが足す』に従った。",
    "tools/build.mjs の formatReport を export した（none の警告の行をテストで確かめるため）。build.mjs は 596 行で、LINT-11 の 600 行の手前（警告の文を定数にして詰めた）。",
    "boot.js の JSDoc の型 import('./log.js').LogSink を @typedef に移した。--dev のビルドではコメントが残り、dist の検査（LINT-01 の『動的 import(』）がコメントの中の import( に当たって、build.test.js の AC-T1a-11 のテストが落ちたため。",
    "新しい E2E の spec（platform.spec.mjs・selftest.spec.mjs）は、tools/gate.mjs の E2E_SMOKE_SPECS に入っていない（gate.mjs は許可パスの外）。そのため npm run check では回らない。今の check には、AC-T1c-03・05（E2E の分）・06・07・08・14・15・19（E2E の分）の回帰の網が無い。手で全 13 プロジェクトと --repeat-each=3 で回した。",
    "スパイク S-4 の share({files}) のボタンは E2E で押していない（ヘッドレスで共有の画面を待つおそれがあるため）。S-4 のファイルの選択とダウンロード、S-5 の画像の縮小、S-8 のフォーカスは Chromium で値を確かめ、WebKit では表示と例外 0 だけを見た。",
    "試験音のパラメーター（440Hz・0.3 秒・フェード 0.01 秒・音量 0.2）は TEST_TONE の定数で決めているが、E2E では波形を確かめていない（見ているのは state と statechange の記録だけ）。",
    "自己診断の perf.boot は、boot が app:ready の印を付けた後のタスクで値を入れる。renderSelftest が app:ready の前に動くためで、直す前は『?ms』と出ていた。smoke で数字の形を確かめた。",
    "smoke.spec.mjs は dist/build-report.json を読む（AC-T1c-01 の version.build の期待値）。gate.mjs と npm run e2e はビルドしてから回すので問題ないが、spec だけを単独で回すときは先にビルドが要る。",
    "作業の痕跡（ファイルは消していない）。①スクラッチの C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/dodrepo1 に git init・add・commit で使い捨てのリポジトリを作った（dod_t1c1_forms.mjs に渡す基準と T1c-1 の差分を作るため。ジャンクションは作っていない）。②抜き取りの壊し試験で、env.calc.js と kv.calc.js をその場で 1 か所ずつ書き換えてテストを回し、元に戻した（cmp で元と一致、git diff にも出ない）。③node tools/build.mjs --dev の出力 out/dev/ を作った（.gitignore の内）。④スクラッチに env.calc.js.orig・kv.calc.js.orig・dump_selftest.cjs・fix_selftest_spec_1.cjs とログがある。⑤selftest.spec.mjs を一度、String.replace の置き換え文字列の『$`』で壊した。スクラッチの fix_selftest_spec_1.cjs で直し、tsc・lint・全 13 プロジェクトの E2E で確認した。",
    "docs/handover/agents/tech-lead.md は始めから変更ありの状態だった（自分は触っていない）ので、filesChanged から外した。"
  ],
  "questions": [
    "platform.spec.mjs と selftest.spec.mjs を tools/gate.mjs の E2E_SMOKE_SPECS に足すか（4 プロジェクトで約 53 秒増える見込み。check は今 92 秒で、上限 7 分の内に収まる）。それとも verify の E2E の全部に回すか。足すなら gate.mjs と gate のテストの変更を誰が受け持つか。",
    "『保存できない環境です』の常時表示（03 §5.1 手順 3）を T1c-1 の追いで入れるか、T4a のタイトルで入れるか。T1c-1 で入れるなら、data/strings_ja.js に文言を 1 つ足す許可が要る。",
    "保存領域の印と S-1 のスパイクを platform/images/store.js に置いたが、T6 で ImageStore の本体を作るときに別のファイル（例: platform/images/spike.js や platform/mark.js）に分けるか。StorageManager の包みも kv.js で良いか（例: platform/storageManager.js に分けるか）。",
    "file-edge の AC-T1c-14 の E2E では、印の browser が Edge になる（UA の Edg/ を読む）ので、期待値をプロジェクトの channel で変えた。DR-0 の実機の手順でも、印の browser の表記（Safari・Chrome・Edge・Firefox・other）をこの名前で良いか。"
  ]
}
```

## 最後のテキスト

Now all specs on all 13 projects (the full `npm run e2e` set).

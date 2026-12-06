# review:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-abb52f6fbe81e069c
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:48:11.042Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "BREAK-01",
      "severity": "high",
      "title": "ImageStore のプローブ: put の後で読み（get か readonly のトランザクション）が失敗すると delete まで進まず、ringline の images に __probe__ が残る（AC-T1c-06 の「必ず消す」に反する）。この道を通るテストは無い",
      "where": "src/platform/images/store.js:141-153（roundTrip。delete が try/finally の外にある）と :169（再試行のループ）。AC-T1c-06",
      "evidence": "偽の IndexedDB で probeImageStore を Node で動かした（BREAK/idb_fake_2.log）:\n  fault=get        → kind=ls・attempts=2・reason=UnknownError: get が失敗した（注入）／images の記録: [\"__probe__\"]\n  fault=readonlyTx → kind=ls・attempts=2・reason=InvalidStateError: The database connection is closing.／images: [\"__probe__\"]\n  fault=put・putSync（DataCloneError）→ images: []（put の失敗では残らない）\n  fault=none → kind=idb・images: []\nInvalidStateError で接続が切れる形は、guidelines §4.6 S3 に Safari の既知の不具合として書かれている。コードの onversionchange → db.close()（store.js:99）の後に db.transaction() を呼んでも同じ形になる。残るのは「最後の試行が put の後で失敗した」ときだけで、次にプローブが成功すれば同じ id を上書きして消す。それでも、その間は T6 の usage・枚数に数えられる。\nテストの穴: test/unit は platform/images/store.js を import できない（check_graph の testUnit の行）。E2E（platform.spec.mjs:41-49）の障害の注入は open が投げる形と open が返らない形だけで、get の障害が無い。roundTrip の delete を丸ごと消す書き換え（L04）でも test/unit は通った（BREAK/mut_run_4.log: SURVIVED）。gate のスモークは images の件数を見ない（BREAK-04）。",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) node \"$BREAK/idb_fake_2.mjs\" \"$BREAK/side\"   （side は C:/dev/g_boxing の src を写したもの。今の作業ツリーの src を新しいフォルダに cp -r して、その親を渡してもよい）\n2) 出力の fault=get と fault=readonlyTx の行で、プローブの後の ringline の images の記録が [\"__probe__\"] になる。fault=none では [] になる\n3) roundTrip（store.js:141-153）を読む。await result(read…get) が reject するか db.transaction(store,'readonly') が投げると、:150 の delete に届かない",
      "suggestion": "put が成功した後は、読みの成否によらず delete を試す（try/finally）。db が閉じていれば開き直して消す。テストは、プローブの流れ（open・トランザクション・時計を引数で受ける形）を platform/images/probe.calc.js に分け、unit で「put の後に get が失敗・接続が閉じても delete が呼ばれ、記録が残らない」を見る。または E2E で IDBObjectStore.prototype.get を投げさせる注入を足し、COUNT_IMAGES が 0 であることを見る"
    },
    {
      "id": "BREAK-02",
      "severity": "medium",
      "title": "readIdbMark・deleteDb に open のタイムアウトが無い。IndexedDB の open が返らない環境（QR-011。E2E の idbHang と同じ形）では、自己診断の mark.idb が「…」(pending) のまま残り、selftest:done が付かず、書き出しも作り直されない",
      "where": "src/platform/images/store.js:228-262（readIdbMark の idb.open(shape.name) にタイマーが無い）・:271-285（deleteDb）、src/app/selftest.js:235（automatic.push(readMarks())）・:396（Promise.allSettled(automatic)）。AC-T1c-02・14",
      "evidence": "BREAK/idb_fake_2.log の ④: open が返らない偽の IndexedDB で、probeImageStore は 417ms（タイムアウト 200ms×2）で ls（attempts 2）に決まった。readIdbMark は「（6000ms で決まらない）」だった。selftest.js では readMarks() が automatic に入っていて、allSettled が決まらないと performance.mark('selftest:done') と最後の refreshExport() が動かない。印の DB の書き込み（writeIdbMark）には openDb の 2 秒の打ち切りがあるが、読みと消しには無い。E2E の idbHang（platform.spec.mjs:146）は ?selftest=1 を開かず、自己診断のスモークはふつうの環境だけを見る。そのため、この形はどのテストも当てない。",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) node \"$BREAK/idb_fake_2.mjs\" \"$BREAK/side\" を実行し、最後の 2 行（④）を見る\n2) 読んで確かめる（E2E は回していない）: platform.spec.mjs の FAULTS.idbHang を addInitScript して `${appUrl}?selftest=1` を開き、waitForMark(page,'selftest:done') を待つと、テストの時間切れ（30 秒）になるはず。.st-row[data-item=\"mark.idb\"] の data-state は pending のままのはず",
      "suggestion": "readIdbMark・deleteDb も STORAGE.idbOpenTimeoutMs で打ち切る（openDb と同じ形）。打ち切ったら行を ng（「open が 2000ms で返らない」）にする。E2E に「idbHang ＋ ?selftest=1 で selftest:done が付き、mark.idb が pending でない」を足す。iOS の実機（DR-0）は、まさにこの環境で自己診断を使う相手"
    },
    {
      "id": "BREAK-03",
      "severity": "medium",
      "title": "「S-1 のスパイクが IndexedDB の印を消さない」ことを確かめるテストが無い。E2E は IDB の印を置かずに確かめている。spikeDb の名前を ringline-mark にする書き換え（印の DB を消す実装）でも、どのテストも落ちない",
      "where": "test/e2e/selftest.spec.mjs:85-100（kv の印 ringline.mark だけを置き、:99 で ringline-mark が「無い」ことを見る）、src/config/storage.js（spikeDb・markDb・kvKeys）、AC-T1c-14（開発者の証拠「S-1 と S-2 が印を消さないことは…で確かめた」）",
      "evidence": "C05（storage.js の spikeDb の name を 'ringline-mark' に）は、test/unit で SURVIVED（mut_run_1.log）、test/unit＋test/tools でも SURVIVED（mut_run_3.log、29.6 秒・exit 0）。C05 では runIdbSpike（store.js:311〜）が最後に deleteDb(win,'ringline-mark') を呼ぶので、利用者の IDB の印が消える。それでも selftest.spec の S-1・S-2 のテストは、IDB の印を書かずに「ringline-mark が databases() に無い」を見るので、消されても同じ結果になり通る（読み）。同じく C03（kvKeys.probe を 'ringline.' の外の 'probe' に）も unit＋tools で SURVIVED。config/storage.js のキー・DB の名前を固定するテストが無い",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) 作業ツリーを新しいフォルダに写して npm ci する\n2) node \"$BREAK/mut.mjs\" <写し> <C05 と C03 だけの一覧> <out.json>。一覧は $BREAK/mutations_3.json の C05・C03 の行を抜き出す（コマンドは node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"）\n3) 結果は SURVIVED（exit 0）\n4) selftest.spec.mjs:85-100 を読む。mark-write のボタンを押していない",
      "suggestion": "スパイクの E2E で先に「印を書く」を押し、S-1・S-2 の後に mark.kv と mark.idb が「あり」のまま（DB ringline-mark の mark の記録が残る）ことを見る。unit で config/storage.js を固定する: kvKeys が全部 'ringline.' で始まる、imageDb・markDb・spikeDb の名前が互いに違う、imageDb.name === 'ringline'"
    },
    {
      "id": "BREAK-04",
      "severity": "medium",
      "title": "npm run check（unit・tools・lint・gate の E2E スモーク）では、T1c-1 の偽装・縮退・後片付けの道を壊しても落ちない。本番で __GAME_ENV__ の偽装が効く書き換えも通る（開発者の質問の 1 つ目の、具体的な生き残り）",
      "where": "tools/gate.mjs:53（E2E_SMOKE_SPECS は smoke.spec.mjs・fixtures.spec.mjs だけ）、src/app/boot.js:112、src/platform/kv.js・images/store.js。AC-T1c-03・05・06",
      "evidence": "・B01: boot.js:112 の allowOverride: isDebugQuery を true に変える（?debug=1 が無くても __GAME_ENV__ を重ねる。QR-038・guidelines §6.2）。unit＋tools で SURVIVED（mut_run_3.log）、lint の全段でも SURVIVED（mut_run_5.log の B01c）。\n・L03（ls の書き込みテストで試験のキーを消さない）、L04（roundTrip で delete しない）、L05（再試行なし）、L06（open のタイムアウトを外す）、L07（kv が mem でも ls にする）、L08（印を製品の DB ringline に書く）: どれも test/unit で SURVIVED（mut_run_4.log）。\n・gate の E2E の smoke.spec.mjs と fixtures.spec.mjs には、__GAME_ENV__・障害の注入（FAULTS）・images の件数・ringline. のキーの確かめが無い（grep で 0 件）。これらを捕まえるのは gate の外の platform.spec.mjs・selftest.spec.mjs だけ（読み）。verify はまだ作っていない（gate.mjs:15）ので、自動ではどこでも回らない",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) 写しで node \"$BREAK/mut2.mjs\" <写し> \"$BREAK/mutations_5.json\" out.json → B01c が SURVIVED（lint の全段。lint.mjs は写しの根で npm run lint と同じ段を回す）\n2) node \"$BREAK/mut.mjs\" <写し> \"$BREAK/mutations_4.json\" out.json → L01〜L08 が SURVIVED（test/unit）\n3) grep -nE \"__GAME_ENV__|FAULTS|COUNT_IMAGES|ringline\\\\.\" test/e2e/smoke.spec.mjs test/e2e/fixtures.spec.mjs → 0 件\n4) tools/gate.mjs:53 を読む",
      "suggestion": "platform.spec.mjs・selftest.spec.mjs（少なくとも AC-T1c-03 の (2)「?debug=1 が無いと重ならない」・AC-T1c-05・06 の縮退と後片付け）を E2E_SMOKE_SPECS に入れる。check の時間は、開発者の見込みで約 53 秒増え、上限の内に収まる。入れないなら、verify ができるまでの網の不在を、リスクとして登録簿に書く（gate.mjs は許可パスの外なので、受け持ちを決める）"
    },
    {
      "id": "BREAK-05",
      "severity": "medium",
      "title": "「open に 2 秒のタイムアウト・1 回だけ再試行」を固定するテストが無い。idbHang の E2E は経過の下限（≥3900ms）しか見ず、回数も上限も見ない。再試行 2 回やタイムアウト 5 秒に変えても落ちない",
      "where": "test/e2e/platform.spec.mjs:142-159（:157 の toBeGreaterThanOrEqual(3900) だけ）、src/config/storage.js（idbOpenTimeoutMs・idbOpenRetries）、src/platform/images/store.js:169",
      "evidence": "C01（idbOpenRetries 1→2）と C02（idbOpenTimeoutMs 2000→5000）は、test/unit＋test/tools で SURVIVED（mut_run_3.log。24.9 秒・22.1 秒、exit 0）。E2E は読みで判断した: C01 では経過が約 6000ms、C02 では約 10000ms になる。どちらも ≥3900 を満たし、テストの時間切れ 30 秒（playwright.config.mjs:46）の内なので通る。mode が ls になる点も変わらない。attempts（open の回数）は、__game.debug.storage.mode() に出ていない",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) 写しで $BREAK/mutations_3.json の C01・C02 の行だけを node \"$BREAK/mut.mjs\" で流す → SURVIVED\n2) platform.spec.mjs:142-159 を読む。上限・回数の期待が無い\n3)（E2E を回せる人向け）storage.js を C01 にしてビルドし、npx playwright test test/e2e/platform.spec.mjs -g \"open が返らなくても\" --project=desktop-chromium を回すと、合格のはず",
      "suggestion": "debug.storage.mode()（または debug.perf()）にプローブの attempts と durationMs を出し、idbHang で attempts === 2 と経過の上限（例 3900〜5500ms）を見る。あるいは BREAK-01 の probe.calc.js に時計と open を注入し、unit で「2000ms で打ち切り・再試行 1 回・計 2 回」を手で書いた期待で見る"
    },
    {
      "id": "BREAK-06",
      "severity": "medium",
      "title": "errors.js のリングバッファ（最新 100 件）、viewport.js の 100ms の間引きと --app-h の出どころ、unhandledrejection の記録は、どこにもテストが無い。端を壊しても全部通る",
      "where": "src/app/errors.js:30（ERROR_RING_SIZE と splice）・:68（unhandledrejection）、src/platform/viewport.js:7・:89・:63（appH）。guidelines §5.6・§7.1、T1_spec §3.1",
      "evidence": "test/unit＋test/tools で、どれも SURVIVED（mut_run_3.log）:\n  R01 ERROR_RING_SIZE 100→10\n  R02 > → >=（99 件で切る）\n  R03 古いものを消さない（無制限に伸びる）\n  R04 新しいものを捨てる\n  R05 unhandledrejection を記録しない\n  V01 VIEWPORT_THROTTLE_MS 100→1000\n  V02 間引かない（timer の守りを外す）\n  V03 --app-h を visualViewport.height でなく innerHeight だけにする\ntest/e2e で resize・setViewportSize・ERROR_RING を grep すると 0 件。errors() は「空」だけを見ている（smoke.spec.mjs:76、platform.spec.mjs:123）。createErrorRing は DOM を使わない純粋な関数だが、app/ にあるので test/unit から import できない（check_graph の testUnit の行）",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) 写しで $BREAK/mutations_3.json の R01〜R05・V01〜V03 の行を node \"$BREAK/mut.mjs\" で流す → 全部 SURVIVED（コマンドは node --test \"test/unit/**/*.test.js\" \"test/tools/**/*.test.js\"）\n2) grep -rnE \"resize|setViewportSize|ERROR_RING|rejection\" test/e2e → 該当なし",
      "suggestion": "createErrorRing を src/app/errors.calc.js（純粋）に移し、unit で 100 件目・101 件目の端（最も古いものが落ちる、複製を返す）を手で書いた期待で見る（guidelines §7.1 の「純粋な関数は *.calc.js に」）。間引きは、時計と setTimeout を引数で受ける calc にして unit で見る。または E2E で setViewportSize を 50ms 間隔で 3 回変え、購読の呼び出しが 1 回で、--app-h が最後の高さ（visualViewport.height）になることを見る。unhandledrejection は、E2E で Promise.reject を起こし、errors() に kind 'rejection' が出ることを見る"
    },
    {
      "id": "BREAK-07",
      "severity": "medium",
      "title": "src/types/globals.d.ts を tsconfig.core の include に足したが、中身（declare const の 3 行だけ）を機械で確かめるものが無い。DOM・Node の名前を declare すると、純粋な層の tsc の網が黙り、crypto.getRandomValues などの非決定な呼び出しが lint の全段を通る",
      "where": "src/types/globals.d.ts、tsconfig.core.json の include、docs/qa/tools/dod_t1c1_forms.mjs の E（`/// <reference` だけを見る）。AC-T1c-16「declare const の 3 行だけ」、T1_spec の「レビューで見る」",
      "evidence": "lint の全段（check.mjs → tsc core → tsc web → tsc node → check-dist）を回した結果（mut_run_2.log）:\n  N02: kv.calc.js で setTimeout（d.ts なし）→ killed（TS2304 Cannot find name 'setTimeout'）\n  N03: globals.d.ts に `declare const setTimeout: …` を足し、kv.calc.js で使う → SURVIVED\n  N04: globals.d.ts に `declare const crypto: {getRandomValues…}` を足し、kv.calc.js で crypto.getRandomValues → SURVIVED（純粋な層に乱数が入る）\n  N06: crypto を declare するだけ → SURVIVED\n  N18: `declare function queueMicrotask…` を足し、kv.calc.js で使う → SURVIVED\nLINT-08 の語の一覧（window・document・navigator・localStorage・indexedDB・performance・globalThis など）に無い名前は、tsc の core だけが止めている。T1_spec は globals.d.ts の中身を「レビューで見る」としていて、機械の網が無い",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) 写し（npm ci 済み）で node \"$BREAK/mut2.mjs\" <写し> \"$BREAK/mutations_2.json\" out.json\n2) N03・N04・N06・N18 が SURVIVED、N02 が killed\n3) 手でやるなら: globals.d.ts の末尾に `declare const crypto: { getRandomValues(a: Uint32Array): Uint32Array };` を、kv.calc.js の末尾に `export const noise = () => crypto.getRandomValues(new Uint32Array(1))[0];` を足し、npm run lint → 終了コード 0",
      "suggestion": "仕様の直し: 「globals.d.ts は __DEV__・__APP_VERSION__・__BUILD_TIME__ の declare const の 3 行だけ」を check.mjs（または tools のテスト）で固定する。行を完全に一致で比べる。あわせて src/types の下のほかの .d.ts を include に入れない。リードQA の dod_t1c1_forms.mjs に一時の項として足してもよい"
    },
    {
      "id": "BREAK-08",
      "severity": "low",
      "title": "縮退の道の障害の注入に穴がある: localStorage の getter が投げる形、mem に縮退した後も本物の保存先を使う形、起動で persist() を呼ぶ形を、どのテストも当てない",
      "where": "src/platform/kv.js:44-55（localStoreOf の try/catch）・:104-110（mem の道）、src/app/boot.js、test/e2e/platform.spec.mjs:44（lsBlocked は setItem だけ）。guidelines §4.6 S1・§4.7 T2",
      "evidence": "・今のコードの振る舞いは正しい（BREAK/kv_fake_2.log）: getter が SecurityError を投げると mode=mem・reason unavailable。容量不足の 3 種（name だけ・code 22・1014）は mem・reason quota で、試験のキーは残らない。\n・L01（localStoreOf の try/catch を外す。Chrome で cookie を止めたときなどの、getter が投げる環境で起動が落ちる）と L02（mem と名乗りながら本物の localStorage を使い続ける）は、test/unit で SURVIVED（mut_run_4.log）。E2E の lsBlocked は Storage.prototype.setItem を差し替えるだけなので、getter の形は当てない。L02 では mode が 'mem' のままなので、E2E でも通るはず（読み）。\n・B02b（boot の最後で requestStoragePersist(win) を毎回呼ぶ。静的 import）は、unit＋tools と lint の全段の両方で SURVIVED（mut_run_5.log）。navigator.storage.persist の呼び出しを見張るテストは、E2E にも無い（grep で 0 件）",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) node \"$BREAK/kv_fake_2.mjs\" \"$BREAK/side\"（今の振る舞いの確認）\n2) 写しで node \"$BREAK/mut.mjs\" <写し> \"$BREAK/mutations_4.json\" out.json → L01・L02 が SURVIVED\n3) node \"$BREAK/mut2.mjs\" <写し> \"$BREAK/mutations_5.json\" out.json → B02b・B02c が SURVIVED\n4) grep -rn \"persist\" test/e2e → persist() の呼び出しを数える仕掛けが無い",
      "suggestion": "E2E の障害の注入に「Object.defineProperty(window,'localStorage',{get(){throw new DOMException('x','SecurityError')}})」を足し、例外 0・kv mem を見る。mem のときに本物の localStorage に ringline. のキーが増えないことも見る。addInitScript で StorageManager.prototype.persist を数える関数に差し替え、ふつうの起動と ?selftest=1 を開いただけでは 0 回、ボタンで 1 回、を見る"
    },
    {
      "id": "BREAK-09",
      "severity": "low",
      "title": "env.calc.js の UA の表の穴: macOS の Safari の判定の 2 つの条件が、どちらか片方を外しても通る。アプリ内ブラウザの印の多く（汎用の Android WebView の '; wv)' を含む）と、touch の下限、Edge の EdgA・EdgiOS は、壊しても落ちない",
      "where": "src/platform/env.calc.js:41-53（IN_APP_MARKERS）・:56（NOT_SAFARI）・:69（isMacSafari）・:91（touch）・:163（Edge の印）、test/unit/env.calc.test.js",
      "evidence": "unit＋tools で SURVIVED（mut_run_1.log・mut_run_3.log）:\n  E03 `&& !NOT_SAFARI.test(ua)` を外す（単独で）\n  E04 Version/ の条件を Safari/ だけにする（単独で）\n  E05 Twitter の印を外す\n  E06 TikTok の印を外す\n  E07 KAKAOTALK の印を外す\n  E08 MicroMessenger の印を外す\n  E09 '; wv)' を外す（表の Android の WebView の UA は、どれもアプリ固有の印も持つため）\n  E11 touch の maxTouchPoints > 0 → > 1\n  E17 Edge の印を Edg/ だけにする（Android の EdgA・iOS の EdgiOS が Chrome になる）\nE03 と E04 を同時に外すと macOS の Chrome が webkitItp になるので、片方ずつしか通らない。表の macOS の Chrome・Firefox・Edge の UA には Version/ が無いため、NOT_SAFARI の条件はどの行でも結果を変えていない。AC-T1c-04 が名指しする LINE・Instagram は守られている（E10 は killed）",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n写しで $BREAK/mutations_1.json の E03〜E09・E11・E17 の行を node \"$BREAK/mut.mjs\" で 1 つずつ流す（E03・E04・E09・E11 は $BREAK/mutations_3.json で test/tools も含めて流した）→ SURVIVED",
      "suggestion": "次の行を表に足す。\n・Version/ と Safari/ を含む macOS の Chrome 系の UA（NOT_SAFARI が効く行）\n・アプリ固有の印を持たない Android の WebView の UA（'; wv)' だけの行）\n・X・TikTok・KakaoTalk の UA\n・maxTouchPoints 1 で coarse でない（touch の下限）\n・EdgA・EdgiOS の UA\n期待は手で書く"
    },
    {
      "id": "BREAK-10",
      "severity": "low",
      "title": "kv.calc.js の穴: name だけの NS_ERROR_DOM_QUOTA_REACHED と SecurityError は、code の判定に隠れて確かめていない。読み戻しの比べ方が null しか見ていない。容量の測りの「50・25・12・10」の手で追った刻みは、結果の一致でしか見ていない。止まりの比較を < にすると無限ループになるが、テストにタイムアウトが無く、落ちずに止まらない",
      "where": "src/platform/kv.calc.js:23-28（QUOTA_NAMES・UNAVAILABLE_NAMES）・:106（back !== value）・:166-170（刻み）、test/unit/kv.calc.test.js:29-46・:168-176・:214-229",
      "evidence": "unit＋tools で SURVIVED（mut_run_1.log・mut_run_3.log）:\n  K01 QUOTA_NAMES から NS_ERROR_DOM_QUOTA_REACHED を外す（表の行は code 1014 を併せ持つ）\n  K04 UNAVAILABLE_NAMES から SecurityError を外す（code 18 を併せ持つ）\n  K07 `back !== value` → `back === null`（readBack の試験は null だけ）\n  K09 Math.floor(size/2) → Math.ceil（50・25・13・10 と刻んでも結果 chars 250・keys 3 は同じ）\n  K11 Math.max(minChars, …) を外す（…12・6 で止まっても同じ結果）\nK12（`size <= plan.minChars` → `<`）は無限ループになり、20 秒の打ち切りで止めた（error:ETIMEDOUT）。node:test の既定にはテストのタイムアウトが無いので、gate の ② が戻らないおそれがある。ほかの境界（K02・K03・K05・K06・K08・K10・K13〜K15）は killed",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n写しで $BREAK/mutations_1.json の K01・K04・K07・K09・K11・K12 の行を node \"$BREAK/mut.mjs\" で流す → K01・K04・K07・K09・K11 は SURVIVED、K12 は error:ETIMEDOUT（timeoutMs 20000）",
      "suggestion": "表に次の行を足す: ('NS_ERROR_DOM_QUOTA_REACHED', code 0) → quota、('SecurityError', code 0) → unavailable、readBack が別の文字列 '2' → unavailable。容量の試験は、cappedStore が setItem の長さを記録するようにし、試した長さの列 [100,100,100,50,50,25,12,10] を手で書いた期待で比べる。measureCapacity の describe に { timeout: 5000 } を付ける"
    },
    {
      "id": "BREAK-11",
      "severity": "low",
      "title": "AC-T1c-16 の (b) の一時の git のリポジトリと (c) のコピーを、ワークフローの指示の out/test/ の下ではなく os.tmpdir() の下に作っている。deviations にも書いていない（テストの判別力は十分）",
      "where": "test/tools/build.test.js:460-494（useTempDirs('ringline-buildtime-test-')）、test/tools/helpers.js:22-33（mkdtempSync(path.join(os.tmpdir(), prefix))）。impl_T1c-1.json の「(b) の一時の git のリポジトリと (c) のコピーは out/test/ の下に実行ごとに一意の名前で作る」",
      "evidence": "helpers.js の useTempDirs は os.tmpdir() に作り、after で rmSync する。(c) の「外側のリポジトリ」は、テストが自分で作った一時のリポジトリで、本物のリポジトリの out/test/ の下ではない。判別力は確かめた: T01（git log の '-- .' を外す）・T02（none の道で今の時刻）・T03（define を固定の値に）・T04（警告の条件を反転）・T05・T06・I02（build_info が define を読まない）は、どれも killed（mut_run_3.log）。(c) は T01 で落ちる",
      "repro": "BREAK=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK\n1) test/tools/build.test.js:460-494 と test/tools/helpers.js:22-33 を読む\n2) grep -n \"out/test\" test/tools/build.test.js → 0 件\n3) 判別力: $BREAK/mutations_3.json の T01〜T06・I02 を node \"$BREAK/mut.mjs\" で流すと killed",
      "suggestion": "指示どおり、fs.mkdtempSync(path.join(REPO_ROOT,'out/test/buildtime-')) の下に作る。そうすれば (c) は「本物のリポジトリの中の .git の無いコピー」になる。今の os.tmpdir() のままにするなら、指示との違いを deviations に書いて、テックリードの判断を受ける"
    }
  ],
  "checked": [
    "写しの復元: どの壊し試験の後も、diff -rq で写しの src・test・tools が C:/dev/g_boxing と一致した。最後に作業ツリーの git status も始めと同じ 28 行（M 13・?? 15）だった。C:/dev/g_boxing は読むだけで、書き換えていない",
    "写しで npm run check -- --skip=e2e が合格（① lint 7.4 秒・② ユニット quick＋カバレッジ 37.6 秒、合計 45.5 秒。BREAK/check_base_1.log）。test/unit は 277 件が合格",
    "env.calc.js の壊し試験で落ちたもの: E01・E02（iPadOS の下限 >1 の両側）、E10（Instagram）、E12（standalone の ||）、E13・E14（applyEnvOverride の hasOwn と真偽値の判定）、E15（hasQueryFlag の値 1）、E16（markWhere の順）、E18（secureContext）、E19（ENV_FLAG_NAMES）",
    "kv.calc.js の壊し試験で落ちたもの: K02・K03（code 22・1014）、K05（code 18）、K06（quota の判定の順）、K08（finally の後片付け）、K10（刻みを 1/3）、K13（maxChars の残り）、K14（quota 以外の誤り）、K15（code 0 の表示）",
    "selftestGolden.js の写し間違いの網（G01〜G07: points の期待・sweep の範囲・hash32・rng・fixed の期待・点の位置・digest の n）は、すべて test/unit で落ちた",
    "AC-T1c-16 の buildTime: T01〜T06 と I02 は、すべて test/tools で落ちた。(a)(b)(c)・none の警告・define の効きの判別力は十分。__DEV__・__APP_VERSION__・__BUILD_TIME__ を読むのは src/config/build_info.js だけ（grep）",
    "純粋な層の網が新しいファイルに効くこと（lint の全段で落ちた）: N01（Date.now）、N02（setTimeout）、N07（d.ts で navigator を declare しても LINT-08 が落とす）、N08（data から core の import）、N09（calc から platform/kv.js）、N11（build_info で new Date）、N12（キーに localStorage）、N13（JSON の import）、N14（Math.random）、N15（globalThis）、N16（structuredClone）、N17（include の外の .d.ts は効かない）、N20（キー Intl）",
    "kv.js の縮退（Node の偽の window。kv_fake_2.log）: getter が投げる → mem・unavailable。localStorage が null → mem。容量不足の 3 種（name だけ・code 22・1014）→ mem・quota。TypeError → mem・unknown。ふつう → ls。どの道でも ringline.probe は残らない",
    "ImageStore のプローブで put が失敗する形（非同期の失敗と、同期の DataCloneError）では __probe__ が残らず、ls に縮退する（idb_fake_2.log）",
    "I01（build_info の isDev を常に true）は unit・tools では落ちないが、gate の E2E スモークの hasDebug:false（smoke.spec.mjs:76-83）で落ちるはず（読み）",
    "S01（自己診断を開いたときに kv の印を書く）は unit では落ちないが、gate の外の selftest.spec.mjs の「開いた直後は mark.kv なし」で落ちるはず（読み）",
    "カバレッジの判定（AC-T1c-11）: tools/coverage.mjs の境界のテスト（pure の行 80/70/85、import されないファイルは 0%）が合格していて、env.calc.js・kv.calc.js は表の pure の行に入る"
  ],
  "notChecked": [
    "E2E は指示どおり回していない。E2E に関わる判断は、どれも spec を読んで出したもの: BREAK-02（ブラウザで selftest:done が付かない）、BREAK-03（C05 で selftest.spec が通る）、BREAK-04（gate のスモークが B01・L03〜L08 を捕まえない）、BREAK-05（C01・C02 で idbHang のテストが通る）、BREAK-08（L02 と persist の見張りが無い）、I01・S01 を E2E が捕まえること",
    "開発者の E2E の結果（check_3.log の 76 passed、全 13 プロジェクトの 430 passed、--repeat-each=3）は取り直していない",
    "BREAK-01 の引き金（Safari の接続の切断、別のタブの版の上げによる onversionchange）が実際のブラウザで put と get の間に起きるかは、確かめていない（Node の偽の IndexedDB で制御の流れだけを確かめた）",
    "WebKit・iOS の実機の振る舞い（初回の open が返らない形、audioSession、bfcache）は DR-0 の範囲なので見ていない",
    "AC-T1c-17 の WebRTC の網を、iframe（about:blank の子のフレーム）から本物の RTCPeerConnection を取り出して避けられるかは、調べていない",
    "CSP 違反の網が __game.errors() に切り替わったので、boot より前（HTML を読んでいる間）の違反は errors() に入らない。console の網で拾えるかを、ブラウザごとには確かめていない（style-src は unsafe-inline なので、起きる道は少ないと読んだ）",
    "npm run check の E2E の段は回していない（ポートと test-results がぶつかるため）",
    "作業の痕跡（どれも消していない。ジャンクションは作っていない）: C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK の下に、repo（.git を含む作業ツリーの写しと、npm ci の node_modules・dist・coverage）、side（src・test/unit・test/fixtures・test/helpers・package.json の写し）、道具の mut.mjs・mut2.mjs・lint.mjs・gen_mut_1〜4.mjs・idb_fake_1.mjs・idb_fake_2.mjs・kv_fake_1.mjs・kv_fake_2.mjs、一覧の mutations_1〜5.json、結果の mut_result_1〜5.json・mut_run_1〜5.log・idb_fake_1.log・idb_fake_2.log・kv_fake_1.log・kv_fake_2.log・check_base_1.log・unit_base_1.log・npm_ci_1.log。kv_fake_1.mjs は自分の確かめのスクリプトの誤り（getter をもう一度読んだ）で 1 行が例外になったので、直した版が kv_fake_2.mjs"
  ]
}
```

## 最後のテキスト

Now let me read the implementation files.

# review:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-af26166f248ffa299
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:28:27.686Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SPEC-01",
      "severity": "medium",
      "title": "ImageStore のプローブで get が失敗すると、試験用の記録 __probe__ が製品の DB ringline の images に残る（AC-T1c-06 の「必ず消す」を満たさない）",
      "where": "src/platform/images/store.js:141-154（roundTrip）、AC-T1c-06",
      "evidence": "roundTrip は put → get → delete の順で、delete が finally にない。get が reject したり投げたりすると delete に届かない。再試行でも同じ形を通るので、2 回とも残る。probe_2.mjs の case C で、addInitScript で IDBObjectStore.prototype.get を DOMException('UnknownError') を投げる関数にして ?debug=1 で開き、images:probed の後に DB ringline の images の getAllKeys を読んだ。Chromium・WebKit とも {\"mode\":{\"kv\":\"ls\",\"images\":\"ls\"},\"imagesKeys\":[\"__probe__\"]} になった（probe_2_chromium.log・probe_2_webkit.log）。guidelines §4.6 S3 が名指しする Safari の接続切れ（UnknownError・InvalidStateError）が起きると、この道に入る。残った 1 件は、T6 の usage() や 03 §5.1 手順 8 の「画像だけが残っています」の判定に混ざる。開発者の E2E は正常の道しか見ていない（AC-T1c-06 の (1)〜(3)）。",
      "repro": "S=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/SPEC; cd $S && node probe_2.mjs \"$S/repo\" chromium（webkit でも同じ）。前提: $S/repo は作業ツリーのコピーで、npm ci とビルド（npm run check -- --skip=e2e か npm run build）を済ませてある。出力 C.imagesKeys に \"__probe__\" が出れば再現。",
      "suggestion": "roundTrip の delete を try/finally にして、get・比較の成否によらず消す。delete も失敗したら reason に残す。E2E（platform.spec）に「get・put が投げる注入で images が 0 件」の 1 件を足す。"
    },
    {
      "id": "SPEC-02",
      "severity": "medium",
      "title": "保存領域の印の読み取り（readIdbMark）と deleteDb に open の打ち切りが無い。IndexedDB の open が返らない環境（iOS の初回の形）では自己診断が終わらない",
      "where": "src/platform/images/store.js:228-263（readIdbMark。236 行の idb.open に timeout なし）・271-286（deleteDb）、src/app/selftest.js:394-399、guidelines §4.6 S3、03 §7.7、AC-T1c-02",
      "evidence": "プローブ（openDb）には 2 秒×2 回の打ち切りがある。一方 readIdbMark は idb.open(shape.name) を裸で待つ。probe_1.mjs の case A・probe_2.mjs の case A2 で、platform.spec と同じ注入 IDBFactory.prototype.open = () => ({}) をして ?selftest=1 を 9 秒待った。Chromium・WebKit とも次のとおり。storage.images は『ng ls（4012ms・open 2 回）』で正しく縮退した。しかし mark.idb は『pending …』のまま、performance の selftest:done は 0 件のまま。書き出しの JSON は最初の同期の refreshExport（394 行）のまま更新されず、items の 22 項目（storage.images・det.*・perf.* など）が pending のまま残った（後の更新は allSettled の後だけ）。自己診断は iOS の実機のスクリーンショットと書き出しで報告するための道具（QR-008・QR-011）なので、まさにその環境で『全項目に値』（AC-T1c-02 の文）が出ない。4 プロジェクトの E2E では起きないので、テストは緑のまま。",
      "repro": "S=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/SPEC; cd $S && node probe_1.mjs \"$S/repo\" chromium（A.markIdb が \"pending …\"、A.selftestDone が 0）と node probe_2.mjs \"$S/repo\" webkit（A2.exportPendingCount が 22）。前提は SPEC-01 と同じ（コピーで npm ci とビルドを済ませてある）。",
      "suggestion": "readIdbMark と deleteDb の open・deleteDatabase にも STORAGE.idbOpenTimeoutMs の打ち切りを付ける（openDb の打ち切りの部分を共通にする）。時間切れは mark.idb を ng『時間切れ』で確定させる。テスト: selftest.spec に idbHang の注入で ?selftest=1 を開き、selftest:done が付いて pending の行が 0 になる E2E を足す。"
    },
    {
      "id": "SPEC-03",
      "severity": "medium",
      "title": "境界で捕まえたプログラムの誤りが __game.errors() に残らない（guidelines §5.6）。コメントは「残す」と書くが残らず、kind 'caught' を書く所も無い。浮いた Promise もある",
      "where": "src/app/selftest.js:114-129（button の catch。123 行のコメント）、src/app/boot.js:122（imageProbe）・174、src/app/errors.js:14（kind 'caught'）",
      "evidence": "§5.6 は、境界で捕まえたプログラムの誤りを app/errors.js に記録して console.error に出すよう決めている。それに対して次のとおり。① 自己診断のボタンの包み Promise.resolve().then(onTap).catch(...) は、画面の注記を書くだけ。errors にも console にも出さない。123 行のコメント『__game.errors() にも残す』は事実と違う。② boot の renderSelftest(...).catch は log.error（console.error）だけで、リングに入れない。③ ErrorEntry の kind に 'caught' はあるが、push する所が src のどこにも無い（grep で確認）。④ boot.js:122 の imageProbe（probeImageStore(...).then(...)）は、タイトルの道では await も .catch も無い（§5.6『浮いた Promise を作らない』）。probe_1.mjs の case B では、読み込んだ後に Date.prototype.toISOString を投げる関数にして『印を書く』を押した。注記には『誤り: TypeError: 注入した誤り』と出たが、__game.errors() は []、console の error は 0 件、pageerror も 0 件だった（Chromium・WebKit）。E2E の共通フィクスチャの網（errors・console・pageerror）は、ボタンの処理の誤りを見ない。",
      "repro": "S=C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/SPEC; cd $S && node probe_1.mjs \"$S/repo\" chromium。出力の B.note に誤りが出て、B.errors・B.consoleErrors・B.pageErrors が全部 [] なら再現。前提は SPEC-01 と同じ。grep -n \"'caught'\" -r C:/dev/g_boxing/src で、push する所が無いことも見る。",
      "suggestion": "ボタンの catch と boot の catch で errors のリングに {kind:'caught', message} を push する（ring を ctx で渡す）。プログラムの誤りなので log.error（console.error）にも出す。imageProbe の then の後に .catch を付けて、同じく caught として記録する。123 行のコメントは実装に合わせる。"
    },
    {
      "id": "SPEC-04",
      "severity": "medium",
      "title": "Result の reason が日本語の自由文になっている（guidelines §4.6 S1・§5.3）。画面は日本語の文字列の一致で分岐し、__game.debug.storage.estimate() にも '未対応' が出る",
      "where": "src/platform/images/store.js:167・206・219・230・261・273・284・314、src/platform/kv.js:122・147-155、src/app/selftest.js:191・198・206・232、src/audio/probe.js:20・101",
      "evidence": "§4.6 S1 は {ok:false, reason:'quota'|'unavailable'|'corrupt'|'timeout'|'unknown'} を求め、§5.3 は『reason は小文字の英単語の列挙。画面の文言は strings_ja.js で reason から引く』と決めている。それに対して次のとおり。writeIdbMark・readIdbMark・deleteDb は {ok:false, reason:'IndexedDB が無い' か 'Name: message'} を返す。callStorageManager（estimate・persisted・persist）は reason:'未対応' か例外の文を返す。selftest.js:232 は idb.reason === 'IndexedDB が無い' の文字列の一致で na と ng を分けている。__game.debug.storage.estimate()（§3.7 の契約の一部。F4 で凍結）が {ok:false, reason:'未対応'} を返すので、QA の E2E が日本語の文に依存する形になる。同じタスクの kv.calc.js（KvFailReason ＋ detail）は §5.3 の形で、モジュールの間でそろっていない。deviations には『画面の文言を selftest.js に直接書いた』とだけあり、Result の形の違いは申告されていない。",
      "repro": "grep -n \"reason: '\" C:/dev/g_boxing/src/platform/images/store.js C:/dev/g_boxing/src/platform/kv.js と、sed -n 232p C:/dev/g_boxing/src/app/selftest.js で確かめる。guidelines §4.6 S1・§5.3 の文と比べる。",
      "suggestion": "reason を 'unavailable'（IndexedDB が無い・未対応）・'timeout'・'unknown' などの列挙にし、文は detail に移す（kv.calc の failure と同じ形）。selftest.js は reason で分岐して、文言を出し分ける。StorageManagerResult と ToneResult も同じ形にする。"
    },
    {
      "id": "SPEC-05",
      "severity": "medium",
      "title": "新しい E2E（platform.spec・selftest.spec）を回すゲートが無い。AC-T1c-03・05・06・07・08・14・15・19 の E2E の回帰の網が check にも verify にも無い（申告あり。仕様の直し）",
      "where": "tools/gate.mjs:53（E2E_SMOKE_SPECS は smoke・fixtures の 2 本だけ）・15（verify はまだ作っていない）、guidelines §10、deviations の 11 番目",
      "evidence": "guidelines §10 の T1〜T7 の E2E スモークは『起動 → タイトル』で、残りの E2E は verify が受け持つ。しかし gate.mjs:15 のとおり verify は未実装で、失敗で終わる。そのため platform.spec（偽装・縮退・後片付け・hashFights と golden_rng.json の突き合わせ・オフライン・AC-T1c-19 の 1,024 通り）と selftest.spec（印・音・スパイク）は、DoD の npm run check でもどの台本でも回らない。T2a は debug.hashFights を差し替える（§3.8）。そのとき AC-T1c-07 の WebKit との突き合わせを壊しても、check は緑のままになる。check の smoke は自己診断の代表の点を見るので、決定性の一部だけは網がある。開発者は deviations と questions に正直に書いている（gate.mjs は許可パスの外）。",
      "repro": "sed -n 50,55p C:/dev/g_boxing/tools/gate.mjs と sed -n 12,16p C:/dev/g_boxing/tools/gate.mjs を見る。$S/repo で npm run check -- --skip=e2e のログ（$S/check_1.log）に platform・selftest の spec の名前が無いことも見る（E2E を回しても、E2E_SMOKE_SPECS の 2 本だけが渡る。gate.mjs:455）。",
      "suggestion": "仕様の直し: テックリードとリードQA が置き場を決める。案は次の 3 つ。① E2E_SMOKE_SPECS に 2 本を足す（申告では約 53 秒増え、check は 7 分の内）② verify を先に作る ③ T2a の DoD に『npm run e2e の全プロジェクト』を入れる。決まった先で gate.mjs とそのテストを直すタスクを割り当てる。"
    },
    {
      "id": "SPEC-06",
      "severity": "medium",
      "title": "「保存できない環境です」の常時表示（03 §5.1 手順 3・guidelines §4.6 S4）が無い。申告の『log.info で見える』は、本番の warn では記録されない（申告の文が実際と違う。仕様の直しを含む）",
      "where": "src/app/boot.js:109・117-118、src/app/log.js（entries を読む所が無い）、03 §5.1 手順 3 と実装の順序の注、guidelines §4.6 S4、T1_spec §3.1（kv.js に S4 を挙げる）",
      "evidence": "03 §5.1 の実装の順序の注では、T1 の boot.js は手順 1〜3 を受け持つ。手順 3 は『使えなければメモリ縮退し「保存できない環境です」を常時表示』、S4 は『縮退したら、画面に常時表示する』。開発者は strings_ja.js が許可パスの外にあることを理由に申告した。申告の理由は通るが、申告の『kv の縮退は log.info…で見える』は実際と違う。boot.js:109 のログの水準は本番（?debug=1 も dev も無い）で 'warn' なので、117 行の log.info は記録されない。そのうえ log.entries() を読む所は src に無い（grep で確認）。本番でメモリ縮退すると、利用者にも端末の記録にも跡が残らない。見えるのは ?debug=1 の __game と自己診断だけ。データが閉じると消えることを知らせない状態が、T4a まで続く。",
      "repro": "sed -n 105,118p C:/dev/g_boxing/src/app/boot.js で level と log.info を見る。grep -rn \"entries()\" C:/dev/g_boxing/src で読む所が無いことを見る。03 §5.1 の手順 3 と注（T1 の boot.js は手順 1〜3）と比べる。",
      "suggestion": "仕様の直し: PM・テックリードが決める。T1c-1 の追いで data/strings_ja.js に文言を 1 つ足す許可を出すか、03 §5.1 の実装の順序の注を『手順 3 の表示は T4a』に直す。あわせて、縮退の記録は warn 以上にする（本番でもリングに残す）か、申告の文を直す。"
    },
    {
      "id": "SPEC-07",
      "severity": "low",
      "title": "AC-T1c-16 の (b)(c) のテストが、指示の out/test/ ではなく OS の一時フォルダに作られる（申告なし）",
      "where": "test/tools/build.test.js:461（useTempDirs('ringline-buildtime-test-')）、test/tools/helpers.js:29（mkdtempSync(path.join(os.tmpdir(), prefix))）、impl_T1c-1.json の notes",
      "evidence": "ワークフローの notes には『テストの (b) の一時の git のリポジトリと (c) のコピーは out/test/ の下に実行ごとに一意の名前で作る』とある。実装は helpers の useTempDirs で os.tmpdir() の下に作る。(c) の『外側のリポジトリ』は、作った一時のリポジトリ（app だけをコミット）で代えている。理屈は同じだが、実物のリポジトリ（g_boxing）の中の out/test/ に置いた形（実際に起きうる場所）は試していない。deviations にこの違いは無い。",
      "repro": "grep -n \"useTempDirs\\|os.tmpdir\\|out/test\" C:/dev/g_boxing/test/tools/build.test.js C:/dev/g_boxing/test/tools/helpers.js と、grep -o \"テストの (b)[^。]*。\" C:/dev/g_boxing/tools/workflows/args/impl_T1c-1.json を比べる。",
      "suggestion": "(b)(c) の一時フォルダは fs.mkdtempSync(path.join(<根>, 'out', 'test', 'buildtime-')) で作る。(c) は外側の本物のリポジトリの中の .git の無いコピーにする。OS の一時フォルダのままにするなら、deviations に書いてテックリードの了承を取る。"
    },
    {
      "id": "SPEC-08",
      "severity": "low",
      "title": "決定性の計算（mathDigest・computeNames・computeDeterminism・float64Hex）が DOM に依存しないのに app/debug.js にあり、Node のユニットの対象外（guidelines §5.1・§7.1）。tools/golden.mjs と同じ作り方の写しが 2 か所になっている",
      "where": "src/app/debug.js:27-153",
      "evidence": "§5.1 は『DOM に依存しない計算は…純粋なモジュール（*.calc.js）に切り出し、ユニットの対象にする』と決めている。test/unit は app/ を import できない（§5.2）ので、mathDigest の作り方が tools/golden.mjs と同じかどうかは、ブラウザの中の smoke（自己診断の代表の点）と gate の外の platform.spec でしか確かめられない。*.calc.js（例 app/determinism.calc.js）なら、core・data を import できて test/unit からも読める（層の行と純粋な層の行の交わり）。golden.mjs の作り方が変わったとき、Node だけでずれに気づけない。",
      "repro": "sed -n 27,153p C:/dev/g_boxing/src/app/debug.js で、DOM・window を使っていないことを見る。guidelines §5.2 の test/unit の行（app/ を含まない）と §5.1 の文と比べる。",
      "suggestion": "computeDeterminism などを src/app/determinism.calc.js（純粋な層）に移す。test/unit で tools/golden.mjs の出力・golden_rng.json と突き合わせるテストを足す。debug.js と selftest.js はそれを呼ぶだけにする。"
    },
    {
      "id": "SPEC-09",
      "severity": "low",
      "title": "機能検出が env.js の外に散っている（guidelines §2.3）。env.standalone は display-mode の変化を購読しない（§4.7 の受け口）",
      "where": "src/app/selftest.js:494-495（share・canShare）、src/audio/probe.js:41-46（AudioContext・audioSession）、src/platform/kv.js:130-137（navigator.storage）、src/platform/images/store.js:51-58（indexedDB）、src/platform/env.js:98-119",
      "evidence": "§2.3 は『機能検出は platform/env.js に集め、各所は env.has.share などの真偽値だけを見る』と決めている。env.has には share・canShare・audioSession・audioContext・storagePersist・storageEstimate・indexedDB が既にある。それでも、上の 4 か所はそれぞれ自分で検出し直している（判定が 2 通りになり、食い違いうる）。§4.7 の受け口の表は『env.standalone は起動時に 1 回判定し、表示の切り替え（display-mode の変化）も購読する』と書くが、env.js は matchMedia の change を購読していない（grep で display-mode は判定の 1 か所だけ）。どちらも申告に無い。",
      "repro": "grep -rn \"typeof nav.share\\|audioSession\\|navigator.storage\\|win.indexedDB\\|display-mode\" C:/dev/g_boxing/src --include=*.js",
      "suggestion": "自己診断・audio・kv・images は env.has（boot が渡す）を見る形にする。自己診断が生の検出をあえて見せたいなら、その理由をコメントに書く。display-mode の購読は、env.js に口（subscribeDisplayMode）を作るか、T3b に回すと T1_spec に書く。"
    },
    {
      "id": "SPEC-10",
      "severity": "low",
      "title": "規約の大きさ（guidelines §5.1・§5.3）: selftest.js が 571 行、renderSelftest が 324 行、src の新しい行の 26 行が 120 字を超える。build.mjs は 600 行に収めるために 168 字の行を作った",
      "where": "src/app/selftest.js（77-400 行の renderSelftest、454-544 行の renderSpikes）、src/app/boot.js:94-183（boot が 90 行）、tools/build.mjs:152",
      "evidence": "§5.1 は『1 ファイル 400 行を超えたら分割を検討、1 関数 80 行を超えたらレビューで理由を聞く』、§5.3 は『1 行 120 字』と決めている。Unicode の文字数で数えた。新しい・変えた src で 120 字を超える行は 26 行（selftest.js 14・store.js 3・selftestGolden.js 2・kv.calc.js 2・debug.js・errors.js・env.js・lifecycle.js・viewport.js が各 1）。HEAD の src では core/types.js の 7 行だけだった。tools/build.mjs:152 の BUILD_TIME_NONE_WARNING は 168 字で、HEAD の build.mjs には 120 字を超える行が無かった。596 行（LINT-11 の 600 行の手前）に詰めるために作った行で、次の変更で 600 行を超える。理由はどこにも書かれていない。",
      "repro": "node -e \"const fs=require('fs');for(const f of process.argv.slice(1))fs.readFileSync(f,'utf8').split('\\n').forEach((l,i)=>{if([...l].length>120)console.log(f+':'+(i+1)+':'+[...l].length)})\" src/app/selftest.js src/platform/images/store.js tools/build.mjs（C:/dev/g_boxing で）。wc -l C:/dev/g_boxing/src/app/selftest.js C:/dev/g_boxing/tools/build.mjs",
      "suggestion": "selftest.js を節ごとに分ける（例 app/selftest/storage.js・det.js・perf.js・spikes.js）。renderSelftest は節を並べるだけにする。長い行は折り返す。build.mjs は buildTime の部分（resolveBuildTime・警告）を tools/build_time.mjs などに分けて、600 行に余裕を作る（T1a-2 の『600 行以下を目標』）。"
    },
    {
      "id": "SPEC-11",
      "severity": "low",
      "title": "仕様の穴 2 つ: LINT-11 に app/log.js の例外が無いので、console を値として渡す回り道（§4.9 の類の形）を製品のコードに書いた。src/config/build_info.js の名前が §5.3 の camelCase と食い違う",
      "where": "src/app/boot.js:107-109、tools/check.mjs:449-455・475（CONSOLE_RE。例外の定数なし）、guidelines §5.7・§5.3、T1_spec AC-T1c-16（build_info.js の名前を決めている）",
      "evidence": "§5.7 は『app/log.js の log.* だけを使い、console.* を直接呼ばない』と決めている。しかし LINT-11 は src の全部で console.* を誤りにし、log.js の例外が無い。そのため boot.js は /** @type {{console?: LogSink}} */ (/** @type {unknown} */ (win)).console と二重に型を変えて、出力先を値として渡している（申告あり）。これは guidelines §4.9 の『値として渡す』の類の形で、ほかのファイルでも同じ形で LINT-11 を抜けられる。ファイル名は、§5.3 が『src の JS は camelCase.js（言語の接尾辞だけ下線可）』と決めているのに、AC-T1c-16 が build_info.js（下線）を指定している。",
      "repro": "sed -n 105,110p C:/dev/g_boxing/src/app/boot.js、sed -n 445,476p C:/dev/g_boxing/tools/check.mjs（log.js の例外が無い）、guidelines §5.3 のファイル名の規約と T1_spec AC-T1c-16 の文を比べる。",
      "suggestion": "仕様の直し: LINT-11 に DEFAULT_EXPORT_ALLOWED と同じ形の例外の定数（src/app/log.js だけ）を置く（T1a-5b かその後の道具のタスク）。そのうえで log.js が console を直に使い、boot の回り道をやめる。ファイル名は §5.3 に build_info.js の例外を書くか、buildInfo.js に改める（AC-T1c-16 の文と、03 のファイルの一覧も一緒に直す）。"
    }
  ],
  "checked": [
    "範囲: 変えた・足したファイルは全部 allowedPaths の中だった（docs/handover/agents/tech-lead.md の変更は始めからあったもの）。T1c-2 の物は作っていない（tools/dev.mjs・tools/devcert.mjs・docs/tech/device_setup.md・docs/test_reports/spike_P1-A.md・.devcert/ が無い。tools/serve.mjs は無変更）。package.json と .gitignore も無変更で、scripts は 03 §10.1 のまま、devDependencies は exact。",
    "tsconfig.core.json と tsconfig.web.json の差分は、include に src/types/globals.d.ts を足しただけ。globals.d.ts は declare const の 3 行だけ。src のどのファイルにも /// <reference は無い。",
    "AC-T1c-16 の文と合う: __DEV__・__APP_VERSION__・__BUILD_TIME__ を読むのは src/config/build_info.js の 1 か所だけで、typeof で確かめている。値を Date で作り直していない。tools/build.mjs の resolveBuildTime は ① SOURCE_DATE_EPOCH ② git log -1 --format=%ct -- . ③ 0 で none と警告の順で、03 §10.2 の文と一致する。",
    "__game v1 の形は T1_spec §3.7 の T1 の分だけ（F4 の先取りなし）: apiVersion 1・version{app,engine,schema,phase,build}・ready・scene()・errors()。debug（?debug=1 か dev のビルドのときだけ）は hashFights・env・storage.mode・storage.estimate・perf{bootMs,readyMarkMs}。返す値は毎回作る複製で、debug 以外に副作用は無い（guidelines §6.2 ①⑤）。",
    "__GAME_ENV__ を重ねるのは ?debug=1 のときだけ。readEnv の allowOverride は isDebugQuery で、dev のビルドでも URL に ?debug=1 が無ければ重ねない（AC-T1c-03 の文と合う）。",
    "依存方向（guidelines §5.2）: data/selftestGolden.js・platform/env.calc.js・kv.calc.js・audio/probe.js・config/build_info.js は import が無い。platform/* が import するのは config と platform だけ。main.js は app/boot.js だけ。lint（check_graph）も合格。",
    "キーと DB の名前は config/storage.js の 1 か所にある。src のほかの場所にある 'ringline' の文字列は、ダウンロードのファイル名 2 つだけ。config のキーに LINT-08 の語を使っていない（kvKeys・imageDb など）。",
    "localStorage と indexedDB を直接触るのは platform/kv.js と platform/images/store.js だけ（guidelines §4.6 S1）。persist() はボタンを押したときだけ呼び、起動では呼ばない（§4.7 T2）。",
    "プローブの順（03 §5.1 の手順 3 → 5、03 §7.7）: kv のプローブの後に、ImageStore の idb → ls → mem を始める。boot はその完了を待たない。プローブの open は 2 秒×（1＋再試行 1 回）で、probe_1 の case A で 4012ms・open 2 回の後に ls になった。",
    "§9 の規約: 新しい .js の全部に // @ts-check がある。export は named export だけ。console.* を直接呼んでいない。空の catch は全部『意図的に無視』のコメント付き。新しい src に @ts-ignore・@ts-expect-error・@ts-nocheck・@type {any} は無い。コメントは日本語。",
    "コピー（SPEC/repo）で npm run check -- --skip=e2e は終了コード 0（① lint 10.4 秒・② ユニット 51.2 秒、合計 62.4 秒。ログは SPEC/check_1.log）。",
    "自分のカバレッジ（SPEC/repo/coverage/summary.md）: src/platform/env.calc.js は 100/100/100、kv.calc.js は 100/97.9/100 で、閾値 80/70/85 に合格（AC-T1c-11）。",
    "AC-T1c-15 の試験音の値（440Hz の正弦波・0.3 秒・フェード 0.01 秒・音量 0.2・statechange の記録 20 件・書き出しの JSON に含める・画面の注）と、AC-T1c-14 の名前（kv の ringline.mark、DB ringline-mark の store mark。製品の DB ringline には書かない）は、コードが文のとおり。",
    "自己診断の行は T1_spec §3.4 の項目（版・環境・画面・保存・保存領域の印・決定性・音・性能・ライフサイクル・&spike=1 のスパイク・書き出し）を全部持つ。未実装の行は『未実装（T2a）』と『未実装（T2c）』。",
    "申告された仕様との違いを読み、どれもコードと一致し、正直に書かれていた: images/store.js に印と S-1 のスパイク、kv.js に StorageManager の包み、debug.env が lastExportAt・persist を捨てる、formatReport の export、定数を各モジュールに置いた、自己診断の文言を selftest.js に直接書いた、smoke が dist/build-report.json を読む。"
  ],
  "notChecked": [
    "E2E は指示どおり回していない（npm run check の ④ と全 13 プロジェクト）。開発者の E2E の結果（76 passed・430 passed・repeat-each=3）は確かめていない。自分で動かしたのは、file:// の使い捨ての Playwright のスクリプト（SPEC/probe_1.mjs・probe_2.mjs）だけ。",
    "test/e2e/platform.spec.mjs・selftest.spec.mjs と test/unit/env.calc.test.js・kv.calc.test.js は、本体を通して読んでいない（import の行と一部だけ）。テストが十分か（U1〜U8・壊し試験）は判定していない（AC・BREAK の観点）。",
    "リードQA の DoD の道具（docs/qa/tools/dod_t1c1_forms.mjs）と、tsc --listFilesOnly の lib の集合（57 ファイルのまま）は回していない（DET の観点）。",
    "iOS の実機の振る舞いは確かめられない。自己診断のボタンは onTap を Promise.resolve().then の後（マイクロタスク）で呼ぶ。そのため、AudioContext の作成・resume がタップの処理の中とみなされるかは、DR-0 の実機で見る必要がある（AC-T1c-15 ①の『最初のタップで』）。",
    "WebKit で readIdbMark が『読むだけで DB ringline-mark を作らない』かは確かめていない（開発者は Chromium の indexedDB.databases() でだけ確かめた）。",
    "CSP 違反の網を __game.errors() に切り替えた後、boot の前（head・body の解析中）に起きた違反は、errors のリングに入らない。console の error の網が拾う前提だが、ブラウザごとに確かめてはいない。",
    "作業の跡（消していない）: C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/SPEC の下に、repo（作業ツリーのコピー。node_modules は npm ci で入れた本物で、ジャンクションは作っていない。dist・coverage はコピーの中）、probe_1.mjs・probe_2.mjs、ログ（npm_ci_1.log・check_1.log・probe_1_*.log・probe_2_*.log）。C:/dev/g_boxing には何も書いていない。"
  ]
}
```

## 最後のテキスト

Now start npm ci in the background while I read the code.

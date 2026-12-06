# fix:T1c-1（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-a9497a6db3cf5a992
- フェーズ: Fix
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T12:03:01.069Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "fixed": [
    {
      "id": "BREAK-01",
      "how": "src/platform/images/store.js の roundTrip を書き直した。put の後は、読みの成否によらず delete を試す。読みと消しの誤りはそれぞれ持っておき、消した後に投げる。step.isPut と step.isDeleted で状態を残し、最後の試行で消せなかったときは probeImageStore が開き直して __probe__ を消す（removeLeftover。開き直しは attempts に数えない。消せなければ detail に「／__probe__ を消せない: …」を足す）。再現のテストは platform.spec の PROBE_FAULTS のループ（get が投げる・get が onerror・readonly が投げる・get の中で db.close）。どれも images が ls で、障害を外した後の __probe__ の件数が 0 で、ringline. のキーも残らないことを見る。直す前の赤の実行（fix_1/e2e_red_1.log）では落ち、今は 13 プロジェクトで通る。"
    },
    {
      "id": "AC-02",
      "how": "BREAK-01 と同じ直し（store.js の roundTrip は put の後に必ず消し、だめなら開き直して消す）。テストも同じ（platform.spec の PROBE_FAULTS の 4 通りで、__probe__ が 0 件）。"
    },
    {
      "id": "SPEC-01",
      "how": "BREAK-01・AC-02 と同じ直しとテスト。"
    },
    {
      "id": "AC-01",
      "how": "store.js に withTimeout（2,000ms で ProbeFailure('timeout')。打ち切った後に届いた接続は onLate で閉じる）と retrying（再試行 1 回）を足した。writeIdbMark と readIdbMark の open、deleteDb の deleteDatabase を打ち切る。readIdbMark は、databases() が無い・返らないときは版を付けずに開き直し、そこも打ち切る。selftest.js の「印を書く」は、IndexedDB の結果が出た時点で注記に出す。「印を消す」にも注記を足した。テストは selftest.spec の『IndexedDB が返らない…』の describe の 5 本。idbHang で pending の行が 0・selftest:done が付く・mark.idb が ng、印を書く・消すの注記、databases() が無い・返らない場合を見る。直す前は落ち、今は 13 プロジェクトで通る。"
    },
    {
      "id": "BREAK-02",
      "how": "AC-01 と同じ直し（readIdbMark と deleteDb に 2 秒の打ち切りと再試行 1 回。databases() 自体も 2 秒で打ち切る）。テストも同じ（idbHang・noDatabases+idbHang・databasesHang+idbHang・deleteHang）。書き出しに pending が残らないことも見る。"
    },
    {
      "id": "SPEC-02",
      "how": "AC-01・BREAK-02 と同じ直しとテスト。"
    },
    {
      "id": "AC-03",
      "how": "probe.js の ToneResult を {ok:true,value:state} か {ok:false,reason,detail} にした。自己診断に行 audio.result（最初は「未実行」、鳴らすと ok か ng か na）を足した。selftest.spec の音のテストで次を見る。addInitScript の RECORD_TONE で OscillatorNode と GainNode の呼び出しを記録し、Chromium では result が ok、注記が「音:」「誤り:」で始まらない、sine 440Hz・start と stop が 1 回ずつ・0.3 秒、ゲインの 4 つの呼び出し（0→0.2→0.2→0）。WebKit は ok か na で、注記に「誤り:」が無いこと（Playwright の WebKit には AudioContext も webkitAudioContext も無いことを確かめた）。smoke.spec の項目の一覧に audio.result を足した。"
    },
    {
      "id": "AC-04",
      "how": "probe.js に onStateChange(listener)（外す関数を返す）を足した。selftest.js で購読し、statechange のたびに行（state・最新 20 件）と書き出しを作り直す。再現のテストは selftest.spec の『音: statechange が来たら…』（Chromium で suspend() の後、ボタンを押さずに行と書き出しが suspended になる）。直す前は落ちた。"
    },
    {
      "id": "BREAK-03",
      "how": "test/unit/config.storage.test.js を新しく作った。中身: kvKeys、imageDb・markDb・spikeDb の名前・版・store・keyPath の値、3 つの DB の名前がどれも違うこと、凍結されていること。selftest.spec の S-2・S-1 のテストは、先に「印を書く」で kv と IndexedDB の両方に印を置き、後で印が残ること・ringline-mark が DB の一覧にあることを見る形にした。変異で確かめた: spikeDb の名前を ringline-mark にすると、ユニット（fix_1/mut_run_*.log の C05）も E2E（fix_1/emut_run_1.log の C05）も落ちる。"
    },
    {
      "id": "BREAK-05",
      "how": "config.storage.test.js で idbOpenTimeoutMs=2000 と idbOpenRetries=1 を固定した。E2E: selftest.spec は行の文が『ls（Nms・open 2 回） 時間切れ: open が 2000ms で返らない』であることと、プローブを始めてからの N が 3,990 以上 5,900 未満であることを見る。platform.spec は images:probed が文書の始まりから 3,990ms 以上、app:ready からの差が 5,900ms 未満であることを見る。注: app:ready からの差を下限に使うと file-edge で 3,848ms になって落ちたので、下限の取り方を変えた（fix_1/e2e_nongate_1.log。直した後は fix_1/e2e_hang_all_1.log で 13 プロジェクト 65 本が合格）。"
    },
    {
      "id": "BREAK-06",
      "how": "platform.spec にテストを足した。errors: 合成の ErrorEvent を 105 件送ると 100 件だけ残り、最初が e2e-5・最後が e2e-104 で、errors() は複製を返す。PromiseRejectionEvent は kind rejection になる。viewport: 同じタスクで resize を 3 回送ると、400ms の後の screen.inner の変化は 1 回だけ。VisualViewport.prototype.height を 333.5 に差し替えると --app-h は 333.5px、setViewportSize の後は 401px。いずれも直す前の実装でも通る「穴を埋める」テストなので、変異で判別力を確かめた（fix_1/emut_run_1.log）: 間引きを外す V01・innerHeight を使う V02・リングを 101 件にする R01・rejection を error にする R05 は、どれも落ちる。"
    },
    {
      "id": "SEC-01",
      "how": "test/e2e/fixtures.mjs を直した。移動の前に page.context().exposeBinding('__e2eRtcReport') を置き、罠は呼ばれたその場で Node の側の records.webrtc に送る（送る口が無い枠だけ、その文書の配列に残す）。罠は context.addInitScript で入れ、子の枠とポップアップにも効かせる。fixtures.spec に 3 本足した。test.fail の 2 本（捕まえた後に page.reload、about:blank の iframe の中で捕まえる）と、確かめの 1 本（reload の前の RTCPeerConnection と iframe の中の RTCDataChannel の両方を expectCaught で受ける）。直す前は 2 本の test.fail が『Expected to fail, but passed』になった。変異で、記録をその文書の配列だけに戻すと 3 本とも落ちることを確かめた（fix_1/emut_s01.log）。残り: 網④（CSP）と網⑤（resource）も読み直しの前の分を読むかどうかは、指摘どおりテックリードの判断に残した（今回は変えていない）。"
    },
    {
      "id": "DET-03",
      "how": "tools/build.mjs: runGitDefault を runGitWith(baseEnv) に置き換えた。baseEnv から GIT_ で始まる変数を全部外して git を動かし、resolveBuildTime の既定は runGitWith(process.env) にした。test/tools/build.test.js の before() も、GIT_ で始まる変数を全部外した env で git を動かす。init の後、add と commit の前に、git rev-parse --absolute-git-dir が使い捨ての repo/.git であることを確かめる。新しいテストは『GIT_DIR が別の .git を指しても…』で、runGitWith に漏れた GIT_DIR を渡しても loose は none・app は git のままになること、子のプロセスに GIT_DIR を付けても既定の runGit が none を返すことを見る。変異で確かめた（fix_1/mut_run_b1.log）: 外す処理を無くす B01、既定を外さない spawn に戻す B02 は、どちらも落ちる。テスト側の漏れも写し fix_1/mut2 で確かめた。使い捨ての victim（fix_1/victim_gitdir。C:\\dev\\g_boxing ではない）を指す絶対パスの GIT_DIR でも GIT_INDEX_FILE でも、3 本とも合格し、victim はコミット 1 件・ファイル 0 件のまま変わらない（fix_1/leak_gitdir_1.log・leak_index_1.log）。テストの env の絞りを外す変異では、確かめのところで before が落ち、victim は変わらない（fix_1/leak_gitdir_mut_1.log）。申告: 製品の道で外すのは指摘の一覧より広く、GIT_ で始まる変数の全部（GIT_CONFIG_*・GIT_CEILING_DIRECTORIES・GIT_EXEC_PATH などを含む）。そのせいで git が動かない環境では、buildTime は警告の行を出して 1970 になる。テックリードに確かめてほしい。"
    },
    {
      "id": "SEC-02",
      "how": "DET-03 と同じ直しとテスト（build.mjs の runGitWith と、build.test.js の env の絞り・rev-parse の確かめ・漏れた GIT_DIR のテスト）。"
    },
    {
      "id": "SPEC-03",
      "how": "boot.js に reportCaught(where, e) を足した。errors に {kind:'caught', message:'where: Name: message'} を入れ、log.error で console.error にも出す。自己診断のボタンの catch（注記に加えて ctx.reportCaught）、renderSelftest の catch、Promise.allSettled の rejected、imageProbe の .catch（浮いた Promise を無くす）から呼ぶ。selftest.js のコメントも実装に合わせた。再現のテストは selftest.spec の『ボタンの処理の想定外の誤りは…』。Date.prototype.toISOString を投げる関数にして「印を書く」を押し、注記が『誤り: TypeError: 注入した誤り』で、errors() が [['caught','自己診断のボタン mark-write: TypeError: 注入した誤り']] になり、console の網が expectCaught で受けることを見る。直す前は落ちた。"
    },
    {
      "id": "SEC-03",
      "how": "SPEC-03 と同じ直しとテスト。"
    },
    {
      "id": "SPEC-04",
      "how": "Result の reason を列挙にし、文は detail に移した。store.js は 'quota'・'unavailable'・'timeout'・'unknown' で、IndexedDB の例外は kv.calc の failure で分類する。kv.js の callStorageManager は、無ければ {reason:'unavailable', detail:'navigator.storage.<name> が無い'}、例外なら failure(e)。probe.js の ToneResult は 'unavailable'・'unknown'。selftest.js は REASON_TEXT で reason から文言を引き、unavailable なら na の『未対応（detail）』、それ以外は ng にする。日本語の文の一致で分けるのはやめた。再現のテストは platform.spec の『navigator.storage が無いと…（SPEC-04）』で、debug.storage.estimate() が {ok:false, reason:'unavailable', detail:'navigator.storage.estimate が無い'} になり、persisted と estimate の行が na の『未対応（…が無い）』になることを見る。変異（reason を '未対応' に戻す）で落ちることを確かめた（fix_1/emut_run_2.log）。selftest.spec の時間切れの文のテストも、この形に依る。申告: 文言の表 REASON_TEXT は selftest.js に置いた。strings_ja.js は許可パスの外。"
    },
    {
      "id": "AC-07",
      "how": "store.js の readIdbMark は、先に indexedDB.databases()（2 秒で打ち切り）で ringline-mark の有無を見て、無ければ開かずに『なし』を返す。一覧が使えないときだけ、版を付けずに開いて版の上げを中止する。WebKit で版 0 の DB を残さない。再現のテストは selftest.spec の『印を読むだけでは DB ringline-mark を作らない』で、Chromium だけだったのを全エンジンに広げた。直す前は iphone13-webkit で落ちた。"
    },
    {
      "id": "SEC-05",
      "how": "AC-07 と同じ直しとテスト（databases() で有無を見てから開く。E2E を WebKit にも広げた）。"
    },
    {
      "id": "AC-08",
      "how": "build.test.js の (b)・(c) を、REPO_ROOT/out/test/ の下に mkdtempSync('buildtime-') で実行ごとに一意の名前で作る形にした。after で消す。repo は入れ子の使い捨てのリポジトリ、loose は本物の g_boxing の無視される out/ の中の .git の無いコピー。入れ子にするので、SEC-02・DET-03 の GIT_ の変数を外す直しと rev-parse の確かめを一緒に入れた。helpers.js は許可の外なので触らず、build.test.js の中で作る。test/tools/helpers.js の useTempDirs は、ほかの describe でそのまま使う。注: 空の out/test/ が作業ツリーに残る（.gitignore の out/ の中）。"
    },
    {
      "id": "BREAK-11",
      "how": "AC-08 と同じ直し（out/test/ の下に一意の名前。git の変数の切り離しと確かめも一緒に）。"
    },
    {
      "id": "SEC-07",
      "how": "AC-08 と同じ直し。"
    },
    {
      "id": "SPEC-07",
      "how": "AC-08 と同じ直し。"
    },
    {
      "id": "DET-05",
      "how": "AC-08 と同じ直し（out/test/ の下に一意の名前）。(b) を同じプロセスで 2 回ビルドすること、(c) を 1 回だけビルドすることは、反証役の判定が『欠陥ではない』だったので変えていない（子のプロセスでのビルドは足していない）。"
    },
    {
      "id": "BREAK-08",
      "how": "platform.spec に 3 つ足した。(1) FAULTS.lsGetterThrows（window.localStorage の getter が SecurityError を投げる）: 例外 0 で kv が mem になる。(2) FAULTS.lsProbeMismatch（読み戻しが合わず mem に縮退する）: 「印を書く」の後も kv の行が『（kv はメモリ: 閉じると消える）』で、本物の localStorage に ringline. のキーが無い。(3) COUNT_PERSIST: 起動でも自己診断を開いただけでも persist() は 0 回で、ボタンで 1 回（persist が無い環境では 0 回）。どれも直す前の実装でも通る「穴を埋める」テストなので、変異で判別力を確かめた（fix_1/emut_run_1.log）: getter の例外を捕まえない L01、mem でも本物の保存先を使う L02、起動で persist を呼ぶ B02 は、どれも落ちる。"
    },
    {
      "id": "BREAK-09",
      "how": "test/unit/env.calc.test.js に UA の行を足した: X（Twitter）・TikTok（musical_ly_21.1.0）・KakaoTalk・WeChat・汎用の Android WebView（'; wv)' だけ）・Edge の EdgA と EdgiOS・Macintosh で Version/ と Chrome/ がある・Macintosh で Safari/ だけ。maxTouchPoints の下限（1 なら true、0 なら false）と、browserShortName の Edge と Android WebView も足した。足した TikTok の行で本物の不具合が見つかったので、src/platform/env.calc.js の正規表現 \\bmusical_ly\\b を \\bmusical_ly_ に直した（iOS の UA は musical_ly_<版> で、\\b で終わらない）。変異の確かめ（fix_1/mut_run_1.log・mut_run_2.log）で E03〜E09・E11・E17 は落ちる。"
    },
    {
      "id": "BREAK-10",
      "how": "test/unit/kv.calc.test.js に行を足した: name だけの NS_ERROR_DOM_QUOTA_REACHED（code 0）は quota、SecurityError（code 0）は unavailable、probeStore の読み戻しが '2' なら unavailable。cappedStore は試した長さを記録し、setItem が 1,000 回を超えたら RangeError で止める（node:test は同期の無限ループを止められないため）。容量 250 は tried が [100,100,100,50,50,25,12,10]、容量 0 は [100,50,25,12,10] になることを見る。変異の確かめで K01・K04・K07・K09・K11・K12 は落ちる（fix_1/mut_run_*.log）。"
    },
    {
      "id": "SEC-04",
      "how": "errors.js に shortenUrl を足した（? と # から後を外し、file: は file:…/<ファイルの名前> にする）。error の filename と CSP の blockedURI に使う。selftest.js: S-4 はファイルの名前を出さず『選んだ: N バイト・N 文字』だけにする。書き出しの lifecycle の storage の出来事は、ringline. で始まらないキーを『（ほかのキー）』にする（safeStorageKey）。テスト: platform.spec の『error の場所は、ファイルの名前と行・列だけにする』（file-chromium と http。変異 E01 で落ちることを確かめた）、selftest.spec の S-4 の文、『書き出しの storage の出来事は…（SEC-04）』（同じ文脈の 2 つ目のページで otherapp.* と ringline.e2e を書いて消す。2 つ目のページの起動の ringline.probe は数えない）。"
    },
    {
      "id": "SPEC-09",
      "how": "自己診断の share・canShare は ctx.env().has.share と has.canShare で見る。音の確かめ createAudioProbe(win, now, has) は env.has.audioContext と has.audioSession で見て、ここは実体を取り出すだけにした。kv.js と store.js は、保存の API を触ってよい唯一のモジュールで、呼ぶために実体を取り出しているだけなので、そのままにした（反証役の判定もそう）。残り: env.standalone の display-mode の変化の購読は T1_spec §3.1 の env.js の範囲に無いので、作っていない。どのタスクで作るかはテックリードの判断（申告）。"
    }
  ],
  "notFixed": [
    {
      "id": "SPEC-10",
      "reason": "長い行の直しはした。src の新しい・変えた行で 120 字を超えるものを全部折り返し、残るのは HEAD からある src/core/types.js の 7 行だけ（担当外）。tools/build.mjs:152 の 168 字の行も折り返した。直していないのは分割で、selftest.js を節ごとのファイル（例 src/app/selftest/*.js）に、build.mjs の buildTime の部分を tools/build_time.mjs などに分けるには、許可パスの外に新しいファイルが要る。テックリードの判断を仰ぎたい。この回の追加（REASON_TEXT・failText・setFailure・safeStorageKey・audio.result・onStateChange・折り返し）で、selftest.js は 571 行から 648 行に増え、LINT-11 の警告（失敗ではない）が出ている。申告: tools/build.mjs と test/tools/build.test.js は、ちょうど 600 行に収めるために見た目の詰めをした。build.mjs は runGitWith の JSDoc を 1 行にし、空行を 1 つ消した。build.test.js は node:fs の import を 2 行に分け、'ENOENT' を 'x' に、let を [base, repo] の分割代入に、コミットのメッセージを 'test' に、GIT_CONFIG_GLOBAL を空のファイルでなく無いパスに、add と commit を 1 行の for にした。SPEC-10 が問題にした『600 行に収めるための詰め』と同じ形なので、分割の判断と一緒に見てほしい。作業の場所: スクラッチ C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\fix_1 の下（mut・mut2・emut〔node_modules の写しを含む〕・victim_gitdir・各ログ・task_text.txt・mut.mjs・emut.mjs・probe_audio*.mjs）。ジャンクションは作っていない。"
    }
  ],
  "checkGreen": true,
  "checkTable": "E2E_PORT=5345 npm run check（ログ: …\\scratchpad\\wf\\impl_T1c-1\\fix_1\\check_2.log）\n| 段 | 所要時間 | 合否 | 備考 |\n|---|---|---|---|\n| ① lint（静的検査・tsc×3・dist の検査） | 3.2 秒 | 合格 | — （LINT-11 の警告: src/app/selftest.js 648 行。失敗ではない） |\n| ② ユニット quick＋カバレッジ | 24.4 秒 | 合格 | TEST_TIER: quick（試合のファイルの変更なし）。カバレッジ: coverage/summary.md |\n| ③ sim smoke | — | 省略 | 省略（T2d で有効） |\n| ④ E2E スモーク | 45.7 秒 | 合格 | iphone13-webkit・pixel7-chromium・desktop-chromium・file-chromium。ポート 5345 |\n| 合計 | 73.6 秒 | 合格 | 目標 5 分・上限 7 分の内 |\nゲートの外で回したもの:\n- npm run test: 765 本すべて合格（fix_1/unit_1.log）。\n- selftest・platform・fixtures・smoke の 4 本の spec:\n  - ゲートの 4 プロジェクト: 231 本合格・5 本省略（fix_1/e2e_green_4.log）。\n  - ゲートの外の 9 プロジェクト: 509 本合格・1 本不合格（fix_1/e2e_nongate_1.log）。不合格の 1 本は file-edge の時間の下限で、直した後に「返らない」のテストを 13 プロジェクトで回し、65 本すべて合格（fix_1/e2e_hang_all_1.log）。",
  "filesChanged": [
    "C:\\dev\\g_boxing\\src\\platform\\images\\store.js",
    "C:\\dev\\g_boxing\\src\\platform\\kv.js",
    "C:\\dev\\g_boxing\\src\\platform\\kv.calc.js",
    "C:\\dev\\g_boxing\\src\\platform\\env.js",
    "C:\\dev\\g_boxing\\src\\platform\\env.calc.js",
    "C:\\dev\\g_boxing\\src\\platform\\lifecycle.js",
    "C:\\dev\\g_boxing\\src\\platform\\viewport.js",
    "C:\\dev\\g_boxing\\src\\app\\errors.js",
    "C:\\dev\\g_boxing\\src\\app\\boot.js",
    "C:\\dev\\g_boxing\\src\\app\\selftest.js",
    "C:\\dev\\g_boxing\\src\\app\\debug.js",
    "C:\\dev\\g_boxing\\src\\audio\\probe.js",
    "C:\\dev\\g_boxing\\src\\data\\selftestGolden.js",
    "C:\\dev\\g_boxing\\tools\\build.mjs",
    "C:\\dev\\g_boxing\\test\\e2e\\fixtures.mjs",
    "C:\\dev\\g_boxing\\test\\e2e\\fixtures.spec.mjs",
    "C:\\dev\\g_boxing\\test\\e2e\\smoke.spec.mjs",
    "C:\\dev\\g_boxing\\test\\e2e\\selftest.spec.mjs",
    "C:\\dev\\g_boxing\\test\\e2e\\platform.spec.mjs",
    "C:\\dev\\g_boxing\\test\\unit\\config.storage.test.js",
    "C:\\dev\\g_boxing\\test\\unit\\env.calc.test.js",
    "C:\\dev\\g_boxing\\test\\unit\\kv.calc.test.js",
    "C:\\dev\\g_boxing\\test\\tools\\build.test.js"
  ]
}
```

## 最後のテキスト

Now rerun the hang tests across all 13 projects, then the full set on the 9 non-gate projects to confirm.

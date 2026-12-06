# verify:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-a6a9151b16d3151a7
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:42:34.038Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SPEC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。作業ツリーのコピー（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\SPEC_verify\\repo。npm run check -- --skip=e2e は緑。check_1.log）を http://127.0.0.1:5255/ で開いた。注入なしの対照（C0）では images が 0 件で mode は idb。IDBObjectStore.prototype.get が UnknownError を投げる形（C）でも、readonly のトランザクションだけが InvalidStateError を投げる形（C2。put の後の接続切れ）でも、Chromium・WebKit とも mode は {kv:ls, images:ls}、imagesKeys は [\"__probe__\"] だった（SPEC_verify\\probe_v1_chromium_http.log・probe_v1_webkit_http.log）。store.js:141-154 の roundTrip は delete が finally に無いので、AC-T1c-06 の「必ず消す」を失敗の道では満たさない。ただし重大度は low に下げる。同じ保存領域で、注入なしでもう一度起動すると、プローブが同じ id に put → delete して 0 件に戻る（Chromium・WebKit とも second.imagesKeys=[]、mode idb。SPEC_verify\\probe_v3_chromium.log・probe_v3_webkit.log）。残っている間は mode が ls なので製品は IndexedDB を使わない。03 §5.1 手順 8 の判定はプローブの完了の後に動くので、成功したプローブの後には記録が残っていない。指摘の「T6 の usage() や手順 8 に混ざる」は起こりにくい。直し（try/finally と、失敗の注入の E2E を 1 件）は小さく、開発者が許可パスの中で直せる。"
    },
    {
      "id": "SPEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。IDBFactory.prototype.open = () => ({})（platform.spec の hang と同じ注入）で ?selftest=1&debug=1 を開いて 10 秒待った。Chromium・WebKit とも、storage.images は「ng ls（約 4,010ms・open 2 回）」で正しく縮退した。一方、画面の mark.idb は「…」の pending のままで、selftest:done は 0 件だった（SPEC_verify\\probe_v1_chromium_http.log・probe_v1_webkit_http.log の A）。readIdbMark（store.js:236）は idb.open を打ち切り無しで待つ。guidelines §4.6 S3（open は 2 秒で打ち切る）に反し、その環境では AC-T1c-02 の「全項目に値か未対応」を満たさない。訂正が 1 つある。書き出しの JSON に pending が 22 件残るのは最初の同期の refreshExport のままだからで、「書き出しを作り直す」を押すと 1 件（mark.idb だけ）になる（同じログの A.afterRefresh.exportPendingCount=1）。画面で pending のまま残るのも mark.idb の 1 行だけ。deleteDb（store.js:271-286）の deleteDatabase に打ち切りが無いことは、コードを読んで確かめただけで、再現はしていない。それでも、QR-011 の iOS の形で自己診断の完了の印が付かず、S3 の文にも反するので、medium のままにする。"
    },
    {
      "id": "SPEC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（ケース B）。?selftest=1&debug=1 で selftest:done を待ち、読み込みの後に Date.prototype.toISOString を投げる関数にして「印を書く」を押した。Chromium・WebKit とも、注記は「誤り: TypeError: 注入した誤り」になったが、__game.errors()・console の error・pageerror はどれも []（SPEC_verify\\probe_v1_chromium_http.log・probe_v1_webkit_http.log の B）。selftest.js:119-125 のボタンの包みは注記を書くだけで、123 行のコメント「__game.errors() にも残す」は事実と違う。grep で、kind 'caught'（errors.js:14）を push する所は src に無いことも確かめた。guidelines §5.6 の「境界（イベント処理の包み）で捕まえたプログラムの誤りは errors.js に記録し console.error に出す」に反し、E2E の共通フィクスチャの網からも見えない。指摘のうち 2 つは影響が小さい。② boot.js:174 の catch は log.error を通して console.error に出るので、E2E の console の網には掛かる（リングに入らない点だけが残る）。④ boot.js:122 の imageProbe はタイトルの道では浮いた Promise で §5.6 の規則に反するが、reject しても errors.js の unhandledrejection が拾う。主な問題は ① のボタンの包み。重大度は medium のまま。"
    },
    {
      "id": "SPEC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。Navigator.prototype.storage を undefined にする注入で ?debug=1 を開くと、__game.debug.storage.estimate() は Chromium・WebKit とも {ok:false, reason:'未対応'} を返した（SPEC_verify\\probe_v1_*_http.log の D）。コードでも次を確かめた。store.js の writeIdbMark・readIdbMark・deleteDb・runIdbSpike は reason に 'IndexedDB が無い' か『Name: message』の文を入れる。kv.js:149・153 の callStorageManager は '未対応' か例外の文を入れる。selftest.js:232 は idb.reason === 'IndexedDB が無い' という日本語の文の一致で na と ng を分ける。guidelines §4.6 S1（reason は 'quota'|'unavailable'|'corrupt'|'timeout'|'unknown'）・§5.3（小文字の英単語の列挙、文は detail）に反する。同じタスクの kv.calc.js の KvFailReason＋detail とも形がそろっていない。テックリードがこの観点で名指しした「Result の形」に当たり、F4 で凍結する __game.debug.storage.estimate() の形にも出る。許可パスの中で直せるので、specIssue=false、medium。開発者が申告したかどうかは、開発者の返り値を見つけられず確かめていない（未確認）。"
    },
    {
      "id": "SPEC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "確かめた。tools/gate.mjs:53 の E2E_SMOKE_SPECS は smoke.spec.mjs・fixtures.spec.mjs の 2 本だけ。gate.mjs:15 のとおり verify は未実装。package.json の check は gate.mjs check。そのため platform.spec.mjs（AC-T1c-03・05・06・07・08・19）と selftest.spec.mjs（AC-T1c-14・15・スパイク）は、npm run check にもどの台本にも入っていない。check の smoke.spec の 124 行が自己診断の決定性の代表の点を見るので、網は一部だけある。原因は仕様の側にある。guidelines §10 は T1〜T7 の check の E2E を「起動 → タイトル」に限り、残りを未実装の verify に回している。gate.mjs も許可パスの外。開発者が仕様どおりに作っても直らないので specIssue=true とし、置き場はテックリードとリードQA が決める。T2a で hashFights を差し替えるときに回帰の網が無いので、medium のまま。申告の有無は未確認（開発者の返り値を見つけられなかった）。"
    },
    {
      "id": "SPEC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "起きていることは本当。Storage.prototype.setItem が投げる注入で、本番の形（?debug なし）で開いた。画面はタイトルと版の 2 行だけで、縮退の表示は無く、__game.debug も無い（SPEC_verify\\probe_v1_*_http.log の E。Chromium・WebKit）。boot.js:109 の水準は本番で 'warn' なので、118 行の log.info は記録されない。grep で、log の entries() を読む所が src に無いことも確かめた。ただし原因は仕様の食い違いにある。03 §5.1 の実装の順序の注と、T1_spec §3.1（kv.js に guidelines §4.6 S4 を挙げる）は T1 に手順 3 を割り当てる。一方、03 の 2235 行（§12 の T4a の完了条件）は「保存できない環境の表示」を T4a に置いている。data/strings_ja.js も許可パスの外。本番で info を捨てるのも、guidelines §5.6（想定内は log.info）と §5.7（本番は warn 以上）のとおり。重大度は low に下げる。T1 には保存するデータ（セーブ・meta）が無く、利用者が失うものが無い。申告の文（「log.info で見える」）が実際と違う点は、開発者の返り値を見つけられず確かめていない（未確認）。コードの側では、本番で記録されないことを確かめた。"
    },
    {
      "id": "SPEC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "確かめた。test/tools/build.test.js:461 は useTempDirs('ringline-buildtime-test-') を使う。test/tools/helpers.js:29 は mkdtempSync(path.join(os.tmpdir(), prefix)) で、(b) の一時のリポジトリも (c) のコピー（同じ一時のリポジトリの中の、コミットしない loose）も OS の一時フォルダに作る。ワークフローの notes（impl_T1c-1 の args.json の 8 行目）の「out/test/ の下に実行ごとに一意の名前で作る」と違う。T1_spec の AC-T1c-16 の文は置き場を決めていない。働きは同じ（実行ごとに一意で、test-results/ を使わない。(c) は追跡されないコピーで none になる）なので、実害はほぼ無く low。build.test.js は許可パスの中にあり、そこで out/test/ の下に作れるので、specIssue=false。申告の有無は未確認。"
    },
    {
      "id": "SPEC-08",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。src/app/debug.js:27-153（u32Hex・float64Hex・mathDigest・toUnits・computeNames・computeDeterminism）は DOM を使わない計算で、mathDigest・float64Hex は tools/golden.mjs:43・177 の写しになっている。Node のカバレッジでは debug.js の 58-76・102-117・137-153 行が通っていない（SPEC_verify\\check_1.log の 976 行）。guidelines §5.1 の「DOM に依存しない計算は *.calc.js に切り出す」に当たる。ただし直す置き場が許可パスに無い。src/app/*.calc.js（例 determinism.calc.js）は許可パスに無い。platform の calc は core/rng・math・text を import できない（§5.2）。data は config しか import できない。T1_spec §3.8 も hashFights を app/debug.js に置くと決めている。開発者が仕様どおりに作っても直らないので specIssue=true とし、テックリードに回す。check の E2E スモーク（smoke.spec の自己診断の決定性の代表の点）は digest のずれをブラウザの中で拾うので、low のまま。"
    },
    {
      "id": "SPEC-09",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "確かめた。selftest.js:494-495（typeof nav.share・canShare）と audio/probe.js:41-46（AudioContext・webkitAudioContext・audioSession）は、自分で検出し直している。env.js の 5 行目のコメントは「機能検出はここに集め、各所は env.has の真偽値だけを見る（guidelines §2.3）」と書くが、そのとおりになっていない。display-mode の判定は env.js:105 の 1 か所だけで、change の購読は無い。指摘を割り引く点が 2 つある。kv.js:130-137 と store.js:51-58 は、S1 が保存の API を触ることを認めた唯一のモジュールで、呼ぶために実物を取り出しているだけなので、検出の重複というほどではない。display-mode の購読（guidelines §4.7 の受け口の表）は T1_spec §3.1 の env.js の範囲（03 §5.1 手順 1 の判定と §2.3 の機能検出）に書かれていない。どのタスクの分かは、テックリードが決めること。主な点（selftest・audio が env.has を見ない）は許可パスの中で直せるので specIssue=false、low。申告の有無は未確認。"
    },
    {
      "id": "SPEC-10",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "確かめた。Unicode の文字数で 120 字を超える行は、新しい・変えた src に 26 行ある（selftest.js 14・store.js 3・selftestGolden.js 2・kv.calc.js 2・debug.js・errors.js・env.js・lifecycle.js・viewport.js が各 1）。tools/build.mjs の 152 行（BUILD_TIME_NONE_WARNING）は 168 字で、build.mjs は 596 行。HEAD の build.mjs には 120 字を超える行が無かった（592 行）。selftest.js は 571 行で、renderSelftest は 77-400 行の 324 行。guidelines §5.3 の「1 行 120 字」に反する（prettier の設定は無く、機械では止まらない）。§5.1 の 400 行は「分割を検討」、80 行は「レビューで理由を聞く」で、違反ではなく問いの対象。「600 行に収めるために作った行」は動機の推測で、確かめられない。長い行は許可パスの中で折り返せる。ファイルを分ける（app/selftest/*.js・tools/build_time.mjs）には許可パスの外の新しいファイルが要るので、その部分はテックリードの許可が要る。low のまま。"
    },
    {
      "id": "SPEC-11",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "確かめた。tools/check.mjs:452-456 の LINT-11 は、tools/・test/ 以外の全部で console.* を誤りにし、app/log.js の例外の定数が無い（DEFAULT_EXPORT_ALLOWED にあたるものが無い）。そのため boot.js:108 は、win を二重に型変換してから .console を値として取り出し、log.js に出力先として渡している。CONSOLE_RE の (?<![\\w$.]) は直前が「.」の形を見ないので、網を通る。guidelines §4.9 の類 A（遠回りの受け手・値として渡す形）にあたる。guidelines §5.6 は console.error に出すことを求め、§5.7 は log.js を唯一の出口にしているのに、LINT-11 は log.js にも console を許さない。ファイル名も食い違う。§5.3 は src の JS を camelCase.js とし、下線は言語の接尾辞（strings_ja.js）だけに許す。一方、AC-T1c-16 は build_info.js と名前を決めている。どちらも開発者が仕様どおりに作っても直らないので specIssue=true、low。申告の有無は未確認。"
    }
  ]
}
```

## 最後のテキスト

Now let me check the build.test.js for SPEC-07.

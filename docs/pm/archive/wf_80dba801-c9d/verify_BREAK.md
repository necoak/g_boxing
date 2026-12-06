# verify:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-a1f21331bbc88cb77
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T11:05:17.509Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "BREAK-01",
      "refuted": false,
      "specIssue": false,
      "severity": "high",
      "reason": "再現できた。BREAK_verify/repo（作業ツリーの写し、npm ci 済み）で、自分で書いた偽の IndexedDB で probeImageStore を動かした（BREAK_verify/scripts/idb_verify_1.mjs、ログは idb_verify_1.log）。結果: 正常なら kind=idb で images=[] になり、delete __probe__ が呼ばれる。get が失敗すると kind=ls・attempts=2 で images=[\"__probe__\"] が残る。put の後に onversionchange で db.close() されると、次の transaction が InvalidStateError を投げ、やはり images=[\"__probe__\"] が残る。原因は store.js:141-153 の roundTrip で、delete が try/finally の外にあること。読みの await が reject すると :150 に届かない。guidelines §4.6 S3 は、この Safari の接続切れ（UnknownError・InvalidStateError）を名指ししている。AC-T1c-06 は「プローブの後に必ず消す」、テックリードの観点も「どの道でも残らない」なので、障害の道で受け入れ基準を満たしていない。ワークフローの目安では high のまま。実害は小さい（4 バイト、次にプローブが成功すれば消える）。テストの穴も本当: store.js は test/unit から import できず（check_graph の testUnit の行）、platform.spec.mjs の FAULTS は lsBlocked・idbBlocked・idbHang の 3 つだけで、get の失敗も接続の切れも当てない（読み。E2E は回していない）。"
    },
    {
      "id": "BREAK-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "readIdbMark の分は再現できた（idb_verify_1.log）。open が返らない偽の IndexedDB で比べた: probeImageStore はタイムアウト 200ms の設定で 427ms・attempts 2 で ls に決まる。writeIdbMark は 2016ms で「open が 2000ms で返らない」の失敗を返す。readIdbMark だけが 5000ms たっても決まらない。store.js:234-249 の idb.open にタイマーが無く、guidelines §4.6 S3（open は 2 秒で打ち切る）と食い違う。selftest.js では readMarks() が :235 で automatic に入り、:396 で allSettled を待つ。このため selftest:done と最後の refreshExport が動かず、mark.idb も決まらない（読み。E2E は回していない）。deleteDb の半分は確かめられていない: deleteDb は open を呼ばず、どちらの偽物も deleteDatabase が止まる形を試していないので、title の「deleteDb にも open のタイムアウトが無い」は当たらない。4 つのプロジェクトのふつうの環境では、AC-T1c-02 は満たしている。下限が iOS 16.4 なので、open が返らない端末に出会う見込みは小さい。そのため、仕様との食い違いで実害は小さい medium とした。"
    },
    {
      "id": "BREAK-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。C05（spikeDb の name を 'ringline-mark' に）と C03（kvKeys.probe を 'probe' に）は、test/unit＋test/tools で SURVIVED だった（mut_run_1.log、各 20 秒前後）。test/ を grep しても、idbOpen・kvKeys・STORAGE・ringline-spike を確かめるユニットは無い。selftest.spec.mjs:81-100 は、kv の 'ringline.mark' だけを置いている。mark-write を押さず、IDB の印を書かない。そのまま :99 で databases() に 'ringline-mark' が無いことを見るので、スパイクが ringline-mark を作って消しても（C05）同じ結果で通る（読み。E2E は回していない）。AC-T1c-14 の本文にある「S-1・S-2 は印を消さない」の IDB の側は、テストの名前が主張しているのに、確かめになっていない。今のコードは正しい（spikeDb は ringline-spike）。テストの穴として medium のまま。"
    },
    {
      "id": "BREAK-04",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現できた。B01（boot.js:112 を allowOverride: true に）と B02（起動で persist を呼ぶ）は、test/unit＋test/tools でも lint の全段（npm run lint）でも SURVIVED だった（mut_run_1.log）。gate.mjs:53 の E2E_SMOKE_SPECS は smoke.spec.mjs と fixtures.spec.mjs だけで、その 2 つには __GAME_ENV__・FAULTS・COUNT_IMAGES・ringline. が無い（grep で 0 件）。platform.spec.mjs・selftest.spec.mjs の冒頭には「check の E2E の段に入っていない」と書いてある。verify はまだ作っていない（gate.mjs:15）。開発者は仕様どおり E2E を書いているので、specIssue にした。理由: どの spec を check で回すかは gate.mjs（allowedPaths の外）と guidelines §10 が決めている（T1〜T7 のスモークは「起動 → タイトル＋0 件の検査」、上限 7 分を超えたら TL とリードQA が相談）。開発者が AC-T1c-03 (2) などを smoke.spec.mjs に移すことは技術的にはできるが、仕様が求めておらず、check の範囲を変える判断になるので、テックリードに回す。"
    },
    {
      "id": "BREAK-05",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。C01（idbOpenRetries を 1→2）と C02（idbOpenTimeoutMs を 2000→5000）は、test/unit＋test/tools で SURVIVED だった（mut_run_1.log）。E2E は回していない（読み）。platform.spec.mjs:142-159 が見るのは、経過が 3900ms 以上であることと mode が ls であることだけ。C01 は約 6000ms、C02 は約 10000ms になる。どちらも playwright.config.mjs の test の timeout 30_000 の内で、waitForMark（fixtures.mjs:107）は自分のタイムアウトを持たないので、通るはず。attempts は debug.storage.mode() に出ていない。§3.1・QR-011・S3 で決めた値（2 秒・1 回）の上の側を固定するテストが無いので、テストの穴として medium のまま。"
    },
    {
      "id": "BREAK-06",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。R01（ERROR_RING_SIZE を 10 に）、R05（unhandledrejection を購読しない）、V01（VIEWPORT_THROTTLE_MS を 1000 に）を流し、test/unit＋test/tools で SURVIVED だった（mut_run_1.log）。R02〜R04・V02・V03 は回していない。app/errors.js と platform/viewport.js は test/unit から import できず（check_graph の testUnit の行。test/unit で import しているのは app.boot.test.js の boot.js だけ）、test/e2e を resize|setViewportSize|ERROR_RING|rejection|unhandled で grep すると 0 件なので、残るのは読みで確か。guidelines §7.1 は、platform・app の calc でない部分は E2E で確かめるとしている。T1_spec §3.1 で決めた 3 つ（最新 100 件、unhandledrejection、100ms の間引き）は、どこにもテストが無い。テストの穴として medium。"
    },
    {
      "id": "BREAK-07",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現できた。今の globals.d.ts は declare const の 3 行だけで、仕様どおり。写しで手で確かめた: 純粋な層の kv.calc.js の末尾で crypto.getRandomValues を使うと、d.ts が無ければ tsc が TS2304 で止める（n02_ctl_timer.log の ctl）。globals.d.ts に `declare const crypto` を足すと、npm run lint は exit 0 で通る（n04_A.log）。setTimeout を declare して使う形も exit 0（n02_ctl_timer.log の timer）。check_graph の PURE_FORBIDDEN には crypto・setTimeout が無く、「DOM と Node の名前は tsc が止める」という前提に頼っている。docs/qa/tools/dod_t1c1_forms.mjs も、見るのは E（`/// <reference` の行）と G（lib の集合）だけで、declare は見ない（grep で確かめた）。注: mut_result_1.json の N03・N04 の killed は、自分の書き換えの位置が悪かった結果で、無効。measureCapacity の JSDoc と関数の間に差し込んだため、型の注釈が外れた。specIssue にした理由: 仕様（AC-T1c-16 と notes ⑦）がこの中身を「レビューで見る」と決めていて、開発者が仕様どおりに作っても機械の網はできないので、テックリードに回す。"
    },
    {
      "id": "BREAK-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。L01（localStoreOf の try/catch を外す）と L02（mem でも本物の localStorage を使う）は、test/unit で SURVIVED だった。kv.js は test/unit から import できないので、ここは当然の結果。B02（起動で navigator.storage.persist を呼ぶ）は、unit＋tools でも lint の全段でも SURVIVED だった（mut_run_1.log）。E2E は読みで判断した: FAULTS.lsBlocked は setItem を差し替えるだけで、getter が投げる形は無い。test/e2e で persist を grep すると、smoke.spec.mjs の行の名前しか当たらず、呼び出しを数える仕掛けは無い。kv.js:79-87 を読むと、今の振る舞いは正しい。AC-T1c-05 が名指しする形（setItem が投げる）は E2E にある。残りは、その外の障害の形と、作らないもの（persist の自動の呼び出し）の見張りの足し。low のまま。"
    },
    {
      "id": "BREAK-09",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。test/unit で、E03・E04・E05（Twitter）・E06（TikTok）・E07（KAKAOTALK）・E08（MicroMessenger）・E09（; wv)）・E11（maxTouchPoints > 1）・E17（Edge の印を Edg/ だけに）が、どれも SURVIVED だった（mut_run_1.log・mut_run_3.log、各 3.6 秒）。対照の E10（LINE を外す）は killed。表の WeChat・LINE・Instagram の UA は '; wv)' も持つので、E08・E09 は片方ずつなら通る。E03・E04 は、実在の macOS の Chrome 系の UA に Version/ が無いので、ほぼ同値の変異で、守りのための条件。AC-T1c-04 が名指しする UA（LINE・Instagram など）は守られている。low のまま。"
    },
    {
      "id": "BREAK-10",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。test/unit で、K01・K04・K07・K09・K11 が SURVIVED だった。K12（<= を < に）は 40 秒の打ち切りで ETIMEDOUT になった（mut_run_1.log）。止まりの比較を変えると無限ループになり、node:test は既定でテストのタイムアウトを持たないので、テストが落ちずに止まらない。表の NS_ERROR_DOM_QUOTA_REACHED は code 1014 を、SecurityError は code 18 を併せ持つので、name だけの分岐は見えていない。ただ、本物の DOMException は code を持つので、実害はほぼ無い。readBack の試験は null だけ（kv.calc.test.js:167-175）。K09・K11 は、容量 250 の表では結果が同じになる。AC-T1c-05 の 3 種は確かめている。low のまま。"
    },
    {
      "id": "BREAK-11",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "事実は確かめた。build.test.js:460-494 は useTempDirs（test/tools/helpers.js:22-33。os.tmpdir() の下に mkdtemp で作る）を使い、out/test を grep すると 0 件。ワークフローの notes の「(b)(c) は out/test/ の下に実行ごとに一意の名前で作る」とは違う。T1_spec の AC-T1c-16 の本文は、置き場を決めていない。notes の理由（test-results/ を Playwright が消す）は満たしている。os.tmpdir() は T1a からある補助の決まりで、(c) の外側のリポジトリをテスト自身が作るので、むしろ閉じた形になっている。判別力は十分（レビュアーの T01〜T06・I02 は killed。自分では流していない）。「deviations に書いていない」は確かめられない（T1c-1 の開発者の返り値を、ディスクの上で見つけられなかった）。直すなら、偏差として書いてテックリードが受けるのが妥当。low。補足: 再現の場所は C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/BREAK_verify（repo は tar で写して npm ci した。ジャンクションは作っていない。npm run check -- --skip=e2e の基準は合格〔check_base_1.log〕。変異の後、src が元と一致することを diff -r で確かめた）。"
    }
  ]
}
```

## 最後のテキスト

Meanwhile, I'll read the selftest and tests relevant to BREAK-02/03.

# verify:AC（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-af45f494953e3a0cc
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:47:59.130Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "AC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（Chromium・WebKit の両方）。自分のコピー C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\repo で、addInitScript の IDBFactory.prototype.open = () => ({}) を入れて ?selftest=1 を開くと、pixel7-chromium・iphone13-webkit とも done=false、pending=[[\"mark.idb\",\"pending\",\"…\"]]。storage.images の行は ng「ls（約 4010ms・open 2 回） ProbeFailure: open が 2000ms で返らない」で決まる。「印を書く」を押して 7 秒待っても、kv の印は「あり: …」になるが idb は「…」のまま、注記は空、selftest:done は 0 件（ログ: C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\verify_chromium_1.log・verify_webkit_1.log の V1a・V1b）。原因はコードで確かめた: store.js:228-249 の readIdbMark は idb.open にタイムアウトが無い。selftest.js:235 で automatic に入るので Promise.allSettled が終わらない。印を書くの処理（:244-246）は、writeIdbMark が 2 秒で打ち切った後に readMarks() を待ったまま止まる。guidelines §4.6 S3（IndexedDB の open は 2 秒で打ち切って 1 回だけ再試行）に反する。自己診断が確かめたい QR-011 の形（最初の open が返らない）で、行が「…」のまま残る。通常の条件の AC-T1c-02 は合格している（check_1.log）ので high ではない。重大度は medium のまま。"
    },
    {
      "id": "AC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（Chromium・WebKit の両方、2 つの形で）。IDBObjectStore.prototype.get が同期で投げる形（V2）と、get の要求が非同期に onerror になる形（V2b。本物の get の後に error を合成）を試した。pixel7-chromium・iphone13-webkit とも、images:probed の後に DB ringline の images の getAllKeys が [\"__probe__\"] で、mode は {kv:ls, images:ls} だった（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\verify_chromium_1.log・verify_webkit_1.log の V2・V2b）。原因は store.js:141-154 の roundTrip。delete は get と比較の後にあり、finally に入っていない。AC-T1c-06 の太字「プローブの後に必ず消す」に、障害の道で反する。実害は小さい（4 バイトの記録 1 件で、次にプローブが成功すれば消える）。ただ、受け入れ基準の明記の条項に反するので、テックリードの目安（基準の一部だけ・仕様との食い違い＝medium）に当たる。直しは try/finally で小さい。"
    },
    {
      "id": "AC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。自分のコピーの src/audio/probe.js で、const resumed = audio.resume(); の直後に throw new Error('壊し: 鳴らさない') を足してビルドした。selftest.spec.mjs -g 音 を pixel7-chromium で回すと 1 passed（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\mut_audio_chromium_1.log）。resume は呼ばれた後なので、state は running になり statechange も記録される。OscillatorNode は作られない。例外は playTone の catch（probe.js:91-93）で ToneResult になり、注記に出るだけで、E2E（selftest.spec.mjs:57-79）は注記も結果も見ない。AC の E2E の項目は字面では満たしているが、「① を押して例外 0」の網は playTone の中の誤りに効いていない。テックリードの目安の「テストの穴（壊しても落ちない）」に当たるので medium のまま。開発者が直せる（注記が「音:」「誤り:」で始まらないことを見る、playTone の ok を行や書き出しに出して見る、など）。壊しは元に戻し、cmp で元と一致することを確かめた。"
    },
    {
      "id": "AC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（Chromium）。AudioContext を包んで実体を取り、「鳴らす」の後に suspend() を呼んで 1.5 秒待った。結果は real=suspended、画面の行は before・after とも [\"running\",\"6.916s running\"] のまま。「書き出しを作り直す」を押した後も行は変わらない。書き出しの JSON の export.audio は state=suspended・stateLog=[running, suspended] で新しいが、export.items['audio.log'] は古い「6.916s running」のまま（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\verify_chromium_1.log の V4）。原因はコードで確かめた: showAudio を呼ぶのは、最初・ボタンの後・その 400ms 後だけ（selftest.js:297-313）。probe.js:57-60 の statechange は log に積むだけで、知らせる口が無い。AC-T1c-15 ③ の「記録して表示し」のうち表示が古くなる。T1_spec §4 の DR-0 の手順（着信の後に statechange の記録を見る）が、まさにこの場面。記録と書き出しの audio は正しいので high ではない。WebKit では包みで実体が取れず（webkitAudioContext の道と思われる）、見たのは Chromium だけ。"
    },
    {
      "id": "AC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "事実は再現した。hashFights({}) の形は、pixel7-chromium・iphone13-webkit とも rng 1・digest 4・hash32 3・checksum32 2・names（fixed 2・sweep 1024）（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\verify_chromium_1.log・verify_webkit_1.log の V5）。golden_rng.json の件数と比べた。全部を toEqual で比べているのは rng.first5（種 4 つ）と digest（4 つ。それぞれ 2 万点で、detExp・detLog・logistic を広く見る）。hash32 は 27 のうち 3、checksum32 は 9 のうち 2 だけ。detExp 17・detLog 23（5e-324・1.797e308 などの境界の点）・logistic 9 の点の表、rng.int・weighted、deriveSeed・dailySeed・fnv1a32・fmix32・hashBytes・seedToCode は、ブラウザで計算していない。ただし、範囲は仕様が決めていない。AC-T1c-07 は「T1b のゴールデン値の計算を返す」「Chromium と WebKit の中の値が golden_rng.json と一致する」で、項目を挙げていない。T1_spec の QR-025 の行（206 行）も「ゴールデン値を…T1c の自己診断と E2E（WebKit）で同じ値を出す」としか言わない。どこまで比べるかはテックリードが決めるので specIssue=true にした。開発者が直せる小さい部分も 1 つある（specIssue にすると消えるので、ここに書く）: platform.spec.mjs:173-182 の hash32・checksum32 のループに件数の下限が無く、返りが空でも合格する。件数を確かめる 1 行を足せばよい。"
    },
    {
      "id": "AC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した。自分のコピーで、store.js のプローブの成功の return を kind 'mem' に変えてビルドした。gate の E2E と同じ組（smoke.spec＋fixtures.spec）を pixel7-chromium で回すと 19 passed・exit 0（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\mut_store_gate_1.log）。platform.spec.mjs は「ふつうに起動すると…（Chromium の http は idb）」が Expected \"idb\" Received \"mem\" で落ちた（同じフォルダの mut_store_platform_1.log）。壊しは戻し、cmp で元と一致することを確かめて再ビルドした。tools/gate.mjs:53 の E2E_SMOKE_SPECS は smoke と fixtures だけ。smoke.spec は AC-T1c-01・02 と自己診断の代表の点を見るが、AC-T1c-03・05・06・07・08・14・15 と 19 の 1,024 通りは、check のどの段にも無い。原因は仕様と工程にあり、開発者は直せない: guidelines §10 は check の E2E スモークを「起動 → タイトル」（T1〜T7）と決め、全シナリオを verify に置く。その verify はまだ作っていない（gate.mjs の頭の注記）。gate.mjs は T1c-1 の作るファイルにも入っていない。どの段で回すかはテックリードが決めるので specIssue=true。基準の線として、変えていないコピーの npm run check は緑だった（lint・ユニット＋カバレッジ・E2E スモーク 4 プロジェクトで 76 passed、合計 140.3 秒。同じフォルダの check_1.log）。"
    },
    {
      "id": "AC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（Playwright の WebKit〔Windows〕だけ）。iphone13-webkit で ?selftest=1 を開いて読んだだけで、indexedDB.databases() が [\"ringline-mark@0\",\"ringline@1\"] になった。書いた後は ringline-mark@1。「印を消す」の後は、消した後の読み直し（selftest.js:252）が開き直すので、また ringline-mark@0 が出る。タイトルへ移った後も残る（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\verify_webkit_1.log の V7）。pixel7-chromium では、読んだ後も消した後も [\"ringline@1\"] だけだった（verify_chromium_1.log の V7）。表示は、なし → あり → なしで正しい。版 0 の空の DB は印の記録ではないので、AC-T1c-14 の「読むだけで書かない」の実害はほとんど無い。ただ、コードの注記（読むだけで DB を作らない）と E2E の確かめは、Chromium でしか成り立っていない。iOS の Safari で同じになるかは DR-0 まで分からない。重大度は low のまま。"
    },
    {
      "id": "AC-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "コードで確かめた。test/tools/build.test.js:461 の describe（AC-T1c-16 (b)(c)）は useTempDirs('ringline-buildtime-test-') を使う。test/tools/helpers.js:29 は mkdtempSync(path.join(os.tmpdir(), prefix)) なので、作る場所は OS の一時フォルダで、DoR の補足（impl_T1c-1.json: (b)(c) は out/test/ の下に実行ごとに一意の名前で作る）と違う。AC-T1c-16 の本文には置き場所の指定が無い。T1a からの道具のテストは同じ helper（os.tmpdir）を使っている。テストは自分で外側のリポジトリを git init で作るので、密閉の点の実害は無い。変えていないコピーの npm run check で、build.test.js を含む道具のテストは緑（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1c-1\\AC_verify\\check_1.log）。DoR の補足との食い違いは本当で、直すか deviations に書いて了承を取るかは開発者ができる。ただし、開発者の返り値は見られなかったので、「申告なし」はレビュアーの言い分のままで、確かめていない。"
    }
  ]
}
```

## 最後のテキスト

Now I'll write my own verification spec in the AC_verify copy.

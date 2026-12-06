# verify:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-a456cb274ab5aa0f2
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:48:56.611Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SEC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。写しは C:/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/SEC_verify/repo。本物の test/e2e/fixtures.mjs をそのまま使う壊し試験 zz_secverify.spec.mjs（写しの中だけ）を、E2E_PORT=5235 で pixel7-chromium・iphone13-webkit・file-chromium の 3 つで回した（ログは SEC_verify/e2e_secverify_1.log）。対照の「最後の文書で try で包んで new RTCPeerConnection()」は、3 つとも期待どおり網に落とされた。一方、(b)「捕まえた後に page.reload()」と (a)「about:blank の iframe の中で捕まえる」は、3 つとも test.fail() が「Expected to fail, but passed」になった。iframe の中では罠が投げ、記録は子の __e2eRtcCalls だけに入る。AC-T1c-17 と N3 ⑥ が決めているのは「addInitScript で差し替え、記録が 1 件でもあれば落とす」だけで、記録をどこに持つかは決めていない。そのため exposeBinding などで Node の側に直に送る形に開発者が直せる（specIssue=false）。罠が投げるので、テストの中で実際につながることは無い。それでも N3 の網は、lint が見ない意図的な形（§4.9 の類 A・D）を受け止める最後の守りで、本番には罠が無い。そこで重大度は medium のままにした。網④（CSP）と網⑤（resource）の、読み直しの前の分は、私は実行で確かめていない。"
    },
    {
      "id": "SEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。捨て用のリポジトリ SEC_verify/victim1 に GIT_DIR を向け、--test-name-pattern=\"buildTime の git の道\" で回した。(c) が ['git','2026-01-02T03:04:05.000Z'] で落ち、victim1 に「7220996 buildTime の試験」（app/** の全部）のコミットができた（gitdir_leak_1.log）。ただし、引き金は指摘より狭い。この環境の git 2.56（Windows）で確かめた: pre-commit のフックは GIT_DIR を出さず、出すのは GIT_INDEX_FILE だけ（普通のコミットでは相対の .git/index、パスを指定したコミットでは絶対の .git/next-index-*.lock）。git rebase --exec も GIT_DIR を出さなかった。パスを指定したコミットの pre-commit の中でこのテストを回すと、テストは落ちた。外のコミットも「invalid object … for 'app/src/app/boot.js' / Error building trees」で止まり、外の HEAD と index は無事だった（SEC_verify/hookprobe2）。このリポジトリにはフックも無い。黙って外のリポジトリにコミットされるのは、GIT_DIR を絶対のパスで明示して書き出した環境のときだけなので、low にした。T1a-2 の test/tools/gate.test.js:247-316 にはすでに isolatedGitEnv と git rev-parse --local-env-vars の守りがあり（「一時フォルダのつもりの commit が外に効かないように」）、それを使えば開発者が直せる（specIssue=false）。build.mjs の runGitDefault が env を継ぐのは T1c-1 の前からで（HEAD でも同じ）、T1c-1 で変えたのは -- . を足しただけ。"
    },
    {
      "id": "SEC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。zz_secverify.spec.mjs で JSON.stringify を投げる関数に差し替え、「印を書く」を押した。3 つのプロジェクトとも、注記は「誤り: TypeError: 壊した stringify」、__game.errors() は [] で、共通フィクスチャの網は落とさなかった（test.fail() が通った）。grep の結果、'caught' は errors.js:14 の型の注釈にしか無く、push する所は 0 件。guidelines §5.6 は「イベント処理の包み」を境界に挙げ、そこで errors.js に記録して console.error に出すよう求めている。selftest.js:123 のコメントとも食い違うので、開発者が直すべき誤り。重大度は low に下げた。理由: 対象が自己診断のボタンだけで、誤りは画面の注記に出る（DR-0 のスクリーンショットに写る）。今の E2E も、印は Chromium で値を見ている。音は probe.js の playTone が中で Result に変えるので、ボタンの catch にはほとんど届かない。そのため、今のテストで実際に見えなくなる所は狭い。"
    },
    {
      "id": "SEC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた（SEC_verify/tools/v_sec04.mjs、v_sec04_1.log）。Chromium の file:// では、errors() の message に file:///C:/Users/<ユーザー名>/…/dist/index.html?selftest=1&who=secret-query:22:31754 が入る（問い合わせも入る）。WebKit では 'Script error.'。errors() は書き出しには入らない（hasErrorsInExport=false）。S-4 で選んだファイルの名前（taro-yamada-private.json）は items['spike.s4'] として書き出しに入った（e2e_secverify_1.log）。file:// で別の HTML が localStorage に書いたキーの名前 'otherapp.private-key-name' は、Chromium・WebKit とも書き出しの lifecycle.log[].key に入った。§3.4 のライフサイクルの項目は visibilitychange・pagehide・pageshow・freeze・resume だけで、storage は求めていない。S-4 もファイルの名前の表示を求めていない。そのため開発者が直せる。外へは送らず、書き出しは利用者が自分で送るものなので low。"
    },
    {
      "id": "SEC-05",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた（zz_secverify.spec.mjs の SEC-05）。iphone13-webkit では、タイトルを開いた後は ['ringline@1']。?selftest=1 を開いて読むだけの後は ['ringline-mark@0','ringline@1'] になり、開き直しても残る。表示は「なし」のまま。pixel7-chromium と file-chromium では残らない。IndexedDB の仕様では、新しく作った DB の版の上げを中止すると版 0 のまま残る（消す手順は無い）ので、iOS でも同じになる見込みだが、実機では確かめていない（Playwright の WebKit on Windows での観察）。後で書くときは版 0 から 1 に上がるので、表示も DR-0 の判断も崩れない。害は空の DB の痕だけなので low。AC-T1c-14 の「読むだけで書かない」の趣旨には反し、databases() で有無を見る、中止の後に deleteDatabase を呼ぶ、などで開発者が直せる。E2E を WebKit に広げるのは提案（仕様の E2E は Chromium）。"
    },
    {
      "id": "SEC-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "本当。写しで node tools/check.mjs を回すと LINT-11 は合格で、boot.js:108 の (win).console ?? null と log.js:63 の sink.error(...) を、CONSOLE_RE（check.mjs:475）は拾わない。これは受け手を値として持ち回す §4.9 の類 A の形。ただし、原因は仕様が互いに食い違っていること。guidelines §5.6 と 03 §1194 は、プログラムの誤りを console.error に出すよう求めている。一方、§5.7・LINT-11（T1_spec §1.4）・03 の規約 17 は、src での console.* を例外なく禁じ、app/log.js にも例外を置いていない。開発者がどう作っても、両方を類 A の形なしに満たす方法は無い。開発者は deviations で申告している。LINT-11 の例外に log.js を足すか、§5.7 に「出力先は boot が値で渡す」を正式な道として書くかを、テックリードが決める。"
    },
    {
      "id": "SEC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "本当。test/tools/helpers.js:22-32 は mkdtempSync(path.join(os.tmpdir(), prefix)) で、build.test.js:460-475 の (b)・(c) はこれを使っている。out/test/ に作る決まりは AC-T1c-16 には無い（out/test/ は AC-T1c-13 ⑥ の devcert の分だけ）。決まりの出どころは、ワークフローの補足 tools/workflows/args/impl_T1c-1.json の notes。それでも開発者が受けた指示で、従えば指摘は無くなるので specIssue=false。(c) の .git の無いコピーは一時のリポジトリの中（repo/loose）に置かれ、AC の性質は確かめられている。そのため、害の無い指示との違いとして low にした。開発者の返り値は私には見えないので、「申告に無い」は確かめていない。out/test/ に移すと g_boxing の作業ツリーの中にリポジトリを入れ子にすることになるので、移すなら SEC-02 の GIT_* の変数を消す直しと一緒に行う。補足: 私はジャンクションを作っていない。作ったものは、どれも SEC_verify の下にある（repo（写し・npm ci・壊し試験 test/e2e/zz_secverify.spec.mjs・test-results）、victim1、hookprobe1、hookprobe2（フックつきの捨て用のリポジトリ）、other1、tools/v_sec04.mjs、各ログ）。"
    }
  ]
}
```

## 最後のテキスト

Now I'll write the breaking-test spec for SEC-01 and SEC-03 inside my copy.

# verify:DET（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-a4530a95a0f3c57b5
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:52:56.163Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "DET-01",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。DET_verify/repo（作業ツリーの写しをスクラッチでコミット、5098ded・%ct 1796600000）を clone した v1_full に空のコミット（1796700000）を足し、そこから `git clone --depth 1 file://…` で v1_shallow を作った。HEAD はどちらも ea8f225。`git log -1 --format=%ct -- .` は full が 1796600000、shallow が 1796700000（`git show -s --format=%ct HEAD` はどちらも 1796700000）。ビルドすると dist の SHA-256 は full が e0325e57…、shallow が fb0f29ae… で、レビュアーの値とバイト単位で一致した（buildTime は 2026-12-06T23:33:20Z と 2026-12-08T03:20:00Z、どちらも source は git。DET_verify/v1_full_b・v1_shallow_b）。`merge --no-ff` の形（DET_verify/g_merge と g_merge_sh）でも、full が 1700001000、shallow が 1700005000 になった。この形は、main が動いていないときの PR のふつうのマージコミットと同じ。原因は、AC-T1c-16 ② と 03 §10.2（1964 行）が `git log -1 --format=%ct -- .` をそのまま決めていること。開発者は仕様どおりに書いているので specIssue。重大度は low に下げる。今のビルドの道は、03 §10.2 の配置の手順にも AC-T1a-02 の autocrlf の clone にも、shallow clone が無い。本物のリポジトリはマージ 0・shallow でなく、`log -1 -- .` と HEAD の時刻が一致している（1796549691）。CI や shallow でビルドする道を入れるなら medium に上がる。"
    },
    {
      "id": "DET-02",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。DET_verify/v2_core（写し）で src/core/buildstamp.js に `typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__.length : 0` を書き、src/app/debug.js の R に足した。`npm run check -- --skip=e2e` は終了コード 0 で、lint（tsc×3 を含む）もユニット＋カバレッジも合格した（DET_verify/v2_check.log。カバレッジの表は buildstamp.js 66.7/100/0.0 で通る）。dist には `function vt(){return 24}` が入り、Node の buildSalt() は 0 だった。既にある src/core/math.js に同じ式を足すと、tsc の core と web は 0、node は 1（TS2304）。止まるのは test が静的に import するファイルだけ（DET_verify/v2_tsc_*.log）。今のコードは規則を守っている（define を読むのは build_info.js だけ）。欠けているのは、これからの違反を止める網。globals.d.ts を tsconfig.core に入れること（型の網で塞がらない原因）は AC-T1c-16 が決めていて、機械で確かめる要求は仕様にも LINT の一覧にも無い。そのため specIssue。今の欠陥ではなく回帰の網の欠けなので、重大度は low。"
    },
    {
      "id": "DET-03",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。使い捨てのリポジトリ DET_verify/v3_gitdir を絶対パスの GIT_DIR に指定し、DET_verify/repo で build.test.js の該当の describe を流した。(b) は合格、(c) は actual ['git','2026-01-02T03:04:05.000Z'] で落ちた。v3_gitdir の履歴には『3589bb6 1767323045 buildTime の試験』が足され、app/ の 40 ファイルが入っていた（DET_verify/v3_test.log）。製品の道の resolveBuildTime も、.git の無い v3_loose で GIT_DIR が無いと none、絶対パスの GIT_DIR を付けると git になった。相対の GIT_DIR=.git では none のままで害は無い。別に確かめた事実が 3 つある。①使い捨てのリポジトリの pre-commit フックで調べると、この git（2.56）は GIT_DIR を渡さず、GIT_INDEX_FILE を渡す。ふつうの commit では相対の .git/index、`commit -a` では絶対パスの .git/index.lock（DET_verify/v3_hook_env.txt）②別の使い捨てのリポジトリ v3_idx の index を絶対パスの GIT_INDEX_FILE に指定してテストを流すと、(b)(c) の両方が落ちた（git commit: invalid object）。v3_idx の index は 1 件から 41 件に増え、app/* の項目が入った（DET_verify/v3_idx_test.log）③『フックの中の `commit -a` から check を回したときに、同じリポジトリの index.lock が壊れる』という組み合わせは試していない。本物の .git/hooks にサンプル以外のファイルは無い。原因はテストの before() の `{ ...process.env }`（T1c-1 の新しいコード）で、GIT_ で始まる変数を除けば開発者が直せる。そのため specIssue ではない。製品の道で GIT_DIR に従うのは、git の慣習として許せる面もある。主な直しはテストの env。きっかけは珍しいが、別のリポジトリの履歴や index を書き換えるので、medium のままとする。"
    },
    {
      "id": "DET-04",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "事実は確かめた。tools/gate.mjs の 53 行の E2E_SMOKE_SPECS は smoke.spec.mjs と fixtures.spec.mjs だけで、verify は作っていない（15 行）。そのため platform.spec.mjs と selftest.spec.mjs は、どのゲートでも回らない。ただし、`npm run e2e`（package.json）なら全部の spec が回る。仕様の側は 3 つ。guidelines §10 は、T1〜T7 の間の check のスモークを『起動 → タイトルと 0 件の検査』とし、全シナリオを verify に置いている。T1_spec §3.6 は E2E の観点を挙げるが、スモークに入れるとは書いていない。スモークに足すと書いてあるのは AC-T1c-01 だけで、開発者はそれを入れている。よって、開発者が仕様どおりに作っても埋まらない計画の穴で、specIssue とする。重大度は low に下げる。smoke.spec の 124 行の自己診断のテストは、4 プロジェクト（iphone13-webkit を含む）で回る。そこで det.rng・digest の 4 つ・hash32・checksum32・名前の ① と U+FC00・FEFF・FFFF を、同じ computeDeterminism（debug.js の 136 行。selftest.js の 273 行が使う）で毎回見ている。回帰の網が無いのは、1,024 通りの全部、debug.hashFights の包みと JSON の突き合わせ、オフライン、プローブの後片付け・障害の注入だけ。『開発者が申告済み』の部分は、開発者の返り値をスクラッチで見つけられず、確かめていない。"
    },
    {
      "id": "DET-05",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "コードで確かめた。test/tools/build.test.js の 460 行は useTempDirs('ringline-buildtime-test-') を使い、T1a の test/tools/helpers.js は mkdtempSync(path.join(os.tmpdir(), prefix)) を使う。out/test/ の指示は、ワークフローのタスクの文と、T1_spec AC-T1c-13 ⑥（devcert のテスト。T1c-2）にあり、AC-T1c-16 には無い。食い違いはワークフローの指示に対してだけで、開発者が直すか申告すれば済む（specIssue ではない）。『(b) は同じプロセスで 2 回、(c) は 1 回』は、AC-T1c-16 の文（(b) 2 回ビルドして一致、(c) で none）を満たしていて、欠陥ではない。out/test/ を使う理由は『Playwright が test-results を消す』ことだが、os.tmpdir は消されない。after() で片付くので実害も無い。『申告していない』の部分は、開発者の返り値をスクラッチで見つけられず、確かめていない。重大度は low のまま。"
    },
    {
      "id": "DET-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。DET_verify/v1_full に docs/dev_log.md だけを変えたコミット（b13f942、1796800000）を足すと、dist の SHA-256 は e0325e57… から b9e8bdea… に、buildTime は 2026-12-09T07:06:40Z に変わった（DET_verify/v6_docs_b）。そのうえで未コミットの変更を足してビルドしても、buildTime は HEAD の時刻のままだった（DET_verify/v6_dirty_b。足した変更はビルドで消えるコメントだったので、SHA は同じで、根拠にしたのは buildTime だけ）。同じコミットなら同じ dist という決定性は保たれている。これは、AC-T1c-16・03 §10.2 が『根の下を変えた最後のコミットの時刻』と決め、今の時刻を使わないとした結果。開発者には直せないので specIssue。この project では未コミットの作業ツリーからビルドすることが多い（今の dist も c9c2124 の時刻）。そのため、DR-0 のスクリーンショットとビルドを突き合わせにくいのは本当。ただし、トレーサビリティの改善の提案であり、欠陥としては low。"
    }
  ]
}
```

## 最後のテキスト

Reproduced at the git level. Now build both clones to confirm dist SHA-256 differs.

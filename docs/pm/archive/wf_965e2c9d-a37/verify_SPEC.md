# verify:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a763af4f23952f271
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T17:36:04.442Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "SPEC-01",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（SPEC_verify/repo、HEAD 351fb33 の作業ツリーのコピー）。keep.txt と sub/inner.js を置いた zz_victim_a に `node tools/build.mjs --out zz_victim_a` → exit 0 で、残ったのは index.html と build-report.json だけ。src を写した zz_srccopy_a でも同じくソースが消えた。直下に package.json があるフォルダ（zz_withpkg）だけは BuildError で拒まれ、中身は残った。CLI の --out のほかに、API の build({outDir}) も prepareOutDir（tools/build.mjs:383-391・453）を通るので、同じ守りの穴がある。重大度は high から medium に下げる。理由: --out を渡すスクリプト・gate・設定は無い（使っているのは build.test.js:427 の一時フォルダへの `--check-dist --no-build --out` だけで、この形はビルドしないので消さない）。既定の出力先は dist で、消えるのは利用者が既存のフォルダ名を打ち間違えたときに限る。ただし S-009 で新しいファイルが未コミットのまま残るので、消えると戻せない。指摘の直し方のうち「CLI の --out をやめる」は build.test.js:427 の試験を書き換える必要がある。消すのをビルドが作る名前（index.html・build-report.json）に限る直しなら、その試験を残せる。「deviations に無い」は、開発者の返り値の記録が見つからず未確認。"
    },
    {
      "id": "SPEC-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。①scratch の outer_a（コミット 1 つと、ステージ済みの staged.txt）に GIT_DIR を向けて、コピーで `node --test test/tools/gate.test.js` を回した。outer_a の log にテストの「init」コミットが 2 つ載り、status は ` D src/app/boot.js`・`MD src/core/rng.js`・`?? mine.txt`・`?? staged.txt` になった（ステージが失われた）。②GIT_INDEX_FILE（git commit が pre-commit フックに渡す変数）だけを outer_b の index に向けて回すと、23 件が全部 pass で exit 0 だった。その一方で outer_b の index はテストの src/app/boot.js・src/core/rng.js に置き換わり、outer_b の `git status` は「fatal: unable to read 7898…」で読めなくなった。この最後の exit 128 は壊れた index のせいで、再現が失敗したのではない。テストが緑のまま外のリポジトリを壊すことを示している。原因は gate.test.js:175-184 の gitEnv が process.env を広げるだけで、GIT_DIR・GIT_INDEX_FILE などを外さないこと。開発者の担当のテストのファイルで直せる。C:\\dev\\g_boxing には今フックが無い（.git/hooks は sample だけで、core.hooksPath も未設定）。なので今は潜在の欠陥で、05 §4.6 の「コミット前ゲート」としてフックから check を回す形にしたときに表に出る。medium は妥当。"
    },
    {
      "id": "SPEC-03",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。`iconSvg()` の出力は `<rect width=100 height=100 fill=#151A23>`（--bg-1 で、角丸なし）と、#3A4456 の基準線 1 本、6 点の折れ線（最高点 y=22 で上端に触れない、太さ 7.5/100）、金の点 r=7.5 だった。04 §2.6 の「ホーム画面アイコン」（作業ツリーでは 231 行、0b2fb2c では 221 行）は、--bg-0 の角丸、白いロープ 3 本、3 回ジグザグして上端に触れる朱の線、太さ 14、を指定している。背景色・角丸・ロープ・上端・金の点が違う（線の色 #FF6B3D＝--self と太さはほぼ合う）。T1_spec の正の文書に 04 は入っていないが、icon.mjs の先頭のコメントは自分で「色は 04 §2 の値」と書いている。CLAUDE.md の作業前に関連文書を読む決まりもあり、開発者は 04 §2.6 に合わせれば直せるので specIssue ではない。重大度は low に下げる。AC-T1a-03・LINT-03 は、アイコン（SVG・PNG 180/192/512）があることしか求めていない。見た目だけの違いで機能や検査への影響が無く、直すのも軽い。T1_spec の正の文書に 04 §2.6 を足すのは、任意の明確化。「deviations に無い」は未確認。"
    },
    {
      "id": "SPEC-04",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。コピーで isAllowedUrl を呼んだ。baseURL が http://127.0.0.1:4173 のときは /main.js・/__reload・/favicon.ico が true、別ポートの :4174 は false。file のときは dist/main.js が false だった。fixtures.mjs:58-71 の同じ `allowed` を、route・request・resource の 3 つの網が共有しているので、http では同じオリジンの要求をどの網も数えない。03 §11.4 ①・guidelines §4.1 N3 ①・06 §9 の「配信元の文書」より広い。http と file で網の強さが違うのも本当。ただしファイル先頭のコメントに「http は同じオリジン」と書いて明示している。外部への要求（REQ-009 の主目的）は止まる。本番の CSP（script-src はハッシュだけ）と LINT-01・dist の 1 ファイルの検査が別の層にある。なので重大度は low に下げる。同じオリジンの 404 が console の error の網に掛かるかは、確かめていない（未確認）。開発者が文書だけを許す形に直せるので specIssue ではない。「deviations ④ に無い」は未確認。"
    },
    {
      "id": "SPEC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。`GIT_DIR=<無いパス> node tools/build.mjs --out …` は「ビルドの誤り: buildTime を決められない…」で exit 1。SOURCE_DATE_EPOCH=0 を付けると exit 0 だった。SHA-256 は 52720d76… で、git の時刻（2026-12-04T17:24:42Z）でビルドしたときと同じ。今の dist は buildTime に左右されない。同じ環境で `npm run check -- --skip=e2e` を回すと、①lint はこの buildTime の誤りで不合格になった。②の段の表には「full に倒した: git が使えないか、リポジトリの中でない（…）」と理由が出て、AC-T1a-07 の倒し方そのものは満たしている。なお、この回の②の 3 件の失敗は「git add -A: fatal: this operation must be run in a work tree」で、SPEC-02（GIT_DIR を受け継ぐこと）が原因。buildTime とは関係ない。03 §10.2・AC-T1a-02 は、git も SOURCE_DATE_EPOCH も無いときを決めていない。AC-T1a-07 は git の無い環境で check が回る前提を置いている。なので仕様の穴で、テックリードに回す（止める実装は決定性を守る一つの妥当な選択）。重大度は low に下げる。新しい clone もふだんの実行もコミットのあるリポジトリで行い、git が無いのは zip で展開したコピーなどに限られる。誤りの文面は直し方（SOURCE_DATE_EPOCH）まで示している。"
    },
    {
      "id": "SPEC-06",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。コピーで build.test.js を回すと、カバレッジなしは duration_ms 6,105（41 件が pass）、--experimental-test-coverage 付きは 31,170 だった。原因も確かめた。makeIcons() は 1 回で約 0.72 秒、NODE_V8_COVERAGE を付けると約 2.38 秒かかる。build( の呼び出しはテストのファイルの中に 9 か所あり、ビルドのたびにアイコンを作り直している。guidelines §7.3 は quick（npm run check）を「1 本のテストファイルは 10 秒以内」としていて、字面どおりなら超えている。ただしこの文は性質ベースのテストの節にあり、道具のテストに当てはまるかは明確でない（テックリードの明確化が要る）。全体の予算（npm test 60 秒・check 7 分）には収まり、check の②は 28〜61 秒だった。makeIcons の結果を覚えておけば開発者の手で縮められるので specIssue ではない。low は妥当。"
    },
    {
      "id": "SPEC-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。文字数で数えると、120 字を超える行は 13 ファイル・76 行で、最大は 159 字（tools/build.mjs:888）だった。内訳もレビュアーの値と一致した。export の JSDoc: BUILD_REPORT・DIST_ALLOWED_FILES（build.mjs:37-38）、FIGHT_FILES（gate.mjs:29）、E2E_SMOKE_SPECS（gate.mjs:42）、DEFAULT_HOST（serve.mjs:24）は、直前の定数と 1 つの JSDoc を共有していて、自分の JSDoc が無い。真偽値の名前: dev・noBuild・svgOk（build.mjs:682）・stream・shell（gate.mjs:218-221）が is などで始まっていない。ただし shell は spawn のオプションの名前に合わせたもので、dev は 03 §10.2 の見本のコードも同じ名前。DURATION_BUDGETS.unitMs（budget.mjs:76）は、ほかのどこからも参照されていない。どれも規約（03 §13 規約 1・13、guidelines §5.3・§5.4）の軽い外れで、開発者が直せる。low は妥当。"
    },
    {
      "id": "SPEC-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "行数を確かめた: build.mjs 938・gate.mjs 453・coverage.mjs 395・build.test.js 433。guidelines §5.1 は「400 行を超えたら分割を検討（lint は 600 行で警告）」で、build.mjs は警告の線を大きく超える。ただしどれも必須ではなく、600 行は警告であって不合格ではない。gate.mjs の 453 行は「検討」の範囲。仕様の範囲の話は、分けた先を tools/build/** にした場合に限る。tools/*.mjs（例 tools/checkDist.mjs）に分ければ §1.4 の lint の対象と tsconfig.node の対象に入るので、開発者の手で仕様を変えずに直せる。§1.1 の作るものの一覧に無いファイルが 1 つ増えるが、これは deviations に書けば足りる。なので specIssue ではない。「gate.mjs は申告なし」「build.mjs は申告済み」は、開発者の返り値の記録が見つからず未確認。保守性の軽い指摘として low は妥当。"
    },
    {
      "id": "SPEC-09",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "事実は確かめた: playwright.config.mjs:36 に `export default defineConfig(...)` がある。Playwright の configLoader は default があればそれを使い、無ければモジュールの名前空間をそのまま設定として読むので、実質 default export が要る。03 §13 規約 2 には例外が書かれていない。ただし「T1a-2 の LINT-11 で落ちる見込み」は、仕様の字面からは支えられない。T1_spec §1.4 の lint の対象の範囲は src/**・test/**・tools/*.mjs・tools/sim/** で、根の playwright.config.mjs は入っていない。テックリードに回すのは、規約 2 にこの例外を書くこと。あわせて、実装の tsconfig.node が include に playwright.config.mjs を足している（03 §10.1 の tools/**・test/** より広い）ので、T1a-2 が lint の対象を tsconfig と同じにする場合の扱いも決めておく。開発者が自分のファイルで直す方法は無い（default export をやめると Playwright が設定を読めない）ので specIssue=true。"
    },
    {
      "id": "SPEC-10",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。①src/app/boot.js:16・57 は code の無い素の `new Error(...)` を投げる（guidelines §5.6・03 §13 規約 16 の「code を持つ Error の派生クラス」に合わない）。②`node tools/serve.mjs --port 5255 --host 127.0.0.1 --root no_such_dir_v1` は通常どおり起動の案内を出し、GET / と /index.html はどちらも理由の表示なしで 404 だった。案内に配信するフォルダのパスは出るが、無いことは知らせない。③gate.mjs:136・serve.mjs:184 の UsageError は code を持たない（build.mjs の BuildError・UsageError は code:'build' を持つ）。なお listServableFiles の `catch { return []; }` は字面どおりの空の catch ではない。それでも誤りを黙って捨てているので、「// 意図的に無視: <理由>」の決まりの趣旨には外れる。どれも開発者が軽く直せる。low は妥当。"
    },
    {
      "id": "SPEC-11",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "確かめた: C:\\dev\\g_boxing の git status に `?? probe_tmp_ws.mjs` が出る。.gitignore にも当たらない（check-ignore は exit 1）。中身は 20 行で、1 行目に // @ts-check が無く、3 行目で 'C:/dev/g_boxing/dist/index.html' を決め打ちし、7 行目で route.abort('blockedbyclient') を使っている。T1_spec §1.1 の作るものに無く、tsconfig.node の include の外でもある。add するパスを明示しないと、サブPM のコミットに混入しうる。害は小さく、片づけるか、コミットから外せば済む。low は妥当。「開発者が申告済み」は、返り値の記録が見つからず未確認。"
    }
  ]
}
```

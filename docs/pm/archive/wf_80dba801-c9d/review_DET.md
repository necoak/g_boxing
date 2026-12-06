# review:DET（ワークフローのエージェントの最終回答）

- 記録: wf_80dba801-c9d / agent-a98032aada2f97000
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-06T10:40:35.652Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "DET-01",
      "severity": "medium",
      "title": "同じ HEAD でも、full clone と shallow clone（--depth 1）で dist の SHA-256 が変わる。HEAD が空のコミットか、親と同じツリーのマージ（--no-ff）のとき。buildTime の `git log -1 --format=%ct -- .` の履歴の簡略化が原因",
      "where": "tools/build.mjs resolveBuildTime（`runGit(['log','-1','--format=%ct','--','.'], root)`）／AC-T1c-16 ②（仕様が決めたコマンド。T1a の時点では `git log -1 --format=%ct`〔HEAD の時刻〕で、T1c-1 で `-- .` を足した。git show HEAD:tools/build.mjs の 159 行と git diff で確認）",
      "evidence": "(1) 端から端まで試した: repo_commit（T1c-1 の写しをスクラッチでコミット、b8f36c1）から clone_full2 を作り、空のコミット afec482（%ct 1796700000）を足した。そこから `git clone --depth 1 file://…` で clone_shallow2 を作った（HEAD はどちらも afec482）。ビルドの結果: full は SHA-256 e0325e57a9b8673875c8926a08cab97dabe5cc492b2aa4c89e1807204d9bb1ea・buildTime 2026-12-06T23:33:20.000Z（git）、shallow は fb0f29ae1ffe4fab932e05ee0b11004faffa68bd1216dea98a16dfbfe71c3ed3・2026-12-08T03:20:00.000Z（git）。(2) 最小の形: gitcase1（A 1700000000 → 空のコミット 1700009999）は full の `log -1 -- .` が 1700000000、depth 1 が 1700009999。gitcase2（main から feat に B 1700001000 → main で `merge --no-ff feat` 1700005000）は full が 1700001000、shallow が 1700005000。(3) 直し案を試した: 「`git rev-parse --show-prefix` が空なら `git show -s --format=%ct HEAD`、空でなければ今の `git log -1 -- .`（出力が空なら none）」。gitcase1 の full と shallow はどちらも 1700009999、gitcase2 はどちらも 1700005000。clone_full2 と clone_shallow2 はどちらも 1796700000 で一致した。(c) の形（追跡していない loose/）は none のまま。(b) の形（追跡している下のフォルダ app/。gitcase5）は今と同じ 1700000000。ただし下のフォルダを根にしたときは、shallow では 1700009999 になり、ずれは残る",
      "repro": "D=/c/Users/necoak/AppData/Local/Temp/claude/89fc2101dad3325e/0e70331e-0ae2-41c4-91a9-d76876de09a9/scratchpad/wf/impl_T1c-1/DET（以下は新しいフォルダ名で作る。clone_full2 は後で docs のコミットを足したので使わない）\n1) cd $D && git clone -q repo_commit v_full && cd v_full && GIT_AUTHOR_DATE='1796700000 +0900' GIT_COMMITTER_DATE='1796700000 +0900' git -c user.name=v -c user.email=v@example.invalid -c commit.gpgsign=false commit -q --allow-empty -m empty\n2) cd $D && git clone -q --depth 1 \"file://$(cygpath -m $D/v_full)\" v_shallow\n3) (cd $D/v_full && npm ci && node tools/build.mjs --out $D/v_b_full); (cd $D/v_shallow && npm ci && node tools/build.mjs --out $D/v_b_shallow)\n4) git -C $D/v_full rev-parse HEAD; git -C $D/v_shallow rev-parse HEAD（同じ）; sha256sum $D/v_b_full/index.html $D/v_b_shallow/index.html（違う）。表示の buildTime は 2026-12-06T23:33:20Z と 2026-12-08T03:20:00Z\n最小の形: mkdir $D/v_g && cd $D/v_g && git init -q && echo a>a.txt && git add a.txt && GIT_COMMITTER_DATE='1700000000 +0000' git -c user.name=v -c user.email=v@example.invalid commit -qm A && GIT_COMMITTER_DATE='1700009999 +0000' git -c user.name=v -c user.email=v@example.invalid commit -q --allow-empty -m E && git log -1 --format=%ct -- .（1700000000）; cd $D && git clone -q --depth 1 \"file://$(cygpath -m $D/v_g)\" v_g2 && git -C v_g2 log -1 --format=%ct -- .（1700009999）",
      "suggestion": "仕様の直し（AC-T1c-16 ②・03 §10.2）。根がリポジトリの最上位のとき（`git rev-parse --show-prefix` が空）は `git show -s --format=%ct HEAD` を使う。根が追跡されている下のフォルダのときだけ、今の `git log -1 --format=%ct -- .` を使い、出力が空なら none にする。上の fixture で、(b)・(c) の結果を変えずに full と shallow が一致することを確かめた。テストを足す: 空のコミットを足した一時のリポジトリと、その `--depth 1` の clone（file://）で、dist の SHA-256 が一致すること。下のフォルダを根にしたときのずれは残るので、仕様に注として書く"
    },
    {
      "id": "DET-02",
      "severity": "medium",
      "title": "「define を読むのは build_info.js の 1 か所だけ」（AC-T1c-16）を見る網が無い。globals.d.ts を tsconfig.core に入れたので、純粋な層が __BUILD_TIME__ などを読んでも check が緑のままになる。Node と dist で core の値がずれる",
      "where": "src/types/globals.d.ts・tsconfig.core.json の include・AC-T1c-16（『値を読むのは src/config/build_info.js の 1 か所だけ』）。lint（tools/check*.mjs）にこの規則が無い",
      "evidence": "壊し試験（スクラッチの写し「空白 日本語/repo」。後で元に戻し、cmp で DET/repo と一致を確認）。新しい src/core/buildstamp.js に `buildSalt(){ return typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__.length : 0; }` を書き、src/app/debug.js の R を `R + buildSalt()` にした。`npm run check -- --skip=e2e` の結果: ① lint 合格（tsc×3 を含む）、② ユニット＋カバレッジ合格。カバレッジの表の行は `src/core/buildstamp.js | 80.0 | 100.0 | 0.0` で、関数 0% でも通る（カバレッジが test の import を強いることはない）。dist には `function vt(){return 24}` が入る。Node では buildSalt() が 0 になる。よって hashFights の R は、Node と dist で値がずれる。既にある core のファイル（src/core/math.js）に同じ行を足すと、tsc の core は終了コード 0、web は 0、node は 1（TS2304 Cannot find name '__BUILD_TIME__'）。止めているのは tsconfig.node.json だけで、test が静的に import しているファイルに限られる（今の core の 22 ファイルは全部 node の一覧にあるので、今は偶然止まる）",
      "repro": "D=…/DET。cd $D && mkdir v_core && (cd repo && tar --exclude=./node_modules -cf - .) | (cd v_core && tar -xf -) && cd v_core && npm ci\ncp $D/tools_det/buildstamp.js.moved src/core/buildstamp.js（中身は試した版のまま）\nsed -i \"s#^import { createRng } from '../core/rng.js';#&\\nimport { buildSalt } from '../core/buildstamp.js';#\" src/app/debug.js\nsed -i \"s#    R: typeof R === 'number' ? R : null,#    R: typeof R === 'number' ? R + buildSalt() : null,#\" src/app/debug.js\nnpm run check -- --skip=e2e（①・②とも合格）\ngrep -o 'function [A-Za-z_$]*(){return 24}' dist/index.html（当たる）\nnode --input-type=module -e \"import('./src/core/buildstamp.js').then(m=>console.log(m.buildSalt()))\"（0）\n既にあるファイルで試す: src/core/math.js の末尾に同じ式の export を足し、npx tsc -p tsconfig.core.json（0）・tsconfig.web.json（0）・tsconfig.node.json（1）",
      "suggestion": "check_lex に規則を足す: 識別子 __DEV__・__APP_VERSION__・__BUILD_TIME__ が src/config/build_info.js の外（src/types/globals.d.ts を除く）にあれば誤りにする。良い例と悪い例のテストも付ける。tsconfig.core に globals.d.ts を入れるのは仕様（AC-T1c-16）なので、型の網では塞がない。仕様の直しとして、AC-T1c-16 か LINT の一覧に「機械で確かめる」と書く"
    },
    {
      "id": "DET-03",
      "severity": "medium",
      "title": "buildTime の (b)(c) のテストと resolveBuildTime の git が、環境変数 GIT_DIR を引き継ぐ。GIT_DIR が絶対パスで export されていると、テストは GIT_DIR が指す別のリポジトリにコミットを書き、(c) は none でなく git になる",
      "where": "test/tools/build.test.js の 461〜477 行（新しい before()。`{ ...process.env, GIT_CONFIG_GLOBAL…}` で git init・add・commit を流す）。tools/build.mjs の runGitDefault（T1a からある。spawnSync に env を渡さない）。AC-T1c-16 (c)",
      "evidence": "使い捨てのリポジトリ gitcase4 を作り（コミット 1ffae92 throwaway）、GIT_DIR=<gitcase4>/.git（絶対パス）で `node --test --test-name-pattern=\"buildTime の git の道と none の道\" test/tools/build.test.js` を流した。(b) は合格し、(c) は落ちた: `actual: [ 'git', '2026-01-02T03:04:05.000Z' ]` に対し `expected: [ 'none', '1970-01-01T00:00:00.000Z' ]`。gitcase4 の履歴には `3844141 1767323045 buildTime の試験` が足され、中身は app/package.json・app/src/app/boot.js など、テストのコピー一式だった。製品のビルドの道でも、.git の無いフォルダを GIT_DIR=DET/repo/.git で resolveBuildTime に通すと {\"source\":\"git\",\"iso\":\"2026-12-06T09:34:51.000Z\"} になり、GIT_DIR が無いと none だった。確かめたのは絶対パスの GIT_DIR だけ。フックの中の実行・相対の GIT_DIR・GIT_INDEX_FILE・GIT_WORK_TREE は試していない",
      "repro": "**GIT_DIR は決して C:\\dev\\g_boxing に向けない**（本物のリポジトリにコミットが入る）。D=…/DET; W=$D/v_gitdir; mkdir -p $W && cd $W && git init -q && echo t>t.txt && git add t.txt && git -c user.name=v -c user.email=v@example.invalid -c commit.gpgsign=false commit -qm throwaway\ncd $D/repo && GIT_DIR=\"$(cygpath -m $W/.git)\" node --test --test-reporter=spec --test-name-pattern=\"buildTime の git の道と none の道\" test/tools/build.test.js（(c) が ✖）\ngit -C $W log --format='%h %ct %s'（『buildTime の試験』が増えている）\nビルドの道: mkdir -p $D/v_loose && cd $D/repo && GIT_DIR=\"$(cygpath -m $D/repo/.git)\" node $D/tools_det/bt.mjs \"$D/repo\" \"$D/v_loose\"（source が git）。GIT_DIR を付けずに同じことをすると none",
      "suggestion": "テストの before(): process.env から GIT_ で始まる変数を除いてから、GIT_CONFIG_GLOBAL などを足す。さらに、コミットの前に `git rev-parse --absolute-git-dir` が一時フォルダの下を指すことを確かめる。runGitDefault: GIT_DIR・GIT_WORK_TREE・GIT_INDEX_FILE・GIT_COMMON_DIR・GIT_OBJECT_DIRECTORY・GIT_CEILING_DIRECTORIES などを除いた env を渡し、根からの発見だけで決める。テストを足す: 偽の GIT_DIR を置いても (c) が none のままになること"
    },
    {
      "id": "DET-04",
      "severity": "medium",
      "title": "（開発者が申告済み）エンジンどうしの決定性の E2E（AC-T1c-07 の hashFights と golden_rng.json、AC-T1c-19 の 1,024 通り、AC-T1c-08）が、どのゲートでも回らない。check のスモークで見るのは、自己診断の代表の点だけ",
      "where": "tools/gate.mjs の 53 行 `E2E_SMOKE_SPECS = ['test/e2e/smoke.spec.mjs', 'test/e2e/fixtures.spec.mjs']`。verify はまだ作っていない（gate.mjs の 15 行）。test/e2e/platform.spec.mjs・selftest.spec.mjs",
      "evidence": "npm run check の ④ が回すのは smoke と fixtures の 2 本だけ。platform.spec.mjs（hashFights と JSON の突き合わせ、1,024 通り、オフライン、プローブの後片付け）と selftest.spec.mjs は、手で回したときにしか動かない（開発者の deviations の 11 番目と questions の 1 番目にある）。smoke の自己診断の det.* は、束ねた SELFTEST_GOLDEN の定数と比べるだけで、点は U+FC00・FEFF・FFFF の 3 つ。参考までに、自分でも Playwright の単体のスクリプト（E2E のスイートの外）で Chromium と WebKit を回した。file:// でも http（127.0.0.1:5240）でも、hashFights は Node の computeDeterminism と全部一致した。rng と digest は golden_rng.json と一致し、1,024 通りは Node の normalizeName と一致した。外への要求は 0、ページの例外も 0。つまり今の値は正しい。欠けているのは回帰の網",
      "repro": "cd …/DET/repo && grep -n E2E_SMOKE_SPECS tools/gate.mjs; node tools/gate.mjs verify（作っていないので失敗で終わる）。決定性の値の確かめ: node …/DET/tools_det/engines.mjs \"…/DET/repo\" \"…/DET/b1/index.html\"（sameAsNode・sweepVsNode が true）",
      "suggestion": "platform.spec.mjs のうち、少なくとも『hashFights … golden_rng.json と一致』と『名前の正規化 … 1,024 通り』の 2 つを、check のスモークに入れる（タグで選ぶか、spec を分ける）。gate.mjs の変更を誰が受け持つかは、開発者の質問 1 のとおりテックリードかサブPM が決める"
    },
    {
      "id": "DET-05",
      "severity": "low",
      "title": "(b)(c) の一時のリポジトリとコピーを out/test/ でなく os.tmpdir() に作っていて、そのことを申告していない。(b) の『2 回ビルド』は同じプロセスの中で、(c) は 1 回しかビルドしない",
      "where": "test/tools/build.test.js の 461 行（`useTempDirs('ringline-buildtime-test-')`）。T1a の道具 test/tools/helpers.js の 29 行（`mkdtempSync(path.join(os.tmpdir(), prefix))`）。out/test/ の指示はワークフローのタスクの文にあり、AC-T1c-16 には無い",
      "evidence": "before() の repo と loose は os.tmpdir()（C:\\Users\\necoak\\AppData\\Local\\Temp\\ringline-buildtime-test-*）の下に作られ、after で消える。開発者の deviations にこの件は無い。(b) は `build()` を同じプロセスで 2 回呼ぶ。(c) は 1 回だけ。実害は見つからなかった: 自分で別のプロセスで 2 回ずつビルドした。DET/repo は b1 と b2 がどちらも e388d543…。.git の無いコピーを外側のリポジトリに置いた gitcase2/full/loose2 は、b_none1 と b_none2 がどちらも a97ac903…（none、警告の行あり）",
      "repro": "sed -n 20,33p C:/dev/g_boxing/test/tools/helpers.js; sed -n 460,494p C:/dev/g_boxing/test/tools/build.test.js",
      "suggestion": "タスクの指示に合わせて out/test/ の下に一意の名前で作るか、os.tmpdir() を使う理由を deviations に書く。(b)・(c) は `node tools/build.mjs --out` を子プロセスで 2 回ずつ回して比べると、プロセスにまたがる非決定性（読み込みの順・プロセスの状態）も網に入る"
    },
    {
      "id": "DET-06",
      "severity": "low",
      "title": "buildTime は docs だけのコミットでも変わり、dist の SHA-256 も変わる。逆に、未コミットの変更でビルドしても HEAD の時刻のままなので、__game.version.build と dist の SHA から、どのソースでビルドしたかが分からない",
      "where": "tools/build.mjs resolveBuildTime（根は リポジトリの最上位、`-- .`）。03 §10.2・AC-T1c-16",
      "evidence": "clone_full2 に docs/dev_log.md だけを変えたコミット 887c6f5 を足した（src・tools・package*.json の差分は 0）。ビルドすると SHA-256 は e0325e57… から b9e8bdea…、buildTime は 2026-12-09T07:06:40Z に変わった。今の C:\\dev\\g_boxing\\dist（未コミットの T1c-1 のコードを含む）の buildTime は 2026-12-06T09:34:51Z で、これは c9c2124（企画オーナーの引継書のコミット）の時刻。決定性（同じコミットなら同じ dist）は保たれている",
      "repro": "D=…/DET; cd $D && git clone -q repo_commit v_docs && cd v_docs && npm ci && node tools/build.mjs --out $D/v_docs_b1 && echo x >> docs/dev_log.md && git add docs/dev_log.md && git -c user.name=v -c user.email=v@example.invalid -c commit.gpgsign=false commit -qm docs && node tools/build.mjs --out $D/v_docs_b2 && sha256sum $D/v_docs_b1/index.html $D/v_docs_b2/index.html（違う）",
      "suggestion": "仕様の直し（任意）。pathspec を src などに絞ると、DET-01 の shallow のずれが残るので勧めない。代わりに、03 §10.2 に「どのコミットでも dist の SHA は変わる」「未コミットの変更は buildTime に出ない」と書く。build-report.json（dist でない）にコミットの hash と dirty の印を足し、DR-0 のスクリーンショットとビルドを突き合わせられるようにする"
    }
  ],
  "checked": [
    "2 つのプロセスでのビルドの一致: DET/repo（npm ci 済み・.git を含む写し）で `node tools/build.mjs --out` を 2 回流した。b1 と b2 はどちらも SHA-256 e388d5430dcc6db970d4b5f36fcea3939ed887e5daaa5a14bd1d0b59113b5525・buildTime 2026-12-06T09:34:51.000Z（git、c9c2124 の %ct 1796549691）。開発者の C:\\dev\\g_boxing\\dist/index.html と同じ値",
    "CRLF: 写し repo_crlf で、src・test・tools の .js・.mjs・.html・.css・.json・.d.ts の 299 ファイルを CRLF に変えてビルドした（normalizeEol と esbuild のプラグインを試すもの）。結果は e388d543…で一致。main.css の @import で入る selftest.css も含む",
    "autocrlf=true の clone: T1c-1 の写しをスクラッチでコミットした（repo_commit b8f36c1。index は 858 ファイルが i/lf、3 ファイルが i/none）。`git -c core.autocrlf=true clone` した clone_crlf は、src が LF、docs が CRLF（.gitattributes を試すもの）。clone のビルドと repo_commit のビルドは、どちらも e0325e57a9b8673875c8926a08cab97dabe5cc492b2aa4c89e1807204d9bb1ea（buildTime 2026-12-06T23:33:20Z）で一致。clone_crlf で `npm run check -- --skip=e2e` は緑",
    "空白と日本語を含むパス（DET/空白 日本語/repo。docs は除いた写し）: npm ci、ビルド e388d543…で一致。build-report.json も versions 以外は一致。npm test は 740 件中 740 件合格",
    "node_modules の無い写しでの npm ci（repo・repo_crlf・空白 日本語・clone_crlf の 4 つ）は、どれも成功。DET/repo の `npm run check -- --skip=e2e` は緑（lint 10.3 秒・ユニット 45.1 秒）",
    "時刻帯とロケール: SOURCE_DATE_EPOCH=1796549691 を付け、TZ=America/Los_Angeles・LC_ALL=fr_FR と TZ=Asia/Tokyo・LC_ALL=ja_JP で、別のプロセスでビルドした。TZ=Pacific/Kiritimati・LC_ALL=C（git の道）でもビルドした。どれも e388d543…で一致。buildTime は toISOString で UTC なので、時刻帯に左右されない",
    "(c) の none の道: .git の無い写しを外側のリポジトリ（gitcase2/full/loose2）に置き、別のプロセスで 2 回ビルドした。どちらも a97ac903…、buildTimeSource は none、警告の行が出て、dist に 1970-01-01T00:00:00.000Z が入る",
    "tsc の core の --listFilesOnly（空白 日本語の写し、TS 7 の @typescript/typescript-win32-x64）: 80 ファイル。lib は 57（lib.es で始まるもの 55、lib.decorators で始まるもの 2）で、T1a-5a の時点の 57 から増えていない。lib.esnext・lib.es2023 以降は 0、lib.dom・lib.webworker・lib.scripthost も 0。`node_modules/@types/` の下（このパターンで数えた。`@types` だけだと @typescript にも当たる）も 0。lib でないファイルは config 11・data 2・core 7・platform の *.calc.js 2・src/types/globals.d.ts",
    "src のどのファイル（.d.ts を含む）にも `/// <reference` が無い。globals.d.ts は declare const の 3 行だけ。src/platform/*.calc.js・config・data に Temporal・instanceof Function・.constructor( が無い",
    "src/platform/env.calc.js と kv.calc.js は、DOM の値（userAgent・maxTouchPoints・protocol・保存先）を引数で受け取る。tsc の core の対象に入っていて、check の LINT-08 と tsc×3 に合格する。build_info.js は typeof で確かめてから読むだけで、Date を使わない",
    "AC-T1c-07・19 のエンジン間の一致: Playwright の単体のスクリプト（E2E のスイートの外。ポートは 5240 だけ）で、dist を file:// と http://127.0.0.1:5240 から開いた。Chromium と WebKit の両方で、hashFights（seeds 0・1・4294967295）が Node の computeDeterminism（1,024 通りの全部）と完全に一致した。rng.first5 と digest は golden_rng.json と一致し、1,024 通りは Node の normalizeName と一致した。外への要求は 0、pageerror も 0。自己診断の det.* の 15 行は両方のエンジンで ok（未実装の det.fights を除く）で、file:// と http の表示も一致した。終わった後、ポート 5240 は LISTEN していない",
    "build-report.json の importGraph と modules のパスは / 区切りで、\\ は 0。並べ方は `<` の比較と既定の sort で、ロケールに左右されない。新しい src に toLocale・Intl・localeCompare・Math.random は無い。自己診断の書き出しの items は行を作った順（整数のようなキーは無い）",
    "C:\\dev\\g_boxing の新しいファイルと変更したファイル（33 個）は、どれも LF で BOM が無い。git ls-files --eol では i/lf・w/lf・attr eol=lf",
    "runGitDefault と resolveBuildTime の履歴: runGitDefault は T1a からある。T1c-1 は引数に `-- .` を足し、git が無いときに BuildError でなく none にした（git diff tools/build.mjs）"
  ],
  "notChecked": [
    "E2E のスイート（npm run e2e・playwright test）は指示に従って回していない。開発者の申告（check の 76 件・全 13 プロジェクトの 430 件）は取り直していない。エンジン間の確かめに使ったのは Windows の Playwright の WebKit で、iOS の JavaScriptCore（実機。DR-0）ではない",
    "ほかの OS（macOS・Linux）・ほかの Node と esbuild の版でのビルドの一致は確かめていない（この PC は Node v22.23.4・esbuild 0.28.2・zlib 1.3.1-e00f703 だけ）",
    "CRLF の写し（repo_crlf）は dist の SHA だけを比べた。lint とテストは流していない（LINT-14 などの改行の規則が意図どおりに当たるので、比べる意味が薄い）",
    "GIT_DIR が漏れる件（DET-03）は、絶対パスの GIT_DIR でだけ確かめた。git のフックの中での実行・相対の GIT_DIR・GIT_INDEX_FILE・GIT_WORK_TREE・safe.directory（持ち主の違うフォルダ）は試していない",
    "開発のビルド（--dev。インラインの sourcemap）の 2 回一致と、パスに左右されないかは確かめていない",
    "DET-01 の直し案のコマンドは、根がリポジトリの最上位の場合と、(b)・(c) の形の fixture でだけ確かめた。下のフォルダを根にしたときの shallow のずれは残る（gitcase5/app で full が 1700000000、shallow が 1700009999）",
    "記録（申告）: C:\\dev\\g_boxing で、許可の一覧の外にある読むだけの git のコマンドを 2 つ流した: `git config --get core.autocrlf` と `git -C /c/dev/g_boxing config --list --show-origin`。どちらもツリーと index を変えない。ほかに使ったのは status・diff・log・show・ls-files だけ",
    "記録（後片付けをしていない物。すべて …/scratchpad/wf/impl_T1c-1/DET の下）: repo（手を付けていない写し。check の dist・coverage・out がある）、repo_crlf、空白 日本語/repo（壊し試験の後で math.js と debug.js を戻し、cmp で一致を確認。dist も e388… に作り直した）、repo_commit（スクラッチのコミット b8f36c1 と、コピーした node_modules）、clone_crlf、clone_full2（空のコミット afec482 と、docs だけのコミット 887c6f5 を足したもの）、clone_shallow2、gitcase1〜5（gitcase4 にはテストが漏らしたコミット 3844141 がある）、b1・b2・b_crlf・b_clone・b_commit・b_full2・b_shallow2・b_tz1〜3・b_none1・2・b_docsonly、空白 日本語/b_jp、ログ（npm_ci_*.log・check_1.log・check_clone_crlf.log・engines_1.log・engines_http_1.log・break_core_define*.log・gitdir_leak_1.log・npm_test_jp.log など）、tools_det（to_crlf.cjs・engines.mjs・engines_http.mjs・with_serve.mjs・bt.mjs・math.js.orig・debug.js.orig・buildstamp.js.moved）。b_shallow.log は、最初の shallow clone の URL を間違えたときの失敗のログ（cd に失敗したのでビルドは DET の中で誤りで終わり、ほかのファイルは作っていない）。証拠には使っていない。ジャンクションは作っていない。テストが os.tmpdir() に作った一時フォルダは、テストの after が消した"
  ]
}
```

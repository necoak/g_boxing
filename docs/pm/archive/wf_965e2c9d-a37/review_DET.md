# review:DET（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a8c85272c5bb40d4f
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T12:35:47.726Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "DET-01",
      "severity": "high",
      "title": "ジャンクション経由のパスで開くと、build・lint・check・serve・coverage が何もせずに終了コード 0 を返す（ゲートが何もせずに緑になる）",
      "where": "tools/build.mjs:920-938、tools/gate.mjs:421-428、tools/coverage.mjs:367-374、tools/serve.mjs:218-225 の isMain()（argv[1] と import.meta.url を文字列で比べている）",
      "evidence": "Node は import.meta.url を実体のパスにするが、process.argv[1] はジャンクションのパスのまま残る。そのため isMain() が false になり、本体の処理が 1 行も動かない。\nPowerShell でジャンクション DET\\repo2_link → DET\\repo2 を作り、dist/index.html を壊して（外部の src を持つ <script>）確かめた:\n- cwd=...\\DET\\repo2_link: `node tools/build.mjs --check-dist --no-build` → exit=0、出力 0 バイト\n- 同じ cwd: `npm run lint` → exit=0（tsc の後の --check-dist はビルドもしなかった。lint の後も dist は壊れたまま）\n- 同じ cwd: `npm run check -- --skip=e2e` → exit=0、段の表を出さない\n- 同じ cwd: `node tools/build.mjs --bogus` → exit=0（実パスでは 2）\n- 実パスの ...\\DET\\repo2 から同じ壊れた dist を検査 → exit=1（LINT-01「外部 URL がある: https://example.invalid/x.js」、LINT-02 不合格）\nプローブ（DET\\scripts\\main_probe.mjs）の出力:\n- argv[1]: ...\\DET\\repo_junction\\main_probe.mjs\n- import.meta.url: ...\\DET\\repo\\main_probe.mjs\n- realpathSync(argv[1]) は ...\\DET\\repo\\... で、import.meta.url と一致する\n- import.meta.main は true（Node 22.23.4）\n確かめたのはジャンクションだけ。シンボリックリンク（mklink /D）・subst・ネットワークドライブは試していない。8.3 の短い名前は実行できた（isMain が一致した）。",
      "repro": "1) Git Bash で新しいフォルダにコピーする:\n   D=<scratch>/v_det01; mkdir -p $D/repo\n   cd /c/dev/g_boxing && tar --exclude=./node_modules --exclude=./dist --exclude=./coverage --exclude=./test-results --exclude=./.playwright-mcp -cf - . | (cd $D/repo && tar -xf -)\n   cd $D/repo && npm ci && node tools/build.mjs\n2) ジャンクションを作る: cmd //c \"mklink /J $(cygpath -w $D/link) $(cygpath -w $D/repo)\"\n3) dist を壊す: node -e \"require('fs').writeFileSync('dist/index.html','<html><head></head><body><script src=\\\"https://example.invalid/x.js\\\"></script></body></html>')\"\n4) PowerShell（または cmd）で次を打つ。Git Bash は cd でジャンクションを実体のパスに直してしまい、再現しない:\n   Set-Location <D>\\link\n   node tools/build.mjs --check-dist --no-build; $LASTEXITCODE\n     期待: 1 と LINT の誤り。実際: 0 で出力なし\n   npm run lint; $LASTEXITCODE\n     期待: dist を作り直して合格。実際: 0 で dist は壊れたまま\n   npm run check -- --skip=e2e; $LASTEXITCODE\n     期待: 段の表。実際: 0 で表なし\n5) Set-Location <D>\\repo で同じ検査を打つと、exit 1 と誤りが出る",
      "suggestion": "isMain() を `realpathSync(process.argv[1])` と `realpathSync(fileURLToPath(import.meta.url))` の比較にする。Windows では小文字にそろえる。4 ファイルの重複は 1 か所の補助にまとめる。\nimport.meta.main は 22.23.4 にあるが、engines の >=22 の古い 22.x には無いので使わない。\nあわせて、次の 2 つも入れる:\n- isMain の単体テスト: 一時フォルダにジャンクション（Windows）かシンボリックリンクを作り、その経由で spawn して終了コードを見る\n- gate.mjs が段の表を出さずに終わったら 0 にしない守り"
    },
    {
      "id": "DET-02",
      "severity": "high",
      "title": "build.test.js の fs.cpSync(…, {recursive:true}) が、日本語を含むパスで Node をネイティブクラッシュさせ、別の文字化けしたフォルダに書き込む。日本語の名前の Windows アカウントでは check の ② が緑にならない",
      "where": "test/tools/build.test.js:186・209・219（cpSync で src を一時フォルダへ再帰コピー）。一時フォルダは os.tmpdir()（同 50 行）",
      "evidence": "(a) リポジトリを「...\\DET\\空白 と 日本語\\repo」に置いた場合（npm ci・build・lint は合格、dist の SHA は 52720d76… で同じ）:\n- `npm run check -- --skip=e2e` → ② 不合格。ℹ tests 103／pass 102／fail 1（ASCII のコピーでは 130/130）\n- build.test.js 単体: 「ビルドの全体」の 2 件目の後でプロセスが落ちる。exitCode: 3221226505（0xC0000409）、error: 'test failed' だけで原因を出さない。残りの 27 件は動かない\n- 2 回やり直しても同じ。ASCII のパスのコピーでは 2 回とも exit 0\n(b) ASCII のリポジトリで TEMP・TMP だけを日本語のフォルダ（...\\DET\\一時フォルダ）にした場合:\n- build.test.js の 3 件が失敗する\n  - ENOENT: scandir '...\\一時フォルダ\\ringline-build-test-4noXUc\\src'\n  - ERR_MODULE_NOT_FOUND …\\src\\config\\version.js\n  - existsSync(root/src/main.js) が false\n- cpSync は、日本語のパスを ANSI のコードページ（CP932）で読み違えた兄弟のフォルダ「...\\DET\\荳譎ゅヵ繧ｩ繝ｫ繝\\ringline-build-test-3nSKLR\\src\\{index.html,main.js,app\\boot.js,…}」に書き込んだ\n- after() はそこを消さないので残る\n(c) 最小の再現: 一行の node スクリプトで fs.cpSync(<ASCII のフォルダ>, <日本語を含むフォルダ>, {recursive:true}) → Segmentation fault（exit 139）\n- 空白だけのパスは問題ない\n- 1 ファイルの cpSync と rmSync({recursive:true}) は日本語のパスで問題ない\n本番のコード（tools/build.mjs）は cpSync を使っていないので影響しない。",
      "repro": "1) Git Bash で新しいフォルダにコピーする:\n   D=<scratch>/v_det02; mkdir -p \"$D/空白 と 日本語/repo\"\n   cd /c/dev/g_boxing && tar --exclude=./node_modules --exclude=./dist --exclude=./coverage --exclude=./test-results --exclude=./.playwright-mcp -cf - . | (cd \"$D/空白 と 日本語/repo\" && tar -xf -)\n   cd \"$D/空白 と 日本語/repo\" && npm ci\n2) node --test --test-reporter=tap test/tools/build.test.js; echo $?\n   期待: 0。実際: 1。最後に 'not ok 1 - test\\\\tools\\\\build.test.js'、exitCode: 3221226505\n3) npm run check -- --skip=e2e\n   実際: ② 不合格、tests 103\n4) ASCII のコピー（例 $D/ascii）を作り、npm ci の後で次を打つ:\n   mkdir -p \"$D/一時フォルダ\"\n   TEMP=\"$(cygpath -w \"$D/一時フォルダ\")\" TMP=\"$(cygpath -w \"$D/一時フォルダ\")\" node --test test/tools/build.test.js\n   実際: 3 件失敗する。PowerShell の Get-ChildItem -LiteralPath $D で、文字化けした名前のフォルダ（荳譎ゅ…）が増えているのを見る",
      "suggestion": "テストの中の再帰コピーを fs.cpSync／fs.cp にせず、小さな補助で書く（readdirSync({withFileTypes:true})＋mkdirSync＋copyFileSync）。この 3 つは日本語のパスで正しく動く。\n回帰を防ぐテストも足す: 日本語と空白を含む名前の一時フォルダ（mkdtemp の接頭辞に日本語を入れる）でビルドとコピーを 1 回通す。\nguidelines（§5 保守性か §8）に「Node 22 の fs.cp／cpSync は Windows の非 ASCII のパスで壊れる（22.23.4 で確認）ので使わない」と書くのは、仕様の直しとして提案する。T1a-2 の check.mjs の禁止 API にする案もある。"
    },
    {
      "id": "DET-03",
      "severity": "medium",
      "title": "build.test.js の「改行が CRLF のコピー」のテストは、作業ツリーが既に CRLF だと、自分で \\r\\r\\n を作って落ちる（ビルドは正しく、テストが冪等でない）",
      "where": "test/tools/build.test.js:184-205（readFileSync(p).replace(/\\n/g, '\\r\\n')）",
      "evidence": "src・test・tools の .js・.mjs・.html・.css・.json と、根の package*.json・tsconfig*.json・playwright.config.mjs の 111 ファイルを CRLF にしたコピー（DET\\repo_crlf）で確かめた。\n- npm ci・lint は合格\n- `node tools/build.mjs` の SHA は 52720d763373789623a686457ae0aae0863b36bb6cf05d66569db1e7f2fe7fbc で、LF のコピーと同じ。dist は cmp で一致、build-report も buildTime の外は一致。AC-T1a-02 は満たす\n- しかし `npm run check -- --skip=e2e` → ② 不合格（tests 130／fail 1）:\n  ✖ 改行が CRLF のコピーから作っても同じ SHA-256 … actual 'aca35f8a4d5133784b8b0db0f0240996827df64af15e07e48e6d62cb97917f40'、expected '52720d76…'\n原因: テストの変換を CRLF の木にかけると \\r\\r\\n になる（index.html に 11 か所）。normalizeEol はこれを空行 2 つに直すので、dist の行数が 25 → 36 になる（DET\\scripts\\crlf_twice.mjs）。\n.gitattributes があるので、本物の clone では起きない。起きるのは、zip で配ったコピーや CRLF で保存するエディタで、作業ツリーが CRLF になったとき。",
      "repro": "1) 新しいフォルダにコピーして npm ci する（DET-02 の 1 と同じ形。パスは ASCII にする）\n2) src を CRLF にする:\n   node -e \"const fs=require('fs'),p=require('path');const w=d=>{for(const n of fs.readdirSync(d)){const f=p.join(d,n);if(fs.statSync(f).isDirectory())w(f);else fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace(/\\r?\\n/g,'\\r\\n'))}};w('src')\"\n3) node tools/build.mjs\n   SHA は 52720d76…（正しい）\n4) node --test test/tools/build.test.js\n   期待: 合格。実際:「改行が CRLF のコピーから作っても同じ SHA-256」が aca35f8a… ≠ 52720d76… で落ちる",
      "suggestion": "テストの変換を冪等にする: `.replace(/\\r?\\n/g, '\\r\\n')`。\nあわせて、変換の後に `\\r\\r` が無いことと `\\r\\n` があることを確かめる。\n単独の CR（\\r だけ）の木から作った場合も見るなら、別のケースとして足す。"
    },
    {
      "id": "DET-04",
      "severity": "medium",
      "title": ".git の無いコピーを別の git リポジトリの中に置くと、buildTime はその外側のリポジトリの最後のコミットの時刻になり、黙ってビルドが通る",
      "where": "tools/build.mjs:144-159 resolveBuildTime（root で git log -1 を打つだけで、toplevel が root か確かめない）",
      "evidence": "確かめた配置:\n- ...\\DET\\outer で git init し、OUTER.txt を GIT_COMMITTER_DATE=2001-02-03T04:05:06Z でコミットした\n- ...\\DET\\outer\\inner に .git を含めずにツリーをコピーした（inner は追跡していない）\n- `git rev-parse --show-toplevel` → ...\\DET\\outer\n結果:\n- inner で `node tools/build.mjs` → exit 0\n  - 「buildTime 2001-02-03T04:05:06.000Z（git）」と表示される\n  - build-report.json の buildTimeSource は 'git'\n- 比べた配置: .git の無いコピーを git の外（DET\\nogit\\repo）に置くと、仕様どおり BuildError「buildTime を決められない…」で exit 1\n開発者の申告（「git の無いコピーでは SOURCE_DATE_EPOCH を付けないと通らない」）と食い違う。\n今は buildTime を dist に埋めていないので、SHA は 52720d76… のまま変わらない。T1c で __BUILD_TIME__ を埋めると、次の 2 つが起きる:\n- 同じソースから、置いたフォルダの親によって違う dist ができる\n- 版の表示が、このプロジェクトと関係の無いコミットの時刻になる\n対して gate.mjs の collectChangedPaths は toplevel と根の差を見て、接頭辞を外している。",
      "repro": "1) Git Bash で外側のリポジトリを作る:\n   D=<scratch>/v_det04; mkdir -p $D/outer/inner && cd $D/outer && git init -q . && echo x > OUTER.txt && git add OUTER.txt\n   GIT_AUTHOR_DATE=2001-02-03T04:05:06Z GIT_COMMITTER_DATE=2001-02-03T04:05:06Z git -c user.name=v -c user.email=v@example.invalid -c commit.gpgsign=false commit -q -m outer\n2) .git を含めずにコピーする:\n   cd /c/dev/g_boxing && tar --exclude=./.git --exclude=./node_modules --exclude=./dist --exclude=./coverage --exclude=./test-results --exclude=./.playwright-mcp -cf - . | (cd $D/outer/inner && tar -xf -)\n   cd $D/outer/inner && npm ci\n3) unset SOURCE_DATE_EPOCH; node tools/build.mjs\n   期待: BuildError（このプロジェクトのコミットが無い）。実際: exit 0、buildTime 2001-02-03T04:05:06.000Z（git）",
      "suggestion": "resolveBuildTime で、`git rev-parse --show-toplevel` が root と同じフォルダか確かめる（realpath にして、Windows では大文字小文字を区別しない）。違えば「git が無い」と同じに扱い、BuildError にする。\n単体テストも足す: 偽の runGit で toplevel が root の親を返すケース。\n仕様の直し: 03 §10.2 の「最後のコミットの時刻」を「根が git の toplevel のときの HEAD のコミットの時刻」と明記する。"
    },
    {
      "id": "DET-05",
      "severity": "low",
      "title": "gate.mjs の runProcess が子の出力をチャンクごとに utf8 で復号するので、日本語がチャンクの境目で切れると文字化け（U+FFFD）する",
      "where": "tools/gate.mjs:228-234（buf.toString('utf8') をチャンクごとに呼ぶ）",
      "evidence": "確かめ方（DET\\scripts\\split_probe.mjs）: 子が 'あいう' の UTF-8 を 1 バイト目と残りの 2 回に分けて stdout に書く。これを runProcess で受けた。\n- 出力: \"���いう\"（U+FFFD が 3 つ）\n- 合否は終了コードで決まるので、段の判定は変わらない\n- 流しながら表示する日本語のテスト名や ④ の Playwright の出力が、まれに化けうる。ログの再現性が落ちる",
      "repro": "1) 次の 2 つの .mjs を作業用のフォルダに置く:\n   - child: `const b=Buffer.from('あいう','utf8');process.stdout.write(b.subarray(0,1));setTimeout(()=>process.stdout.write(b.subarray(1)),200);`\n   - probe: `const {runProcess}=await import(pathToFileURL(<コピー>/tools/gate.mjs).href); const r=await runProcess(process.execPath,[<child>],{cwd:<コピー>,stream:false}); console.log(JSON.stringify(r.output));`\n2) node probe.mjs\n   期待: \"あいう\"。実際: \"���いう\"",
      "suggestion": "child.stdout.setEncoding('utf8')・child.stderr.setEncoding('utf8') を使う（中で StringDecoder が働き、境目で切れない）。または StringDecoder を 1 本ずつ持つ。\n境目で切れる入力の単体テストを gate.test.js に足す。"
    },
    {
      "id": "DET-06",
      "severity": "low",
      "title": "buildTime を dist に埋めていないので、AC-T1a-02 の buildTime の決定性は dist で確かめられない。2 回ビルドのテストは SOURCE_DATE_EPOCH を固定していて、既定の git の道を通らない",
      "where": "tools/build.mjs:267-271（__BUILD_TIME__ の define。src から参照なし）、test/tools/build.test.js:36・151-180（ENV={SOURCE_DATE_EPOCH:'86400'} だけ）",
      "evidence": "SOURCE_DATE_EPOCH を 3 通りに変えて、dist/index.html の SHA を比べた:\n- 無し（git: 2026-12-04T12:14:23Z）\n- 0\n- 1796000000\nどれも 52720d763373789623a686457ae0aae0863b36bb6cf05d66569db1e7f2fe7fbc で同じ。dist に '1970-01-01' も '2026-12' も無い（grep で 0 件）。違うのは build-report.json の buildTime だけ。\nTZ=America/New_York・LANG=C・LC_ALL=C でも同じ SHA だった。\nテストの「同じソースで 2 回ビルドすると SHA-256 が一致する」は両方とも SOURCE_DATE_EPOCH=86400 で回す。そのため、npm run build の既定の道（git log -1）の決定性と、define が出力に効くこと（配線）は、どのテストも確かめていない。\n開発者が deviations で申告済み。",
      "repro": "コピーの中で次を打つ:\n- SOURCE_DATE_EPOCH=0 node tools/build.mjs | grep SHA-256\n- SOURCE_DATE_EPOCH=1796000000 node tools/build.mjs | grep SHA-256\n- env -u SOURCE_DATE_EPOCH node tools/build.mjs | grep SHA-256\n→ 3 つとも同じ SHA で、grep -c 1970-01-01 dist/index.html は 0",
      "suggestion": "仕様の直し・T1c への申し送り: T1c で __BUILD_TIME__ を __game.version.build に埋めるときに、次の 2 つのテストを足す。\n- SOURCE_DATE_EPOCH が違えば dist の SHA も変わる（define が効いている）\n- SOURCE_DATE_EPOCH が無いと git の時刻を使い、2 回で一致する\n合わせて、AC-T1a-02 の注に「T1a-1 の間、buildTime の決定性は build-report.json だけで見る」と書く。"
    }
  ],
  "checked": [
    "2 回のビルドの一致: C:\\dev\\g_boxing を DET\\repo にコピーして npm ci（added 9 packages、exit 0）。node tools/build.mjs を別のプロセスで 2 回走らせ、dist/index.html の SHA-256 はどちらも 52720d763373789623a686457ae0aae0863b36bb6cf05d66569db1e7f2fe7fbc で一致（開発者の申告と同じ値）。dist にはアイコンの PNG（180・192・512）が base64 で入っているので、icon の PNG も同じ Node（v22.23.4・zlib 1.3.1-e00f703）でプロセスをまたいで一致すると言える",
    "CRLF のコピー（DET\\repo_crlf。111 ファイル: src・test・tools の .js・.mjs・.html・.css・.json と、根の package*.json・tsconfig*.json・playwright.config.mjs）: npm ci は CRLF の lock でも通る。build の SHA は 52720d76… で同じ（cmp で一致）。build-report.json も buildTime の外は一致。lint（tsc×3・--check-dist）も合格。AC-T1a-02 の CRLF の項は満たす（テストの欠陥は DET-03）",
    "SOURCE_DATE_EPOCH の有る・無し（無し・0・1796000000）、TZ=America/New_York・LANG=C・LC_ALL=C: dist の SHA は同じ。build-report の buildTime と buildTimeSource は入力のとおり（toISOString の UTC）",
    ".git を含めずにコピーしたフォルダ（git の外、DET\\nogit\\repo）: 今の時刻は使わず、BuildError「buildTime を決められない: SOURCE_DATE_EPOCH が無く、git の最後のコミットの時刻も読めない（fatal: not a git repository …）」で exit 1。SOURCE_DATE_EPOCH を付けると通り、SHA は同じ。03 §10.2 とテックリードの補足（黙って今の時刻を使うのは不可）のとおり。git のリポジトリの中に入れ子で置く場合は DET-04",
    "空白と日本語を含むパス（DET\\空白 と 日本語\\repo）: npm ci・build（SHA は同じ）・lint・build-report（buildTime の外は一致）は合格。gate を npm を通さず直接動かす shell:true の道（node tools/gate.mjs check --skip=e2e,unit）でも、① lint は合格で表を出した。テストの失敗は DET-02",
    "開発のビルド（--dev、SOURCE_DATE_EPOCH=86400）も、LF・CRLF・日本語のパスの 3 つのコピーで SHA 0fe3c616a4c0eaa4094c10d41af6ebf8e740640ca79c5337a9bfade44e29150e で一致（sourcemap に絶対パスが入らない）",
    "8.3 の短い名前のパス（...\\89FC21~1\\...\\repo\\tools\\build.mjs）を argv に渡しても、isMain は一致して動く（--bogus で exit 2）",
    "npm ci と lock の整合: lockfileVersion 3。dependencies なし。devDependencies 4 つは exact。esbuild と typescript 7.0.2 の全プラットフォームの optional パッケージがあり、integrity と registry.npmjs.org の resolved を持つ。npm ci は ASCII・CRLF・日本語のパスの 3 つのコピーで通った",
    "並びとキーの順: summarizeMetafiles の sort は bytes の降順の後に path で、全順序。importGraph はキーと値を sort する。listSourceFiles と collectChangedPaths も sort する。マニフェストの JSON はリテラルのキー順。tools・src に localeCompare・Intl・toLocale*・Math.random は無い。Date.now は gate の所要時間だけ",
    ".gitattributes: git check-attr で src・test・tools/*.mjs・tools/sim/**・package*.json・tsconfig*.json・playwright.config.mjs は text eol=lf。これらの型に当たる追跡済みのファイルは無く、index に CRLF のファイルも無い（git ls-files --eol）。作業ツリーの新しいファイル 33 本に CR も BOM も無い",
    "dist の改行: checkDistHtml は CR を拒む。normalizeEol は CRLF・単独の CR・先頭の BOM を直す。index.html も esbuild のプラグイン（.js・.mjs・.css）も正規化する",
    "基準線: ASCII・LF のコピー（DET\\repo）で npm run check -- --skip=e2e は緑。① 4.0 秒、② 48.6 秒、tests 130/130、合計 53.0 秒",
    "serve.mjs の Windows 特有のパス（静的に見た）: 返すのは readdir の名前と完全に一致し、SAFE_NAME（英数字・._-）に合うものだけ。ADS（:$DATA）・\\・デバイス名（CON など）・8.3 の名前は配信されない",
    "git status --ignored（コピーの中）: dist/・node_modules/ は !!（無視）",
    "file://（静的に見た）: DEV_RELOAD_SCRIPT は http(s) のときだけ動く。boot.js は URL を使わない。playwright.config.mjs の FILE_URL は pathToFileURL で作る"
  ],
  "notChecked": [
    "E2E は全部回していない（指示どおり。file-chromium を含む）。とくに test/e2e/fixtures.mjs の isAllowedUrl は file の URL を文字列の完全一致で比べる。空白や日本語を含むパスで、Chromium の要求の URL と pathToFileURL の符号化が同じになるかは確かめていない",
    "本物の core.autocrlf=true の clone: 新しいファイルが未コミットで clone できないので、CRLF に変えたコピーで代わりに確かめた",
    "ほかの Node・zlib の版での PNG と gzip のバイト列（手元は v22.23.4・zlib 1.3.1-e00f703 だけ）。macOS・Linux",
    "buildTime を dist に埋めたときの決定性（T1c まで埋めないので確かめようが無い。DET-06）",
    "ジャンクションのほかの経路: mklink /D のシンボリックリンク・subst・ネットワークドライブ・Dev Drive のフォルダのマウント（DET-01 で試したのはジャンクションだけ）。Playwright の webServer（serve.mjs）をジャンクション経由で動かしたとき",
    "git の設定で出力が変わる場合（log.showSignature=true の署名つきコミットで git log -1 --format=%ct に別の行が混ざるか、safe.directory など）",
    "後に残したもの（消していない。rm を使わない決まりのため）:\n- DET\\repo に main_probe.mjs と空のフォルダ tools_probe_dummy\\\n- ジャンクション DET\\repo_junction→repo と DET\\repo2_link→repo2\n- cpSync が作った文字化けのフォルダ DET\\荳譎ゅヵ繧ｩ繝ｫ繝\\\n- 外側のリポジトリ DET\\outer（git init）\n- C:\\Users\\necoak\\AppData\\Local\\Temp\\ringline-build-test-* が約 10 個（21:22〜21:24 の作成。日本語のパスで build.test.js が落ちて after() が動かなかった分。テストのコードが作ったもの）\n反証役は DET\\repo を使わず、新しいコピーで再現してほしい",
    "C:\\dev\\g_boxing の作業ツリーでは、ビルドもテストも動かしていない（読むだけ）。比べた HEAD は 1c551b2（開発者は 8778e98）。buildTime を埋めていないので、dist の SHA は HEAD に左右されない"
  ]
}
```

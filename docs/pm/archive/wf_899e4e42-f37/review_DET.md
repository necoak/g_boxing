# review:DET（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-ae31c85152f2e1fd0
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T22:51:32.170Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "DET-01",
      "severity": "medium",
      "title": "collectChangedPaths はプロジェクトの根を git の根の文字列と比べるだけで、綴りをそろえていない。git の根の下のサブフォルダにあるプロジェクトを大文字小文字の違う綴りで呼ぶと、追跡していない試合のファイルがあっても ② が理由を出さずに quick になる（TL-01・DEF-001 と同じ種類の穴が残っている）。8.3 の短い名前の綴りでは、偽の「作業ツリーの外」で毎回 full になる",
      "where": "tools/gate.mjs 117 行（relRaw = path.relative(path.resolve(toplevel), path.resolve(projectRoot))）、121 行（外かどうかの判定）、129 行（p.startsWith(prefix)。大文字小文字を区別する）。AC-T1a-07 の注 ①、DEF-001・TL-01",
      "evidence": "使ったスクリプトは scratchpad\\wf\\impl_T1a-2\\DET\\tools_det\\repro_det01.mjs。一時フォルダに git のリポジトリ「long name mono」を作ってコミットし、サブフォルダ game/ の下に、追跡していない src/core/fight/x.js を置く。そのうえで collectChangedPaths({projectRoot}) を本物の git で呼ぶ。\n生きている作業ツリーの tools/gate.mjs（T1a-2）での結果:\n- root=…\\game → {\"ok\":true,\"paths\":[\"src/core/fight/x.js\"]} で full（正しい）\n- root=…\\GAME → {\"ok\":true,\"paths\":[]} で quick（黙って quick）\n- root=8.3 の短い名前（…\\DET01_~1\\LONGNA~1\\game）→ {\"ok\":false,\"reason\":\"プロジェクトの根が git の作業ツリーの外（git の根 …/long name mono。…）\"} で full（誤った理由。実際は作業ツリーの中）\n同じ HEAD の T1a-1（DET/pre/tools/gate.mjs）での結果: GAME は {ok:true,paths:[]} で quick、8.3 も {ok:true,paths:[]} で quick。\nT1a-2 で変わったこと: 8.3 の綴りは安全側（full）に倒れるようになった。ただし理由の文が誤っている。大文字小文字の綴りは T1a-1 と同じで、黙って quick のまま。\n原因: git rev-parse --show-toplevel は実体の綴り（例 …/DET/stage）を返す。一方、Node の import.meta.url と cwd は打った綴り（STAGE/NESTED、8.3 の ~1）のまま残る（probe_url.mjs で確かめた）。\nコマンドの全体でも確かめた。DET/mono（git の根）の下の game/ に追跡していない src/core/fight/x.js を置き、cd \"DET/MONO/GAME\"（大文字）から node tools/gate.mjs check --skip=e2e を実行すると、② は「TEST_TIER: quick（試合のファイルの変更なし）」になった。同じ場所からの npm run check -- --skip=e2e は「試合のファイルが変わった: src/core/fight/x.js」で、検出できた（npm が cwd の綴りを直しているとみられる。npm で確かめたのは Git Bash からのこの 1 回だけ）。② が「不合格」なのは、置いた x.js をテストが import しないカバレッジの判定のためで、3 回とも同じ。見るべき違いは TEST_TIER の注記。\n8.3 の綴りの全体も確かめた。node \"<DET の 8.3 の短いパス>/repo/tools/gate.mjs\" check --skip=e2e の ② は「full に倒した: プロジェクトの根が git の作業ツリーの外（git の根 …/DET/repo…）」。git の根はプロジェクトそのものなので、この理由は誤り。\n直しの案に使う git の振る舞い（実行して確かめた）: git rev-parse --show-prefix を cwd=…\\STAGE\\NESTED・…\\stage\\nested・8.3 の綴りの 3 つで実行すると、どれも 'nested/' を返した。TL-01 の形（GIT_DIR・GIT_WORK_TREE を外の mono に向けたまま、外の tl01_proj で実行）では、--show-prefix は空文字で終了コード 0（これだけでは外を見分けられない）。--is-inside-work-tree は 'false' を返した。",
      "repro": "1) 新しい作業フォルダ（まだ無い名前）を決める。例 <scratch>\\wf\\impl_T1a-2\\DET\\det01_work9\n2) node C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-2\\DET\\tools_det\\repro_det01.mjs C:/dev/g_boxing/tools/gate.mjs <1 の作業フォルダ>\n   （gate.mjs は import するだけで、本体は変えない。git は作業フォルダの中だけで動き、GIT_CEILING_DIRECTORIES で隔離する）\n3) 出力の 2 行目（…\\GAME）が {\"ok\":true,\"paths\":[]}・quick、3 行目（8.3）が ok:false で「作業ツリーの外」になることを見る。1 行目（…\\game）は paths に src/core/fight/x.js があり full。\n手で確かめる場合: git init したフォルダ R でコミットを 1 つ作り、R/game/src/core/fight/x.js を置いて（追跡しない）、node --input-type=module -e \"const g=await import('file:///C:/dev/g_boxing/tools/gate.mjs'); console.log(g.collectChangedPaths({projectRoot: process.argv[1]}))\" \"R\\GAME\" を実行する。8.3 の確かめは、ボリュームで 8.3 の名前が作られていること（(New-Object -ComObject Scripting.FileSystemObject).GetFolder('<R の親>').ShortPath で ~1 の付いた名前が出る）が前提。",
      "suggestion": "接頭辞と「外」の判定を git 自身に任せる。cwd=projectRoot で git rev-parse --is-inside-work-tree を実行し、'true' でなければ ok:false（TL-01 の形）にする。接頭辞は git rev-parse --show-prefix（索引と同じ綴りで返る）から作る。あるいは diff・ls-files を cwd=projectRoot で --relative 付きで実行し、接頭辞の処理そのものをやめる。もう 1 つの方法として、両側を realpathSync.native でそろえ、win32 では大文字小文字を区別せずに接頭辞を照合する（entry.mjs の canonicalPath は小文字にするので、そのままでは git の出力の綴りと合わない）。テストを 2 つ足す: 偽の git で toplevel 'C:/outer'・projectRoot 'C:\\outer\\GAME'・diff 'game/src/core/fight/x.js' → full。本物の git で 'GAME' の綴り → full。"
    },
    {
      "id": "DET-02",
      "severity": "medium",
      "title": "TEMP・TMP がジャンクションを経由するか 8.3 の短い名前だと、npm test（と check の ②）が 3 件落ちる（gate の本物の git の 2 件、serve の 1 件）。T1a-1 からある。T1a-2 で gate.mjs と serve.mjs を変えたが、テストの前提（os.tmpdir() が実体の綴り）は残っている",
      "where": "test/tools/gate.test.js 278 行（base = mkdtempSync(path.join(os.tmpdir(), …)) をそのまま projectRoot に使う）、367・381 行のテスト。test/tools/serve.test.js 218〜235 行（projectRoot に無いパス sub-not-project を渡す）。tools/serve.mjs 117 行と tools/entry.mjs 18 行（canonicalPath は無いパスを実体に直せず、打った綴りのまま返す）。tools/gate.mjs 117 行（DET-01 と同じ原因）",
      "evidence": "TEMP=TMP=<DET>\\tmp_jn（<DET>\\tmp_real へのジャンクション）で node --test test/tools/gate.test.js test/tools/serve.test.js を実行した。\n- T1a-2（DET/repo）: tests 48・pass 45・fail 3。落ちたのは「コミットの後に、追跡していない src/core/fight/x.js（日本語の名前も）を足すと full」「追跡しているファイルの未ステージ・ステージ済みの変更も拾う。試合の外だけなら quick」「assertServableRoot: ふつうのフォルダは通し、無い・…・根の上・…は ServeRootError」の 3 件。\n- T1a-1（DET/pre、同じ HEAD c5ffd7b）: tests 45・fail 3。落ちたのは同じ 3 件。\n- TEMP=TMP=8.3 の短い名前（…\\DET\\LONGNA~1）での npm test 全体: T1a-2 は 307 件中 fail 3、T1a-1 は 230 件中 fail 3。どちらも同じ 3 件。\n落ち方: gate の 2 件目の実際の値は {ok:false, reason:'プロジェクトの根が git の作業ツリーの外（git の根 …/DET/tmp_real/ringline-gate-test-…/repo2…）'}（T1a-1 では {ok:true, paths:[]}）。1 件目は 'full' !== 'quick'。serve の 1 件は 'Missing expected exception: …\\LONGNA~1'（「根の上」のケースで例外が出ない）。\nserve の原因は probe_canon2.mjs で確かめた。canonicalPath('<tmp_jn>') は …\\tmp_real になる。canonicalPath('<tmp_jn>\\sub-not-project') は …\\tmp_jn\\sub-not-project のまま。path.relative の結果は '..\\tmp_jn\\sub-not-project' で、親が祖先と判定されない。\nなお、日本語と空白のある TEMP では 307/307 を 3 回通った。このマシンの既定の TEMP（実体で、長い名前）でも緑。",
      "repro": "A（どの NTFS でも作れる）:\n1) PowerShell で New-Item -ItemType Directory <scratch>\\tmp_realN; New-Item -ItemType Junction -Path <scratch>\\tmp_jnN -Target <scratch>\\tmp_realN\n2) リポジトリのコピー（例 <scratch>\\wf\\impl_T1a-2\\DET\\repo）で、TEMP と TMP を <scratch>\\tmp_jnN にして node --test --test-reporter=spec test/tools/gate.test.js test/tools/serve.test.js を実行する\n3) fail 3（上の 3 件）を見る。T1a-1 の clone（DET/pre）でも同じになる\nB（ボリュームで 8.3 の名前が作られているときだけ）: 空白を含む長い名前のフォルダを作る。(New-Object -ComObject Scripting.FileSystemObject).GetFolder('<そのフォルダ>').ShortPath で短い名前を得て、TEMP と TMP をその短い名前にして npm test を実行する。fail 3 になる。",
      "suggestion": "テストの一時フォルダの根を realpathSync.native(mkdtempSync(…)) で実体の綴りにしてから使う（gate.test.js の base、helpers.js の useTempDirs、serve.test.js）。コードの側は DET-01 の直し（git に接頭辞と内外を聞く）で gate の 2 件が根本から直る。canonicalPath は、無いパスについて、いちばん近い既存の祖先を realpath で直し、残りをつなげる形にする（serve の「根の上」の判定がジャンクション・8.3 でもぶれない）。それとは別に、テストに「TEMP をジャンクションにしても通る」ケースを 1 つ置くとよい。"
    },
    {
      "id": "DET-03",
      "severity": "low",
      "title": "パスに '&' を含むコピーでは npm run lint と check の ① が tsc を起動できずに赤になる（T1a-1 以前からで、npm の .cmd の shim と cmd.exe の側の制約。T1a-2 で足した check.mjs そのものは通る）",
      "where": "package.json の scripts.lint（tsc は npm の .bin の .cmd を経由する）、tools/gate.mjs 350 行（① は npmRun('lint') で npm を通す。ほかの段の「.cmd を通さず node で直接」と違う）",
      "evidence": "DET/h#a%20s&h/repo（node_modules は DET/repo へのジャンクション）での結果:\n- node tools/check.mjs: 出力は LF のコピーと同じで終了コード 0\n- node tools/build.mjs: 89ce876f…6d50\n- npm test: 307/307\n- npm run lint: 終了コード 1。出力は「'h\\repo\\node_modules\\.bin\\' は、内部コマンドまたは外部コマンド…として認識されていません」と「Cannot find module '…\\DET\\typescript\\bin\\tsc'」\n- npm run check -- --skip=e2e: ①「不合格・終了コード 1」、② は合格",
      "repro": "1) '&' を含む名前のフォルダにリポジトリをコピーし、npm ci を実行する（または node_modules をジャンクションにする）\n2) npm run lint を実行する。tsc の起動で落ちることを見る\n3) node tools/check.mjs と npm test は通ることを見る",
      "suggestion": "直すなら、gate の ① で tsc も node で直接動かす（typescript/bin/tsc を require.resolve で引く。ほかの子のプロセスと同じ形）。直さないなら、03 §10 の手順に「パスに & を含めない」と書く（仕様の直し）。T1a-2 の受け入れには影響しない。"
    }
  ],
  "checked": [
    "分ける前後の dist の SHA（同じ HEAD c5ffd7b どうしで比べた）。T1a-1 の build.mjs（1080 行）を DET/pre に clone してビルドした値と、T1a-2 のコピーでビルドした値は、どちらも 89ce876fb604b23b6c1064ed3f6debad5d03a6b782bca21e558e7f76022a6d50（C:\\dev\\g_boxing\\dist の値とも同じ）。--dev --out は前後とも 5b1701cc1523b26e7cddd30b49918be34b8b88c96bc6923ec59d08cbd4e9e2b1。build-report.json は本番が全体で一致し、dev は sha256・dev の行を除いて一致した",
    "同じコピーで npm run build を 2 回実行し、SHA-256 が一致した。npm run build:dev は out/dev/index.html と build-report.json だけを作り、dist は 89ce876f… のまま",
    "CRLF の確かめ（指示の方法）: コピーの src・test・tools の .js・.mjs・.html・.css・.json・.md（185 ファイル）と、根の package.json・tsconfig×3・playwright.config.mjs を CRLF にした。結果は build 89ce876f…、build:dev 5b1701cc…、build-report 一致、node tools/check.mjs の出力が LF のコピーと同じ、npm run lint は終了コード 0、npm test は 307/307",
    "core.autocrlf=true の本物の clone: 作業の変更をスクラッチの stage でコミット（e411753）し、そこから clone した。src・test・tools/*.mjs・package.json・tsconfig・playwright.config.mjs に CR は無かった（.gitattributes が効いている。ほかの 505 ファイルは CRLF）。npm ci は通り、dist は 89ce876f…、npm run check -- --skip=e2e は緑（29.7 秒、quick）",
    "node_modules の無いコピーで npm ci: repo・pre・clone_crlf・crlf_forced・日本語のパス・mono の 6 か所とも終了コード 0。package-lock.json は変わらなかった",
    "日本語・空白・括弧を含むパス（DET/日本 語のパス (1)/repo）: npm ci、build の SHA の一致、build:dev の一致、build-report の一致、check.mjs の出力の一致、npm run check -- --skip=e2e は緑（35.0 秒）",
    "'#'・'%20' を含むパス: check.mjs の出力の一致、build の SHA の一致、npm test は 307/307（lint は DET-03）",
    "作業中の変更があるコピー（DET/repo）での npm run check -- --skip=e2e は緑（31.8 秒、TEST_TIER quick）",
    "ジャンクション経由（DET/jn → DET/repo）: build・check・coverage・gate・serve の 5 本とも、知らない引数で終了コード 2 と使い方の誤りを出した。ジャンクション経由での check.mjs の本当の実行は直接の実行と同じ出力。build --out の SHA は一致し、--check-dist --no-build は合格。coverage は lcov が無い誤りで終了コード 1（本体が動いた）",
    "入口を判定できないとき: process.argv[1] を同じ名前の無いパス（C:/no-such-dir/<名前>）にして 5 本を import した。5 本とも「入口を判定できない（…）。何もせずに失敗で終える」を出し、終了コード 1、標準出力なし",
    "LINT-07 は綴りに左右されない: --root をジャンクション（jn_graph_bad）、8.3 の短い名前、小文字のドライブ文字、全部大文字のパスにしても、graph_bad の結果（依存方向 7 件と循環 1 件）は同じ。build も 8.3 の綴りと小文字のドライブ文字で、本番 89ce876f…・dev 5b1701cc… が一致",
    "TZ=Pacific/Kiritimati・LC_ALL=tr_TR.UTF-8 でも、build の SHA、build-report（node の版の行を除く）、check.mjs の出力が一致",
    "check.mjs を graph_bad に 25 回実行し、出力の SHA-256 は 1 種類だった（esbuild の metafile の並びに揺れなし）。並べ替えは listLintTargets・collectChangedPaths・summarizeMetafiles・findCycles・scanExternal のどれも、既定の sort か明示の比較（localeCompare なし。テストの hits だけ localeCompare を使うが、ASCII の規則名なので影響なし）",
    "npm test を TEMP=日本語・空白のフォルダで 3 回: どれも 307/307。dist・out/dev のハッシュと mtime は変わらず、一時フォルダに残り物なし（node-compile-cache だけ）。テストが本物の dist・out/dev に書かないことを確かめた",
    "大文字小文字の違う import（./app/Boot.js・../Config/version.js）: check.mjs の LINT-07 は合格し、npm run build も通る（同じ SHA）。ただし tsc -p tsconfig.web.json が TS1261 で止めるので、npm run lint の全体は赤になる（esbuild の大文字小文字の警告は check.mjs が捨てているが、網は tsc にある）",
    "fixtures（test/tools/fixtures/check/**、61 ファイル）に CR・BOM は無い。CRLF・BOM のケースはテストの中の文字列で書いてあり、.gitattributes の test/** eol=lf で clone しても意味が変わらない。fixtures に *.test.js の名前は無い",
    "TL-01 の本来の形（外の GIT_DIR・GIT_WORK_TREE が残っているとき）は T1a-2 の直しで ok:false・full になる（gate.test.js の DEF-001 のテストと、上の確かめ）",
    "file://: 本番の dist の SHA が分ける前と同じなので、file:// での振る舞いも変わらない（推論）。dev のライブリロードのスクリプトは location.protocol を見て、file:// では何もしない",
    "コピーと C:\\dev\\g_boxing の tools・test/tools・src・package.json・playwright.config.mjs・tsconfig.node.json・.gitattributes を diff -rq で比べ、一致した（違いは担当外の tools/workflows/args だけ）。C:\\dev\\g_boxing では git status・diff・log と、読むだけの import しかしていない"
  ],
  "notChecked": [
    "E2E（file-chromium を含む 4 プロジェクト）は指示どおり回していない。file:// は dist の SHA の一致からの推論だけ",
    "subst のドライブとネットワークドライブ（subst はシステムの設定を変えるので実行しない）",
    "git の無いコピーに SOURCE_DATE_EPOCH を付けて check の全体を回すこと",
    "8.3 の短い名前の cwd からの npm run check（node tools/gate.mjs の直接の呼び出しだけ確かめた）、PowerShell・cmd からの npm run check の大文字小文字の綴り（npm で確かめたのは Git Bash から 1 回だけ）",
    "ジャンクション経由での gate・serve の本当の実行（引数の誤りの道だけ確かめた。build・check・coverage は本体が動いた）",
    "Linux・macOS（大文字小文字を区別する FS）での実行。LINT-12 の大文字小文字の変種（'../match/Runner.js'）は試していない",
    "8.3 の短い名前の TEMP がどれだけの環境で起きるかは確かめていない（条件だけ書いた）",
    "スクラッチに残したもの（消していない。中に置いたのはこのレビューの作業だけ）。場所は C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-2\\DET の下。【ジャンクション。再帰で消すと先の本物が消えるので、リンクだけを外すこと】jn（→ DET\\repo）、jn_graph_bad（→ DET\\repo\\test\\tools\\fixtures\\check\\graph_bad）、tmp_jn（→ DET\\tmp_real）、case_build\\node_modules（→ DET\\repo\\node_modules）、h#a%20s&h\\repo\\node_modules（→ DET\\repo\\node_modules）。【コピーと作業フォルダ】repo（npm ci 済み。コピーの .git から移した stale_index.lock は DET\\stale_index.lock にある。repo の根に out.txt・err.txt が残っている）、pre（clone）、stage（スクラッチでのコミット e411753 と nested\\src\\core\\fight\\x.js）、clone_crlf、crlf_forced、日本 語のパス (1)\\repo、h#a%20s&h\\repo、mono（git のリポジトリと game\\src\\core\\fight\\x.js）、case_build、case_import1、det01_work1〜3、tl01_proj、long name tmp dir 123、日本 語の一時、tmp_real。【出力】各種の dist（jn_dist・short_dist・short_dev・tz_dist・prod_lower・dev_upper・pre_dev）、*.log。【スクリプト】tools_det\\*.mjs（to_crlf・probe_*・repro_det01）。最初のコピーは、ほかのエージェントがコミットしている最中に tar で取ったため、.git\\index.lock が混ざった。これはコピーの中だけの話で、コピーの index は git reset で直した"
  ]
}
```

## 最後のテキスト

Now probe canonicalPath on a non-existent child (serve root cause).

# review:SPEC（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-a41d444056748f78f
- フェーズ: Review
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T17:24:48.298Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）
- 同じラベルの試み: 3 回（このファイル名に __attempt が無ければ、最終回答の時刻が最も新しいもの）

## 構造化された回答（StructuredOutput）

```json
{
  "findings": [
    {
      "id": "SPEC-01",
      "severity": "high",
      "title": "build.mjs の --out（仕様に無い引数で deviations にも無い）は、package.json・.git が直下に無い既存のフォルダなら、中身を確認なしに再帰的に全部消す",
      "where": "tools/build.mjs:11（使い方の --out）・368-375 assertSafeOutDir・383-391 prepareOutDir・867-871（--out の読み取り）",
      "evidence": "--out は 03 §10.2 にも T1_spec §1.1 にも無く、deviations にも書かれていない。守りの assertSafeOutDir が拒むのは次だけ: 根、根の上のフォルダ、直下に package.json か .git があるフォルダ。それ以外は prepareOutDir が readdirSync の全エントリに rmSync({recursive:true, force:true}) をかける。\n\nSPEC/repo2（作業ツリーのコピー、HEAD 840e979）での結果:\n- 中身が keep.txt と sub/inner.js のフォルダ zz_out_victim1 に `node tools/build.mjs --out zz_out_victim1` → exit 0。後に残ったのは build-report.json と index.html だけ（keep.txt と sub/ は消えた）。\n- `cp -r src zz_src_copy1` の後に `node tools/build.mjs --out zz_src_copy1` → exit 0。app/・config/・data/・styles/・main.js・index.html が消え、build-report.json と index.html だけになった。\n\nつまり `--out src`・`--out docs`・`--out tools`、作業用の scratch の根、ユーザーのフォルダを打ち間違えると、警告なしに消える。このプロジェクトでは、新しいファイルはタスクの間コミットされないので（S-009）、元に戻せない。",
      "repro": "作業用のコピー（npm ci 済み）の中で:\n```\nmkdir -p zz_out_victim1/sub\necho keep > zz_out_victim1/keep.txt\necho x > zz_out_victim1/sub/inner.js\nnode tools/build.mjs --out zz_out_victim1\nls -R zz_out_victim1\n```\n→ index.html と build-report.json だけが残る。\n\n続けて:\n```\ncp -r src zz_src_copy1\nnode tools/build.mjs --out zz_src_copy1\nls -R zz_src_copy1\n```\n→ ソースが消える。\n\n本物の src・docs では試さない。",
      "suggestion": "実装の直し（どれか、または組み合わせ）:\n- CLI の --out をやめる。テストは build({outDir}) の API で一時フォルダを渡しているので、CLI には要らない。\n- 出力先を PROJECT_ROOT/dist・PROJECT_ROOT/out の下か os.tmpdir() の下に限る。\n- 消すのはビルドが作る名前（index.html・build-report.json）だけにし、ほかのエントリがあれば消さずに BuildError で止める。\n\nあわせて deviations に「--out・--no-build を足した」と書く。"
    },
    {
      "id": "SPEC-02",
      "severity": "medium",
      "title": "gate.test.js の本物の git の試験が、外側の GIT_DIR などをそのまま受け継ぐ。外のリポジトリにコミットし、index を置き換える",
      "where": "test/tools/gate.test.js:175-184（gitEnv = {...process.env, …}）",
      "evidence": "gitEnv は process.env を広げて GIT_CONFIG_GLOBAL などを足すだけ。GIT_DIR・GIT_WORK_TREE・GIT_INDEX_FILE は外さない。git のフックの中など、これらが設定された環境で npm test や npm run check を回すと、一時フォルダのつもりの git init・add・commit が外のリポジトリに効く。\n\n使い捨てのリポジトリ SPEC/outer1 で確かめた:\n- 準備: コミット「outer: mine」と、ステージ済みの staged.txt を置いた。\n- SPEC/repo2 で `GIT_DIR=<outer1>/.git node --test test/tools/gate.test.js` を流した（exit 1。「HEAD が無い」の試験だけ失敗）。\n- その後の outer1 の `git log --oneline --all`:\n  - 7821722 test init\n  - 9e6bded test init\n  - dffd455 outer: mine\n  → 外のブランチにテストのコミットが 2 つ載った。\n- `git status --short`:\n  - ` D src/app/boot.js`\n  - `MD src/core/rng.js`\n  - `?? mine.txt`\n  - `?? staged.txt`\n  → index がテストのファイルに置き換わり、staged.txt のステージが失われた。\n\n前の回（SPEC/check_nogit.log）でも、GIT_DIR を設定したときに同じ試験が「git add -A: fatal: this operation must be run in a work tree」で落ちていた。",
      "repro": "作業用のコピーの外（scratch の中）で:\n```\nmkdir outer1 && cd outer1 && git init -q\necho mine > mine.txt && git add mine.txt\ngit -c user.name=t -c user.email=t@example.invalid commit -q -m mine\necho s > staged.txt && git add staged.txt\n```\n作業用のコピー（npm ci 済み）で:\n```\nGIT_DIR=<outer1の絶対パス>/.git node --test test/tools/gate.test.js\n```\nouter1 で `git log --oneline --all` と `git status --short` を見る。\n\n本物の C:\\dev\\g_boxing には向けない。",
      "suggestion": "実装の直し:\n- gitEnv から `git rev-parse --local-env-vars` が挙げる変数を全部消す（GIT_DIR・GIT_WORK_TREE・GIT_INDEX_FILE・GIT_OBJECT_DIRECTORY・GIT_ALTERNATE_OBJECT_DIRECTORIES・GIT_COMMON_DIR・GIT_PREFIX・GIT_NAMESPACE・GIT_CONFIG_PARAMETERS など）。\n- 外の git の変数が残っていたら試験を止める守りを置く。\n- 同じ形の試験を足すとき（T1a-2 以降）も同じ関数を使う。"
    },
    {
      "id": "SPEC-03",
      "severity": "medium",
      "title": "ホーム画面のアイコンの図柄が 04 §2.6 の指定と違い、deviations に無い",
      "where": "tools/icon.mjs:5・9-33（COLORS・SHAPES・iconSvg）。docs/04_ui_visual_design.md:226（§2.6 ホーム画面アイコン）",
      "evidence": "04 §2.6 の指定:\n- 「`--bg-0` の角丸四角に白いロープ3本を水平に引き、左下から右上へ朱の折れ線（3回ジグザグして上端に触れる）を太さ14で描く。文字は入れない。」\n\n実装（iconSvg と renderIconRgb）:\n- 面は --bg-1（#151A23）の角の無い四角（rect 100×100）\n- ロープは無く、--line（#3A4456）の 0 の基準線が 1 本だけ（y=62）\n- 折れ線は 5 区間で、最高点は y=22（上端に触れない）。太さは 7.5/100（180px で約 13.5）\n- 04 に無い金の点（--gold、r=7.5）を足している\n\nicon.mjs の先頭のコメントは「色は 04 §2 の値」と書くだけで、図柄が 04 §2.6 と違うことは deviations に無い。T1_spec の「正の文書」に 04 が入っていないことも一因。",
      "repro": "作業用のコピーで次を実行する。出た SVG を docs/04_ui_visual_design.md の 226 行と比べる。\n```\nnode -e \"import('./tools/icon.mjs').then(m=>console.log(m.iconSvg()))\"\n```",
      "suggestion": "実装の直し: 04 §2.6 のとおりに描く（--bg-0 の角丸、白いロープ 3 本、3 回ジグザグして上端に触れる朱の線、太さ 14）。または UI デザイナーの了承を取って deviations に書く。\n\n仕様の直し: T1_spec §1.1 の正の文書に 04 §2.6（アイコン）を足す。"
    },
    {
      "id": "SPEC-04",
      "severity": "medium",
      "title": "共通フィクスチャが http のプロジェクトで同じオリジンの要求を全部通す（仕様は「配信元の文書」だけ）。deviations に無い",
      "where": "test/e2e/fixtures.mjs:4-5（「配信元の文書（http は同じオリジン…）」）・58-71（isAllowedUrl）",
      "evidence": "03 §11.4 ①、guidelines §4.1 N3 ①、06 §9（241 行）はどれも「配信元の文書・data:・blob: 以外の要求」を止めて記録する、と書く。\n\nisAllowedUrl の実地の結果（作業用のコピーで import）:\n- http の場合（baseURL http://127.0.0.1:4173）\n  - 'http://127.0.0.1:4173/main.js' → true\n  - '/__reload' → true\n  - '/favicon.ico' → true\n- file の場合\n  - 'file:///C:/x/dist/main.js' → false（文書そのものだけを許す）\n\nhttp と file で網の強さが違う。単一の HTML が壊れて別ファイルの main.js を読む場合や、/__reload への要求がある場合でも、この網（要求・resource）は数えない。今は本番の CSP が止めるので実害は小さいが、bypassCSP の試験の中では素通りになる。\n\ndeviations ④ の①〜⑤には、この違いが書かれていない。",
      "repro": "作業用のコピー（npm ci 済み）で:\n```\nnode -e \"import('./test/e2e/fixtures.mjs').then(m=>{const o={baseURL:'http://127.0.0.1:4173'};for(const u of ['http://127.0.0.1:4173/main.js','http://127.0.0.1:4173/__reload'])console.log(u,m.isAllowedUrl(u,o));console.log(m.isAllowedUrl('file:///C:/x/dist/main.js',{appFileUrl:'file:///C:/x/dist/index.html'}))})\"\n```\n→ true, true, false",
      "suggestion": "実装の直し: http も文書だけを許す。比べる前に問い合わせ（?）と # を外し、`${baseURL}/` と `${baseURL}/index.html` だけを通す。あわせて、同じオリジンの別のパスを読ませる壊し試験を fixtures.spec.mjs に足す。\n\n広げるのが意図なら、deviations に書いて 03 §11.4 を直す（仕様の直し）。"
    },
    {
      "id": "SPEC-05",
      "severity": "medium",
      "title": "AC-T1a-07 の「git が使えない・HEAD が無いときは full に倒す」道が、check の全体では緑にならない（buildTime の決め方が仕様に無く、ビルドが止まる）",
      "where": "tools/build.mjs:144-159（resolveBuildTime）。03 §10.2。T1_spec AC-T1a-02・07",
      "evidence": "03 §10.2 は「buildTime は SOURCE_DATE_EPOCH（無ければ最後のコミットの時刻）」とだけ書き、どちらも無いときを決めていない。実装はそのとき BuildError で止める。\n\nAC-T1a-07 は git が使えない・リポジトリでない・HEAD が無い環境で check が回り、full に倒して理由を表に出すことを求める。しかし同じ環境では ①（lint の --check-dist）と ④（ビルド）が必ず落ちる。\n\n実地（SPEC/repo2）:\n- `GIT_DIR=<無いパス> node tools/build.mjs --out zz_out_nogit1` → 「ビルドの誤り: buildTime を決められない…」で exit 1。\n- 同じ環境に SOURCE_DATE_EPOCH=0 を付けると exit 0（SHA 52720d76…）。\n\nbuildTime はまだ dist に入っていないので（deviations）、今は止める理由がページの中身に無い。開発者の deviations 2 と questions 1 には書かれている。",
      "repro": "作業用のコピーで:\n```\nGIT_DIR=$PWD/../nonexist_gitdir_x node tools/build.mjs --out zz_out_nogit1; echo $?\n```\n→ 1\n```\nSOURCE_DATE_EPOCH=0 GIT_DIR=$PWD/../nonexist_gitdir_x node tools/build.mjs --out zz_out_nogit1; echo $?\n```\n→ 0",
      "suggestion": "仕様の直し（テックリード）: 03 §10.2 に、git も SOURCE_DATE_EPOCH も無いときの扱いを書く。例: 決まった値（1970-01-01T00:00:00Z）を使い、build-report.json と段の表に「buildTime 不明」と出す。あるいは AC-T1a-07 に「git が無い環境では SOURCE_DATE_EPOCH を要る」と明記する。\n\nあわせて、zip で展開した HEAD の無いコピーで check を回す手順を T1_spec に書く。"
    },
    {
      "id": "SPEC-06",
      "severity": "low",
      "title": "build.test.js がカバレッジ付きで 1 ファイル 23〜56 秒かかる（guidelines §7.3 の quick は 1 ファイル 10 秒以内）",
      "where": "test/tools/build.test.js（build() を約 7 回呼ぶ）、tools/build.mjs:424（ビルドのたびに makeIcons()）",
      "evidence": "ビルドのたびに 180・192・512 のアイコンを 4×4 の超標本化で塗り直す。カバレッジの計測がかかると重い。\n\nSPEC/repo2 での実測（ほかのレビュアーと機械を共有しているので値は揺れる）:\n| 実行 | カバレッジなし | カバレッジ付き |\n|---|---|---|\n| node --test test/tools/build.test.js | 5.4 秒・14.3 秒 | 23.5 秒・53.7 秒・56.5 秒 |\n| icon.test.js（参考） | — | 9.7 秒 |\n| check の ② の中の「build: ビルドの全体」 | — | 47.4 秒（② 全体は 61.1 秒） |\n\ndeviations に無い。npm test（カバレッジなし）は 10.2 秒で、60 秒以内には収まる。",
      "repro": "作業用のコピーで:\n```\ntime node --test --experimental-test-coverage test/tools/build.test.js\ntime node --test test/tools/build.test.js\n```",
      "suggestion": "実装の直し: makeIcons() をプロセスの中で大きさごとに覚えておく（結果は決定的）。あるいは build() にアイコンを注入できる引数を足して、テストで使い回す。\n\nNode 22 の --test-coverage-exclude は報告から外すだけで、計測の重さは減らない見込み。§7.3 の 10 秒が道具のテストにも当てはまるかは、テックリードが判断する（仕様の明確化）。"
    },
    {
      "id": "SPEC-07",
      "severity": "low",
      "title": "規約: 1 行 120 字を超える行が 76 行。export の JSDoc の欠け、真偽値の名前の規則の外れもある",
      "where": "tools/build.mjs（10 行）、gate.mjs（9）、serve.mjs（3）、coverage.mjs（3）、icon.mjs（1）、test/tools/*.test.js（45）、test/e2e/fixtures.mjs（2）、playwright.config.mjs（3）。JSDoc: tools/build.mjs:37-38、gate.mjs:29・42、serve.mjs:24",
      "evidence": "120 字（03 §13 規約 13、guidelines §5.3、.editorconfig max_line_length=120）を超える行:\n- 文字数で数えて 13 ファイル・76 行（最大 159 字。build.mjs:888 付近）。\n\nexport の JSDoc（guidelines §5.4）:\n- BUILD_REPORT・DIST_ALLOWED_FILES・FIGHT_FILES・E2E_SMOKE_SPECS・DEFAULT_HOST は、直前の定数と JSDoc を共有していて、自分の JSDoc が無い。\n\n真偽値の名前（guidelines §5.3 は is・has・can・should で始める）:\n- dev・stream・shell・svgOk・noBuild など。\n\nそのほか:\n- DURATION_BUDGETS.unitMs（npm test の 60 秒）は、どこからも使われていない。",
      "repro": "作業用のコピーで次を実行する（文字数で数える）。\n```\nnode -e \"const fs=require('fs');for(const f of process.argv.slice(1)){const o=fs.readFileSync(f,'utf8').split('\\n').filter(l=>[...l].length>120).length;if(o)console.log(f,o)}\" tools/*.mjs test/tools/*.test.js test/e2e/*.mjs playwright.config.mjs\n```\n\nJSDoc の欠けは、次の grep で、直前の行が `*/` でない export を探す。\n```\ngrep -n -B1 '^export const' tools/*.mjs\n```",
      "suggestion": "実装の直し（軽い）: 長い行を折る。定数ごとに JSDoc を付ける。真偽値の名前を isDev・shouldStream などに直す。unitMs を使うか消す。\n\nT1a-2 の静的検査に行の長さを入れるかは、テックリードが判断する（今の LINT-11 は行数だけ）。"
    },
    {
      "id": "SPEC-08",
      "severity": "low",
      "title": "ファイルの大きさ: build.mjs 938 行（LINT-11 の 600 行の警告を超える。申告済み）・gate.mjs 453 行（guidelines §5.1 の 400 行を超える。申告なし）。分けるときの置き場所が仕様の検査の範囲に無い",
      "where": "tools/build.mjs（938 行）、tools/gate.mjs（453 行）、test/tools/build.test.js（433 行）。T1_spec §1.4 の「対象の範囲」",
      "evidence": "wc -l の結果:\n- build.mjs 938\n- gate.mjs 453\n- coverage.mjs 395\n- build.test.js 433\n\nguidelines §5.1 は「400 行を超えたら分割を検討（lint は 600 行で警告）」。build.mjs は deviations 7 と questions 2 に書かれているが、gate.mjs には触れていない。\n\n開発者が出した分け方の案（tools/build/check_dist.mjs）は、T1_spec §1.4 の lint の対象の範囲（src/**・test/**・tools/*.mjs・tools/sim/**）の外になる。tsconfig.node の include（tools/**/*.mjs）には入るが、T1a-2 の check.mjs の規則がかからない。",
      "repro": "C:\\dev\\g_boxing（読むだけ）か作業用のコピーで `wc -l tools/*.mjs test/tools/*.test.js` を実行する。\n\nT1_spec.md の 1.4 節の「対象の範囲」の行と比べる。",
      "suggestion": "仕様の直し: T1a-2 で build.mjs を分けるなら、T1_spec §1.1 の作るものに tools/build/*.mjs（例 checkDist.mjs）を足す。§1.4 の対象の範囲にも tools/build/** を足す。\n\n実装の直し: gate.mjs の段の実行（stageLint・stageUnit・stageE2e）を分けるかを、テックリードのレビューで決める。"
    },
    {
      "id": "SPEC-09",
      "severity": "low",
      "title": "playwright.config.mjs の default export は 03 §13 規約 2・LINT-11 の例外として仕様に無い。T1a-2 の静的検査で落ちる見込み",
      "where": "playwright.config.mjs:36（export default defineConfig）。03 §13 規約 2、T1_spec §1.4 LINT-11",
      "evidence": "03 §13 規約 2 は「named export のみ（default export 禁止）」。T1_spec §1.4 の LINT-11 は default export の禁止で、tools/・test/ を除くのは console の規則だけ。\n\nplaywright.config.mjs は tsconfig.node の対象で、ファイルのコメントでは「このファイルだけの例外」としている。仕様には例外が無いので、T1a-2 で LINT-11 を作ると、このファイルで lint が落ちる（後のタスクの前提が崩れる）。開発者は questions 3 で問うている。",
      "repro": "C:\\dev\\g_boxing（読むだけ）で:\n```\ngrep -n 'export default' -r src test tools/*.mjs playwright.config.mjs\n```\n→ playwright.config.mjs:36 だけ。\n\n03_tech_design.md の 13 章の規約 2 と、T1_spec の 1.4 節の LINT-11 の行を見る。",
      "suggestion": "仕様の直し（テックリード）: LINT-11 と 03 §13 規約 2 に「playwright.config.mjs（Playwright の設定の決まり）は例外」と書く。T1a-2 の check.mjs の例外の一覧は 1 か所の定数にする。"
    },
    {
      "id": "SPEC-10",
      "severity": "low",
      "title": "エラー処理の規約: boot.js が code の無い素の Error を投げる。serve.mjs が読めない root を理由なしで黙って空にする",
      "where": "src/app/boot.js:16・57、tools/serve.mjs:73-81（listServableFiles の catch）、tools/serve.mjs と tools/gate.mjs の UsageError（code なし）",
      "evidence": "guidelines §5.6 の決まり:\n- 「プログラムの誤り…は Error の派生クラス（InvariantError など。code を持つ）を投げる」\n- 「意図して無視するときは // 意図的に無視: <理由> を書く」\n\n実装:\n- boot.js は throw new Error(`文言が無い: …`)、throw new Error('#app が見つからない')（code なし）。\n- serve.mjs の listServableFiles は catch { return []; } で、理由のコメントが無い。\n  - --root を打ち間違えたり、dist が無いままだったりすると、起動の案内は正常に出る。\n  - それでも、すべての要求が理由なしで 404 になる。\n- build.mjs の BuildError は code: 'build' を持つが、serve と gate の UsageError は持たない。",
      "repro": "作業用のコピーで:\n```\nnode tools/serve.mjs --port 5250 --host 127.0.0.1 --root no_such_dir\n```\n→ 案内が出て、どのパスも 404（理由の表示なし）。\n\nコードで確かめるとき: boot.js の 16・57 行、serve.mjs の 78 行を読む。",
      "suggestion": "実装の直し（軽い）:\n- boot.js は code を持つ派生クラスを投げる。app/errors.js は後のタスクなので、今は小さな BootError でよい。\n- serve.mjs は起動時に root が無い・ディレクトリでないことを確かめ、終了コード 1 で知らせる。listServableFiles の catch には「// 意図的に無視: …」の理由を書く。\n- 道具の UsageError にも code を持たせる。"
    },
    {
      "id": "SPEC-11",
      "severity": "low",
      "title": "範囲の外のファイル probe_tmp_ws.mjs がリポジトリの根に残っている（申告済み。// @ts-check なし、パスを決め打ち、lint と tsc の対象の外）",
      "where": "C:\\dev\\g_boxing\\probe_tmp_ws.mjs（未追跡）",
      "evidence": "git status に `?? probe_tmp_ws.mjs` と出る。中身は 20 行のブラウザの挙動のプローブ:\n- 1 行目に // @ts-check が無い。\n- 'C:/dev/g_boxing/dist/index.html' を決め打ちしている。\n- route.abort('blockedbyclient') を使う古い試し。\n\nT1_spec §1.1 の作るものに無く、tsconfig.node の include の外にある。T1a-2 の LINT-14 の対象（tools/*.mjs など）の外でもあり、検査が素通りする。サブPM が `git add -A` でコミットすると混入する。開発者は deviations 1 と questions 6 で申告している。",
      "repro": "C:\\dev\\g_boxing（読むだけ）で:\n```\ngit status --short | grep probe\nhead -3 probe_tmp_ws.mjs\n```",
      "suggestion": "運用: サブPM がコミットのときに、このファイルを含めない（コミットの前に消すか、add するパスを明示する）。\n\n開発者が出したアイコンなどの一時ファイルは、scratch の外に出さない（README §6 の決まりの確認）。"
    }
  ],
  "checked": [
    "作業: SPEC/repo が前の回（中断前）の残りとして既にあったので、消さずに新しい SPEC/repo2 にコピーした（node_modules・dist・coverage・test-results・.playwright-mcp を除き、.git は含めた。HEAD 840e979）。npm ci は「added 9 packages」で exit 0、npm audit は 0 件",
    "npm run check -- --skip=e2e（SPEC/repo2）は緑で exit 0:\n- ① lint 合格（tsc×3、--check-dist の LINT-01・02・03・04・15 はすべて合格）\n- ② 130/130 合格（TEST_TIER: quick）。カバレッジは合格（表の対象 0 件）\n- ③「省略（T2d で有効）」\n- ④「省略（--skip=e2e）」\n- 合計 71.4 秒",
    "npm test（SPEC/repo2）: test/unit と test/tools の 2 つのグロブで 130 件合格、10.2 秒。check の ② も同じ 2 つのグロブを使う。test/tools/fixtures はまだ無い（*.test.js の名前の混入なし）",
    "package.json:\n- version 0.1.0・type module・engines >=22、dependencies なし\n- devDependencies は exact で、T-020 の版（esbuild 0.28.2・typescript 7.0.2・@playwright/test 1.58.2・@types/node 22.20.7）\n- scripts は 03 §10.1 と同じ。lint だけが T1a-1 の形（tsc×3＋build --check-dist。check.mjs なし）。test のグロブはダブルクォートをエスケープしている",
    "package-lock.json: lockfileVersion 3。esbuild と typescript の全プラットフォームの optional のパッケージがある。ライセンスは MIT・Apache-2.0 だけ",
    ".gitignore の追記（dist/・coverage/・.devcert/・out/）と、既存の node_modules/・test-results/・playwright-report/ で、AC-T1a-12 の 7 つがそろう。.gitattributes は T1_spec §1.1 の 8 行そのまま。git check-attr で src・tools・test・package.json・tsconfig・playwright.config・tools/sim/x.js は eol=lf、*.png は binary",
    "本体のツリーで git ls-files -- dist coverage test-results out .devcert playwright-report は空（dist などを追跡していない）。git status --ignored で dist/・coverage/・test-results/・node_modules/ は無視（!!）",
    "tsconfig×3 の中身は guidelines §5.4・03 §10.1 と一致（lib・types・共通オプション・include。node の exclude は T1_spec §1.4 の一覧と同じ）。壊し試験:\n- tools/budget.mjs と test/e2e/smoke.spec.mjs に型エラー → tsconfig.node が検出\n- src/config/version.js で document を使う → tsconfig.core が検出（DOM の型が混ざらない）\n確かめた後、元に戻して tsc が通ることも確かめた",
    "作らないものを作っていない: tools/check.mjs・replay・portraitSheet・sim・dev・devcert が無い。boot.js に meta・bootFail・セーフモード・T1c の分（env・viewport・kv・__game）が無い。src は T1_spec §1.1 の 7 ファイルだけ",
    "規約:\n- 新しい .js・.mjs の 22 ファイルは、すべて 1 行目が // @ts-check（例外は申告済みの probe だけ）\n- @ts-ignore・any・innerHTML・eval・new Function は無い\n- default export は playwright.config.mjs だけ\n- src に console.* が無い\n- コメントは日本語、識別子は英語",
    "CSP の文字列は guidelines §4.2 と一致（makeCsp の literal のテストと実際の dist）。head の順と内容は 03 §5.6(1) と一致: charset → CSP → viewport-fit=cover → theme-color #0D1016 → apple-mobile-web-app-* → icon・apple-touch-icon 180・data URI のマニフェスト（start_url・scope なし）",
    "dist の SHA-256 は 52720d763373789623a686457ae0aae0863b36bb6cf05d66569db1e7f2fe7fbc で、開発者の値と一致。SOURCE_DATE_EPOCH=0 でも同じ SHA（buildTime が dist に入っていない。申告どおり）。build-report.json には版（node・esbuild・zlib）・sha256・大きさ・modules・importGraph がある",
    "playwright.config.mjs:\n- 03 §11.4 の 13 プロジェクトがある\n- 使っている devices の名前はどれも 1.58.2 にある（undefined が展開されて Desktop Chrome に化けることは無い）\n- ブラウザ・ビューポート・DPR は仕様どおり（pixel7 2.625、small 2・isMobile・hasTouch、file-edge は msedge）\n- E2E_PORT・reuseExistingServer:false・outputDir test-results",
    "tools/coverage.mjs の表は guidelines §7.1 と一致（core-base・save・fight・career・pure・core 全体）。判定の対象は src/ だけ",
    "tools/gate.mjs:\n- FIGHT_FILES は guidelines §7.3 の一覧と一致\n- git の呼び方（rev-parse --show-toplevel → diff --name-only -z HEAD と ls-files --others --exclude-standard -z）は AC-T1a-07 のとおり\n- --skip=e2e と CHECK_SKIP で、表に「省略」と出る",
    "tools/budget.mjs の値は guidelines §1.1 の表（Phase1〜3）と一致し、1 か所にある",
    "strings_ja.js の形は guidelines §6.5 T-12（{id,text,tags,vars}。画面の文言なので tone なし）と一致。version.js の定数は 03 §1.3（APP_VERSION・ENGINE_VERSION・SAVE_SCHEMA）と guidelines §1.1（PHASE）と一致。base.css は 03 §5.6(2) と一致"
  ],
  "notChecked": [
    "E2E は回していない（指示どおり）。AC-T1a-08・09・13 の Playwright の部分（4 プロジェクトの緑、test.fail の壊し試験、使用中のポートで失敗すること）は、コードを読んで確かめただけ。SPEC-04 も isAllowedUrl を Node から呼んで確かめただけで、ブラウザでの再現はしていない",
    "core.autocrlf=true の新しい clone からのビルドの SHA の一致（AC-T1a-02）は、自分では clone して確かめていない。SHA が開発者の値と一致することだけを確かめた（決定性の確認は DET の役目）",
    "serve.mjs を実際に起動して LAN の IPv4 の案内を見ることはしていない（ポート 5250 は使っていない）。SPEC-10 の --root の打ち間違えの repro も、自分では実行していない（コードを読んだだけ）",
    "SPEC-02 は GIT_DIR だけで再現した。GIT_INDEX_FILE・GIT_WORK_TREE だけが設定された場合と、実際の git のフックの中で回した場合は試していない",
    "テストを全部は読んでいない: serve.test.js の後半、coverage.test.js の後半、budget.test.js は流し読み。テストの充足（U1〜U8 の網羅、壊し試験）の判定はテックリードの役目",
    "TypeScript 7.0.2 と 6.0.3 で JSDoc の検査に差があるかは確かめていない",
    "SPEC/repo2 の中に、壊し試験で作ったフォルダ zz_out_victim1・zz_src_copy1・zz_out_nogit1 が残っている。SPEC/ の下には outer1（GIT_DIR の試験で汚れた使い捨てのリポジトリ）、bak2（戻し用の控え）、各ログ（check2.log・npmtest2.log・gate_gitdir_leak.log・out_victim.log など）がある。どれも scratch の中だけで、消していない。前の回の SPEC/repo・no_such_git_dir・victim1 などもそのまま残っている"
  ]
}
```

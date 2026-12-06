# verify:DET（ワークフローのエージェントの最終回答）

- 記録: wf_965e2c9d-a37 / agent-aad685c9a17259a4f
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T17:13:55.373Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）
- 同じラベルの試み: 2 回（このファイル名に __attempt が無ければ、最終回答の時刻が最も新しいもの）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "DET-01",
      "refuted": false,
      "specIssue": false,
      "severity": "high",
      "reason": "再現できた。手順: DET_verify\\repo へのジャンクション DET_verify\\link を PowerShell の New-Item -ItemType Junction で作り、PowerShell から Set-Location link で入った。\n\nリンク経由では、次のどれも出力なしで exit 0 になった。実パスでの結果を括弧に書く。\n- build.mjs --bogus（実パスでは 2）\n- coverage.mjs --bogus（実パスでは 2）\n- gate.mjs bogus（実パスでは 2）\n- serve.mjs --port 5245（起動せず、すぐ 0 で終わる）\n\ndist/index.html を外部 src の <script> に壊して確かめた。\n- build.mjs --check-dist --no-build: リンク経由では 0 で出力なし。実パスでは 1 で、LINT-01「外部 URL がある: https://example.invalid/x.js」と LINT-02 不合格が出る。\n- npm run lint: リンク経由では 0。lint の後も dist は壊れたまま。\n- npm run check -- --skip=e2e: リンク経由では 0 で、段の表を出さない。\n\n原因のプローブ（zz_main_probe.mjs）の結果:\n- argv[1] はリンクのパス、import.meta.url は実体のパスになる。\n- realpathSync(argv[1]) は import.meta.url と一致する。\n- 4 ファイルの isMain() は、path.resolve と小文字化しかしていない。\n\n重大度を high にした理由: 品質ゲートが黙って緑になる。外部通信を見つける dist の検査も素通りする。AC-T1a-07 の段の表も出ない。これは目安の「受け入れ基準を満たさない・外部通信」に当たる。\n\n到達しやすさ: 今の実パス（C:\\dev\\g_boxing と Temp）は再解析点ではないことを確かめたので、今の環境ではまだ起きていない。開発用のフォルダをジャンクションで移すような配置で起きる。\n\n直し方: 修正案の realpathSync 同士の比較で直る。開発者の担当の中で直せる。"
    },
    {
      "id": "DET-02",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現できた。先に対照を取った: ASCII のコピーで、TEMP は既定、ソースは LF のままにすると build.test.js は 41/41 で合格する。\n\n(a) リポジトリを「DET_verify\\空白 と 日本語\\repo」に置いた場合\n- build は SHA 52720d76… で同じ。\n- build.test.js は exitCode 3221226505（0xC0000409）で途中で落ちる（TAP で tests 14）。\n- npm run check -- --skip=e2e は、① 合格・② 不合格で exit 1。\n\n(b) ASCII のリポジトリで、TEMP・TMP だけを「DET_verify\\一時フォルダ」にした場合\n- 3 件が失敗する: ENOENT scandir …\\src、ERR_MODULE_NOT_FOUND …\\src\\config\\version.js、BuildError のテスト。\n- 一時フォルダの外に、文字化けした兄弟のフォルダ「荳譎ゅヵ繧ｩ繝ｫ繝」ができた。\n\n(c) 最小の再現\n- 1 行の fs.cpSync(<ASCII>, <日本語>/out, {recursive:true}) で Segmentation fault（exit 139）。\n\n重大度を medium に下げた理由:\n- 本番のコード（build.mjs）は cpSync を使っていない。\n- 失敗は赤で出る（偽の緑にはならない）。\n- 日本語のパスを求める AC は無い。今の環境（アカウント名・パスとも ASCII）では起きない。\n- ただしテックリードがこの観点に日本語のパスを明示している。テストが一時フォルダの外に書き込む汚染もある。\n\n直し方: テストの補助の再帰コピーに置き換えれば、開発者が直せる。仕様は cpSync を求めていないので specIssue ではない。"
    },
    {
      "id": "DET-03",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。手順: コピー（repo_crlf）の src の 7 ファイルを、冪等な変換（\\r?\\n→\\r\\n）で CRLF にした。\n\nビルドは正しい:\n- node tools/build.mjs の SHA は 52720d76…。\n- dist は LF のときのものと cmp で一致した（AC-T1a-02 は満たす）。\n\nテストは落ちる:\n- build.test.js の「改行が CRLF のコピーから作っても同じ SHA-256」が失敗する（tests 41 / fail 1）。\n- actual aca35f8a…、expected 52720d76…。\n- テストの .replace(/\\n/g,'\\r\\n') が、CRLF の木に \\r\\r\\n を作るため。\n\n重大度を medium から low に下げた理由:\n- 製品の振る舞いは正しく、テストが赤になるだけ（偽の緑ではない）。\n- 起きるのは、作業ツリーが git の外で CRLF になったときだけ。.gitattributes（src/** text eol=lf）と .editorconfig（end_of_line=lf）の両方が LF に固定していて、今の作業ツリーの src にも CRLF は無い。\n- 直しは正規表現 1 つ。\n\n開発者が直せる（修正案の冪等な変換）。"
    },
    {
      "id": "DET-04",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。手順:\n- DET_verify\\outer で git init し、OUTER.txt を GIT_COMMITTER_DATE=2001-02-03T04:05:06Z でコミットした。\n- outer\\inner に .git を含めずにコピーした。\n- inner で SOURCE_DATE_EPOCH を外して node tools/build.mjs を打った。\n\n結果:\n- exit 0。「buildTime 2001-02-03T04:05:06.000Z（git）」と表示され、build-report.json も同じ値で buildTimeSource は 'git'。\n- git rev-parse --show-toplevel は outer、--show-prefix は inner/。\n- dist の SHA は 52720d76… のまま変わらない（今は buildTime を dist に埋めていないため）。\n\nspecIssue にした理由:\n- resolveBuildTime は、03 §10.2 の「最後のコミットの時刻」を文字どおりに実装している。今の時刻を黙って使ってはいない（テックリードの基準は守っている）。\n- 直し方の選択が仕様の判断になる。\n  - 修正案の「toplevel ≠ root なら BuildError」は、AC-T1a-07 と gate.mjs:87-100 が明示して扱っている「根が toplevel の下にある」配置を拒むので、そのままは採れない。\n  - 代わりの守りとして git log -1 --format=%ct -- . を試した。inner では空になり、BuildError に倒せる。ただし意味が「HEAD の時刻」から「根の下に触れた最後のコミットの時刻」に変わる。\n  - git ls-files --error-unmatch package.json の守りは、今の本物のリポジトリで package.json がまだ追跡されていない（S-009）ので、今は壊れる。\n- 03 §10.2 で、どれを「このプロジェクトの最後のコミット」とするかの定義が要る。\n\n重大度を low にした理由: 今は build-report と表示にしか効かない。効くのは T1c で __BUILD_TIME__ を埋めてから。置き場所が珍しい（git の外のコピーを別のリポジトリの中に置いたとき）。\n\n開発者の申告（「git の無いコピーでは SOURCE_DATE_EPOCH を付けないと通らない」）は、この配置では不正確。"
    },
    {
      "id": "DET-05",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現できた。手順:\n- 子のプロセスが 'あいう' の UTF-8 を、1 バイトと残りに分けて 200ms 空けて書く。\n- これを gate.mjs の runProcess で受けた。\n\n結果:\n- output は \"���いう\" で、符号位置は fffd fffd fffd 3044 3046。\n- チャンクごとの buf.toString('utf8') が原因。\n\n重大度は low でよい:\n- gate.mjs は output を表示と連結にしか使っていない（stageUnit の 314・328 行）。\n- 合否は終了コードとカバレッジの判定で決まるので、段の判定は変わらない。\n\n開発者が直せる（setEncoding('utf8') か StringDecoder）。"
    },
    {
      "id": "DET-06",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現できた。SOURCE_DATE_EPOCH を 3 通りにして、dist の SHA を比べた。\n- 0\n- 1796000000\n- 無し（git の 2026-12-04T16:03:50Z。私のコピーの HEAD は 840e979 で、レビュアーの HEAD とは違うので git の時刻も違う）\nどれも SHA は 52720d763373789623a686457ae0aae0863b36bb6cf05d66569db1e7f2fe7fbc で同じだった。dist に '1970-01-01' と '2026-12' は 0 件。src から __BUILD_TIME__ を参照するところは無い。\n\nテストの状況:\n- build.test.js の 2 回ビルドのテストは、両方とも ENV={SOURCE_DATE_EPOCH:'86400'} で回す。\n- git の道は、偽の runGit（gitOk・gitFail）による単体テストでしか確かめていない。\n\nspecIssue にした理由: dist に埋める（__game.version.build）のは T1c の範囲（AC-T1c-01）なので、T1a-1 の開発者は仕様どおりに作っても、buildTime の決定性を dist で示せない。T1a-1 の間は build-report.json だけで見る、という注と、T1c への申し送りが要る。\n\n開発者の側でできる部分: SOURCE_DATE_EPOCH を外し、コミットのある一時の git リポジトリで 2 回ビルドして、buildTimeSource='git' と build-report の buildTime が一致することを見るテストは、今でも足せる。\n\n検証で作って消していないもの（すべて scratchpad の DET_verify の下）:\n- ジャンクション link（→ repo）\n- build.test.js が作った文字化けのフォルダ 荳譎ゅヵ繧ｩ繝ｫ繝\n- cp1・outer・repo_crlf・「空白 と 日本語」の各コピー\n- repo\\zz_main_probe.mjs\n- scripts\\split_*.mjs"
    }
  ]
}
```

## 最後のテキスト

Now `npm run lint` and `npm run check -- --skip=e2e` via the junction with the broken dist.

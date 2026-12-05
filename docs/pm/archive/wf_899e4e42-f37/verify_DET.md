# verify:DET（ワークフローのエージェントの最終回答）

- 記録: wf_899e4e42-f37 / agent-a32fc18ac9b4a1647
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-04T23:01:29.473Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "DET-01",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（自作の DET_verify/tools/v_det01.mjs で、コピーの DET_verify/repo/tools/gate.mjs を det01_w2 で実行）。git の根「mono repo」の下の game/ に、追跡していない src/core/fight/x.js を置いた。projectRoot が実体の綴り（game）なら {ok:true, paths:[x.js]} で full になる。'GAME'・'Mono Repo/Game' の綴りでは {ok:true, paths:[]} になり、理由を出さずに quick になる。親だけが大文字（MONO REPO/game）なら full。path.win32.relative は大文字小文字を区別せずに比べるが、残りの部分は打った綴りのまま返す。そのため接頭辞 'GAME/' が git の出力 'game/…' と合わない。Node は打った綴りを import.meta.url に残す（probe_dir で確かめた）ので、PROJECT_ROOT も打った綴りになる。T1a-1（pre/tools/gate.mjs、det01_w3）でも結果は同じで、前からある穴。\n8.3 の綴り（long name dir 2 → LONGNA~2、プロジェクトの根 = git の根）: T1a-2 は ok:false で full に倒れるが、理由の文が「作業ツリーの外」で誤っている。T1a-1 は {ok:true, paths:[]} で黙って quick だった。T1a-2 で安全側に変わった。\n重大度を low に下げる理由: このプロジェクトは git の根 = プロジェクトの根なので、この形では起きない。SOLO を大文字で呼んでも full になることを確かめた。黙って quick になるには、3 つの条件がそろう必要がある。プロジェクトが git の根より下にあること、その下の部分の綴りが違うこと、node で直接呼ぶこと。同じ種類の TL-01 も low（DEF-001 は S3）。\nspecIssue でない理由: AC-T1a-07 の本文は「試合のファイルが変われば full、分からなければ full」と定める。接頭辞の外し方は実装の問題なので、開発者が直せる（--show-prefix・--relative・win32 で大文字小文字を区別せずに照合する、など）。前のレビューの DET-01（後回し）は「黙って緑にはならない」ことを根拠にしていた。今回は黙って quick になるので、その決定には当たらない。\n再実行していないもの: CLI の全体（node tools/gate.mjs check）と npm の場合。"
    },
    {
      "id": "DET-02",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した。DET_verify/repo で、TEMP=TMP=ジャンクション（tmp_jn1 → tmp_real1）にして、node --test で gate.test.js と serve.test.js を回した。tests 48・fail 3 で、落ちたのは指摘の 3 件（gate.test.js 367・381、serve.test.js 217）。ログは DET_verify/det02_jn_after.log。T1a-1 の clone（DET_verify/pre、HEAD 40eede0）も 45 件中 fail 3 で同じ 3 件（det02_jn_pre.log）。TEMP=8.3 の短い名前（LONGNA~2）でも、同じ 2 ファイルで fail 3（det02_short_after.log）。既定の TEMP では 48/48 で緑。\n3 件の内訳: gate の 2 件は DET-01 と同じ原因。テストは os.tmpdir() の綴りのまま projectRoot に渡すが、git は実体の綴りを返す。T1a-2 では ok:false の安全側（full、理由の文は誤り）に変わったので、quick や {ok:true} を期待する検査が落ちる。serve の 1 件はテストの入力だけの問題。projectRoot に無いパス 'sub-not-project' を渡しているため、canonicalPath が実体に直せずジャンクションの綴りのまま残り、「根の上」と判定されない。本番では PROJECT_ROOT が存在し、canonicalPath で両側とも実体の綴りに直るので当たらない。\n重大度を low に下げる理由: 落ちるのは TEMP がジャンクションか 8.3 の環境だけで、このマシンの既定では起きない。T1a-1 からあり、T1a-2 で悪くなっていない。本番の動きは安全側か影響なし。\nspecIssue でない理由: 開発者が直せる（テストの一時フォルダの根を realpathSync.native で実体の綴りにする、DET-01 を直す）。\n実行していないもの: 8.3 の TEMP での npm test 全体（回したのは 2 ファイルだけ）。"
    },
    {
      "id": "DET-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。DET_verify/amp&dir1/repo（node_modules は DET_verify/repo へのジャンクション）で実行した。node tools/check.mjs は終了コード 0 で、LINT-01〜14 は合格（det03_checkmjs.log）。npm run lint は終了コード 1 で、tsc の起動のところで「Cannot find module '…\\DET_verify\\typescript\\bin\\tsc'」になる。パスが '&' で切れていて、node_modules/.bin/tsc.cmd の shim と cmd.exe の制約による（det03_lint.log）。HEAD の package.json の lint も tsc を .bin 経由で呼んでいる（git show で確かめた）ので、前からある問題。T1a-2 で足した check.mjs そのものは通る。\nspecIssue=true の理由: lint の script の文は 03 §10（1898 行）にそのまま定められていて、AC-T1a-07・guidelines §10 では check の ① はその lint を回すことになっている。開発者が仕様どおりに作ると、npm run lint は '&' を含むパスで必ず落ちる。gate の ① だけ tsc を node で直接呼んでも、npm run lint そのものは直らない。直すなら tsc の呼び方を変える（仕様の文の直し）か、手順に「パスに & を含めない」と書く必要があり、どちらもテックリードが決めること。\n重大度は low のまま: プロジェクトの置き場所は C:\\dev\\g_boxing に決まっていて、黙って緑にはならず赤で止まる。\n再実行していないもの: '&' のパスでの npm run check の ①・②、T1a-1 の lint の実際の実行（script の形が同じことだけ確かめた）。"
    }
  ]
}
```

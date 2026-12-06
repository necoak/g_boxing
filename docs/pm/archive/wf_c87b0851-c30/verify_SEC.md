# verify:SEC（ワークフローのエージェントの最終回答）

- 記録: wf_c87b0851-c30 / agent-a39adb1809837868a
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T03:33:03.969Z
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
      "reason": "再現した（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC_verify\\work\\sec01.cjs。text.js を esbuild で IIFE にし、about:blank に入れた）。Playwright の WebKit（webkit-2248、UA Version/26.0）では、normalizeName('a'+U+D800+U+FEFF+'b') が [61 d800 feff 62] を返し、isStoredNameValid も true になる。Chromium 145 では [61 62] と false。後続の単位を BMP の全部で調べると、上位のサロゲートが残るのは fc00-ffff（1024 個）だけで、Chromium は 0 個。原因は JSC の正規表現の JIT（sec01b.cjs）: JSC_useRegExpJIT=false か JSC_useJIT=false で起動すると直る。JIT ありでは /\\p{Cs}/u が D800+E000 に true、D800+FC00 と D800+FEFF に false を返す（後続の単位の判定が (c & 0xDC00) == 0xDC00 のように見える）。u フラグの無い案（否定の先読みと後読み）は、JIT ありでも正しく除いた。実装の正規表現（\\p{Cs}＋u フラグ）は開発者が選んだものなので、仕様の穴ではない。追記 ⑤ で後読みは使ってよく、AC-T1b-08 を WebKit で満たす直し方が仕様の中にある。そのため specIssue=false。重大度は high から medium に下げる。理由は 3 つ: (1) 再現は Windows 用の Playwright WebKit で取ったもの。JIT のコードは CPU ごとに作るので、iPhone（ARM64）の Safari で起きるかは確かめていない（notChecked）。(2) 発火には孤立した上位のサロゲートが入力に要る。ふつうの入力や IME では作れず、名前の欄に入るかは確かめていない。(3) 保存した名前で試合を作り直すので、再生の決定性には響かない。影響は V3 の判定がエンジンで変わることと、AC-T1b-08 が WebKit で成り立たないことに限られる。ただ、主な対象のエンジンで AC が崩れ、Node だけのテストでは捕まえられないので、low ではない"
    },
    {
      "id": "SEC-02",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC_verify\\work\\sec02.mjs・sec02w.cjs）。入力は 'a' のあとに U+0301 と U+0316 を交互に並べたもので、N は結合文字の数。Node では N=10k が 56 ms、20k が 225 ms、40k が 901 ms で、ほぼ 2 乗で伸びた。normalize('NFC') だけでも 822 ms かかるので、原因は NFC の並べ替え。WebKit では 10k が 199 ms、20k が 634 ms、40k が 2,506 ms だった。無害な 100 万字は Node 13 ms・WebKit 17 ms。同じ ccc の結合文字 100 万字は 33 ms、1000 個ごとに starter を挟んだ 100 万字は 625 ms で、遅くなるのは非 starter が数万続く、わざと作った入力だけ。テックリードの観点「100 万字で 1 秒以内」は、わざと作った入力では成り立たない。開発者のテスト（text.test.js:217、'あい'×500,000）は無害な入力しか測っていない。specIssue=true とした: T1_spec §2.1 ⓪ は「除く → NFC → 空白 → 切る」で入力全体に NFC をかける順を決めており、④ が上限を置くのは書記素を数える所だけ。NFC の前の長さの上限も、入力欄の maxlength も、docs には無かった（grep で 0 件）。出力を変えずに上限を置くには ccc と NFC_QC の表が要り、JS の正規表現では取れないので、仕様どおりの開発者には直せない。上限を入れると極端な入力の出力が変わるので、仕様で決めることになる。重大度は high から medium に下げる: D3 では normalizeName を通るのは自分の入力欄の文字列だけで、保存・読み込みの検査（isStoredNameValid）は長さ 64 を先に見るので、他人のファイルでは起きない。自分の手で止めるだけで、データは壊れない。表題の「数万字で数十分」も言い過ぎで、40k で WebKit 2.5 秒、数分かかるのは 10 万〜100 万字から"
    },
    {
      "id": "SEC-03",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1b\\SEC_verify\\work\\sec0306.mjs）。Node の \\p{Bidi_Control} は 61c・200e・200f・202a-202e・2066-2069 の 12 個。normalizeName が残すのは U+061C だけで、isStoredNameValid('a'+U+061C+'b') も true になった。実装は guidelines §4.3 D3・§4.4 V3 と T1_spec の一覧どおりで、一覧に U+061C が無い。仕様の穴なので specIssue=true。U+061C は、除いている U+200F と同じ働きの書式の文字だが、害は表示で記号の向きが変わる程度なので low。補足: T1_spec §2.7 の F1 の凍結の一覧に text.js は入っていない。指摘の「F1 の凍結の前に決める」は正確でない。ただ V3 を厳しくすると既存のセーブが拒否されうるので、セーブの形式が固まる（T3）前に決めるのがよい"
    },
    {
      "id": "SEC-04",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（sec0306.mjs）。normalizeName(U+200B) は長さ 1、normalizeName(U+3164×3) は長さ 3 で、どちらも isStoredNameValid が true。'a'+(U+0301・U+0316)×31+U+0301 は、NFC で長さ 63・1 書記素になって通る。Default_Ignorable_Code_Point の 1 字だけの名前のうち、'' にならないものは 4,162 個で、指摘と同じ。D3 は除く文字を Cc・双方向の制御文字・U+FEFF・孤立したサロゲートに限っているので、仕様どおりの振る舞い。D3 の「空になったらおまかせ名」は、見えない文字だけの名前を想定していない（仕様の穴）。直すなら企画と 04 の判断が要るので specIssue=true。害は表示が空に見えることや、上下の行に重なることくらいで、データや決定性は壊れないので low。T1b の範囲で直さなくてよい（T8a か、仕様を決めた後）"
    },
    {
      "id": "SEC-05",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した（sec0306.mjs）。deriveSeed(NaN|'abc'|0|codeToSeed('bad')=null,'fight',1) は、どれも 3027948625 になった。2^53+2 と 2 も同じ値（353149731）になる。deriveSeed(1.5,…) は投げない。hash32() と hash32('') は同じ値（1243704369）で、hash32(1,'fight',1) === hash32('1','fight','1') は true。実装は 03 §3.1 の定義（03 の 971 行 `hash32(worldSeed >>> 0, stream, ...ids)`、安全な整数を 10 進の文字列にする）を写したもの。ゴールデン値にも worldSeed −1・4294967301 の例があり、>>> 0 で丸めるのは仕様の意図。直すには仕様を変えるので specIssue=true。世界シードは内部の値（読み込みは V3 で検査する）で、衝突が起きるのは呼ぶ側の誤り（codeToSeed の null を確かめずに渡す、など）のときだけ。セキュリティの害は無いので low。ただし T1_spec §2.7 で seeds と hash の定義と API は T1b の完了で F1 として凍結される。worldSeed の検査を足すか、数と数字の文字列が同じ鍵になることを JSDoc と 03 に書くかは、T1b を閉じる前にテックリードが決める必要がある"
    },
    {
      "id": "SEC-06",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（sec0306.mjs）。int(Symbol('x'),1) は TypeError（code なし、Cannot convert a Symbol value to a string）になった。toString で投げるオブジェクトでは、その Error がそのまま出た。どちらも、T1_spec §2.1 の細目と AC-T1b-05（安全な整数でない境界は InvariantError）の書き方に反する。原因は、rng.js:67 の誤りの文に lo・hi を `${}` でそのまま埋め込んでいること。typeof か Number.isFinite で確かめてから書けば、開発者が直せる（specIssue=false）。int('山田太郎',1) の文に「lo=山田太郎」が入るのも確かめた。ただ guidelines §5.7 が禁じているのは画像のバイト列とセーブの全文で、名前は挙げていない。記録は端末の中だけで外に送らず、core が利用者の文字列を int に渡す経路も無い。「利用者の文字列が記録に残る」は根拠が弱い。乱数を引く前に投げるので列はずれず、起きるのはプログラムの誤りのときだけなので low"
    }
  ]
}
```

## 最後のテキスト

Meanwhile, read the spec sections and the other source files.

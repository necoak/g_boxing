# verify:BREAK（ワークフローのエージェントの最終回答）

- 記録: wf_dce9ba70-66b / agent-adc61a5b12f6708d9
- フェーズ: Verify
- 最終回答の時刻（記録の timestamp、UTC）: 2026-12-05T09:22:27.539Z
- 書き出し: tools/workflows/export_agent_results.mjs（記録から機械的に取り出したもの。内容は手を加えていない）

## 構造化された回答（StructuredOutput）

```json
{
  "verdicts": [
    {
      "id": "BREAK-01",
      "refuted": false,
      "specIssue": false,
      "severity": "high",
      "reason": "再現した。作業場所は BREAK_verify（C:\\Users\\necoak\\AppData\\Local\\Temp\\claude\\89fc2101dad3325e\\0e70331e-0ae2-41c4-91a9-d76876de09a9\\scratchpad\\wf\\impl_T1a-3\\BREAK_verify）。repo は今の作業ツリーのコピー（npm ci 済み）、before は HEAD 8ad2db6 の git archive。\n- lintFile で確かめた（vprobe.mjs、出力は vprobe_out2.txt）。const g = { ...globalThis }; export const r = g.global.Math.random(); は、今は何も出ず、前は Math.random が出る。{ ...self } と g.Date.now() も同じで、今は出ず、前は Date.now が出る。\n- lint 全体でも確かめた。コピーの src/core/types.js の終わりに指摘と同じ 2 行を足すと、次がすべて exit 0 だった: check.mjs、tsc×3、build --check-dist（SOURCE_DATE_EPOCH は固定）。同じ 2 行で before の check.mjs は exit 1 で、types.js:325 の Date.now と Math.random が出た（b01_check_now.txt・b01_check_before.txt）。\n- Node で確かめた。{...globalThis} のキーには global と performance が入る。Math は列挙されないので g.Math は undefined で、(g.window ?? g.global).Math.random() が数を返す。\n\n欠陥は 2 つある。\n(a) 識別子 globalThis・self・global の禁止を、spread の形ですり抜ける。check_graph.mjs:38 の後読み (?<![\\w$.]) が、\"...\" の最後の点をメンバーの \".\" と読むため。T1_spec v0.9.13 m-15 の「識別子 globalThis を使わない」に反するので、開発者が直すもの。\n  - 指摘の案 (?<![\\w$])(?<!(?:^|[^.])\\.) を一時的に入れて確かめた（tryfix01.mjs）。{...globalThis}・{...self}・[...globalThis.x] が落ちた。\n  - 同じ案を入れたまま全部のテスト（552 件）と check.mjs を流すと、緑のままだった（vmut.mjs の spread-fix）。\n(b) o.Math.random() のように、プロパティ名の Math・Date・Intl が見えなくなった。前は \\bMath\\s*\\.\\s*random で落ちていたが、pureGlobalHits の (?<![\\w$.]) で見なくなった。(a) を直しても o.Math.random() は通ったまま。仕様の文は識別子のことしか書いていないので、.Math・.Date・.Intl も落とすかはテックリードが決めてよい。\n\n和らげる要素:\n- 書くにはわざと作った形が要る。\n- self・top・global は tsc core が TS2304 で止める（types: []・lib ES2022 で確かめた）。globalThis は ES2022 の lib にあるので tsc を通る。\n\n重大度を high にした理由: ② が持ち込んだ後退で、締めるはずの網が狭まった。lint 全体が緑のまま通り、仕様の明文にも反する。\n仕様への提案（テックリード）: AC-T1a-15 の落ちる入力に { ...globalThis } と、それを経由した .global.Math.random() を足す。"
    },
    {
      "id": "BREAK-02",
      "refuted": false,
      "specIssue": false,
      "severity": "high",
      "reason": "再現した。\n- lint 全体で確かめた。コピーの src/app/boot.js の終わりに「// @ts-expect-error …」と export const probeV = function () {} / 1 + fetch(location.hash.slice(1)) / 1; を足した。今は次がすべて exit 0 だった: check.mjs、tsc×3、build --check-dist（SOURCE_DATE_EPOCH は固定）。dist には function(){}/1+fetch(location.hash.slice(1))/1 がそのまま入っていた。\n- before で同じものを流すと、check.mjs は exit 1（boot.js:78 の fetch(）、--check-dist も exit 1（fetch(）だった（b02_*.txt）。\n- lintFile だけでも確かめた。function () {} / 1 + fetch(u) / 1 と {} / 1 + fetch(u) / 1 は、今は何も出ず、前は fetch( が出る（vprobe_out2.txt）。\n\n原因:\n- lexPunct は \"}\" の後の \"/\" を正規表現と読む。この読み違いは前からある。\n- ② で jsRuntimeView が正規表現の中身を空白にし、LINT-01 はソースでも dist でもその形だけで見るようになった。そのため API の行（fetch( など）まで隠れる。\n\n開発者が直せる: API の行を、② の前と同じく view.code（dist では script の本文を書いたとおり）にも当てればよい。仕様の穴ではない。\n補足（テックリード向け）: 読み違えた範囲の中の URL の形（{}/1+'//evil.example'/1）は、code の形に戻すと '\\\\d' などで誤検知が出る。こちらを塞ぐには、\"}\" が式か文かを見分ける必要がある。\n\n和らげる要素:\n- わざと作った式が要る。\n- tsc の TS2362 を避けるため @ts-expect-error が要る。\n- 実行時は CSP の connect-src 'none' が止める。\n同じ根の既存の穴: LINT-08 の {} / 1 + Math.random() / 1 は前も今も通る。\n\n重大度を high にした理由: ② が持ち込んだ後退で、外部通信の網のソースと dist の 2 段が同時に外れ、lint 全体が緑になる。"
    },
    {
      "id": "BREAK-03",
      "refuted": false,
      "specIssue": true,
      "severity": "medium",
      "reason": "再現した（vprobe_out2.txt）。\n- const id = (s) => s[0]; の後の id`\\x2f\\x2fevil.example/a.png` と id`\\x5c\\x5cevil.example/a.png` は、今も前も LINT-01 が出ない。\n- 同じ中身をタグ無しのテンプレートにすると、今は //evil.example が当たる。\n- Node で確かめると、タグの関数は戻した文字を受け取る。値は //evil.example/a.png と \\\\evil.example で、後者を new URL(…+'/a.png', 'https://app.example/') に通すと https://evil.example/a.png になった。\n\n実装は T1_spec §1.1 T1a-3 ② の 35 行（「ほかのタグは確かめられないので安全の側に倒す」＝書いたとおりに数える）のとおり。fixture の ac15_runtime_good.js:7（tag`\\x5c\\x5cevil.example`）は、この見逃しを通る入力として固定している。\n仕様の前提が誤り: 書いたとおりの文字を返すのは String.raw だけで、ほかのタグは strings[i]（戻した文字）を受け取る。書いたとおりだけで数えるのは安全の側ではない。開発者が仕様どおりに作っても直らないので specIssue とした。\n直し方の案（テックリード）: 書いたとおりと戻した文字の両方に当てる。String.raw とわかる形だけは、書いたとおりだけでよい。\n前（何も戻さない）も見逃していたので、後退ではない。エスケープはわざと書く必要があり、実行時は CSP の img-src が止める。そのため重大度は medium にとどめた。"
    },
    {
      "id": "BREAK-04",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した。自分で書いた変異の道具（vmut.mjs）で確かめた。変異ごとに、全部のテスト（test/unit と test/tools の 552 件）と check.mjs を流した（vmut_out.txt）。\n- 生き残った変異（552 件が通り、check も 0）: REGEX_AFTER_WORDS から 'await' を消す、'case' を消す、isTagPosition の文字の組から \"`\" を消す。\n- 対照: 'typeof' を消すと「タグの見分け」が落ちる（KILLED）。テストにある語だけが守られている。\n- テストの題は「\"`\" の後のテンプレートはタグ付き」と書いているが、中身は f`a${`b`}c` だけ（b は \"${\" の後）。テンプレートの直後のテンプレートの例は無い。\n\n今の実装は正しい。await `\\x2f\\x2fevil…` と case `\\x2f\\x2f…`: は、今は LINT-01 に当たる。\nそれでも、1 語の後退でタグ無しをタグ付きと読み違え、書いたとおりに数えるようになり、AC-05 のエスケープの URL が黙って抜ける。guidelines §7.5 の壊し試験（落ちなければ不足）に当たる。\n直し方: 期待を手で書いたキーワードごとの例と、テンプレートの直後のテンプレートの例を足す。テストは開発者の担当のパスの中。"
    },
    {
      "id": "BREAK-05",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（vmut_out.txt）。次の変異は、どれも 552 件が通り、check も緑だった:\n- 行の継続から U+2029 を外す\n- \\x の 16 進を小文字だけにする\n- \\u の 4 桁を小文字だけにする\n- 1 文字のエスケープを n・t だけにする（\\b・\\f・\\r・\\v を外す）\n- 古い 8 進の 4〜7 を外す\n- \\u{…} の 10FFFF の上限を外す\n\n今の実装は大文字を拾う。'\\x5C\\x5Cevil.example' と、大文字の \\u の 4 桁の形は、今は LINT-01 に当たり、前は出ない（vprobe_out2.txt。最初の vprobe_out.txt は、入力を作り損ねた行があるので使わない）。\nfixture とテストで大文字があるのは \\u{5C} の波括弧の形だけで、\\x と \\u の 4 桁は小文字か数字だけ。\n訂正: L29（終わりのバックスラッシュで 2 を返す）は等価な変異で、穴ではない。どちらの戻り値でもループが終わり、put('') は何も足さない。\n\\xHH・\\uHHHH は AC-05 が名前を挙げた入力なので、重大度は medium。直し方: 大文字の 16 進と、バックスラッシュ + U+2029 の例を、期待を手で書いて足す。"
    },
    {
      "id": "BREAK-06",
      "refuted": false,
      "specIssue": false,
      "severity": "medium",
      "reason": "再現した（vmut_out.txt）。次の変異は、どれも 552 件が通り、check も緑だった:\n- PURE_FORBIDDEN から 'global' を消す\n- check_dist の http-equiv の引用符の組から \"`\" を消す\n- computedImports の import\\s*\\( を import\\( にする\n\n今の実装はどれも拾う（vprobe_out2.txt）: global['Math'].random()、el.setAttribute(`http-equiv`, x)、await import (url)、改行を挟んだ import(。\n後ろの網があるかは分かれる:\n- global は tsc core が TS2304 で止める（types: []・lib ES2022 で確かめた）。この 1 つは実害が小さい。\n- テンプレートで囲んだ http-equiv（SEC-05・QR-038。DOM で作る meta refresh は CSP では止まらない）と、test/unit の import (url) には、後ろの網が無い。\n直し方: 期待を手で書いた入力を足す。fixture とテストは開発者の担当のパスの中。"
    },
    {
      "id": "BREAK-07",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（vmut_out.txt）。次の変異は、どれも 552 件が通り、check も緑だった:\n- isPureModule・layerOf の '.calc.js' を 'calc.js' にする\n- isCalc の 'src/' の頭を外す\n- matchesPattern の ^ を外す\n\nMATRIX の calc の行は src/ui/x.calc.js と src/platform/x.calc.js だけで、match・core・portrait・app の x.calc.js の行と、xcalc.js の否定の例が無いことも確かめた。\nどの変異も、当てる範囲が広がる向き（誤検知の側）に壊れる: xcalc.js を純粋とみなす、a/tools/x.mjs を対象にする、など。見逃しの穴にはならないので low。"
    },
    {
      "id": "BREAK-08",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（vmut_out.txt）。次の変異は、どれも 552 件が通り、check も緑だった:\n- Date.now の表示の名前を変える\n- MEMBER_AFTER の頭の \\s* を外す\n- SUBSCRIPT_AFTER の ?. を外す\n- dist のコメントの印を除かない\n- 同じ誤りの重複を除かない\n\ncheck.test.js:226-243 が表示の名前を比べるのは、17 件のうち 0・3・4・9・10・13・14・16 番だけだった（読んで確かめた）。\nどの変異でも誤り自体は出る。変わるのは表示の名前、表示の重複、または誤検知の側（コメントの //host に当たる）なので、網の穴ではない。そのため low。"
    },
    {
      "id": "BREAK-09",
      "refuted": false,
      "specIssue": false,
      "severity": "low",
      "reason": "再現した（vmut_out.txt）。次の変異は、どちらも 552 件が通り、check も緑だった:\n- lexTemplate の \"\\\" の後の st.i += 2 を += 1 にする\n- PAREN_BEFORE_STATEMENT から 'for' を消す\n\nHEAD の tools/check.mjs にも同じコードがあることを確かめた（148 行の PAREN_BEFORE_STATEMENT と 266 行の st.i += 2）。T1a-2 からある穴で、① で移しただけ。\nただし ② の jsRuntimeView は、字句の文字の部分の境目（literals）をそのまま使う。テンプレートの中のエスケープした \"`\" を読み違えると、戻す範囲がずれる。\n既存の穴なので low。T1a-3 で直すかはテックリードが決める。"
    },
    {
      "id": "BREAK-10",
      "refuted": false,
      "specIssue": true,
      "severity": "low",
      "reason": "再現した。src/core/x.js として const { normalize } = String.prototype; export const n = normalize.call(s, 'NFC'); を流すと、今も前も LINT-08 は何も出ない（vprobe_out2.txt）。\n仕様（T1_spec §1.1 の BREAK-09 の行、guidelines §5.2）は「.normalize は、呼ばない参照と ?. を含めて text.js だけ」と、\".\" の付いた形しか書いていない。実装はそのとおりなので、仕様の穴とした。\nわざと書く必要があり、確かめた範囲では T1b の src/core にこの形は無いので、low。\n開発者の questions（s['normalize'] など）は読んでいないので、内容には触れない。"
    }
  ]
}
```

## 最後のテキスト

Now let me check tsc behavior for `global` and `top` in the core project.

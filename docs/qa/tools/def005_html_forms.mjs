// DEF-005 の完了の確かめ（T1a-5a の DoD、D-071）: src の .html の検査（LINT-09・LINT-01）が、属性値の中にコメントの字面がある
// タグで 4833723 から後退していないかを、写しどうしで比べる。依存なし（lintFile は各写しの tools/check.mjs のもの）。
//
// 使い方: node docs/qa/tools/def005_html_forms.mjs <4833723 の写しの根> <比べる写しの根>
//   入力ごとに、LINT-09 と LINT-01 の誤りの文を古い写しと新しい写しで比べ、古い方にだけある文があれば「後退」。
//   写しは tools/ の .mjs だけでよい（`git show 4833723:tools/<名前>` で 12 個を書き出す）。ただし tools/check_graph.mjs が
//   esbuild を import するので、写しの根から node_modules の esbuild が引ける所に置く（リポジトリの下に置くか、写しの根に
//   リポジトリの node_modules を指すジャンクションを作る。ジャンクションは消さない〔S-019〕）。引けないと ERR_MODULE_NOT_FOUND。
//   合格: 後退 0（増えたものは許す。T1a-4 で style・text/plain の script・textarea・title の中の "<!--" が後ろを隠さなくなった分）。
//
// 入力は 2 組（どちらも 2026-12-06 の T1a-4 の DoD で使ったものの写し。数はそのときの再現）:
//   TL20: テックリードの 20 形（docs/tech/reviews/code_T1a-4_2026-12-06.md §2.3。doctype と body で包んで流す）。
//         4416755 では LINT-09 が 7 形で後退、4 形で増えた。
//   QA16: リードQA の 16 入力（LINT-09 の 12 と LINT-01 の 4。そのまま流す）。4416755 では 8 形で後退
//         （LINT-09 のイベント属性 6、LINT-01 の meta refresh と link rel=preconnect の 2。LINT-01 の残る 2 つ
//         〔コメントの無い meta refresh、属性値にコメントがある a の外の URL〕は今も落ちる対照）。
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [oldRoot, newRoot] = process.argv.slice(2);
if (!oldRoot || !newRoot) throw new Error('古い写しの根と新しい写しの根を渡す');
const L = async (r) => {
  try {
    return (await import(pathToFileURL(path.join(r, 'tools', 'check.mjs')).href)).lintFile;
  } catch (e) {
    throw new Error(`${r} の tools/check.mjs を読めない（esbuild が引けない所に写しを置いていないか。使い方の注を見る）: ${e && e.message}`);
  }
};
const oldLint = await L(oldRoot);
const newLint = await L(newRoot);

const TL20 = [
  '<!-- x --!><a onclick="x()">a</a>',
  '<!--><a onclick="x()">a</a>',
  '<!---><a onclick="x()">a</a>',
  '<!-- 閉じない <a onclick="x()">a</a>',
  '<a title="<!--" onclick="x()">a</a>',
  '<!-- <a onclick="x()"> --><a target="_blank" href="#">b</a>',
  '<a href="javascript:x()">j</a>',
  '<a title="x<!--y-->" onclick="x()">a</a>',
  '<a title="x<!--y-->" target="_blank" href="#">b</a>',
  '<a title="x<!--y-->" href="javascript:x()">j</a>',
  '<a title="<!-- y -->" onclick="x()">a</a>',
  '<a title=\'x<!--y-->\' onclick="x()">a</a>',
  '<a title="x<!--y--!>" onclick="x()">a</a>',
  '<a title="x<!---->" onclick="x()">a</a>',
  '<a title="x<!--" class="y-->" onclick="x()">a</a>',
  '<div title="a<!--b-->c" onmouseover="x()"></div>',
  '<style>/* <!-- */</style><a onclick="x()">a</a>',
  '<script type="text/plain"><!--</script><a onclick="x()">a</a>',
  '<textarea><!--</textarea><a onclick="x()">a</a>',
  '<title><!--</title><a onclick="x()">a</a>',
];
const QA16 = [
  '<a onclick="x()">a</a>', '<a href="javascript:void 0">x</a>', '<a href="#a" target="_blank">x</a>',
  '<a title="x<!--y-->" onclick="x()">a</a>', '<div title="a<!--b-->c" onmouseover="x()"></div>',
  '<a title="x<!--y--!>" onclick="x()">a</a>', '<a title="x<!---->" onclick="x()">a</a>',
  "<a title='x<!--y-->' onclick='x()'>a</a>", '<a title="x<!--y" data-a="z-->" onclick="x()">a</a>',
  '<a title="x<!--y-->" href="javascript:void 0">a</a>', '<a title="x<!--y-->" target="_blank" href="#a">a</a>',
  '<a title="<!--" onclick="x()">a</a>',
  '<meta http-equiv="refresh" content="0">', '<meta title="x<!--y-->" http-equiv="refresh" content="0">',
  '<link title="x<!--y-->" rel="preconnect" href="#a">', '<a title="x<!--y-->" href="http://evil.example/">a</a>',
];
const SETS = [
  ['TL20', TL20, (c) => '<!doctype html><html><head></head><body>' + c + '</body></html>'],
  ['QA16', QA16, (c) => c + '\n'],
];
const RULES = ['LINT-09', 'LINT-01'];
const pick = (lint, doc, rule) => lint('src/x.html', doc).filter((e) => e.rule === rule).map((e) => e.message).sort();

let lostAll = 0;
for (const [name, cases, wrap] of SETS) {
  const lost = Object.fromEntries(RULES.map((r) => [r, 0]));
  let gained = 0;
  for (const c of cases) {
    const doc = wrap(c);
    const cols = [];
    let anyLost = false;
    let anyGain = false;
    for (const rule of RULES) {
      const a = pick(oldLint, doc, rule);
      const b = pick(newLint, doc, rule);
      const l = a.filter((x) => !b.includes(x)).length;
      const g = b.filter((x) => !a.includes(x)).length;
      if (l) { lost[rule]++; anyLost = true; }
      if (g) anyGain = true;
      cols.push(`${rule} ${a.length}→${b.length}`);
    }
    if (anyLost) lostAll++;
    if (anyGain) gained++;
    console.log(`${name} | ${anyLost ? '後退' : anyGain ? '増えた' : '同じ'} | ${cols.join(' | ')} | ${c}`);
  }
  console.log(`${name} の計 ${cases.length} 形: LINT-09 が後退 ${lost['LINT-09']}、LINT-01 が後退 ${lost['LINT-01']}、増えた ${gained}`);
}
console.log(`後退した入力 ${lostAll}（合格は 0）`);
process.exitCode = lostAll ? 1 : 0;

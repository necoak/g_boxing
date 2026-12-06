// T1c-1 の DoD のリードQA の項（メイン PM の S-020 の例外の条件 1。T1a-5 の ⓪・① より先に T1c-1 を動かすとき）。
// impl_T1c-1.json の notes ⑧ の形のうち AC-T1c-20 で見ないものと、AC-T1c-20 の 4 つを、T1c-1 で変えたファイルに機械で当てる。
// 依存なし（形を読む部品は、写しの tools/ のものを使う）。どれも 0 件が合格。
//
// 使い方:
//   node docs/qa/tools/dod_t1c1_forms.mjs <写しの根> <基準のコミット> <T1c-1 のコミット> [リポジトリ]
//     変えたファイルの一覧は `git diff --name-only --diff-filter=AMR <基準> <T1c-1> -- src` で取り、形は写しの中身に当てる。
//     src/index.html は変えていなくても全体を見る（AC-T1c-20 ③④）。`/// <reference` の行は src の全部の .js・.mjs・.ts を見る
//     （AC-T1c-20 ②）。リポジトリを省くとカレントディレクトリ。
//   D-071 で T1a-5a（⓪ と SEC-01）が T1c-1 より先になったので、AC-T1c-20（E・F）は網と重なる確かめとして残す。
//   node docs/qa/tools/dod_t1c1_forms.mjs --self-test <写しの根>
//     下の CASES（当たる形と当たらない形）で、この道具が期待どおりに当たるかを確かめる。DoD で使う前に流す。
//
// 形:
//   A 純粋な層（isPureModule）の識別子 Function（instanceof を含む）、.constructor( と .constructor?.(   … T1a-5 ②
//   B location の添字の 'assign'・'replace'。window・self・globalThis・top・parent・defaultView・frames の添字の
//     'open'・'location'。frames.location・frames.open                                                  … T1a-5 ③
//   C ownerDocument の .write・.writeln・?.write・添字・.location（m-27）、Document.prototype.write       … T1a-5 ③④
//   D document.open( と document?.open(、navigation の .navigate と添字の 'navigate'（v0.9.17）      … T1a-5b ③
//   E（AC-T1c-20 ②③④）src の .js・.mjs・.d.ts の `/// <reference` の行（先頭の空白は除く）。.html の、
//     readHtmlTagsEverywhere で読んだ全部のタグの属性値の "<" と、noscript・svg・math の開きのタグ
//     （コメントの中のタグも読む。AC-T1c-20 と同じ読み方）
//   F（AC-T1c-20 ①）`tsc -p tsconfig.core.json --listFilesOnly` に lib.dom・lib.webworker・lib.scripthost と
//     node_modules/@types/ の下のファイルが無い
// JS の形は、scanJs のコメントを空白にした形に当てる（A・B の frames・C の Document・D は文字列も空白にした bare、
// 添字のキーを見る B・C は文字列を残した code）。
import path from 'node:path';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const selfTest = args[0] === '--self-test';
const root = selfTest ? args[1] : args[0];
if (!root) throw new Error('写しの根を渡す');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { scanJs } = await imp('tools/check_lex.mjs');
const { isPureModule } = await imp('tools/check_graph.mjs');
const { readHtmlTagsEverywhere } = await imp('tools/check_html.mjs');

const lineOf = (text, at) => text.slice(0, at).split('\n').length;
const KEY = String.raw`\s*(?:\?\.)?\s*\[\s*['"\x60]`;
const JS_FORMS = [
  { label: 'A 純粋な層の Function', view: 'bare', pure: true, re: /(?<![\w$.])Function\b/g },
  { label: 'A 純粋な層の .constructor(', view: 'bare', pure: true, re: /\.\s*constructor\s*(?:\?\.\s*)?\(/g },
  { label: 'B location の添字の遷移', view: 'code', re: new RegExp(String.raw`\blocation${KEY}(?:assign|replace)['"\x60]`, 'g') },
  { label: 'B 受け手の添字の open・location', view: 'code', re: new RegExp(String.raw`\b(?:window|self|globalThis|top|parent|defaultView|frames)${KEY}(?:open|location)['"\x60]`, 'g') },
  { label: 'B frames.location・frames.open', view: 'bare', re: /\bframes\s*(?:\?\.|\.)\s*(?:location|open)\b/g },
  { label: 'C ownerDocument の write・location・添字', view: 'code', re: /\bownerDocument\s*(?:(?:\?\.|\.)\s*(?:write|writeln|location)\b|(?:\?\.\s*)?\[)/g },
  { label: 'C Document.prototype.write', view: 'bare', re: /\bDocument\s*\.\s*prototype\s*\.\s*write/g },
  { label: 'D document.open(', view: 'bare', re: /\bdocument\s*(?:\?\.\s*|\.\s*)open\s*(?:\?\.\s*)?\(/g },
  { label: 'D navigation.navigate', view: 'bare', re: /\bnavigation\s*(?:\?\.\s*|\.\s*)navigate\b/g },
  { label: 'D navigation の添字の navigate', view: 'code', re: new RegExp(String.raw`\bnavigation${KEY}navigate['"\x60]`, 'g') },
];

/** @returns {string[]} 当たりの行 */
function checkText(rel, text) {
  const hits = [];
  if (/\.(?:js|mjs)$/.test(rel) && !/\.d\.ts$/.test(rel)) {
    const view = scanJs(text);
    for (const f of JS_FORMS) {
      if (f.pure && !isPureModule(rel)) continue;
      for (const m of view[f.view].matchAll(f.re)) hits.push(`${f.label} | ${rel}:${lineOf(text, m.index)} | ${m[0].replace(/\s+/g, ' ').slice(0, 60)}`);
    }
  }
  if (/\.(?:js|mjs|ts)$/.test(rel)) {
    for (const m of text.matchAll(/^[ \t]*\/\/\/[ \t]*<reference\b/gm)) hits.push(`E /// <reference の行 | ${rel}:${lineOf(text, m.index)}`);
  }
  if (/\.html$/.test(rel)) {
    for (const tag of readHtmlTagsEverywhere(text)) {
      if (!tag.isEnd && /^(?:noscript|svg|math)$/i.test(tag.name)) hits.push(`E noscript・svg・math の開きのタグ | ${rel}:${lineOf(text, tag.start)} | <${tag.name}`);
      for (const a of tag.attributes) if (a.value !== null && a.value.includes('<')) hits.push(`E 属性値の "<" | ${rel}:${lineOf(text, tag.start)} | ${a.name}="${a.value.slice(0, 40)}"`);
    }
  }
  return hits;
}

function checkTsc() {
  const tscBin = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  const out = execFileSync(process.execPath, [tscBin, '-p', path.join(root, 'tsconfig.core.json'), '--listFilesOnly'], { encoding: 'utf8', cwd: root });
  const files = out.split(/\r?\n/).filter(Boolean);
  const bad = files.filter((l) => /[\\/]lib\.(?:dom|webworker|scripthost)[\w.]*\.d\.ts$/.test(l) || /node_modules[\\/]@types[\\/]/.test(l));
  console.log(`F: --listFilesOnly ${files.length} 行、lib.dom などと @types は ${bad.length} 件`);
  return bad.map((b) => `F core の tsc に入った型 | ${b}`);
}

// 自分の確かめ: [論理のパス, 中身, 期待の当たりの数]
const CASES = [
  ['src/platform/x.calc.js', "// @ts-check\n/// <reference lib=\"dom\" />\nconst F = Function;\nexport const g = (f) => f.constructor('s');\nexport class A { c() { return new this.constructor(1); } }\nexport const h = (x) => x instanceof Function;\nexport const i = (o) => o.constructor?.(1);\n", 6],
  ['src/core/y.js', "// @ts-check\nexport class A { constructor(x) { this.x = x; } }\nexport const r = (o) => o.constructor === Object;\nexport const n = (o) => o.constructor.name;\nexport const t = (f) => typeof f === 'function';\nexport const s = 'Function と .constructor( は文字列の中';\n// Function はコメントの中\n", 0],
  ['src/ui/x.js', "// @ts-check\nexport const ok = (f) => f instanceof Function;\nexport const a = (u) => location['assign'](u);\nexport const b = (u) => location?.['replace'](u);\nexport const c = (u) => window['open'](u);\nexport const d = (u) => { self['location'].href = u; };\nexport const e = (u) => { frames.location = u; };\nexport const f = (u) => frames.open(u);\nexport const f2 = (u) => frames?.location?.assign(u);\nexport const f3 = (u) => frames?.open(u);\nexport const g = (el, s) => el.ownerDocument.write(s);\nexport const h = (el, s) => el.ownerDocument?.write(s);\nexport const i = (el, s) => el.ownerDocument['write'](s);\nexport const j = (el, u) => { el.ownerDocument.location = u; };\nexport const j2 = (el, u) => { el.ownerDocument['location'] = u; };\nexport const k = (s) => Document.prototype.write.call(document, s);\nexport const l = (u) => document.open(u, '', '');\nexport const m = () => document?.open();\nexport const n = (u) => navigation.navigate(u);\nexport const o = (u) => navigation?.navigate(u);\nexport const o2 = (u) => navigation['navigate'](u);\nexport const o3 = (u) => navigation?.[\"navigate\"](u);\nexport const p =(u) => globalThis[\"location\"].assign(u);\nexport const q = (u) => top[`open`](u);\n", 22],
  ['src/ui/y.js', "// @ts-check\n// location['assign'](u) と document.open( はコメントの中\nexport const s = 'document.open( と navigation.navigate は文字列の中';\nexport const a = () => indexedDB.open('db', 1);\nexport const b = (kv) => kv['open'];\nexport const c = (d) => { d.open = true; };\nexport const e = (router, u) => router.navigate(u);\nexport const e2 = (nav, u) => nav['navigate'](u);\nexport const f =(kv, k, v) => kv.write(k, v);\nexport const g = (store, x) => store['write'](x);\nexport const h = '/// <reference lib=\"dom\" />';\nexport const i = (doc) => doc.title;\n", 0],
  ['src/types/globals.d.ts', '  /// <reference types="node" />\ndeclare const __BUILD_TIME__: string;\n', 1],
  ['src/index.html', '<!doctype html><html><head><meta title="x<!--y-->" http-equiv="refresh" content="0"></head><body><NoScript><p>x</p></NoScript><svg></svg><math></math><a title=\'x<b\' onclick="x()">a</a></body></html>\n', 5],
  ['src/z.html', '<!doctype html><html><head><meta charset="utf-8"><title>x &lt; y</title></head><body><div id="app" data-x="a&lt;b"></div></body></html>\n', 0],
  ['src/w.html', '<!doctype html><html><body><!-- <noscript> はコメントの中でも当たる（AC-T1c-20 と同じ読み方） --></body></html>\n', 1],
];

if (selfTest) {
  let ng = 0;
  for (const [rel, text, want] of CASES) {
    const hits = checkText(rel, text);
    if (hits.length !== want) ng++;
    console.log(`${hits.length === want ? 'OK' : 'NG'} | ${rel} | 期待 ${want} 件 | 実際 ${hits.length} 件`);
    for (const h of hits) console.log('    ' + h);
  }
  const tscHits = checkTsc();
  for (const h of tscHits) console.log('    ' + h);
  console.log(`自分の確かめ: NG ${ng}（tsc の当たり ${tscHits.length} 件）`);
  process.exitCode = ng || tscHits.length ? 1 : 0;
} else {
  const [, base, head, repo = process.cwd()] = args;
  if (!base || !head) throw new Error('基準のコミットと T1c-1 のコミットを渡す');
  const changed = execFileSync('git', ['-C', repo, 'diff', '--name-only', '--diff-filter=AMR', base, head, '--', 'src'], { encoding: 'utf8' })
    .split(/\r?\n/).filter(Boolean);
  console.log(`変えた src のファイル ${changed.length} 件（${base}..${head}）: ${changed.join(' ')}`);
  const targets = changed.includes('src/index.html') ? changed : [...changed, 'src/index.html'];
  const hits = [];
  for (const rel of targets) {
    const file = path.join(root, rel);
    if (existsSync(file)) hits.push(...checkText(rel, readFileSync(file, 'utf8')));
  }
  // AC-T1c-20 ②: src の全部の .js・.mjs・.ts（変えていないファイルも）
  const walk = (rel) => readdirSync(path.join(root, rel), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(`${rel}/${d.name}`) : [`${rel}/${d.name}`]));
  const all = walk('src').filter((rel) => /\.(?:js|mjs|ts)$/.test(rel) && !targets.includes(rel));
  for (const rel of all) {
    const text = readFileSync(path.join(root, rel), 'utf8');
    for (const m of text.matchAll(/^[ \t]*\/\/\/[ \t]*<reference\b/gm)) hits.push(`E /// <reference の行 | ${rel}:${lineOf(text, m.index)}`);
  }
  console.log(`E: /// <reference の行を src の .js・.mjs・.ts ${all.length + targets.filter((r) => /\.(?:js|mjs|ts)$/.test(r)).length} 件で見た`);
  hits.push(...checkTsc());
  for (const h of hits) console.log('当たり | ' + h);
  console.log(`計 ${hits.length} 件`);
  process.exitCode = hits.length ? 1 : 0;
}

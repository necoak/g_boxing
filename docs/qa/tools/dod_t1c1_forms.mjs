// T1c-1 の DoD のリードQA の項（メイン PM の S-020 の例外の条件 1。T1a-5 の ⓪・① より先に T1c-1 を動かすとき）。
// impl_T1c-1.json の notes ⑧ の形のうち AC-T1c-20 で見ないものと、AC-T1c-20 の 4 つを、T1c-1 で変えたファイルに機械で当てる。
// 依存なし（形を読む部品は、写しの tools/ のものを使う）。どれも 0 件が合格。
//
// 使い方:
//   node docs/qa/tools/dod_t1c1_forms.mjs <写しの根> <基準のコミット> <T1c-1 のコミット> [リポジトリ]
//     変えたファイルの一覧は `git diff --name-only --diff-filter=AMR <基準> <T1c-1> -- src` で取り、形は写しの中身に当てる。
//     src/index.html は変えていなくても全体を見る（AC-T1c-20 ③④）。`/// <reference` の行は src の全部の .js・.mjs・.ts を見る
//     （AC-T1c-20 ②）。リポジトリを省くとカレントディレクトリ。
//   D-071 で T1a-5a（⓪ と SEC-01）が T1c-1 より先になった。E・F の多くは T1a-5a の網と重なるが、.d.ts の reference の
//   lib="esnext"・"es2023" など（SEC-01）と tsconfig.core.json の lib の変更は、T1a-5b ⑦ まで網を通るので、止めるのは E と G だけ
//   （D-071 の 12/06 16:05 の追記 (3)・(4)）。外さない。G の判定は通常の形で出す（--self-test は写し自身の設定を基準にするので、
//   tsconfig の lib の変更は見えない）。基準には tsconfig.core.json を変える前のコミットを渡し、「基準の lib」が 57 でなければ止めて見直す。
//   node docs/qa/tools/dod_t1c1_forms.mjs --self-test <写しの根>
//     下の CASES（当たる形と当たらない形）で、この道具が期待どおりに当たるかを確かめる。DoD で使う前に流す。
//
// 形:
//   A 純粋な層（isPureModule）の識別子 Function（instanceof を含む）、.constructor( と .constructor?.(   … T1a-5 ②
//     識別子 Temporal（壁の時計。T1a-5b ⑦ で LINT-08 に入る。それまでは tsc の lib と G が止める）       … T1a-5b ⑦
//   B location の添字の 'assign'・'replace'。window・self・globalThis・top・parent・defaultView・frames の添字の
//     'open'・'location'。frames.location・frames.open                                                  … T1a-5 ③
//   C ownerDocument の .write・.writeln・?.write・添字・.location（m-27）、Document.prototype.write       … T1a-5 ③④
//   D document.open( と document?.open(、navigation の .navigate と添字の 'navigate'（v0.9.17）      … T1a-5b ③
//   E（AC-T1c-20 ②③④）src の .js・.mjs・.d.ts の `/// <reference` の行（先頭の空白は除く）。.html の、
//     readHtmlTagsEverywhere で読んだ全部のタグの属性値の "<" と、noscript・svg・math の開きのタグ
//     （コメントの中のタグも読む。AC-T1c-20 と同じ読み方）
//   F（AC-T1c-20 ①）`tsc -p tsconfig.core.json --listFilesOnly` に lib.dom・lib.webworker・lib.scripthost と
//     node_modules/@types/ の下のファイルが無い
//   G（D-071 の 12/06 16:05 の追記 (4)）同じ一覧の lib の集合（lib.es5.d.ts と同じフォルダの lib.*）が、基準の lib の集合から
//     増えていない。基準は、基準のコミットの tsconfig.core.json の compilerOptions だけを写した一時の設定（include は空、files は
//     reference の無い .js 1 つ）で流した一覧（T1a-5a の時点では 57 ファイル）。--self-test では写しの tsconfig.core.json を基準にする
//   H（impl_T1c-1.json の notes ⑧。guidelines D4）.html の、readHtmlTagsEverywhere で読んだ開きのタグの、名前が on と英字の属性
//     （改行をまたぐタグも読む。T1a-5b ⑧ までは網を通る形）
// JS の形は、scanJs のコメントを空白にした形に当てる（A・B の frames・C の Document・D は文字列も空白にした bare、
// 添字のキーを見る B・C は文字列を残した code）。
import path from 'node:path';
import os from 'node:os';
import { readFileSync, existsSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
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
  { label: 'A 純粋な層の Temporal', view: 'bare', pure: true, re: /(?<![\w$.])Temporal\b/g },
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
      if (!tag.isEnd) for (const a of tag.attributes) if (/^on[a-z]+$/i.test(a.name)) hits.push(`H イベント属性 | ${rel}:${lineOf(text, tag.start)} | <${tag.name} ${a.name}`);
    }
  }
  return hits;
}

const tscBin = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
/** @returns {string[]} --listFilesOnly の行 */
const listFiles = (config) =>
  execFileSync(process.execPath, [tscBin, '-p', config, '--listFilesOnly'], { encoding: 'utf8', cwd: root }).split(/\r?\n/).filter(Boolean);

/** 一覧の lib の集合（lib.es5.d.ts と同じフォルダの lib.* の名前）。lib.es5.d.ts がちょうど 1 つでなければ止める（空振りしない） */
function libSet(files) {
  const es5 = files.filter((f) => path.basename(f) === 'lib.es5.d.ts');
  if (es5.length !== 1) throw new Error(`一覧に lib.es5.d.ts がちょうど 1 つ無い（${es5.length} 個）`);
  const dir = path.dirname(es5[0]);
  return new Set(files.filter((f) => path.dirname(f) === dir && path.basename(f).startsWith('lib.')).map((f) => path.basename(f)));
}

/**
 * compilerOptions だけを写した一時の設定（include は空、files は reference の無い .js と、足す .d.ts）で一覧を取る。
 * @param {object} compilerOptions
 * @param {string} [extraDts] 足す .d.ts の中身（自分の確かめの逆の例）
 */
function listWithOptions(compilerOptions, extraDts) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'dod-t1c1-lib-'));
  try {
    writeFileSync(path.join(dir, 'x.js'), 'export const a = 1;\n');
    const files = ['./x.js'];
    if (extraDts) { writeFileSync(path.join(dir, 'y.d.ts'), extraDts); files.push('./y.d.ts'); }
    writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions, include: [], files }));
    return listFiles(path.join(dir, 'tsconfig.json'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** @param {Set<string>} baseLibs 基準の lib の集合 @param {string[]} files 比べる一覧 @returns {string[]} 増えた lib */
const addedLibs = (baseLibs, files) => [...libSet(files)].filter((n) => !baseLibs.has(n)).sort();

/** @param {object} baseOptions 基準の tsconfig.core.json の compilerOptions */
function checkTsc(baseOptions) {
  const files = listFiles(path.join(root, 'tsconfig.core.json'));
  const bad = files.filter((l) => /[\\/]lib\.(?:dom|webworker|scripthost)[\w.]*\.d\.ts$/.test(l) || /node_modules[\\/]@types[\\/]/.test(l));
  console.log(`F: --listFilesOnly ${files.length} 行、lib.dom などと @types は ${bad.length} 件`);
  const baseLibs = libSet(listWithOptions(baseOptions));
  const added = addedLibs(baseLibs, files);
  console.log(`G: 基準の lib ${baseLibs.size} ファイル（T1a-5a の時点は 57）、一覧の lib ${libSet(files).size} ファイル、増えた lib ${added.length} 件`);
  return [...bad.map((b) => `F core の tsc に入った型 | ${b}`), ...added.map((n) => `G 基準から増えた lib | ${n}`)];
}

// 自分の確かめ: [論理のパス, 中身, 期待の当たりの数]
const CASES = [
  ['src/platform/x.calc.js', "// @ts-check\n/// <reference lib=\"dom\" />\nconst F = Function;\nexport const g = (f) => f.constructor('s');\nexport class A { c() { return new this.constructor(1); } }\nexport const h = (x) => x instanceof Function;\nexport const i = (o) => o.constructor?.(1);\nexport const t = () => Temporal.Now.instant();\n", 7],
  ['src/core/y.js', "// @ts-check\nexport class A { constructor(x) { this.x = x; } }\nexport const r = (o) => o.constructor === Object;\nexport const n = (o) => o.constructor.name;\nexport const t = (f) => typeof f === 'function';\nexport const s = 'Function と .constructor( と Temporal は文字列の中';\n// Function と Temporal.Now はコメントの中\nexport const u = (o) => o.Temporal;\n", 0],
  ['src/ui/x.js', "// @ts-check\nexport const ok = (f) => f instanceof Function;\nexport const ok2 = () => Temporal.Now.instant();\nexport const a = (u) => location['assign'](u);\nexport const b = (u) => location?.['replace'](u);\nexport const c = (u) => window['open'](u);\nexport const d = (u) => { self['location'].href = u; };\nexport const e = (u) => { frames.location = u; };\nexport const f = (u) => frames.open(u);\nexport const f2 = (u) => frames?.location?.assign(u);\nexport const f3 = (u) => frames?.open(u);\nexport const g = (el, s) => el.ownerDocument.write(s);\nexport const h = (el, s) => el.ownerDocument?.write(s);\nexport const i = (el, s) => el.ownerDocument['write'](s);\nexport const j = (el, u) => { el.ownerDocument.location = u; };\nexport const j2 = (el, u) => { el.ownerDocument['location'] = u; };\nexport const k = (s) => Document.prototype.write.call(document, s);\nexport const l = (u) => document.open(u, '', '');\nexport const m = () => document?.open();\nexport const n = (u) => navigation.navigate(u);\nexport const o = (u) => navigation?.navigate(u);\nexport const o2 = (u) => navigation['navigate'](u);\nexport const o3 = (u) => navigation?.[\"navigate\"](u);\nexport const p =(u) => globalThis[\"location\"].assign(u);\nexport const q = (u) => top[`open`](u);\n", 22],
  ['src/ui/y.js', "// @ts-check\n// location['assign'](u) と document.open( はコメントの中\nexport const s = 'document.open( と navigation.navigate は文字列の中';\nexport const a = () => indexedDB.open('db', 1);\nexport const b = (kv) => kv['open'];\nexport const c = (d) => { d.open = true; };\nexport const e = (router, u) => router.navigate(u);\nexport const e2 = (nav, u) => nav['navigate'](u);\nexport const f =(kv, k, v) => kv.write(k, v);\nexport const g = (store, x) => store['write'](x);\nexport const h = '/// <reference lib=\"dom\" />';\nexport const i = (doc) => doc.title;\n", 0],
  ['src/types/globals.d.ts', '  /// <reference types="node" />\ndeclare const __BUILD_TIME__: string;\n', 1],
  ['src/index.html', '<!doctype html><html><head><meta title="x<!--y-->" http-equiv="refresh" content="0"></head><body><NoScript><p>x</p></NoScript><svg></svg><math></math><a title=\'x<b\' onclick="x()">a</a></body></html>\n', 7], // H は a と、属性値の中の "<b'" から読んだタグの 2 件
  ['src/v.html', '<!doctype html><html><body><a\ntitle="x"\nONCLICK="x()">a</a><div onmouseover=y()></div><p data-onclick="x" title="onclick=x()">onclick="x()" は本文</p><button type="button">b</button><on>x</on></body></html>\n', 2],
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
  const rootOptions = JSON.parse(readFileSync(path.join(root, 'tsconfig.core.json'), 'utf8')).compilerOptions;
  const tscHits = checkTsc(rootOptions);
  for (const h of tscHits) console.log('    ' + h);
  // G の逆の例と対照: 一時の設定に reference lib="esnext" の .d.ts を足すと lib が増え、reference の無い .d.ts では増えない
  const baseLibs = libSet(listWithOptions(rootOptions));
  const esnext = addedLibs(baseLibs, listWithOptions(rootOptions, '/// <reference lib="esnext" />\nexport {};\n'));
  const plain = addedLibs(baseLibs, listWithOptions(rootOptions, 'export {};\n'));
  const gOk = esnext.length > 0 && esnext.some((n) => n.startsWith('lib.esnext.')) && plain.length === 0;
  if (!gOk) ng++;
  console.log(`${gOk ? 'OK' : 'NG'} | G の逆の例 | reference lib="esnext" で増えた lib ${esnext.length} 件（${esnext.slice(0, 3).join('・')} など）、対照で ${plain.length} 件`);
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
  const baseOptions = JSON.parse(execFileSync('git', ['-C', repo, 'show', `${base}:tsconfig.core.json`], { encoding: 'utf8' })).compilerOptions;
  hits.push(...checkTsc(baseOptions));
  for (const h of hits) console.log('当たり | ' + h);
  console.log(`計 ${hits.length} 件`);
  process.exitCode = hits.length ? 1 : 0;
}

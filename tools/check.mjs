// @ts-check
// ソースの静的検査（npm run lint の ①。T1_spec §1.4 の LINT-01〔ソースの分〕・05〜14、guidelines §2.2・§4・§5・§10、03 §13）。
// 依存を足さず（ADR-0008）、正規表現と esbuild の構文の情報（LINT-07 の metafile の import グラフ）だけで見る。
//
// 誤検知を避けるため、JS は先に字句を分け（scanJs）、規則ごとに見る形を選ぶ:
//   - 実行時の文字にした形（文字列のエスケープを戻す。jsRuntimeView）: LINT-01（URL の形は正規表現の中身を除いた形、
//     API・入口の行〔fetch(・'stun:' など〕は正規表現の中身を残した形。BREAK-02・SEC-01）
//   - コメントだけを除いた形（文字列の中も見る）: LINT-05（イベント名）・09・12・13
//   - コメントと文字列（と正規表現の中身）を除いた形: LINT-06・08・10・11（default export・console）
// 規則ごとの対象（T1_spec §1.4 v0.9.6）: 製品のコードの規則（LINT-01・05・06・08・09・10・12・13）は src/** の外に当てない
// （LINT-08 は純粋な層〔config・data・core・match・portrait（render.js 以外）・*.calc.js〕だけ、LINT-12 は ui・audio・app の
// 該当の所だけ）。規約の規則（LINT-11・14）は対象の範囲の全部。LINT-07 は src/**・test/unit/**・test/helpers/** の import。
// 字句を読み切れない所（閉じないコメント・文字列・テンプレート）は LINT-14 の誤りにする（後ろの規則が黙って効かなく
// ならないように）。LINT-12 は指定子の文字に加えて、esbuild が解決した後の行き先でも見る（拡張子を省いた import）。
// esbuild が束ねるのに lint の対象の外のファイル（.cjs・.json など）は LINT-07 の誤り（中身がどの規則にも掛からないので）。
// T1a-3 ① で 3 つに分けた（TL-03）: 字句は tools/check_lex.mjs、層（LINT-07 の依存方向と循環・LINT-08 の純粋な層）は
// tools/check_graph.mjs。ここは対象の範囲・規則の表・ファイルごとの規則の当て方・全体と表示を持つ。
// T1a-4 ① で、LINT-01 の一覧と照合を tools/check_external.mjs（check_dist.mjs から）に、CSS と HTML の字句を
// tools/check_html.mjs（check_lex.mjs から）に分けた。T1a-4 ② の網（T1_spec §1.1 の T1a-4 ②）は、LINT-01 の形の和と E が
// check_external.mjs、F・G・H の語・N・§6 の LINT-08 が check_graph.mjs、D・I・§6 の LINT-10・H の指示と .mjs がここ。
// T1a-5a（T1_spec §1.1）: ⓪ src の .html の 2 つの読み方の和はここ（meta refresh のタグの読みは check_external.mjs）、
// ① "/// <reference" の指示（LINT-14）もここ。.d.ts の reference は test/tools/check_tsc.test.js の tsc の網で受ける。
//
// 使い方: node tools/check.mjs [--root <dir>]（--root はテストで小さなプロジェクトを検査するときだけ）

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { htmlExternalHits, jsExternalHits, scanExternal, uniqueHits, urlPartAssignments } from './check_external.mjs';
import {
  RUNNER_MESSAGE,
  assertSlashPath,
  isPureModule,
  isRunnerSpecifier,
  lintImportGraph,
  pureApiHits,
  testImportHits,
} from './check_graph.mjs';
import { hoverOutsideMedia, htmlStyleHovers, pointerOnlyEvents, scanCss } from './check_html.mjs';
import { stripHtmlComments, stripHtmlCommentsLegacy } from './check_html.mjs';
import { lineFinder, literalValues, scanJs, scanTable, subscriptKeys, tsDirectives } from './check_lex.mjs';
import { isMainEntry } from './entry.mjs';

/** リポジトリの根（このファイルの 1 つ上）。 */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * 対象の範囲（根からの相対。T1_spec §1.4）。src/** と、tsconfig.node.json の include と同じ並び（T1a-3 ② の AC-09。
 * テストが include との一致を確かめる）。"**\/" は 0 段以上のフォルダ（tools/**\/*.mjs は tools/x.mjs も含む）。
 */
export const LINT_SCOPE = Object.freeze([
  'src/**',
  'tools/**/*.mjs',
  'tools/**/*.js',
  'test/**/*.mjs',
  'test/**/*.js',
  'playwright.config.mjs',
]);

/**
 * 対象外（T1_spec §1.4。指定はここ 1 か所で、tsconfig.node.json の exclude〔node_modules を除く〕と同じ一覧にする。
 * テストが一致を確かめる）。既存の道具（試作・ワークフローの台本・PMO の補助）と、lint のテスト用のわざと違反した入力。
 */
export const LINT_EXCLUDES = Object.freeze([
  'tools/model_check/**',
  'tools/workflows/**',
  'tools/pmo/**',
  'tools/handover/**',
  'test/tools/fixtures/check/**',
]);

/** default export を許すファイル（LINT-11 の例外はこの定数 1 か所だけ。Playwright が default export を読むため。03 §13 規約 2）。 */
export const DEFAULT_EXPORT_ALLOWED = Object.freeze(['playwright.config.mjs']);

/**
 * test/unit で、文字列のリテラルでない引数の動的 import( を許すファイル（LINT-07 の例外はこの定数 1 か所だけ。
 * 起動の誤りの道を確かめるため、計算した URL で app/boot.js を読む。guidelines §5.2 v1.6、T1a-2 のレビュー SPEC-08）。
 */
export const DYNAMIC_IMPORT_ALLOWED = Object.freeze(['test/unit/app.boot.test.js']);

/** ファイルの行数の警告の線（LINT-11。guidelines §5.1: 600 行を超えたら警告）。 */
export const MAX_FILE_LINES = 600;

/** この検査で見る規則（表の行の順）。 */
export const CHECK_RULES = Object.freeze([
  'LINT-01',
  'LINT-05',
  'LINT-06',
  'LINT-07',
  'LINT-08',
  'LINT-09',
  'LINT-10',
  'LINT-11',
  'LINT-12',
  'LINT-13',
  'LINT-14',
]);

/** 見るファイルの拡張子。 */
const TEXT_EXTENSIONS = Object.freeze(['.js', '.mjs', '.css', '.html']);

/** @typedef {import('./check_graph.mjs').CheckFinding} CheckFinding */
/** @typedef {import('./check_lex.mjs').JsView} JsView */
/** @typedef {import('./check_lex.mjs').RuleTable} RuleTable */

// ---------------------------------------------------------------------------------------------
// 範囲
// ---------------------------------------------------------------------------------------------

/**
 * パスが型（'dir/**'・'dir/*.mjs'・'dir/**\/*.mjs'・ファイル名）に当てはまるか。"*" は "/" を含まない 0 字以上、
 * "**\/" は 0 段以上のフォルダ（tsconfig の include と同じ読み方）。
 * @param {string} rel 根からの相対（'/' 区切り）
 * @param {string} pattern
 * @returns {boolean}
 */
export function matchesPattern(rel, pattern) {
  if (pattern.endsWith('/**')) return rel.startsWith(pattern.slice(0, -2));
  if (!pattern.includes('*')) return rel === pattern;
  /** @param {string} part */
  const segment = (part) => part.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*');
  return new RegExp(`^${pattern.split('**/').map(segment).join('(?:[^/]+/)*')}$`).test(rel);
}

/**
 * lint の対象か（範囲の中で、対象外でない）。"\" 区切りのパスは RangeError（黙って対象外にしない。AC-07）。
 * @param {string} rel
 * @returns {boolean}
 */
export function isLintTarget(rel) {
  assertSlashPath(rel);
  return LINT_SCOPE.some((p) => matchesPattern(rel, p)) && !LINT_EXCLUDES.some((p) => matchesPattern(rel, p));
}

/**
 * 根の下の対象のファイルを並べる（リンクはたどらない。対象外のフォルダには入らない）。
 * @param {string} root
 * @returns {string[]} 根からの相対（'/' 区切り。名前順）
 */
export function listLintTargets(root) {
  /** @type {string[]} */
  const found = [];
  /** @param {string} relDir */
  const walk = (relDir) => {
    /** @type {import('node:fs').Dirent[]} */
    let entries;
    try {
      entries = readdirSync(path.join(root, relDir), { withFileTypes: true });
    } catch (e) {
      // 無いフォルダ（tools/sim は T2d まで無い）は対象のファイルが無いだけ。読めない（権限・ファイルである）ときは
      // 黙って緑にしないように投げる（SPEC-06）
      if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return;
      throw e;
    }
    for (const d of entries) {
      const rel = `${relDir}/${d.name}`;
      if (d.isDirectory()) {
        if (d.name !== 'node_modules' && !LINT_EXCLUDES.some((p) => matchesPattern(`${rel}/`, p))) walk(rel);
      } else if (d.isFile() && TEXT_EXTENSIONS.includes(path.extname(d.name)) && isLintTarget(rel)) found.push(rel);
    }
  };
  for (const dir of ['src', 'test', 'tools']) walk(dir);
  for (const name of readdirSync(root)) {
    if (!TEXT_EXTENSIONS.includes(path.extname(name)) || !isLintTarget(name)) continue;
    if (statSync(path.join(root, name)).isFile()) found.push(name);
  }
  return found.sort();
}

// ---------------------------------------------------------------------------------------------
// 規則の表
// ---------------------------------------------------------------------------------------------

/**
 * LINT-06: 下限（iOS 16.4・Chrome 120）で使えない API（guidelines §2.2 の表）。コメントと文字列を除いて見る。
 * @type {RuleTable}
 */
export const LOWER_BOUND_FORBIDDEN = Object.freeze([
  [/\bPromise\s*\.\s*withResolvers\b/, 'Promise.withResolvers'],
  [/\b(?:Object|Map)\s*\.\s*groupBy\b/, 'Object.groupBy・Map.groupBy'],
  [
    /\.\s*(?:union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\s*\(/,
    'Set の集合の演算（union など）',
  ],
  [/\brequestIdleCallback\b/, 'requestIdleCallback'],
  [/\bscheduler\s*\.\s*(?:postTask|yield)\b/, 'scheduler.postTask・scheduler.yield'],
  [/\bOffscreenCanvas\b/, 'OffscreenCanvas'],
  [/\bIterator\s*\.\s*(?:from|prototype)\b|\bnew\s+Iterator\b|\.\s*toArray\s*\(\s*\)/, 'Iterator ヘルパー'],
  [/\.\s*(?:values|keys|entries)\s*\(\s*\)\s*\.\s*(?:map|filter|take|drop|flatMap|reduce)\s*\(/, 'Iterator ヘルパー'],
  [/\.\s*(?:values|keys|entries)\s*\(\s*\)\s*\.\s*(?:toArray|forEach|some|every|find)\s*\(/, 'Iterator ヘルパー'],
]);

/**
 * LINT-09: 文字列を HTML として入れる API（D1）、インラインのイベント属性・javascript:・target=_blank（D4）、postMessage（D5）。
 * 文字列の中も見る（コメントだけを除いた形。T1a-4 でもこのまま。リードQA の m-26: 文の中の語に当たるのは誤検知の側）。
 * T1a-4 の D（Q-4）: document.write は "?." の形と呼ばない参照（document.write.call・document.write?.(）も、document の
 * 直後の添字（[・?.[）はキーによらず誤り（document['write'](s)。document を変数に入れてから write を呼ぶ形は既知の見逃し）。
 * @type {RuleTable}
 */
export const DOM_FORBIDDEN = Object.freeze([
  [/\binnerHTML\b/, 'innerHTML'],
  [/\bouterHTML\b/, 'outerHTML'],
  [/\binsertAdjacentHTML\b/, 'insertAdjacentHTML'],
  [/\bdocument\s*\??\.\s*write(?:ln)?\b/, 'document.write'],
  [/(?<![\w$])document\s*(?:\?\.\s*)?\[/, 'document の添字（キーによらない）'],
  [/\bcreateContextualFragment\b/, 'createContextualFragment'],
  [/\bDOMParser\b/, 'DOMParser'],
  [/\bsetAttribute(?:NS)?\s*\(\s*(?:[^,()]*,\s*)?['"`]on[a-z]+['"`]/i, 'インラインのイベント属性'],
  [/<[a-z][^<>\n]*\son[a-z]+\s*=/i, 'インラインのイベント属性'],
  [/\bjavascript\s*:/i, 'javascript: の URL'],
  [/(?<![\w$])_blank\b/, 'target=_blank'],
  [/\bpostMessage\b/, 'postMessage'],
  [/\baddEventListener\s*\(\s*['"`]message(?:error)?['"`]|\bonmessage(?:error)?\s*=(?!=)/, 'message の購読'],
  [/\bsetHTMLUnsafe\b/, 'setHTMLUnsafe'], // D1 v1.6（T1a-2 のレビュー SEC-08）
  [/\bparseHTMLUnsafe\b/, 'parseHTMLUnsafe'],
  [/\bsetHTML\b/, 'setHTML（Sanitizer。使うと決めるまで禁止）'],
]);

/**
 * LINT-09・LINT-10 の API の名前（T1a-4 の D。一覧はこれで閉じる。write は kv などの操作の名前と重なるので入れない）。
 * 文字列のリテラル（タグの無いテンプレートを含む）の戻した値が、ここの名前と一致したら誤り（el['inner\x48TML']・
 * const k = 'innerHTML'）。文の中の語（'innerHTML を使わない'）には、この規則は当たらない。
 */
export const API_NAME_RULES = /** @type {Readonly<Record<string, string>>} */ (
  Object.freeze({
    ...{ innerHTML: 'LINT-09', outerHTML: 'LINT-09', insertAdjacentHTML: 'LINT-09', createContextualFragment: 'LINT-09' },
    ...{ DOMParser: 'LINT-09', setHTMLUnsafe: 'LINT-09', parseHTMLUnsafe: 'LINT-09', setHTML: 'LINT-09' },
    ...{ postMessage: 'LINT-09', eval: 'LINT-10', Function: 'LINT-10' },
  })
);

/**
 * LINT-10: 文字列をコードとして動かすもの（guidelines §4.2）。コメントと文字列の中身を除いて見る（引用符は残る）。
 * eval は呼び出しでない参照（(0, eval)(s)・window.eval）も、Function は globalThis. などの付いた形も拾う（BREAK-09）。
 * @type {RuleTable}
 */
export const EVAL_FORBIDDEN = Object.freeze([
  [/(?<![\w$.])(?:(?:window|self|globalThis)\s*\??\.\s*)*eval\b/, 'eval'],
  [/(?<![\w$.])(?:(?:window|self|globalThis)\s*\??\.\s*)*Function\s*\(/, 'new Function'],
  [/\bset(?:Timeout|Interval)\s*\(\s*['"`]/, '文字列の setTimeout・setInterval'],
  [/\.\s*constructor\s*\??\.\s*constructor\b/, 'constructor.constructor（Function に届く。T1a-4 の I）'],
]);

// ---------------------------------------------------------------------------------------------
// ファイルごとの規則
// ---------------------------------------------------------------------------------------------

/**
 * LINT-12: ui・audio から match/runner.js の import（T-13）。import・export の from と副作用の import を読む。
 * @param {string} rel
 * @param {string} code コメントを除いた JS
 * @returns {number[]} 位置
 */
function runnerImports(rel, code) {
  /** @type {number[]} */
  const hits = [];
  if (!rel.startsWith('src/ui/') && !rel.startsWith('src/audio/')) return hits;
  for (const m of code.matchAll(/\b(?:from|import)\s*(['"])([^'"\n]+)\1/g)) {
    if (isRunnerSpecifier(rel, m[2])) hits.push(m.index ?? 0);
  }
  return hits;
}

/**
 * LINT-11: default export の位置。export default・export { x as default }・export { default } from・
 * export * as default from・export { x as 'default' } を拾い、export { default as x }（named export）は許す（AC-07・SPEC-02）。
 * 名前は code で読み、export の語が文字列・コメントの中でないことを bare で確かめる。
 * @param {JsView} view
 * @returns {number[]}
 */
function defaultExports(view) {
  /** @type {number[]} */
  const hits = [];
  const isCode = (/** @type {number} */ at) => view.bare.startsWith('export', at);
  for (const m of view.code.matchAll(/\bexport\s+default\b|\bexport\s*\*\s*as\s+(['"]?)default\1(?![\w$])/g)) {
    if (isCode(m.index ?? 0)) hits.push(m.index ?? 0);
  }
  for (const m of view.code.matchAll(/\bexport\s*\{([^}]*)\}/g)) {
    const names = m[1].split(',').map((s) => (s.split(/\s+as\s+/).pop() ?? '').trim().replace(/^(['"])(.*)\1$/, '$2'));
    if (isCode(m.index ?? 0) && names.includes('default')) hits.push(m.index ?? 0);
  }
  return hits;
}

/**
 * LINT-13: 名前の入力欄（h('input' で type が text のもの。type が無ければ text）に spellcheck="false"・
 * autocomplete="off"・autocapitalize="off" がある（DATA-12）。属性は h('input', {…}) の形で書く。
 * @param {JsView} view
 * @returns {{index: number, message: string}[]}
 */
function nameInputs(view) {
  /** @type {{index: number, message: string}[]} */
  const hits = [];
  for (const m of view.code.matchAll(/\bh\s*\(\s*(['"`])input\1/g)) {
    const index = m.index ?? 0;
    let k = index + m[0].length;
    while (/\s/.test(view.code[k] ?? '')) k++;
    if (view.code[k] === ',') k++;
    while (/\s/.test(view.code[k] ?? '')) k++;
    if (view.code[k] !== '{') {
      hits.push({ index, message: "名前の入力欄の属性を確かめられない（h('input', {…}) の形でその場に書く）" });
      continue;
    }
    let depth = 0;
    let end = k;
    for (; end < view.bare.length; end++) {
      if (view.bare[end] === '{') depth++;
      else if (view.bare[end] === '}' && --depth === 0) break;
    }
    const props = view.code.slice(k, end + 1);
    /** @param {string} key @returns {RegExp} */
    const keyRe = (key) => new RegExp(`(?:^|[,{\\s])['"]?${key}['"]?\\s*:\\s*`);
    const type = keyRe('type').exec(props);
    if (type) {
      const literal = /^(['"`])([^'"`]*)\1/.exec(props.slice((type.index ?? 0) + type[0].length));
      if (!literal) {
        hits.push({ index, message: "入力欄の type を確かめられない（h('input', {type: 'text', …}) の形でその場に書く）" });
        continue;
      }
      if (literal[2] !== 'text') continue;
    }
    /** @type {[string, RegExp, string][]} 属性の名前・値の形・表示 */
    const required = [
      ['spellcheck', /^(?:(['"`])false\1|false\b)/, 'spellcheck="false"'],
      ['autocomplete', /^(['"`])off\1/, 'autocomplete="off"'],
      ['autocapitalize', /^(['"`])off\1/, 'autocapitalize="off"'],
    ];
    const missing = required
      .filter(([key, value]) => {
        const at = keyRe(key).exec(props);
        return !at || !value.test(props.slice((at.index ?? 0) + at[0].length));
      })
      .map(([, , label]) => label);
    if (missing.length > 0) hits.push({ index, message: `名前の入力欄に ${missing.join('・')} が無い（DATA-12）` });
  }
  return hits;
}

/**
 * T1a-4 の D と I（LINT-09・LINT-10）: 文字列のリテラル（タグの無いテンプレートを含む）の戻した値が API_NAME_RULES の名前と
 * 一致するもの（el['inner\x48TML']・const k = 'ev\x61l'）と、添字のキーが 'constructor' のもの（o['constructor']['constructor']
 * で Function に届く。変数を経由する形は既知の見逃し）。LINT-09 の名前を書いたとおりに書いた文字列（'innerHTML'）は、
 * DOM_FORBIDDEN の行（文字列の中も見る）がすでに数えるので、ここでは数えない（1 か所に 1 件）。
 * @param {JsView} view
 * @returns {{rule: string, index: number, label: string}[]}
 */
function apiNameHits(view) {
  /** @type {{rule: string, index: number, label: string}[]} */
  const hits = [];
  for (const { start, raw, value } of literalValues(view)) {
    if (!Object.hasOwn(API_NAME_RULES, value) || (API_NAME_RULES[value] === 'LINT-09' && raw === value)) continue;
    hits.push({ rule: API_NAME_RULES[value], index: start, label: `文字列の値が API の名前（'${value}'。添字・変数で呼ぶ形）` });
  }
  for (const { start, key } of subscriptKeys(view)) {
    if (key === 'constructor') hits.push({ rule: 'LINT-10', index: start, label: "添字のキー 'constructor'（Function に届く）" });
  }
  return hits;
}

/**
 * 検査の結果を 1 件ずつ足す関数（行は位置から数える。位置が負なら 0 行目＝ファイル全体）。
 * @typedef {(rule: string, index: number, message: string, level?: 'error' | 'warn') => void} AddFinding
 */

/**
 * 1 ファイルを検査する（LINT-07 を除く全部。LINT-07 は lintImportGraph で、test/unit・test/helpers の動的 import( の引数と
 * createRequire・require( だけはここで見る）。
 * @param {string} rel 根からの相対（'/' 区切り。規則の対象を決める。"\" 区切りは RangeError。AC-07）
 * @param {string} rawText
 * @returns {CheckFinding[]}
 */
export function lintFile(rel, rawText) {
  assertSlashPath(rel);
  const text = rawText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const ext = path.extname(rel);
  const lineOf = lineFinder(text);
  /** @type {CheckFinding[]} */
  const findings = [];
  /** @type {AddFinding} */
  const add = (rule, index, message, level = 'error') =>
    findings.push({ rule, level, file: rel, line: index < 0 ? 0 : lineOf(index), message });

  const view = ext === '.js' || ext === '.mjs' ? scanJs(text) : null;
  const css = ext === '.css' ? scanCss(text) : null;
  // T1a-5a ⓪（DEF-005）: .html は、コメントを空白にした形を今の読み方と T1a-3 までの読み方（属性値の中の
  // "<!--…-->" も空白にする）の 2 つ作り、LINT-01・05・09 を両方に当てて和にする（dist の LINT-02 と同じ和）。
  // 和は行と文言ごとに、当たりの多い読み方の当たりを残す（同じ数なら今の読み方。同じ位置で同じ文言は 1 件のまま）。
  // 2 つの読み方が同じ行の同じ誤りを違う位置に数えた形（"<!--!>" の後の a。check_nets.test.js の SEC-02）を 2 件にせず、
  // 行と文言ごとの件数はどちらの読み方よりも減らさない（npm run lint の表示も行と文言で 1 つにまとめる。runSourceCheck）
  const htmls = ext === '.html' ? [stripHtmlComments(text), stripHtmlCommentsLegacy(text)] : [];
  /** @param {(html: string) => {index: number, message: string}[]} scan @returns {{index: number, message: string}[]} */
  const htmlUnion = (scan) => {
    const best = /** @type {Map<string, {index: number, message: string}[]>} */ (new Map());
    for (const html of htmls) {
      const mine = /** @type {Map<string, {index: number, message: string}[]>} */ (new Map());
      for (const hit of uniqueHits(scan(html))) {
        const key = `${lineOf(hit.index)}\n${hit.message}`;
        mine.set(key, [...(mine.get(key) ?? []), hit]);
      }
      for (const [key, list] of mine) if (list.length > (best.get(key)?.length ?? 0)) best.set(key, list);
    }
    return [...best.values()].flat().sort((a, b) => a.index - b.index);
  };

  // LINT-11: ファイルの行数（警告）
  const lineCount = text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length;
  if (lineCount > MAX_FILE_LINES) add('LINT-11', -1, `${lineCount} 行（${MAX_FILE_LINES} 行を超えた。分割を検討する）`, 'warn');
  if (view) lintAnyJs(rel, text, view, add);
  // LINT-07 の test/unit・test/helpers（T1a-4 の F）: 計算した import( と createRequire・require(
  for (const hit of view ? testImportHits(rel, view.bare, DYNAMIC_IMPORT_ALLOWED.includes(rel)) : []) {
    add('LINT-07', hit.index, hit.message);
  }
  if (!rel.startsWith('src/')) return findings;

  // ここから製品のコードの規則（src/** だけ）。LINT-01 は、JS の本文を実行時の文字にした形（文字列のエスケープを戻した形。
  // URL の形は正規表現の中身を除き、API・入口の行は残す）と T1a-4 ② の形の和で、HTML は書いたとおりの形と文字参照を戻した
  // 形の和で、CSS は書いたとおりの形で見る（guidelines §4.1 N2 ③ の注）
  if (ext === '.mjs') add('LINT-14', -1, 'src の下の .mjs（tsc の 3 つの設定は .js だけを見るので、型の網の外になる。T1a-4 の H）');
  // T1a-5a ①（SEC-01）: "/// <reference" の指示（lib・types・path・no-default-lib）は何行目でも誤り。行のコメントの先頭だけを
  // 見るので、文字列の中の同じ字面は当てない。.d.ts は lint の対象の外で、check_tsc.test.js の tsc の網で受ける
  for (const c of view ? view.comments : []) {
    if (/^\/\/\/\s*<reference\b/i.test(c.text)) add('LINT-14', c.start, REFERENCE_MESSAGE);
  }
  const external = view ? jsExternalHits(text, view) : css ? scanExternal(css.code) : htmlUnion(htmlExternalHits);
  for (const hit of external) add('LINT-01', hit.index, hit.message);
  if (css) for (const at of hoverOutsideMedia(css.bare)) add('LINT-05', at, HOVER_MESSAGE);
  const hovers = (/** @type {string} */ h) => htmlStyleHovers(h).map((index) => ({ index, message: HOVER_MESSAGE }));
  for (const hit of htmlUnion(hovers)) add('LINT-05', hit.index, hit.message);
  /** @param {string} h */
  const doms = (h) => scanTable(h, DOM_FORBIDDEN).map((x) => ({ index: x.index, message: x.label }));
  for (const hit of htmlUnion(doms)) add('LINT-09', hit.index, hit.message);
  if (view) lintSrcJs(rel, view, add);
  return findings;
}

/** LINT-05 の :hover の文言。 */
const HOVER_MESSAGE = '@media (hover: hover) の外の :hover';
/** LINT-14 の reference の指示の文言（T1a-5a ①）。 */
const REFERENCE_MESSAGE = '/// <reference の指示がある（tsc に lib・types・ファイルを足して、型の網を外す。T1a-5a の SEC-01）';

/**
 * どの JS にも当てる規則（LINT-11 の default export・console、LINT-14）。
 * @param {string} rel
 * @param {string} text
 * @param {JsView} view
 * @param {AddFinding} add
 */
function lintAnyJs(rel, text, view, add) {
  // LINT-11: default export（例外は DEFAULT_EXPORT_ALLOWED だけ）と console.*（tools/・test/ を除く）
  if (!DEFAULT_EXPORT_ALLOWED.includes(rel)) {
    for (const at of defaultExports(view)) add('LINT-11', at, 'default export（named export だけにする。03 §13 規約 2）');
  }
  if (!rel.startsWith('tools/') && !rel.startsWith('test/')) {
    for (const m of view.bare.matchAll(CONSOLE_RE)) {
      add('LINT-11', m.index ?? 0, 'console.* の直接の呼び出し（app/log.js を使う。guidelines §5.7）');
    }
  }
  // LINT-14: 先頭の // @ts-check と、@ts-ignore の指示。字句を読み切れない所（閉じないコメントなど）も、
  // 後ろの規則が黙って効かなくなるので誤りにする（BREAK-08）
  const lines = text.split('\n');
  const first = (lines[0].startsWith('#!') ? lines[1] : lines[0]) ?? '';
  if (first.trim() !== '// @ts-check') add('LINT-14', 0, '先頭の行が // @ts-check でない（guidelines §5.4）');
  for (const at of tsDirectives(view.comments, 'ts-ignore')) {
    add('LINT-14', at, '@ts-ignore がある（@ts-expect-error に理由のコメントを付ける。guidelines §5.4）');
  }
  // T1a-4 の H: tsc の型の網（純粋な層の DOM・Node の名前）を黙らせない
  for (const at of tsDirectives(view.comments, 'ts-nocheck')) add('LINT-14', at, '@ts-nocheck がある（型の網を外す）');
  for (const at of isPureModule(rel) ? tsDirectives(view.comments, 'ts-expect-error') : []) {
    add('LINT-14', at, '純粋な層の @ts-expect-error（tsc を黙らせて決定性の網を抜けない。テストは使ってよい）');
  }
  for (const p of view.problems) add('LINT-14', p.index, p.message);
}

/** LINT-11 の console（window.・globalThis. などの前置き、"?."、[] の形も。AC-07）。 */
const CONSOLE_RE = /(?<![\w$.])(?:(?:window|self|globalThis|top|parent)\s*\??\.\s*)*console\s*(?:\??\.\s*[A-Za-z_$]|(?:\?\.)?\s*\[)/g;

/**
 * 製品のコードの JS（src/**）だけに当てる規則（LINT-05・06・08・09・10・12・13）。
 * @param {string} rel
 * @param {JsView} view
 * @param {AddFinding} add
 */
function lintSrcJs(rel, view, add) {
  for (const hit of pointerOnlyEvents(view.code)) add('LINT-05', hit.index, hit.label);
  for (const hit of scanTable(view.bare, LOWER_BOUND_FORBIDDEN)) add('LINT-06', hit.index, `下限で使えない API: ${hit.label}`);
  for (const r of view.regexes) if (r.flags.includes('v')) add('LINT-06', r.start, '下限で使えない API: 正規表現の v フラグ');
  for (const m of view.code.matchAll(/\bRegExp\s*\([^()]*,\s*(['"`])[a-z]*v[a-z]*\1\s*\)/g)) {
    add('LINT-06', m.index ?? 0, '下限で使えない API: 正規表現の v フラグ');
  }
  for (const hit of urlPartAssignments(view)) add('LINT-01', hit.index, hit.message);
  for (const hit of pureApiHits(rel, view)) add('LINT-08', hit.index, `純粋なモジュールで禁止の API: ${hit.label}`);
  for (const hit of scanTable(view.code, DOM_FORBIDDEN)) add('LINT-09', hit.index, hit.label);
  // LINT-10 は、正規表現の中身を残した形にも当てる（レビュー §6。同じ所の同じ名前は 1 件）
  const evals = [view.bare, view.bareKeepRegex].flatMap((t) => scanTable(t, EVAL_FORBIDDEN));
  for (const hit of new Map(evals.map((h) => [`${h.index}\n${h.label}`, h])).values()) add('LINT-10', hit.index, hit.label);
  for (const hit of apiNameHits(view)) add(hit.rule, hit.index, hit.label);
  for (const at of runnerImports(rel, view.code)) add('LINT-12', at, RUNNER_MESSAGE);
  if (rel.startsWith('src/app/') || rel.startsWith('src/ui/')) {
    for (const m of view.code.matchAll(/['"`]?\bchoices['"`]?\s*(?::|=(?!=))\s*(['"`])off\1/g)) {
      add('LINT-12', m.index ?? 0, "choices: 'off' は app・ui で使わない（03 §3.3）");
    }
  }
  for (const hit of nameInputs(view)) add('LINT-13', hit.index, hit.message);
}

// ---------------------------------------------------------------------------------------------
// 全体と表示
// ---------------------------------------------------------------------------------------------

/**
 * 根の下の対象を全部検査する。
 * @param {{root: string}} options
 * @returns {Promise<{files: string[], findings: CheckFinding[]}>}
 */
export async function runSourceCheck({ root }) {
  const files = listLintTargets(root);
  // 根の指定違い（--root の打ち違いなど）で、何も検査せずに合格にしない（SPEC-06）
  if (!files.some((f) => f.startsWith('src/'))) {
    throw new Error(`src の下に検査の対象が 1 つも無い（根 ${root}。--root の指定が正しいか確かめる）`);
  }
  /** @type {CheckFinding[]} */
  const findings = [];
  for (const rel of files) findings.push(...lintFile(rel, readFileSync(path.join(root, rel), 'utf8')));
  findings.push(...(await lintImportGraph({ root, files })));
  /** @type {Set<string>} */
  const seen = new Set();
  const unique = findings.filter((f) => {
    const key = `${f.rule}\n${f.file}\n${f.line}\n${f.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { files, findings: unique };
}

/**
 * 検査の結果を規則ごとの表にする。
 * @param {readonly CheckFinding[]} findings
 * @param {number} fileCount
 * @returns {string}
 */
export function formatCheckFindings(findings, fileCount) {
  const lines = [`ソースの静的検査（LINT-01〔ソースの分〕・05〜14。対象 ${fileCount} ファイル）`];
  for (const rule of CHECK_RULES) {
    const mine = findings.filter((f) => f.rule === rule);
    const verdict = mine.some((f) => f.level === 'error') ? '不合格' : mine.length > 0 ? '警告' : '合格';
    lines.push(`  ${rule}  ${verdict}`);
    for (const f of mine) {
      const where = f.line > 0 ? `${f.file}:${f.line}` : f.file;
      lines.push(`    - ${f.level === 'error' ? '誤り' : '警告'}: ${where}: ${f.message}`);
    }
  }
  return lines.join('\n');
}

/**
 * 引数を読む。
 * @param {string[]} argv
 * @returns {{root: string}}
 */
export function parseCheckArgs(argv) {
  const args = { root: PROJECT_ROOT };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root' && argv[i + 1]) args.root = path.resolve(argv[++i]);
    else throw new RangeError(`知らない引数: ${argv[i]}（使い方: node tools/check.mjs [--root <dir>]）`);
  }
  return args;
}

if (isMainEntry(import.meta.url)) {
  /** @type {{root: string}} */
  let args;
  try {
    args = parseCheckArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(2);
  }
  runSourceCheck(args).then(
    ({ files, findings }) => {
      console.log(formatCheckFindings(findings, files.length));
      process.exitCode = findings.some((f) => f.level === 'error') ? 1 : 0;
    },
    (e) => {
      console.error(e);
      process.exitCode = 1;
    },
  );
}
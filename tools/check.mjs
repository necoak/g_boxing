// @ts-check
// ソースの静的検査（npm run lint の ①。T1_spec §1.4 の LINT-01〔ソースの分〕・05〜14、guidelines §2.2・§4・§5・§10、03 §13）。
// 依存を足さず（ADR-0008）、正規表現と esbuild の構文の情報（LINT-07 の metafile の import グラフ）だけで見る。
//
// 誤検知を避けるため、JS は先に字句を分け（scanJs）、規則ごとに見る形を選ぶ:
//   - コメントだけを除いた形（文字列の中も見る）: LINT-01（URL・'stun:' など）・05（イベント名）・09・12・13
//   - コメントと文字列（と正規表現の中身）を除いた形: LINT-06・08・10・11（default export・console）
// 規則ごとの対象（T1_spec §1.4 v0.9.6）: 製品のコードの規則（LINT-01・05・06・08・09・10・12・13）は src/** の外に当てない
// （LINT-08 は core・match・portrait〔render.js 以外〕・*.calc.js だけ、LINT-12 は ui・audio・app の該当の所だけ）。
// 規約の規則（LINT-11・14）は対象の範囲の全部。LINT-07 は src/** と test/unit/** の import。
// 字句を読み切れない所（閉じないコメント・文字列・テンプレート）は LINT-14 の誤りにする（後ろの規則が黙って効かなく
// ならないように）。LINT-12 は指定子の文字に加えて、esbuild が解決した後の行き先でも見る（拡張子を省いた import）。
// esbuild が束ねるのに lint の対象の外のファイル（.cjs・.json など）は LINT-07 の誤り（中身がどの規則にも掛からないので）。
//
// 使い方: node tools/check.mjs [--root <dir>]（--root はテストで小さなプロジェクトを検査するときだけ）

import * as esbuild from 'esbuild';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blankHtmlComments, scanExternal } from './check_dist.mjs';
import { isMainEntry } from './entry.mjs';

/** リポジトリの根（このファイルの 1 つ上）。 */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 対象の範囲（根からの相対。T1_spec §1.4。tsconfig.node.json の include と同じく playwright.config.mjs を含む）。 */
export const LINT_SCOPE = Object.freeze(['src/**', 'test/**', 'tools/*.mjs', 'tools/sim/**', 'playwright.config.mjs']);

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

/**
 * 検査の結果の 1 件。
 * @typedef {object} CheckFinding
 * @property {string} rule     'LINT-01' など
 * @property {'error' | 'warn'} level
 * @property {string} file     根からの相対（'/' 区切り）
 * @property {number} line     1 から（ファイル全体のときは 0）
 * @property {string} message
 */

// ---------------------------------------------------------------------------------------------
// 範囲
// ---------------------------------------------------------------------------------------------

/**
 * パスが型（'dir/**'・'dir/*.mjs'・ファイル名）に当てはまるか。
 * @param {string} rel 根からの相対（'/' 区切り）
 * @param {string} pattern
 * @returns {boolean}
 */
export function matchesPattern(rel, pattern) {
  if (pattern.endsWith('/**')) return rel.startsWith(pattern.slice(0, -2));
  if (!pattern.includes('*')) return rel === pattern;
  const re = new RegExp(`^${pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`);
  return re.test(rel);
}

/**
 * lint の対象か（範囲の中で、対象外でない）。
 * @param {string} rel
 * @returns {boolean}
 */
export function isLintTarget(rel) {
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
// 字句（JS・CSS・HTML）。位置と改行を保ったまま、コメント・文字列を空白に置き換えた形を作る
// ---------------------------------------------------------------------------------------------

/** 直後の "/" が正規表現の始まりになるキーワード。 */
const REGEX_AFTER_WORDS = new Set([
  ...['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete'],
  ...['void', 'throw', 'case', 'do', 'else', 'yield', 'await'],
]);

/** 条件の括弧の後に文が続くキーワード（その ")" の後の "/" は正規表現。if (x) /re/.test(s) など。BREAK-08・SEC-07）。 */
const PAREN_BEFORE_STATEMENT = new Set(['if', 'while', 'for', 'with']);

/** 語（識別子・キーワード）。\u エスケープを含めてよい。 */
const WORD_RE = /^(?:[\w$\u0080-\uffff]|\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\})+/;

/**
 * JS の字句を分けた結果。
 * @typedef {object} JsView
 * @property {string} code      コメントを空白にした形（文字列・正規表現の中は残す。識別子の \u エスケープは復号する）
 * @property {string} bare      コメント・文字列・テンプレートの文字の部分・正規表現の中身を空白にした形（引用符と "/" は残す）
 * @property {{start: number, end: number, text: string}[]} comments
 * @property {{start: number, end: number, flags: string}[]} regexes
 * @property {{index: number, message: string}[]} problems  閉じないコメント・文字列・テンプレート（字句の読み違いの疑い）
 */

/**
 * 字句を読む途中の状態（scanJs と字句の種類ごとの関数だけで使う）。
 * @typedef {object} LexState
 * @property {string} src
 * @property {number} i         次に読む位置
 * @property {string[]} code
 * @property {string[]} bare
 * @property {JsView['comments']} comments
 * @property {JsView['regexes']} regexes
 * @property {JsView['problems']} problems
 * @property {number[]} braces  テンプレートの ${ の中の { の深さ（入れ子のテンプレートごとに 1 つ）
 * @property {boolean[]} parens 開いている "(" ごとに、if・while・for・with の条件の括弧か
 * @property {boolean} isRegexAllowed 次の "/" を正規表現の始まりと読むか
 * @property {string} last      直前の字句（空白・コメントを除く）
 */

/** @param {string[]} arr @param {number} from @param {number} to */
function blankRange(arr, from, to) {
  for (let k = from; k < to; k++) if (arr[k] !== '\n') arr[k] = ' ';
}

/**
 * JS を字句に分け、位置を保った 2 つの形を作る（正規表現とわり算は、直前の字句で見分ける）。
 * ここは振り分けだけにし、字句の種類ごとの読み取りは lexComment などに分ける（guidelines §5.1。SPEC-04）。
 * @param {string} src
 * @returns {JsView}
 */
export function scanJs(src) {
  /** @type {LexState} */
  const st = {
    src,
    i: 0,
    code: src.split(''),
    bare: src.split(''),
    comments: [],
    regexes: [],
    problems: [],
    braces: [],
    parens: [],
    isRegexAllowed: true,
    last: '',
  };
  if (src.startsWith('#!')) {
    st.i = src.indexOf('\n') === -1 ? src.length : src.indexOf('\n');
    blankRange(st.code, 0, st.i);
    blankRange(st.bare, 0, st.i);
  }
  while (st.i < src.length) {
    const c = src[st.i];
    const next = src[st.i + 1] ?? '';
    if (c === '/' && (next === '/' || next === '*')) lexComment(st);
    else if (c === '"' || c === "'") lexString(st);
    else if (c === '`') lexTemplate(st, st.i++);
    else if (c === '/' && st.isRegexAllowed && lexRegex(st)) continue;
    else if (/[A-Za-z_$\u0080-\uffff]/.test(c) || (c === '\\' && next === 'u')) lexWord(st);
    else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(next))) lexNumber(st);
    else lexPunct(st); // 閉じない "/" もここでわり算として読む
  }
  return { code: st.code.join(''), bare: st.bare.join(''), comments: st.comments, regexes: st.regexes, problems: st.problems };
}

/**
 * 行のコメントとブロックのコメント。閉じないブロックのコメントは problems に出す（黙って終わりまで空白にしない。BREAK-08）。
 * @param {LexState} st
 */
function lexComment(st) {
  const { src, i } = st;
  let end = src.length;
  if (src[i + 1] === '/') end = src.indexOf('\n', i) === -1 ? src.length : src.indexOf('\n', i);
  else if (src.indexOf('*/', i + 2) !== -1) end = src.indexOf('*/', i + 2) + 2;
  else st.problems.push({ index: i, message: 'ブロックのコメントが閉じない（字句を読み切れず、後ろを検査できない）' });
  st.comments.push({ start: i, end, text: src.slice(i, end) });
  blankRange(st.code, i, end);
  blankRange(st.bare, i, end);
  st.i = end;
}

/**
 * 引用符の文字列。行の中で閉じないものは problems に出す（正しい JS では起きないので、読み違いの疑い）。
 * @param {LexState} st
 */
function lexString(st) {
  const { src, i } = st;
  let j = i + 1;
  while (j < src.length && src[j] !== src[i] && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
  if (j >= src.length || src[j] === '\n') {
    st.problems.push({ index: i, message: '文字列が行の中で閉じない（字句の読み違いの疑い。後ろを検査できない）' });
  }
  blankRange(st.bare, i + 1, Math.min(j, src.length));
  st.i = j + 1;
  st.isRegexAllowed = false;
  st.last = '"';
}

/**
 * テンプレートの文字の部分を st.i から読み、"`" か "${" で止まる。閉じなければ problems に出す。
 * @param {LexState} st
 * @param {number} openedAt テンプレートの始まり（"`" か、式の後の "}"）の位置
 */
function lexTemplate(st, openedAt) {
  const { src } = st;
  const start = st.i;
  while (st.i < src.length) {
    if (src[st.i] === '\\') st.i += 2;
    else if (src[st.i] === '`' || (src[st.i] === '$' && src[st.i + 1] === '{')) {
      blankRange(st.bare, start, st.i);
      const isEnd = src[st.i] === '`';
      st.i += isEnd ? 1 : 2;
      if (!isEnd) st.braces.push(0);
      st.isRegexAllowed = !isEnd;
      st.last = isEnd ? '`' : '${';
      return;
    } else st.i++;
  }
  blankRange(st.bare, start, src.length);
  st.problems.push({ index: openedAt, message: 'テンプレートが閉じない（字句を読み切れず、後ろを検査できない）' });
}

/**
 * 正規表現のリテラル（[] の中の "/" では閉じない）。行の中で閉じなければ何もせずに false（わり算として読み直す）。
 * @param {LexState} st
 * @returns {boolean}
 */
function lexRegex(st) {
  const { src, i } = st;
  let j = i + 1;
  let isInClass = false;
  while (j < src.length && src[j] !== '\n' && (src[j] !== '/' || isInClass)) {
    if (src[j] === '\\') j++;
    else if (src[j] === '[') isInClass = true;
    else if (src[j] === ']') isInClass = false;
    j++;
  }
  if (j >= src.length || src[j] === '\n') return false;
  const flags = /^[a-z]*/.exec(src.slice(j + 1, j + 17))?.[0] ?? '';
  st.regexes.push({ start: i, end: j + 1 + flags.length, flags });
  blankRange(st.bare, i + 1, j);
  st.i = j + 1 + flags.length;
  st.isRegexAllowed = false;
  st.last = '/';
  return true;
}

/**
 * 語。識別子の \u エスケープは復号して 2 つの形に書き込む（元と同じ長さになるよう後ろを空白で埋める。
 * "el.innerHTML" が規則をすり抜けないように。SEC-07）。"." の後の語は名前（o.return / 2 はわり算）。
 * @param {LexState} st
 */
function lexWord(st) {
  const raw = WORD_RE.exec(st.src.slice(st.i, st.i + 256))?.[0] ?? st.src[st.i];
  let word = raw;
  if (raw.includes('\\')) {
    word = raw.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (m, braced, plain) => {
      const point = parseInt(braced ?? plain, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : m;
    });
    const shown = word.padEnd(raw.length, ' ');
    for (let k = 0; k < raw.length; k++) st.code[st.i + k] = st.bare[st.i + k] = shown[k];
  }
  const isProperty = st.last === '.';
  st.i += raw.length;
  st.isRegexAllowed = !isProperty && REGEX_AFTER_WORDS.has(word);
  st.last = isProperty ? `.${word}` : word;
}

/** 数。 @param {LexState} st */
function lexNumber(st) {
  st.i += /^[\w.]+/.exec(st.src.slice(st.i, st.i + 64))?.[0].length ?? 1;
  st.isRegexAllowed = false;
  st.last = '0';
}

/**
 * 記号と空白。"++"・"--" は直前のまま（後置なら次の "/" はわり算、前置なら値が続く。AC-02）。")" は対応する "(" が
 * if・while・for・with の条件なら正規表現を許す。"]" の後はわり算。"}" がテンプレートの式を閉じたら文字の部分に戻る。
 * @param {LexState} st
 */
function lexPunct(st) {
  const c = st.src[st.i++];
  if (/\s/.test(c)) return;
  if ((c === '+' || c === '-') && st.src[st.i] === c) {
    st.i++;
    st.last = c + c;
    return;
  }
  const top = st.braces.length - 1;
  if (c === '}' && top >= 0 && st.braces[top] === 0) {
    st.braces.pop();
    lexTemplate(st, st.i - 1);
    return;
  }
  if (c === '{' && top >= 0) st.braces[top]++;
  else if (c === '}' && top >= 0) st.braces[top]--;
  if (c === '(') st.parens.push(PAREN_BEFORE_STATEMENT.has(st.last));
  st.isRegexAllowed = c === ')' ? (st.parens.pop() ?? false) : c !== ']';
  st.last = c;
}

/**
 * CSS のコメントを空白にした形と、さらに文字列の中も空白にした形（位置と改行を保つ）。
 * @param {string} src
 * @returns {{code: string, bare: string}}
 */
export function scanCss(src) {
  const code = src.split('');
  const bare = src.split('');
  let i = 0;
  while (i < src.length) {
    if (src[i] === '/' && src[i + 1] === '*') {
      const close = src.indexOf('*/', i + 2);
      const end = close === -1 ? src.length : close + 2;
      for (let k = i; k < end; k++) if (src[k] !== '\n') code[k] = bare[k] = ' ';
      i = end;
    } else if (src[i] === '"' || src[i] === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== src[i] && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      for (let k = i + 1; k < Math.min(j, src.length); k++) bare[k] = ' ';
      i = j + 1;
    } else i++;
  }
  return { code: code.join(''), bare: bare.join('') };
}

/**
 * HTML のコメントを空白にした形（位置と改行を保つ）。HTML の字句の規則どおりに読む（"<!-->"・"<!--->" はその場で閉じ、
 * "--!>" でも閉じる）。dist の検査（LINT-02）と同じ読み方（tools/check_dist.mjs の blankHtmlComments。SEC-01）。
 * @param {string} src
 * @returns {string}
 */
export function stripHtmlComments(src) {
  return blankHtmlComments(src);
}

/**
 * 位置から行番号（1 から）を引く関数を作る。
 * @param {string} text
 * @returns {(index: number) => number}
 */
function lineFinder(text) {
  /** @type {number[]} */
  const starts = [0];
  for (let k = 0; k < text.length; k++) if (text[k] === '\n') starts.push(k + 1);
  return (index) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

// ---------------------------------------------------------------------------------------------
// 規則の表
// ---------------------------------------------------------------------------------------------

/** 正規表現と表示の名前の組の表。 @typedef {ReadonlyArray<readonly [RegExp, string]>} RuleTable */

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
 * LINT-08: core・match・portrait（render.js 以外）・*.calc.js の禁止 API（guidelines §5.2、03 §3.2）。
 * コメントと文字列を除いて見る。例外は core/text.js の Intl.Segmenter と normalize だけ（P1-A_tasks §8 ③）。
 * @type {RuleTable}
 */
export const PURE_FORBIDDEN = Object.freeze([
  [/(?<![\w$.])window\b/, 'window'],
  [/(?<![\w$.])document\b/, 'document'],
  [/(?<![\w$.])navigator\b/, 'navigator'],
  [/(?<![\w$.])localStorage\b/, 'localStorage'],
  [/(?<![\w$.])indexedDB\b/, 'indexedDB'],
  [/(?<![\w$.])performance\b/, 'performance'],
  [/\bDate\s*\.\s*now\b/, 'Date.now'],
  [/(?<![\w$.])Date\s*\(/, 'new Date('],
  [/\bMath\s*\.\s*random\b/, 'Math.random'],
  [/\bMath\s*\.\s*(?:exp|expm1|log|log10|log2|log1p|pow|hypot|cbrt)\b/, '超越関数（Math.exp など）'],
  [/\bMath\s*\.\s*(?:a?(?:sin|cos|tan)h?|atan2)\b/, '超越関数（Math.exp など）'],
  [/\*\*/, '**'],
  [/\blocaleCompare\b/, 'localeCompare'],
  [/\bIntl\s*\./, 'Intl.'],
  [/\btoLocale(?:String|DateString|TimeString|UpperCase|LowerCase)\b/, 'toLocaleString'],
  [/\.\s*normalize\s*\(/, 'normalize'],
]);

/** LINT-08 の例外のファイル（Intl.Segmenter と normalize だけを許す。guidelines §4.3 D3）。 */
export const PURE_TEXT_FILE = 'src/core/text.js';

/**
 * LINT-09: 文字列を HTML として入れる API（D1）、インラインのイベント属性・javascript:・target=_blank（D4）、postMessage（D5）。
 * @type {RuleTable}
 */
export const DOM_FORBIDDEN = Object.freeze([
  [/\binnerHTML\b/, 'innerHTML'],
  [/\bouterHTML\b/, 'outerHTML'],
  [/\binsertAdjacentHTML\b/, 'insertAdjacentHTML'],
  [/\bdocument\s*\.\s*write(?:ln)?\s*\(/, 'document.write'],
  [/\bcreateContextualFragment\b/, 'createContextualFragment'],
  [/\bDOMParser\b/, 'DOMParser'],
  [/\bsetAttribute(?:NS)?\s*\(\s*(?:[^,()]*,\s*)?['"`]on[a-z]+['"`]/i, 'インラインのイベント属性'],
  [/<[a-z][^<>\n]*\son[a-z]+\s*=/i, 'インラインのイベント属性'],
  [/\bjavascript\s*:/i, 'javascript: の URL'],
  [/(?<![\w$])_blank\b/, 'target=_blank'],
  [/\bpostMessage\b/, 'postMessage'],
  [/\baddEventListener\s*\(\s*['"`]message(?:error)?['"`]|\bonmessage(?:error)?\s*=(?!=)/, 'message の購読'],
]);

/**
 * LINT-10: 文字列をコードとして動かすもの（guidelines §4.2）。コメントと文字列の中身を除いて見る（引用符は残る）。
 * eval は呼び出しでない参照（(0, eval)(s)・window.eval）も、Function は globalThis. などの付いた形も拾う（BREAK-09）。
 * @type {RuleTable}
 */
export const EVAL_FORBIDDEN = Object.freeze([
  [/(?<![\w$.])(?:(?:window|self|globalThis)\s*\??\.\s*)*eval\b/, 'eval'],
  [/(?<![\w$.])(?:(?:window|self|globalThis)\s*\??\.\s*)*Function\s*\(/, 'new Function'],
  [/\bset(?:Timeout|Interval)\s*\(\s*['"`]/, '文字列の setTimeout・setInterval'],
]);

/** LINT-05: contextmenu の購読で許す形（preventDefault だけを呼ぶ関数。03 §11.4）。 */
const PREVENT_DEFAULT_ONLY = (() => {
  const param = String.raw`([A-Za-z_$][\w$]*)`; // 引数の名前（\1 で本体と結ぶ）
  const call = String.raw`\1\s*\.\s*preventDefault\s*\(\s*\)`;
  const block = String.raw`\{\s*${call}\s*;?\s*\}`;
  return Object.freeze([
    new RegExp(String.raw`^\(\s*${param}\s*\)\s*=>\s*(?:${block}|${call})`),
    new RegExp(String.raw`^${param}\s*=>\s*(?:${block}|${call})`),
    new RegExp(String.raw`^function\s*[\w$]*\s*\(\s*${param}\s*\)\s*${block}`),
  ]);
})();

// ---------------------------------------------------------------------------------------------
// ファイルごとの規則
// ---------------------------------------------------------------------------------------------

/**
 * 正規表現の一覧で text を調べ、当たった所ごとに 1 件にする。
 * @param {string} text
 * @param {RuleTable} table
 * @returns {{index: number, label: string}[]}
 */
function scanTable(text, table) {
  /** @type {{index: number, label: string}[]} */
  const hits = [];
  for (const [re, label] of table) {
    for (const m of text.matchAll(new RegExp(re.source, `${re.flags}g`))) hits.push({ index: m.index ?? 0, label });
  }
  return hits;
}

/**
 * LINT-08 を当てるファイルか（core・match・portrait〔render.js 以外〕・*.calc.js）。
 * @param {string} rel
 * @returns {boolean}
 */
export function isPureModule(rel) {
  if (!rel.startsWith('src/') || !/\.m?js$/.test(rel)) return false;
  if (rel.startsWith('src/core/') || rel.startsWith('src/match/') || rel.endsWith('.calc.js')) return true;
  return rel.startsWith('src/portrait/') && rel !== 'src/portrait/render.js';
}

/**
 * @media の prelude が「ホバーのできる端末だけ」に当たるか。条件の並び（","）の全部の項が (hover: hover) を含み、
 * not で始まらないときだけ真（`not (hover: hover)` と `(hover: hover), (pointer: coarse)` はタッチの端末に当たる。BREAK-07）。
 * @param {string} prelude
 * @returns {boolean}
 */
function isHoverOnlyMedia(prelude) {
  const m = /^\s*@media\b([\s\S]*)$/i.exec(prelude);
  return m !== null && m[1].split(',').every((q) => /\(\s*hover\s*:\s*hover\s*\)/i.test(q) && !/^\s*not\b/i.test(q));
}

/**
 * LINT-05 の CSS: @media (hover: hover) の外の :hover（ホバーだけで表示が変わる規則。03 §11.4）。
 * @param {string} bare コメントと文字列を除いた CSS
 * @returns {number[]} :hover の位置
 */
function hoverOutsideMedia(bare) {
  /** @type {number[]} */
  const hits = [];
  /** @type {boolean[]} 開いているブロックごとに、(hover: hover) の @media の中か */
  const stack = [];
  let preludeStart = 0;
  for (let k = 0; k < bare.length; k++) {
    const c = bare[k];
    if (c === '{') {
      const prelude = bare.slice(preludeStart, k);
      const isInHover = stack.some(Boolean);
      const isHoverMedia = isHoverOnlyMedia(prelude);
      const at = prelude.search(/:hover\b/);
      if (!/^\s*@/.test(prelude) && at !== -1 && !isInHover) hits.push(preludeStart + at);
      stack.push(isHoverMedia);
      preludeStart = k + 1;
    } else if (c === '}') {
      stack.pop();
      preludeStart = k + 1;
    } else if (c === ';') preludeStart = k + 1;
  }
  return hits;
}

/**
 * LINT-05 の HTML: <style> の中身にも hoverOutsideMedia を当てる（位置は HTML の中の位置。SPEC-07）。
 * @param {string} html コメントを除いた HTML
 * @returns {number[]}
 */
function htmlStyleHovers(html) {
  /** @type {number[]} */
  const hits = [];
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
    const offset = (m.index ?? 0) + m[0].indexOf('>') + 1;
    for (const at of hoverOutsideMedia(scanCss(m[1]).bare)) hits.push(offset + at);
  }
  return hits;
}

/**
 * LINT-05 の JS: dblclick の購読と、preventDefault だけではない contextmenu の処理。
 * @param {string} code コメントを除いた JS（文字列は残す）
 * @returns {{index: number, label: string}[]}
 */
function pointerOnlyEvents(code) {
  /** @type {{index: number, label: string}[]} */
  const hits = [];
  for (const m of code.matchAll(/\bondblclick\b|['"`]dblclick['"`]/g)) {
    hits.push({ index: m.index ?? 0, label: 'dblclick の購読' });
  }
  for (const m of code.matchAll(/['"`]contextmenu['"`]|\boncontextmenu\b/g)) {
    const index = m.index ?? 0;
    const rest = code.slice(index + m[0].length);
    const lead = (m[0].startsWith('on') ? /^\s*=(?!=)\s*/ : /^\s*,\s*/).exec(rest);
    const handler = lead ? rest.slice(lead[0].length) : '';
    const isPreventOnly = PREVENT_DEFAULT_ONLY.some((re) => {
      const h = re.exec(handler);
      return h !== null && /^\s*(?:[,);}]|$)/.test(handler.slice(h[0].length));
    });
    if (!isPreventOnly) hits.push({ index, label: 'contextmenu を使う処理（preventDefault だけは許す）' });
  }
  return hits;
}

/** LINT-12 の runner（T-13）。 */
const RUNNER_FILE = 'src/match/runner.js';
const RUNNER_MESSAGE = 'ui・audio から match/runner.js の import（T-13）';

/**
 * 指定子を文字のまま解いた先が runner.js か（拡張子を書いた形。省いた形は lintImportGraph が解決した後のパスで見る）。
 * @param {string} rel import する側
 * @param {string} specifier
 * @returns {boolean}
 */
function isRunnerSpecifier(rel, specifier) {
  return path.posix.normalize(path.posix.join(path.posix.dirname(rel), specifier)) === RUNNER_FILE;
}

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
 * LINT-14 の後半: @ts-ignore の指示（tsc と同じく、行のコメントの先頭か、ブロックのコメントの行の先頭にあるもの）。
 * @param {{start: number, text: string}[]} comments
 * @returns {number[]} 位置
 */
function tsIgnoreDirectives(comments) {
  /** @type {number[]} */
  const hits = [];
  for (const c of comments) {
    if (c.text.startsWith('//')) {
      if (/^\/\/\/?\s*@ts-ignore\b/.test(c.text)) hits.push(c.start);
      continue;
    }
    let offset = 0;
    for (const line of c.text.split('\n')) {
      if (/^\s*(?:\/|\*)*\s*@ts-ignore\b/.test(line)) hits.push(c.start + offset);
      offset += line.length + 1;
    }
  }
  return hits;
}

/**
 * 検査の結果を 1 件ずつ足す関数（行は位置から数える。位置が負なら 0 行目＝ファイル全体）。
 * @typedef {(rule: string, index: number, message: string, level?: 'error' | 'warn') => void} AddFinding
 */

/**
 * 1 ファイルを検査する（LINT-07 を除く全部。LINT-07 は lintImportGraph）。
 * @param {string} rel 根からの相対（'/' 区切り。規則の対象を決める）
 * @param {string} rawText
 * @returns {CheckFinding[]}
 */
export function lintFile(rel, rawText) {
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
  const html = ext === '.html' ? stripHtmlComments(text) : null;

  // LINT-11: ファイルの行数（警告）
  const lineCount = text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length;
  if (lineCount > MAX_FILE_LINES) add('LINT-11', -1, `${lineCount} 行（${MAX_FILE_LINES} 行を超えた。分割を検討する）`, 'warn');
  if (view) lintAnyJs(rel, text, view, add);
  if (!rel.startsWith('src/')) return findings;

  // ここから製品のコードの規則（src/** だけ）
  const external = view?.code ?? css?.code ?? html ?? '';
  for (const hit of scanExternal(external)) add('LINT-01', hit.index, hit.message);
  if (css) for (const at of hoverOutsideMedia(css.bare)) add('LINT-05', at, HOVER_MESSAGE);
  if (html) {
    for (const at of htmlStyleHovers(html)) add('LINT-05', at, HOVER_MESSAGE);
    for (const hit of scanTable(html, DOM_FORBIDDEN)) add('LINT-09', hit.index, hit.label);
  }
  if (view) lintSrcJs(rel, view, add);
  return findings;
}

/** LINT-05 の :hover の文言。 */
const HOVER_MESSAGE = '@media (hover: hover) の外の :hover';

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
  for (const at of tsIgnoreDirectives(view.comments)) {
    add('LINT-14', at, '@ts-ignore がある（@ts-expect-error に理由のコメントを付ける。guidelines §5.4）');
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
  if (isPureModule(rel)) {
    const isTextFile = rel === PURE_TEXT_FILE;
    const segmenter = /\bIntl\s*\.\s*Segmenter\b/g;
    const pureView = isTextFile ? view.bare.replace(segmenter, (m) => ' '.repeat(m.length)) : view.bare;
    for (const hit of scanTable(pureView, PURE_FORBIDDEN)) {
      if (!(isTextFile && hit.label === 'normalize')) add('LINT-08', hit.index, `純粋なモジュールで禁止の API: ${hit.label}`);
    }
  }
  for (const hit of scanTable(view.code, DOM_FORBIDDEN)) add('LINT-09', hit.index, hit.label);
  for (const hit of scanTable(view.bare, EVAL_FORBIDDEN)) add('LINT-10', hit.index, hit.label);
  for (const at of runnerImports(rel, view.code)) add('LINT-12', at, RUNNER_MESSAGE);
  if (rel.startsWith('src/app/') || rel.startsWith('src/ui/')) {
    for (const m of view.code.matchAll(/['"`]?\bchoices['"`]?\s*(?::|=(?!=))\s*(['"`])off\1/g)) {
      add('LINT-12', m.index ?? 0, "choices: 'off' は app・ui で使わない（03 §3.3）");
    }
  }
  for (const hit of nameInputs(view)) add('LINT-13', hit.index, hit.message);
}

// ---------------------------------------------------------------------------------------------
// LINT-07: 依存方向と循環（esbuild の metafile の import グラフ。guidelines §5.2）
// ---------------------------------------------------------------------------------------------

/**
 * src の層の名前（guidelines §5.2 の表の行）。
 * @param {string} rel
 * @returns {string}
 */
export function layerOf(rel) {
  if (rel === 'src/main.js') return 'main';
  if (rel === 'src/portrait/render.js') return 'render';
  if (rel.startsWith('src/ui/') && rel.endsWith('.calc.js')) return 'uiCalc';
  const m = /^src\/(config|data|core|match|portrait|platform|audio|ui|app)\//.exec(rel);
  if (m) return m[1];
  if (rel.startsWith('test/unit/')) return 'testUnit';
  return 'unknown';
}

/** @param {string} prefix @returns {(to: string) => boolean} */
const under = (prefix) => (to) => to.startsWith(prefix);
const isPortraitPure = (/** @type {string} */ to) => to.startsWith('src/portrait/') && to !== 'src/portrait/render.js';
const isCalc = (/** @type {string} */ to) => to.startsWith('src/') && to.endsWith('.calc.js');
const BASE_PURE = Object.freeze([under('src/core/'), under('src/config/'), under('src/data/')]);

/** 層ごとに import してよい先（guidelines §5.2 の表）。render.js は表に無いので、純粋な portrait と同じ先に portrait を足す。 */
const ALLOWED_IMPORTS = Object.freeze({
  main: [(/** @type {string} */ to) => to === 'src/app/boot.js'],
  config: [],
  data: [under('src/config/')],
  core: [...BASE_PURE],
  match: [...BASE_PURE, under('src/match/')],
  portrait: [...BASE_PURE, isPortraitPure],
  uiCalc: [...BASE_PURE, (/** @type {string} */ to) => to.startsWith('src/ui/') && to.endsWith('.calc.js')],
  render: [...BASE_PURE, under('src/portrait/')],
  platform: [
    under('src/config/'),
    under('src/platform/'),
    (/** @type {string} */ to) =>
      ['src/core/types.js', 'src/core/hash.js'].includes(to) || to.startsWith('src/core/save/'),
  ],
  audio: [
    under('src/config/'),
    under('src/data/'),
    under('src/audio/'),
    under('src/platform/'),
    (/** @type {string} */ to) => to === 'src/core/types.js',
  ],
  ui: [...BASE_PURE, under('src/match/'), under('src/portrait/'), under('src/platform/'), under('src/ui/')],
  app: [under('src/')],
  testUnit: [...BASE_PURE, under('src/match/'), isPortraitPure, isCalc, under('test/helpers/')],
});

/**
 * from から to への import が依存方向の表に合うか。
 * @param {string} from
 * @param {string} to
 * @returns {boolean}
 */
export function isImportAllowed(from, to) {
  const rules = /** @type {Record<string, ((to: string) => boolean)[]>} */ (ALLOWED_IMPORTS)[layerOf(from)];
  return Array.isArray(rules) && rules.some((ok) => ok(to));
}

/**
 * LINT-07 の誤りの 1 件。
 * @param {string} file
 * @param {number} line
 * @param {string} message
 * @returns {CheckFinding}
 */
const graphError = (file, line, message) => ({ rule: 'LINT-07', level: 'error', file, line, message });

/** LINT-07: lint の対象の外のファイルを束ねたときの文言。 */
const UNCHECKED_INPUT_MESSAGE = '検査できない種類のファイルを束ねる（src・test/unit の JS は .js・.mjs にする）';

/**
 * LINT-12 を、esbuild が解決した後の行き先でも見る（拡張子を省いた import・export…from。AC-03・SPEC-01）。
 * 指定子を文字のまま解いて runner.js になる import 文・export…from（拡張子を書いた形）は lintFile が出すので、ここでは
 * 出さない（1 件にする）。require(…) など lintFile が見ない形は、拡張子を書いてもここで出す。
 * 行は、ファイルの中の指定子の文字列の位置から数える（見つからなければ 0＝ファイル全体）。
 * @param {string} root
 * @param {string} from
 * @param {string} to
 * @param {{kind: string, original?: string}} imp esbuild の metafile の import（kind と、書いた指定子）
 * @returns {CheckFinding | null}
 */
function runnerEdge(root, from, to, { kind, original }) {
  if (to !== RUNNER_FILE || !(from.startsWith('src/ui/') || from.startsWith('src/audio/'))) return null;
  if (kind === 'import-statement' && original !== undefined && isRunnerSpecifier(from, original)) return null;
  let line = 0;
  if (original !== undefined) {
    const text = readFileSync(path.join(root, from), 'utf8').replace(/\r\n?/g, '\n');
    const at = [`'${original}'`, `"${original}"`].map((s) => text.indexOf(s)).filter((k) => k !== -1);
    if (at.length > 0) line = text.slice(0, Math.min(...at)).split('\n').length;
  }
  return { rule: 'LINT-12', level: 'error', file: from, line, message: RUNNER_MESSAGE };
}

/**
 * src/**・test/unit/** の JS の import グラフを esbuild で作り、依存方向と循環を調べる。あわせて、lint の対象の外の
 * ファイルを束ねていないか（LINT-07）と、解決した後の行き先が runner.js の import（LINT-12）も見る。
 * @param {{root: string, files: readonly string[]}} options files は lint の対象（根からの相対）
 * @returns {Promise<CheckFinding[]>}
 */
export async function lintImportGraph({ root, files }) {
  const entries = files.filter((f) => /\.m?js$/.test(f) && (f.startsWith('src/') || f.startsWith('test/unit/')));
  if (entries.length === 0) return [];
  /** @type {CheckFinding[]} */
  const findings = [];
  /** @type {import('esbuild').Metafile} */
  let meta;
  try {
    const r = await esbuild.build({
      absWorkingDir: root,
      entryPoints: [...entries],
      bundle: true,
      write: false,
      metafile: true,
      outdir: path.join(root, 'out', 'lint-graph'), // write: false なので何も書かない
      platform: 'node', // node: の組み込みを外部として残し、下で src からの import を誤りにする
      format: 'esm',
      target: 'es2022',
      logLevel: 'silent',
    });
    meta = r.metafile;
  } catch (e) {
    const errors = /** @type {{errors?: {text: string, location: {file: string, line: number} | null}[]}} */ (e).errors;
    for (const err of errors ?? [{ text: String(e), location: null }]) {
      const file = err.location?.file.replace(/\\/g, '/') ?? '';
      findings.push(graphError(file, err.location?.line ?? 0, `import を解決できない: ${err.text}`));
    }
    return findings;
  }
  /** @type {Map<string, string[]>} */
  const graph = new Map();
  const targets = new Set(files);
  for (const [from, info] of Object.entries(meta.inputs)) {
    if (!from.startsWith('src/') && !from.startsWith('test/unit/')) continue;
    // lint の対象の外（.cjs・.json・.ts など）を束ねると、中身がどの規則にも掛からないまま dist に入る（SEC-04）
    if (!targets.has(from)) findings.push(graphError(from, 0, `${UNCHECKED_INPUT_MESSAGE}: ${from}`));
    for (const imp of info.imports) {
      const to = imp.path.replace(/\\/g, '/');
      const isNodeBuiltin = imp.external === true && to.startsWith('node:');
      const ok = (from.startsWith('test/unit/') && isNodeBuiltin) || (!imp.external && isImportAllowed(from, to));
      if (!ok) {
        const why = layerOf(from) === 'unknown' ? '（層が決まっていない場所）' : '';
        findings.push(graphError(from, 0, `依存方向の誤り${why}: ${from} → ${to}`));
      }
      const runner = runnerEdge(root, from, to, imp);
      if (runner) findings.push(runner);
      if (from.startsWith('src/') && to.startsWith('src/')) graph.set(from, [...(graph.get(from) ?? []), to]);
    }
  }
  for (const cycle of findCycles(graph)) {
    findings.push(graphError(cycle[0], 0, `循環 import: ${cycle.join(' → ')}`));
  }
  return findings;
}

/**
 * 有向グラフの循環を、1 つの循環につき 1 回だけ並べる（最小の名前から始めて、同じ並びを除く）。
 * @param {Map<string, string[]>} graph
 * @returns {string[][]} 各循環は始まりの名前で終わる（a → b → a）
 */
export function findCycles(graph) {
  /** @type {Map<string, string[]>} */
  const unique = new Map();
  /** @type {Set<string>} */
  const done = new Set();
  /** @param {string} node @param {string[]} trail */
  const visit = (node, trail) => {
    const at = trail.indexOf(node);
    if (at !== -1) {
      const loop = trail.slice(at);
      const start = loop.indexOf([...loop].sort()[0]);
      const rotated = [...loop.slice(start), ...loop.slice(0, start)];
      unique.set(rotated.join('\n'), [...rotated, rotated[0]]);
      return;
    }
    if (done.has(node)) return;
    for (const next of graph.get(node) ?? []) visit(next, [...trail, node]);
    done.add(node);
  };
  for (const node of [...graph.keys()].sort()) visit(node, []);
  return [...unique.values()];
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

// @ts-check
// ソースの静的検査（tools/check.mjs）の層の部分（T1a-3 ① で check.mjs から分けた。TL-03）。
// src の層（guidelines §5.2 の表の行）を決め、層に掛かる規則を見る: LINT-07（esbuild の metafile の import グラフで
// 依存方向と循環）、LINT-08（純粋な層の禁止 API。どのファイルが純粋な層かを、依存方向と同じこのファイルで決める）、
// LINT-12 の runner.js の import（解決した後の行き先）。check.mjs が import し、ここは check.mjs を import しない。
// T1a-4 ② で網を足した（T1_spec §1.1 の T1a-4 ②）: F（test/helpers を test/unit と同じ規則に。createRequire・require( は
// 誤り）、G（語の normalize と、添字のキー）、H（ES の lib の非決定的なもの）、N（config・data を純粋な層に）、レビュー §6
// （LINT-08 を正規表現の中身を残した形にも当てる）。

import * as esbuild from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { scanTable, subscriptKeys } from './check_lex.mjs';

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
// LINT-08: 純粋な層の禁止 API と、LINT-12 の runner.js
// ---------------------------------------------------------------------------------------------

/**
 * 根からの相対のパスが "/" 区切りか確かめる（"\" 区切りを黙って対象外・規則なしにしない。SPEC-06 と同じ考え方。AC-07）。
 * @param {string} rel
 * @returns {string} rel（そのまま）
 */
export function assertSlashPath(rel) {
  if (rel.includes('\\')) throw new RangeError(`パスは根からの相対で "/" 区切りにする（"\\" 区切りは使えない）: ${rel}`);
  return rel;
}

/**
 * 語として出てくる所の前置き: 直前が 1 つだけの "." か "?." ならプロパティの名前なので数えない。スプレッドの "..." の後は
 * 語として数える（{ ...globalThis } をすり抜けさせない。BREAK-01・SPEC-02）。"." の後の空白・改行は飛ばさない
 * （"1." と改行の後は ASI で文が切れて本物の識別子になるため。"a." と改行の後の名前は数える誤検知の側）。
 */
const NOT_MEMBER = String.raw`(?<![\w$])(?<!(?<!\.)\.)`;

/** @param {string} names "|" でつないだ名前 @returns {RegExp} 語として出てくる所に当たる正規表現 */
const asWord = (names) => new RegExp(`${NOT_MEMBER}(?:${names})(?![\\w$])`);

/**
 * LINT-08: core・match・portrait（render.js 以外）・*.calc.js の禁止 API（guidelines §5.2、03 §3.2）。コメントと文字列を
 * 除いて見る。Math・Date・Intl・normalize は pureGlobalHits が見る（v1.7 の追補。T1b のレビュー BREAK-09）。
 * @type {import('./check_lex.mjs').RuleTable}
 */
export const PURE_FORBIDDEN = Object.freeze([
  [asWord('window'), 'window'],
  [asWord('document'), 'document'],
  [asWord('navigator'), 'navigator'],
  [asWord('localStorage'), 'localStorage'],
  [asWord('indexedDB'), 'indexedDB'],
  [asWord('performance'), 'performance'],
  [asWord('globalThis|self|global'), 'globalThis・self・global（文字列のキーでグローバルを引ける）'],
  [/\*\*/, '**'],
  [/\blocaleCompare\b/, 'localeCompare'],
  [/\btoLocale(?:String|DateString|TimeString|UpperCase|LowerCase)\b/, 'toLocaleString'],
  // ES の lib にあって tsc が止めない非決定的なもの（T1a-4 の H。DOM と Node の名前は tsc〔tsconfig.core.json〕が止める）
  [asWord('WeakRef|FinalizationRegistry|SharedArrayBuffer|Atomics'), 'WeakRef・FinalizationRegistry・SharedArrayBuffer・Atomics'],
]);

/**
 * 純粋な層で Math の後に使ってよい名前（03 §3.2 の演算 10 個と、値が IEEE 754 で一つに決まる定数 8 個。許すものを
 * 並べる方式で、一覧の外〔Math.fround・Math.clz32 なども〕は落とす。要るときは 03 §3.2 を直してから足す。v1.7 の追補 2）。
 */
export const MATH_ALLOWED = Object.freeze([
  ...['sqrt', 'floor', 'ceil', 'round', 'trunc', 'abs', 'min', 'max', 'sign', 'imul'],
  ...['E', 'LN2', 'LN10', 'LOG2E', 'LOG10E', 'PI', 'SQRT1_2', 'SQRT2'],
]);

/** 超越関数（表示の名前を分けるためだけ。落とすかどうかは MATH_ALLOWED で決める）。 */
const MATH_TRANSCENDENTAL = /^(?:exp|expm1|log|log10|log2|log1p|pow|hypot|cbrt|a?(?:sin|cos|tan)h?|atan2)$/;

/** LINT-08 の例外のファイル（Intl.Segmenter と normalize だけを許す。guidelines §4.3 D3）。 */
export const PURE_TEXT_FILE = 'src/core/text.js';

/**
 * LINT-08 を当てるファイルか（純粋な層: config・data・core・match・portrait〔render.js 以外〕・*.calc.js）。config・data は
 * T1a-4 の N で足した（core が import でき、tsc の core の設定も含む。読み込みの時に決まる値は決定性を壊す）。
 * @param {string} rel
 * @returns {boolean}
 */
export function isPureModule(rel) {
  if (!assertSlashPath(rel).startsWith('src/') || !/\.m?js$/.test(rel)) return false;
  if (/^src\/(?:config|data|core|match)\//.test(rel) || rel.endsWith('.calc.js')) return true;
  return rel.startsWith('src/portrait/') && rel !== 'src/portrait/render.js';
}

/**
 * LINT-08 の当たり（純粋な層のファイルだけ）。並びは位置の順。コメントと文字列を除いた形と、それに正規表現の中身を残した形
 * （レビュー §6。"}" の後の "/" を正規表現と読み違えた範囲のコードも見る）の和に当て、同じ所の同じ名前は 1 件にする。
 * 添字のキー（T1a-4 の G）も見る。
 * @param {string} rel
 * @param {import('./check_lex.mjs').JsView} view
 * @returns {{index: number, label: string}[]}
 */
export function pureApiHits(rel, view) {
  if (!isPureModule(rel)) return [];
  const isText = rel === PURE_TEXT_FILE;
  const hits = [view.bare, view.bareKeepRegex].flatMap((t) => [...scanTable(t, PURE_FORBIDDEN), ...pureGlobalHits(t, isText)]);
  hits.push(...pureKeyHits(view, isText));
  /** @type {Map<string, {index: number, label: string}>} 同じ所の同じ名前は最初の 1 件 */
  const unique = new Map();
  for (const h of hits) if (!unique.has(`${h.index}\n${h.label}`)) unique.set(`${h.index}\n${h.label}`, h);
  return [...unique.values()].sort((a, b) => a.index - b.index);
}

/** 添字のキーで禁止の名前（T1a-4 の G。点の形でもどの受け手でも禁止になる名前にそろえる。random・now・exp などは外す）。 */
const PURE_KEY_FORBIDDEN = /^(?:(?:Math|Date|Intl|globalThis|self|global|localeCompare)$|toLocale)/;
/** text.js の外で、添字のキーで禁止の名前。 */
const PURE_KEY_TEXT_ONLY = /^(?:normalize|Segmenter)$/;

/**
 * LINT-08 の G: 添字（check_lex.mjs の subscriptKeys。配列のリテラルは添字ではない）のキーの文字列（戻した値）が禁止の名前。
 * @param {import('./check_lex.mjs').JsView} view
 * @param {boolean} isTextFile
 * @returns {{index: number, label: string}[]}
 */
function pureKeyHits(view, isTextFile) {
  return subscriptKeys(view)
    .filter(({ key }) => key !== null && (PURE_KEY_FORBIDDEN.test(key) || (!isTextFile && PURE_KEY_TEXT_ONLY.test(key))))
    .map(({ start, key }) => ({ index: start, label: `添字のキー '${key}'` }));
}

/** 直後の "." か "?." と名前（"?." は "." と同じに扱う）。 */
const MEMBER_AFTER = /^\s*\??\.\s*([A-Za-z_$][\w$]*)/;
/** 直後の添字（"[" か "?.["）。 */
const SUBSCRIPT_AFTER = /^\s*(?:\?\.\s*)?\[/;

/**
 * LINT-08 の Math・Date・Intl・normalize（v1.7 の追補・追補 2。T1_spec AC-T1a-15 の「LINT-08 の網」）。名前が出てくる
 * 所を 1 つずつ見て、使い方で表示の名前を決める（1 か所に 1 件）。プロパティの位置（o.Math.random()・g.global.Date.now()）
 * も同じに数える（② の前の表〔\bMath\s*\.\s*random など〕と同じく、前に "." があっても拾う。AC-03・BREAK-01）。
 * - Math: 直後が "." か "?." と MATH_ALLOWED の名前のときだけ通す（添字・分割代入・別名・引数など値として使う形は誤り）。
 * - Date: どの形も誤り。Intl: core/text.js の Intl.Segmenter だけ通す。normalize: 語の normalize を、どの形でも text.js
 *   だけ（.normalize・分割代入のキー・略記・別名・自前の関数の名前・スプレッドの "...normalize"。T1a-4 の G）。
 * @param {string} bare コメント・文字列を除いた JS
 * @param {boolean} isTextFile core/text.js か
 * @returns {{index: number, label: string}[]}
 */
function pureGlobalHits(bare, isTextFile) {
  /** @type {{index: number, label: string}[]} */
  const hits = [];
  for (const m of bare.matchAll(/(?<![\w$])(Math|Date|Intl)(?![\w$])/g)) {
    const index = m.index ?? 0;
    const rest = bare.slice(index + m[1].length, index + m[1].length + 80);
    const member = MEMBER_AFTER.exec(rest)?.[1];
    const isSubscript = SUBSCRIPT_AFTER.test(rest);
    /** @type {string | null} */
    let label = null;
    if (m[1] === 'Intl') label = isTextFile && member === 'Segmenter' ? null : 'Intl（text.js の Intl.Segmenter のほか）';
    else if (m[1] === 'Date') label = dateLabel(bare.slice(Math.max(0, index - 16), index), member, isSubscript, rest);
    else if (member) label = mathMemberLabel(member);
    else label = isSubscript ? 'Math[ の添字' : 'Math を値として使う形（分割代入・別名・引数など）';
    if (label) hits.push({ index, label });
  }
  if (!isTextFile) {
    for (const m of bare.matchAll(/(?<![\w$])normalize(?![\w$])/g)) hits.push({ index: m.index ?? 0, label: 'normalize' });
  }
  return hits;
}

/**
 * Math.<名前> の表示の名前（許す名前なら null）。
 * @param {string} name
 * @returns {string | null}
 */
function mathMemberLabel(name) {
  if (MATH_ALLOWED.includes(name)) return null;
  if (name === 'random') return 'Math.random';
  return MATH_TRANSCENDENTAL.test(name) ? '超越関数（Math.exp など）' : `Math の一覧の外の名前（Math.${name}。03 §3.2）`;
}

/**
 * Date の使い方ごとの表示の名前（どれも誤り）。
 * @param {string} before 直前の数文字（new を見る）
 * @param {string | undefined} member 直後の "." か "?." の名前
 * @param {boolean} isSubscript
 * @param {string} rest 直後の数十文字
 * @returns {string}
 */
function dateLabel(before, member, isSubscript, rest) {
  const isCall = /^\s*(?:\?\.\s*)?\(/.test(rest);
  if (member === 'now') return 'Date.now';
  if (isSubscript) return 'Date[ の添字';
  if (/\bnew\s+$/.test(before)) return isCall ? 'new Date(' : '括弧の無い new Date';
  return isCall ? 'new の無い Date(' : '識別子 Date（どの使い方も禁止）';
}

/** LINT-12 の runner（T-13）。 */
export const RUNNER_FILE = 'src/match/runner.js';
export const RUNNER_MESSAGE = 'ui・audio から match/runner.js の import（T-13）';

/**
 * 指定子を文字のまま解いた先が runner.js か（拡張子を書いた形。省いた形は lintImportGraph が解決した後のパスで見る）。
 * @param {string} rel import する側
 * @param {string} specifier
 * @returns {boolean}
 */
export function isRunnerSpecifier(rel, specifier) {
  return path.posix.normalize(path.posix.join(path.posix.dirname(rel), specifier)) === RUNNER_FILE;
}

// ---------------------------------------------------------------------------------------------
// LINT-07: 依存方向と循環（esbuild の metafile の import グラフ。guidelines §5.2）
// ---------------------------------------------------------------------------------------------

/**
 * src の層の名前（guidelines §5.2 の表の行）。*.calc.js はフォルダの層の名前に Calc を付けたもの（uiCalc・platformCalc
 * など。純粋な層の行との両方で見る。T1a-3 ② の TL-04）。
 * @param {string} rel
 * @returns {string}
 */
export function layerOf(rel) {
  if (assertSlashPath(rel) === 'src/main.js') return 'main';
  if (rel === 'src/portrait/render.js') return 'render';
  const m = /^src\/(config|data|core|match|portrait|platform|audio|ui|app)\//.exec(rel);
  if (m) return rel.endsWith('.calc.js') ? `${m[1]}Calc` : m[1];
  if (rel.startsWith('test/unit/')) return 'testUnit';
  if (rel.startsWith('test/helpers/')) return 'testHelpers'; // test/unit と同じ行（T1a-4 の F。guidelines §5.2 v1.7）
  return 'unknown';
}

/** @param {string} prefix @returns {(to: string) => boolean} */
const under = (prefix) => (to) => to.startsWith(prefix);
const isPortraitPure = (/** @type {string} */ to) => to.startsWith('src/portrait/') && to !== 'src/portrait/render.js';
const isCalc = (/** @type {string} */ to) => to.startsWith('src/') && to.endsWith('.calc.js');
const BASE_PURE = Object.freeze([under('src/core/'), under('src/config/'), under('src/data/')]);

/**
 * 層ごとに import してよい先（guidelines §5.2 の表）。render.js の行は core・config・data・portrait（v1.6）。
 * *.calc.js の行はここに無い（isImportAllowed が、フォルダの層の行と純粋な層の行の両方で見る）。
 */
const ALLOWED_IMPORTS = Object.freeze({
  main: [(/** @type {string} */ to) => to === 'src/app/boot.js'],
  config: [],
  data: [under('src/config/')],
  core: [...BASE_PURE],
  match: [...BASE_PURE, under('src/match/')],
  portrait: [...BASE_PURE, isPortraitPure],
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
  testHelpers: [...BASE_PURE, under('src/match/'), isPortraitPure, isCalc, under('test/helpers/')],
});

/** test/unit・test/helpers（T1a-4 の F。同じ規則）か。 */
const isTestModule = (/** @type {string} */ rel) => rel.startsWith('test/unit/') || rel.startsWith('test/helpers/');

/**
 * from から to への import が依存方向の表に合うか。*.calc.js は純粋な層: そのファイルのフォルダの層の行と、純粋な層の行
 * （core・config・data と、同じフォルダの層の *.calc.js）の**両方が許すもの**だけ（guidelines §5.2 v1.6、03 §1.2。TL-04）。
 * 例: src/platform/x.calc.js は core/types.js・core/hash.js・core/save/ の下・config/ と platform の *.calc.js だけ。
 * @param {string} from
 * @param {string} to
 * @returns {boolean}
 */
export function isImportAllowed(from, to) {
  /** @param {string} layer */
  const rowAllows = (layer) => {
    const rules = /** @type {Record<string, ((to: string) => boolean)[]>} */ (ALLOWED_IMPORTS)[layer];
    return Array.isArray(rules) && rules.some((ok) => ok(to));
  };
  const layer = layerOf(from);
  if (!layer.endsWith('Calc')) return rowAllows(layer);
  const isPureRow = BASE_PURE.some((ok) => ok(to)) || layerOf(to) === layer;
  return isPureRow && rowAllows(layer.slice(0, -'Calc'.length));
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

/** LINT-07 の test/unit・test/helpers の動的 import( の文言。 */
const COMPUTED_IMPORT_MESSAGE =
  '文字列のリテラルでない引数の動的 import(（静的なグラフに出ない。例外は DYNAMIC_IMPORT_ALLOWED だけ。guidelines §5.2）';

/** LINT-07 の test/unit・test/helpers の createRequire・require( の文言（T1a-4 の F。例外は置かない）。 */
const REQUIRE_MESSAGE = 'createRequire・require(（静的なグラフに出ない読み込み。test/unit・test/helpers では使わない）';

/**
 * LINT-07 の test/unit・test/helpers（T1a-4 の F で test/helpers も）: 引数が文字列のリテラル（'…'・"…"・${ の無い
 * テンプレート）でない動的 import( と、createRequire・require(（メンバーの .require( は除く）の位置。bare では文字列の中身が
 * 空白なので、引用符の間が空白だけで、直後が "," か ")" ならリテラル。
 * @param {string} rel
 * @param {string} bare
 * @param {boolean} isComputedImportAllowed DYNAMIC_IMPORT_ALLOWED のファイルか（tools/check.mjs が決める）
 * @returns {{index: number, message: string}[]}
 */
export function testImportHits(rel, bare, isComputedImportAllowed) {
  /** @type {{index: number, message: string}[]} */
  const hits = [];
  if (!isTestModule(assertSlashPath(rel))) return hits;
  for (const m of isComputedImportAllowed ? [] : bare.matchAll(/(?<![\w$.])import\s*\(/g)) {
    const rest = bare.slice((m.index ?? 0) + m[0].length);
    if (!/^\s*(['"`])\s*\1\s*[,)]/.test(rest)) hits.push({ index: m.index ?? 0, message: COMPUTED_IMPORT_MESSAGE });
  }
  for (const m of bare.matchAll(/(?<![\w$.])require\s*\(|\bcreateRequire\b/g)) {
    hits.push({ index: m.index ?? 0, message: REQUIRE_MESSAGE });
  }
  return hits.sort((a, b) => a.index - b.index);
}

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
 * src/**・test/unit/**・test/helpers/**（T1a-4 の F）の JS の import グラフを esbuild で作り、依存方向と循環を調べる。
 * あわせて、lint の対象の外のファイルを束ねていないか（LINT-07）と、解決した後の行き先が runner.js の import（LINT-12）も見る。
 * @param {{root: string, files: readonly string[]}} options files は lint の対象（根からの相対）
 * @returns {Promise<CheckFinding[]>}
 */
export async function lintImportGraph({ root, files }) {
  const entries = files.filter((f) => /\.m?js$/.test(f) && (f.startsWith('src/') || isTestModule(f)));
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
    if (!from.startsWith('src/') && !isTestModule(from)) continue;
    // lint の対象の外（.cjs・.json・.ts など）を束ねると、中身がどの規則にも掛からないまま dist に入る（SEC-04）
    if (!targets.has(from)) findings.push(graphError(from, 0, `${UNCHECKED_INPUT_MESSAGE}: ${from}`));
    for (const imp of info.imports) {
      const to = imp.path.replace(/\\/g, '/');
      const isNodeBuiltin = imp.external === true && to.startsWith('node:');
      const ok = (isTestModule(from) && isNodeBuiltin) || (!imp.external && isImportAllowed(from, to));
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

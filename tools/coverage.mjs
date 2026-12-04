// @ts-check
// モジュール別のカバレッジの判定（guidelines §7.1、T1_spec AC-T1a-06）。node --test の lcov を読み、src/ の中の
// 表の対象のファイルごとに、行・分岐・関数の 3 つを下限と比べて coverage/summary.md を書く。
// - 表の対象は src/ だけ（tools/・test/ は対象外）。
// - テストが一度も import しないファイルは lcov に出てこないので、表の対象のファイルを src/ から列挙し、
//   lcov に無いものは 0% として不合格にする（guidelines §7.1）。
// - lcov の SF: は Windows では "\" 区切りなので "/" に直してから照合する。
// - 比べるときは割り算をせず、整数で hit×100 ≥ 下限×found を見る（小数の誤差で境界がずれないように）。
//   found が 0（分岐の無いファイルなど）のときは 100% とみなす。
//
// 使い方: node tools/coverage.mjs [--lcov coverage/lcov.info] [--out coverage/summary.md]

import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** リポジトリの根（このファイルの 1 つ上）。 */
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * 表の 1 行（下限は %。null は見ない）。
 * @typedef {object} CoverageRule
 * @property {string} id
 * @property {string} label
 * @property {(file: string) => boolean} match  'src/…' の形のパスを受け取る
 * @property {number} lines
 * @property {number} branches
 * @property {number | null} functions
 */

const CORE_BASE = Object.freeze(['rng.js', 'hash.js', 'seeds.js', 'math.js', 'text.js'].map((f) => `src/core/${f}`));

/**
 * ファイルごとに見る下限（guidelines §7.1 の表の上から。1 つのファイルには最初に当てはまった行を使う）。
 * data/**・platform/**・app/**・ui/**（*.calc.js 以外）・audio/** は閾値なし（E2E とスキーマ検査で確かめる）。
 * @type {readonly CoverageRule[]}
 */
export const FILE_RULES = Object.freeze([
  {
    id: 'core-base',
    label: 'core/rng.js・hash.js・seeds.js・math.js・text.js',
    match: (f) => CORE_BASE.includes(f),
    lines: 100,
    branches: 95,
    functions: 100,
  },
  {
    id: 'core-save',
    label: 'core/save/**',
    match: (f) => f.startsWith('src/core/save/'),
    lines: 95,
    branches: 90,
    functions: 100,
  },
  {
    id: 'core-fight',
    label: 'core/fight/**',
    match: (f) => f.startsWith('src/core/fight/'),
    lines: 90,
    branches: 85,
    functions: 95,
  },
  {
    id: 'core-career',
    label: 'core/stats.js・core/career/**',
    match: (f) => f === 'src/core/stats.js' || f.startsWith('src/core/career/'),
    lines: 90,
    branches: 80,
    functions: 90,
  },
  {
    id: 'pure',
    label: 'match/**、portrait/**（render.js を除く）、src/**/*.calc.js',
    match: (f) =>
      f.startsWith('src/match/') ||
      (f.startsWith('src/portrait/') && f !== 'src/portrait/render.js') ||
      f.endsWith('.calc.js'),
    lines: 80,
    branches: 70,
    functions: 85,
  },
]);

/**
 * まとめて見る下限（core/** 全体。06 §1 Q11 の目標と同じ。関数は見ない）。
 * @type {readonly CoverageRule[]}
 */
export const AGGREGATE_RULES = Object.freeze([
  {
    id: 'core-all',
    label: 'core/** 全体',
    match: (f) => f.startsWith('src/core/'),
    lines: 90,
    branches: 80,
    functions: null,
  },
]);

/**
 * lcov の 1 ファイル分の数。
 * @typedef {object} LcovCounts
 * @property {number} lf 行の数
 * @property {number} lh 通った行の数
 * @property {number} brf 分岐の数
 * @property {number} brh 通った分岐の数
 * @property {number} fnf 関数の数
 * @property {number} fnh 呼ばれた関数の数
 */

/**
 * lcov の文字列を読む。
 * @param {string} text
 * @returns {{sf: string, counts: LcovCounts}[]}
 */
export function parseLcov(text) {
  /** @type {{sf: string, counts: LcovCounts}[]} */
  const records = [];
  /** @type {{sf: string, counts: LcovCounts} | null} */
  let current = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith('SF:')) {
      current = { sf: line.slice(3), counts: { lf: 0, lh: 0, brf: 0, brh: 0, fnf: 0, fnh: 0 } };
    } else if (line === 'end_of_record') {
      if (current) records.push(current);
      current = null;
    } else if (current) {
      const m = /^(LF|LH|BRF|BRH|FNF|FNH):(\d+)$/.exec(line);
      if (m) {
        const key = /** @type {keyof LcovCounts} */ (m[1].toLowerCase());
        current.counts[key] = Number(m[2]);
      }
    }
  }
  return records;
}

/**
 * lcov の SF: のパスを、根からの '/' 区切りの相対パスにする。根の外なら null。
 * Node 22 の lcov は実行したフォルダ（＝根）からの相対パスを書く（Windows では 'src\\core\\rng.js'）。
 * 絶対パス（'C:\\…'・'/…'・'file:///…'）が来ても読めるようにする。
 * @param {string} sf 例 'src\\core\\rng.js'・'C:\\dev\\g_boxing\\src\\core\\rng.js'・'file:///…'
 * @param {string} root
 * @param {{caseInsensitive?: boolean}} [options] Windows では大文字小文字を区別しない
 * @returns {string | null}
 */
export function toProjectPath(sf, root, { caseInsensitive = process.platform === 'win32' } = {}) {
  let p = sf;
  if (p.startsWith('file://')) p = fileURLToPath(p);
  const slash = (/** @type {string} */ s) => s.replace(/\\/g, '/').replace(/\/+$/, '');
  const isAbsolute = /^(?:[A-Za-z]:)?[\\/]/.test(p);
  if (!isAbsolute) {
    const rel = slash(p).replace(/^(?:\.\/)+/, '');
    return rel.startsWith('../') ? null : rel;
  }
  const file = slash(p);
  const base = `${slash(root)}/`;
  const same = caseInsensitive ? file.toLowerCase().startsWith(base.toLowerCase()) : file.startsWith(base);
  return same ? file.slice(base.length) : null;
}

/**
 * src/ の下の .js を '/' 区切りの相対パスで列挙する（並びは辞書順）。
 * @param {string} root
 * @returns {string[]}
 */
export function listSourceFiles(root) {
  /** @type {string[]} */
  const out = [];
  /** @param {string} rel */
  const walk = (rel) => {
    const abs = path.join(root, rel);
    if (!existsSync(abs)) return;
    for (const d of readdirSync(abs, { withFileTypes: true })) {
      const child = `${rel}/${d.name}`;
      if (d.isDirectory()) walk(child);
      else if (d.isFile() && d.name.endsWith('.js')) out.push(child);
    }
  };
  walk('src');
  return out.sort();
}

/**
 * 割合の判定（整数で比べる。found が 0 なら 100%）。
 * @param {number} hit @param {number} found @param {number | null} min
 * @returns {boolean}
 */
function meets(hit, found, min) {
  if (min === null) return true;
  if (found === 0) return true;
  return hit * 100 >= min * found;
}

/**
 * 表示用の %（小数 1 桁。found が 0 なら 100）。
 * @param {number} hit @param {number} found
 * @returns {string}
 */
function pct(hit, found) {
  return found === 0 ? '100.0' : ((hit * 100) / found).toFixed(1);
}

/**
 * 判定の 1 行。
 * @typedef {object} CoverageRow
 * @property {string} file        ファイル（まとめの行は表の名前）
 * @property {string} rule        表の行の id
 * @property {LcovCounts | null} counts  null は lcov に無い（＝テストが import していない）
 * @property {{lines: number, branches: number, functions: number | null}} min
 * @property {boolean} ok
 * @property {string[]} reasons   不合格の理由
 */

/**
 * カバレッジを判定する。
 * @param {{files: readonly string[], records: readonly {sf: string, counts: LcovCounts}[], root: string,
 *   caseInsensitive?: boolean}} input files は src/ の .js（'src/…' の形）
 * @returns {{ok: boolean, rows: CoverageRow[], aggregates: CoverageRow[],
 *   others: {file: string, counts: LcovCounts | null}[]}}
 */
export function evaluateCoverage({ files, records, root, caseInsensitive }) {
  /** @type {Map<string, LcovCounts>} */
  const byFile = new Map();
  for (const r of records) {
    const rel = toProjectPath(r.sf, root, { caseInsensitive });
    if (rel !== null) byFile.set(rel, r.counts);
  }
  /**
   * @param {string} name @param {CoverageRule} rule @param {LcovCounts | null} counts @param {string[]} extra
   * @returns {CoverageRow}
   */
  const judge = (name, rule, counts, extra) => {
    const reasons = [...extra];
    if (!counts) {
      if (extra.length === 0) reasons.push('テストが import していない（0% として扱う）');
    } else {
      if (!meets(counts.lh, counts.lf, rule.lines)) reasons.push(`行 ${pct(counts.lh, counts.lf)}% < ${rule.lines}%`);
      if (!meets(counts.brh, counts.brf, rule.branches)) {
        reasons.push(`分岐 ${pct(counts.brh, counts.brf)}% < ${rule.branches}%`);
      }
      if (!meets(counts.fnh, counts.fnf, rule.functions)) {
        reasons.push(`関数 ${pct(counts.fnh, counts.fnf)}% < ${rule.functions}%`);
      }
    }
    const min = { lines: rule.lines, branches: rule.branches, functions: rule.functions };
    return { file: name, rule: rule.id, counts, min, ok: reasons.length === 0, reasons };
  };

  /** @type {CoverageRow[]} */
  const rows = [];
  /** @type {{file: string, counts: LcovCounts | null}[]} */
  const others = [];
  for (const file of files) {
    const rule = FILE_RULES.find((r) => r.match(file));
    if (rule) rows.push(judge(file, rule, byFile.get(file) ?? null, []));
    else others.push({ file, counts: byFile.get(file) ?? null });
  }

  /** @type {CoverageRow[]} */
  const aggregates = [];
  for (const rule of AGGREGATE_RULES) {
    const members = files.filter((f) => rule.match(f));
    if (members.length === 0) continue;
    const sum = { lf: 0, lh: 0, brf: 0, brh: 0, fnf: 0, fnh: 0 };
    const missing = [];
    for (const f of members) {
      const c = byFile.get(f);
      if (!c) {
        missing.push(f);
        continue;
      }
      sum.lf += c.lf;
      sum.lh += c.lh;
      sum.brf += c.brf;
      sum.brh += c.brh;
      sum.fnf += c.fnf;
      sum.fnh += c.fnh;
    }
    const extra = missing.length > 0 ? [`テストが import していないファイルがある: ${missing.join('・')}`] : [];
    // 全部が import されていないときは、数を 0（import なし）として表に出す（100% と見えないように）
    const shown = missing.length === members.length ? null : sum;
    aggregates.push(judge(`${rule.label}（${members.length} ファイル）`, rule, shown, extra));
  }
  const ok = rows.every((r) => r.ok) && aggregates.every((r) => r.ok);
  return { ok, rows, aggregates, others };
}

/**
 * 判定の結果を Markdown にする（coverage/summary.md）。
 * @param {ReturnType<typeof evaluateCoverage>} result
 * @returns {string}
 */
export function formatSummary(result) {
  /** @param {LcovCounts | null} c @returns {[string, string, string]} */
  const cells = (c) =>
    c ? [pct(c.lh, c.lf), pct(c.brh, c.brf), pct(c.fnh, c.fnf)] : ['0（import なし）', '0（import なし）', '0（import なし）'];
  const lines = [
    '# モジュール別のカバレッジ（guidelines §7.1。tools/coverage.mjs が出力）',
    '',
    `- 判定: **${result.ok ? '合格' : '不合格'}**`,
    '- 対象は src/ の中の表の対象のファイルだけ（tools/・test/ は対象外）。lcov に無いファイルは 0% として不合格。',
    '',
    '## ファイルごとの下限',
    '',
  ];
  if (result.rows.length === 0) {
    lines.push('対象 0 件（表に当てはまるファイルが src/ にまだ無い）。', '');
  } else {
    lines.push('| ファイル | 行 % | 分岐 % | 関数 % | 下限（行/分岐/関数） | 判定 |', '|---|---|---|---|---|---|');
    for (const r of result.rows) {
      const [l, b, f] = cells(r.counts);
      const min = `${r.min.lines}/${r.min.branches}/${r.min.functions ?? '—'}`;
      lines.push(`| ${r.file} | ${l} | ${b} | ${f} | ${min} | ${r.ok ? '合格' : `不合格: ${r.reasons.join('、')}`} |`);
    }
    lines.push('');
  }
  lines.push('## まとめて見る下限', '');
  if (result.aggregates.length === 0) {
    lines.push('対象 0 件（src/core/ にまだファイルが無い）。', '');
  } else {
    lines.push('| 範囲 | 行 % | 分岐 % | 下限（行/分岐） | 判定 |', '|---|---|---|---|---|');
    for (const r of result.aggregates) {
      const [l, b] = cells(r.counts);
      const verdict = r.ok ? '合格' : `不合格: ${r.reasons.join('、')}`;
      lines.push(`| ${r.file} | ${l} | ${b} | ${r.min.lines}/${r.min.branches} | ${verdict} |`);
    }
    lines.push('');
  }
  lines.push('## 参考: 閾値の無いファイル（data/・platform/・app/・ui/・audio/ など。E2E・スキーマ検査で確かめる）', '');
  if (result.others.length === 0) lines.push('なし', '');
  else {
    lines.push('| ファイル | 行 % | 分岐 % | 関数 % |', '|---|---|---|---|');
    for (const o of result.others) {
      const [l, b, f] = cells(o.counts);
      lines.push(`| ${o.file} | ${l} | ${b} | ${f} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * lcov を読んで判定し、summary.md を書く。
 * @param {{root?: string, lcovPath?: string, outPath?: string}} [options]
 * @returns {{ok: boolean, summary: string, outPath: string}}
 */
export function runCoverage({
  root = PROJECT_ROOT,
  lcovPath = path.join(root, 'coverage', 'lcov.info'),
  outPath = path.join(root, 'coverage', 'summary.md'),
} = {}) {
  if (!existsSync(lcovPath)) throw new Error(`lcov が無い: ${lcovPath}（node --test --experimental-test-coverage の出力）`);
  const result = evaluateCoverage({
    files: listSourceFiles(root),
    records: parseLcov(readFileSync(lcovPath, 'utf8')),
    root,
  });
  const summary = formatSummary(result);
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${summary}\n`);
  return { ok: result.ok, summary, outPath };
}

/**
 * 入口の判定のためにパスをそろえる（リンク・subst を実体のパスに直し、Windows では小文字にする）。
 * @param {string} p
 * @returns {string}
 */
function canonicalPath(p) {
  let resolved = path.resolve(p);
  try {
    resolved = realpathSync.native(resolved);
  } catch {
    // 意図的に無視: 実体のパスを引けない（消えた・権限が無い）ときは、打ったパスのまま比べる
  }
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * このファイルが node で直接実行されたか（DET-01）。Node は import.meta.url を実体のパスにするが、process.argv[1] は
 * ジャンクション・シンボリックリンクを経由した打ったパスのまま残るので、両方を実体のパスに直して比べる。
 * 'unknown' は、名前が自分と同じなのに実体が一致しないとき（本体を動かさずに終了コード 0 で終わらないように誤りにする）。
 * build・coverage・gate・serve に同じ形で置く（まとめる先の新しいファイルは T1a-1 の作ってよいパスの外）。
 * @returns {'main' | 'imported' | 'unknown'}
 */
function entryState() {
  const entry = process.argv[1];
  if (!entry) return 'imported';
  const self = fileURLToPath(import.meta.url);
  if (canonicalPath(entry) === canonicalPath(self)) return 'main';
  return path.basename(entry).toLowerCase() === path.basename(self).toLowerCase() ? 'unknown' : 'imported';
}

const ENTRY_STATE = entryState();
if (ENTRY_STATE === 'unknown') {
  console.error(`入口を判定できない（打ったパス ${process.argv[1]} が、このファイルの実体と一致しない）。何もせずに失敗で終える`);
  process.exitCode = 1;
}

if (ENTRY_STATE === 'main') {
  const argv = process.argv.slice(2);
  /** @type {{lcovPath?: string, outPath?: string}} */
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--lcov' && argv[i + 1]) options.lcovPath = path.resolve(argv[++i]);
    else if (argv[i] === '--out' && argv[i + 1]) options.outPath = path.resolve(argv[++i]);
    else {
      console.error(`知らない引数: ${argv[i]}`);
      process.exit(2);
    }
  }
  try {
    const { ok, summary, outPath } = runCoverage(options);
    console.log(summary);
    console.log(`（${outPath} に書いた）`);
    process.exitCode = ok ? 0 : 1;
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  }
}

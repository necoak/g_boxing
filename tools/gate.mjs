// @ts-check
// npm run check／verify／soak の段を回し、各段の所要時間と合否の表を出す（guidelines §10、03 §10.1、06 §5.3、
// T1_spec AC-T1a-07・13、QR-044: check の中身をここ 1 か所にまとめる）。
//
// check の段: ① lint（npm run lint）→ ② ユニット quick＋モジュール別カバレッジ と ③ sim smoke を並列 → ④ E2E スモーク。
//   ② は試合のファイル（guidelines §7.3 の一覧）が変わっていたら test/unit/fight.*.test.js を TEST_TIER=full でも回す。
//   変わったかは、リポジトリの根で git diff --name-only HEAD（ステージ済み・未ステージ）と
//   git ls-files --others --exclude-standard（追跡していない新しいファイル）を合わせて見る。git が使えない・
//   リポジトリの中でない・HEAD が無いときは full に倒し、表に理由を出す。
//   ③ は T2d まで「省略（T2d で有効）」。④ は 4 プロジェクトを Playwright で並列に回す。
// 飛ばす段: npm run check -- --skip=e2e（カンマで複数）か、環境変数 CHECK_SKIP=e2e。表に「省略」と出る。飛ばせるのは
//   e2e と sim だけ（lint・unit を飛ばして合計が「合格」にならないように。AC-08）。
// 段の実行（stageLint・stageUnit・stageE2e・runCheck）は、子のプロセス・カバレッジ・git の一覧を引数で差し替えられる
//   （test/tools/gate.stages.test.js が偽の子のプロセスで合否と終了コードの配線を確かめる。BREAK-01）。
// verify・soak はまだ作っていない（緑と言わずに失敗で終わる）。
//
// 子のプロセスは .cmd を通さず node で直接動かす（Node 22 の shell なしの .cmd の禁止と、空白を含むパスのため）。

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION_BUDGETS } from './budget.mjs';
import { runCoverage } from './coverage.mjs';

/** リポジトリの根（このファイルの 1 つ上）。 */
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 試合のファイルのフォルダ（guidelines §7.3）。この下のどれかが変わっていたら試合のテストを full で回す。 */
export const FIGHT_DIR = 'src/core/fight/';
/** 試合のファイル（guidelines §7.3）。どれかが変わっていたら試合のテストを full で回す。 */
export const FIGHT_FILES = Object.freeze([
  'src/core/rng.js',
  'src/core/hash.js',
  'src/core/seeds.js',
  'src/core/math.js',
  'src/config/fight.js',
  'src/data/styles.js',
  'src/data/tactics.js',
  'src/data/choices.js',
]);

/** E2E スモークのプロジェクトと spec（guidelines §10 の「T1〜T7 の間」、AC-T1a-08・09）。 */
export const E2E_SMOKE_PROJECTS = Object.freeze([
  'iphone13-webkit',
  'pixel7-chromium',
  'desktop-chromium',
  'file-chromium',
]);
/** E2E スモークで回す spec。 */
export const E2E_SMOKE_SPECS = Object.freeze(['test/e2e/smoke.spec.mjs', 'test/e2e/fixtures.spec.mjs']);

/** ③ sim smoke の状態（T2d で enabled にし、コマンドを入れる）。 */
export const SIM_STAGE = Object.freeze({ enabled: false, skipNote: '省略（T2d で有効）' });

/** 飛ばせる段（--skip・CHECK_SKIP に書く名前。AC-T1a-13 は E2E。③ sim は T2d まで省略のまま。AC-08）。 */
export const SKIPPABLE_STAGES = Object.freeze(['sim', 'e2e']);

/**
 * パスが試合のファイルか（'/' でも '\' でもよい）。
 * @param {string} p 根からの相対パス
 * @returns {boolean}
 */
export function isFightPath(p) {
  const n = p.replace(/\\/g, '/').replace(/^\.\//, '');
  return n.startsWith(FIGHT_DIR) || FIGHT_FILES.includes(n);
}

/**
 * git を実行する（差し替えられるように関数で渡す）。
 * @typedef {(args: string[], cwd: string) => {status: number | null, stdout: string, stderr: string}} RunGit
 */

/** @type {RunGit} */
export function runGitDefault(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  return {
    status: r.error ? null : r.status,
    stdout: r.stdout ?? '',
    stderr: r.error ? String(r.error) : (r.stderr ?? ''),
  };
}

/**
 * -z の出力（NUL 区切り）を配列にする。
 * @param {string} out
 * @returns {string[]}
 */
function splitNul(out) {
  return out.split('\0').filter((s) => s !== '');
}

/**
 * 変わったファイル（ステージ済み・未ステージ・追跡していない新しいファイル）を、プロジェクトの根からの相対パスで集める。
 * git の根がプロジェクトの根より上にあるときは、プロジェクトの外を捨てて接頭辞を外す。
 * @param {{projectRoot: string, runGit?: RunGit}} options
 * @returns {{ok: true, paths: string[]} | {ok: false, reason: string}}
 */
export function collectChangedPaths({ projectRoot, runGit = runGitDefault }) {
  const top = runGit(['rev-parse', '--show-toplevel'], projectRoot);
  if (top.status !== 0 || top.stdout.trim() === '') {
    const detail = firstLine(top.stderr) || `終了コード ${top.status}`;
    return { ok: false, reason: `git が使えないか、リポジトリの中でない（${detail}）` };
  }
  const toplevel = top.stdout.trim();
  const diff = runGit(['diff', '--name-only', '--no-renames', '-z', 'HEAD'], toplevel);
  if (diff.status !== 0) {
    const detail = firstLine(diff.stderr) || `終了コード ${diff.status}`;
    return { ok: false, reason: `git diff HEAD が失敗した（HEAD が無い・壊れている。${detail}）` };
  }
  const untracked = runGit(['ls-files', '--others', '--exclude-standard', '-z'], toplevel);
  if (untracked.status !== 0) {
    return { ok: false, reason: `git ls-files が失敗した（${firstLine(untracked.stderr) || `終了コード ${untracked.status}`}）` };
  }
  const prefixRaw = path.relative(path.resolve(toplevel), path.resolve(projectRoot)).replace(/\\/g, '/');
  const prefix = prefixRaw === '' ? '' : `${prefixRaw}/`;
  /** @type {Set<string>} */
  const paths = new Set();
  for (const p of [...splitNul(diff.stdout), ...splitNul(untracked.stdout)]) {
    if (prefix === '') paths.add(p);
    else if (p.startsWith(prefix)) paths.add(p.slice(prefix.length));
  }
  return { ok: true, paths: [...paths].sort() };
}

/**
 * 最初の行だけ（理由の表示用）。
 * @param {string} s
 * @returns {string}
 */
function firstLine(s) {
  return s.trim().split(/\r?\n/)[0] ?? '';
}

/**
 * 試合のテストを full で回すかを決める。
 * @param {{ok: true, paths: string[]} | {ok: false, reason: string}} collected
 * @returns {{tier: 'full' | 'quick', reason: string, fightPaths: string[]}}
 */
export function decideTestTier(collected) {
  if (!collected.ok) return { tier: 'full', reason: `full に倒した: ${collected.reason}`, fightPaths: [] };
  const fightPaths = collected.paths.filter(isFightPath);
  if (fightPaths.length > 0) {
    const shown = fightPaths.slice(0, 5).join('・') + (fightPaths.length > 5 ? ` ほか ${fightPaths.length - 5} 件` : '');
    return { tier: 'full', reason: `試合のファイルが変わった: ${shown}`, fightPaths };
  }
  return { tier: 'quick', reason: '試合のファイルの変更なし', fightPaths: [] };
}

/** 引数の誤り（終了コード 2）。 */
export class UsageError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'UsageError';
    this.code = 'usage';
  }
}

/**
 * 引数と環境変数を読む。飛ばせるのは SKIPPABLE_STAGES だけ（lint・unit を飛ばして「合格」と出さない。AC-08）。
 * @param {string[]} argv
 * @param {Record<string, string | undefined>} env
 * @returns {{mode: 'check' | 'verify' | 'soak', skip: string[], skipSource: string}}
 */
export function parseGateArgs(argv, env) {
  const [mode, ...rest] = argv;
  if (mode !== 'check' && mode !== 'verify' && mode !== 'soak') {
    throw new UsageError(`使い方: node tools/gate.mjs <check|verify|soak> [--skip=e2e]（受け取った: ${mode ?? 'なし'}）`);
  }
  /** @type {string[]} */
  const skip = [];
  /** @type {string[]} */
  const sources = [];
  /** @param {string} list @param {string} source */
  const addSkip = (list, source) => {
    for (const name of list.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (!SKIPPABLE_STAGES.includes(name)) {
        throw new UsageError(
          `飛ばせない段の名前: ${name}（${source}。飛ばせるのは ${SKIPPABLE_STAGES.join('・')} だけ。lint・unit は飛ばせない）`,
        );
      }
      if (!skip.includes(name)) skip.push(name);
    }
    sources.push(source);
  };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a.startsWith('--skip=')) addSkip(a.slice('--skip='.length), a);
    else if (a === '--skip' && rest[i + 1]) addSkip(rest[++i], `--skip ${rest[i]}`);
    else throw new UsageError(`知らない引数: ${a}`);
  }
  if (env.CHECK_SKIP) addSkip(env.CHECK_SKIP, `CHECK_SKIP=${env.CHECK_SKIP}`);
  return { mode, skip, skipSource: sources.join('、') };
}

/**
 * 段の結果。
 * @typedef {object} StageResult
 * @property {string} label
 * @property {'pass' | 'fail' | 'skip'} status
 * @property {number | null} durationMs
 * @property {string} note
 */

/**
 * ミリ秒を「12.3 秒」にする。
 * @param {number | null} ms
 * @returns {string}
 */
export function formatDuration(ms) {
  if (ms === null) return '—';
  return `${(ms / 1000).toFixed(1)} 秒`;
}

/**
 * 段の表（所要時間と合否）を作る。
 * @param {readonly StageResult[]} results
 * @param {number} totalMs
 * @returns {string}
 */
export function formatStageTable(results, totalMs) {
  const word = { pass: '合格', fail: '不合格', skip: '省略' };
  const rows = results.map((r) => `| ${r.label} | ${formatDuration(r.durationMs)} | ${word[r.status]} | ${r.note} |`);
  const isFailed = results.some((r) => r.status === 'fail');
  const { checkLimitMs, checkTargetMs } = DURATION_BUDGETS;
  const overTime =
    totalMs > checkLimitMs
      ? `上限 ${checkLimitMs / 60000} 分を超えた（遅いものを verify に移す相談をする）`
      : totalMs > checkTargetMs
        ? `目標 ${checkTargetMs / 60000} 分を超えた（上限 ${checkLimitMs / 60000} 分の内）`
        : `目標 ${checkTargetMs / 60000} 分・上限 ${checkLimitMs / 60000} 分の内`;
  return [
    '| 段 | 所要時間 | 合否 | 備考 |',
    '|---|---|---|---|',
    ...rows,
    `| 合計 | ${formatDuration(totalMs)} | ${isFailed ? '不合格' : '合格'} | ${overTime} |`,
  ].join('\n');
}

/**
 * 子のプロセスを動かし、出力を（必要なら流しながら）集める。出力は UTF-8 の復号器（setEncoding）を通すので、
 * 日本語の 1 文字がパイプのチャンクの境目で切れても化けない（DET-05）。
 * @param {string} command
 * @param {string[]} args
 * @param {{cwd: string, env?: Record<string, string | undefined>, shouldStream: boolean, useShell?: boolean}} options
 * @returns {Promise<{code: number, output: string, durationMs: number}>}
 */
export function runProcess(command, args, { cwd, env = process.env, shouldStream, useShell = false }) {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd,
      env,
      shell: useShell,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    /** @type {string[]} */
    const chunks = [];
    /** @param {string} text @param {NodeJS.WriteStream} to */
    const onData = (text, to) => {
      chunks.push(text);
      if (shouldStream) to.write(text);
    };
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (text) => onData(text, process.stdout));
    child.stderr.on('data', (text) => onData(text, process.stderr));
    child.on('error', (e) => {
      chunks.push(`\n起動できない: ${e.message}\n`);
      resolve({ code: 1, output: chunks.join(''), durationMs: Date.now() - started });
    });
    child.on('close', (code) => {
      resolve({ code: code ?? 1, output: chunks.join(''), durationMs: Date.now() - started });
    });
  });
}

/**
 * npm run <script> を動かすコマンド（npm から呼ばれたときは npm-cli.js を node で直接動かす）。
 * @param {string} script
 * @returns {{command: string, args: string[], useShell: boolean}}
 */
function npmRun(script) {
  const npmCli = process.env.npm_execpath;
  if (npmCli && /\.c?js$/i.test(npmCli)) {
    return { command: process.execPath, args: [npmCli, 'run', script], useShell: false };
  }
  // npm を通さずに node tools/gate.mjs を直接動かしたとき。引数は固定の文字列だけなので shell でも安全
  return { command: `npm run ${script}`, args: [], useShell: true };
}

/**
 * test/unit の試合のテスト（fight.*.test.js）を列挙する。
 * @param {string} root
 * @returns {string[]}
 */
export function fightTestFiles(root) {
  const dir = path.join(root, 'test', 'unit');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => /^fight\..+\.test\.js$/.test(n))
    .sort()
    .map((n) => `test/unit/${n}`);
}

/**
 * 段の実行が使う外の物（テストで偽の子プロセス・偽のカバレッジなどに差し替える。BREAK-01）。
 * @typedef {object} GateDeps
 * @property {typeof runProcess} runProcess  子のプロセスを動かす
 * @property {(options: {root: string}) => {ok: boolean, summary: string}} runCoverage  カバレッジの判定（summary.md を書く）
 * @property {(options: {projectRoot: string}) => ReturnType<typeof collectChangedPaths>} collectChangedPaths
 * @property {(root: string) => string[]} fightTestFiles  試合のテストの一覧
 * @property {(text: string) => void} log  段の表などを出す
 */

/** 本物の外の物。 @type {Readonly<GateDeps>} */
export const DEFAULT_GATE_DEPS = Object.freeze({
  runProcess,
  runCoverage: (/** @type {{root: string}} */ options) => runCoverage(options),
  collectChangedPaths: (/** @type {{projectRoot: string}} */ options) => collectChangedPaths(options),
  fightTestFiles,
  log: (/** @type {string} */ text) => console.log(text),
});

/** 段の名前（表の 1 列目）。 */
export const STAGE_LABELS = Object.freeze({
  lint: '① lint（tsc×3・dist の検査）',
  unit: '② ユニット quick＋カバレッジ',
  sim: '③ sim smoke',
  e2e: '④ E2E スモーク',
});

/**
 * ① lint。
 * @param {string} root
 * @param {GateDeps} deps
 * @returns {Promise<StageResult>}
 */
export async function stageLint(root, deps) {
  const { command, args, useShell } = npmRun('lint');
  const r = await deps.runProcess(command, args, { cwd: root, shouldStream: true, useShell });
  const over = r.durationMs > DURATION_BUDGETS.lintMs ? `目安 ${DURATION_BUDGETS.lintMs / 1000} 秒を超えた` : '';
  return {
    label: STAGE_LABELS.lint,
    status: r.code === 0 ? 'pass' : 'fail',
    durationMs: r.durationMs,
    note: [r.code === 0 ? '' : `終了コード ${r.code}`, over].filter(Boolean).join('。') || '—',
  };
}

/** ② の quick の node --test の引数（npm test と同じ 2 つの glob。AC-T1a-06）。 */
export const UNIT_QUICK_ARGS = Object.freeze([
  '--test',
  '--experimental-test-coverage',
  '--test-reporter=spec',
  '--test-reporter-destination=stdout',
  '--test-reporter=lcov',
  '--test-reporter-destination=coverage/lcov.info',
  'test/unit/**/*.test.js',
  'test/tools/**/*.test.js',
]);

/**
 * ② ユニット quick＋モジュール別カバレッジ（試合のファイルが変わったときは試合のテストを TEST_TIER=full でも）。
 * 合格は 3 つがそろったときだけ: quick の終了コード 0、（full のとき）試合のテストの終了コード 0、カバレッジの判定が合格。
 * @param {string} root
 * @param {{tier: 'full' | 'quick', reason: string}} tier
 * @param {{shouldStream: boolean, deps: GateDeps}} options
 * @returns {Promise<{result: StageResult, output: string}>}
 */
export async function stageUnit(root, tier, { shouldStream, deps }) {
  const started = Date.now();
  const coverageDir = path.join(root, 'coverage');
  mkdirSync(coverageDir, { recursive: true });
  rmSync(path.join(coverageDir, 'lcov.info'), { force: true }); // 古い lcov で判定しない
  rmSync(path.join(coverageDir, 'summary.md'), { force: true });
  const quick = await deps.runProcess(process.execPath, [...UNIT_QUICK_ARGS], {
    cwd: root,
    env: { ...process.env, TEST_TIER: 'quick' },
    shouldStream,
  });
  let output = quick.output;
  const tierNote = tier.tier === 'full' ? `試合のテストは full も。${tier.reason}` : tier.reason;
  const notes = [`TEST_TIER: quick（${tierNote}）`];
  let isOk = quick.code === 0;
  if (!isOk) notes.push(`テストが失敗（終了コード ${quick.code}）`);
  if (quick.durationMs > DURATION_BUDGETS.unitMs) notes.push(`quick が目安 ${DURATION_BUDGETS.unitMs / 1000} 秒を超えた`);

  if (tier.tier === 'full') {
    const files = deps.fightTestFiles(root);
    if (files.length === 0) notes.push('試合のテスト（test/unit/fight.*.test.js）はまだ無い');
    else {
      const full = await deps.runProcess(process.execPath, ['--test', '--test-reporter=spec', ...files], {
        cwd: root,
        env: { ...process.env, TEST_TIER: 'full' },
        shouldStream,
      });
      output += full.output;
      if (full.code !== 0) {
        isOk = false;
        notes.push(`試合のテスト（full）が失敗（終了コード ${full.code}）`);
      } else notes.push(`試合のテスト ${files.length} 本を full で合格`);
    }
  }

  try {
    const cov = deps.runCoverage({ root });
    output += `\n${cov.summary}\n`;
    if (shouldStream) deps.log(`\n${cov.summary}\n`);
    if (!cov.ok) {
      isOk = false;
      notes.push('モジュール別カバレッジが下限に届かない（coverage/summary.md）');
    } else notes.push('カバレッジ: coverage/summary.md');
  } catch (e) {
    isOk = false;
    notes.push(`カバレッジを判定できない: ${e instanceof Error ? e.message : String(e)}`);
  }
  return {
    result: {
      label: STAGE_LABELS.unit,
      status: isOk ? 'pass' : 'fail',
      durationMs: Date.now() - started,
      note: notes.join('。'),
    },
    output,
  };
}

/**
 * ④ E2E スモーク（本番をビルドしてから 4 プロジェクト）。
 * @param {string} root
 * @param {GateDeps} deps
 * @returns {Promise<StageResult>}
 */
export async function stageE2e(root, deps) {
  const started = Date.now();
  const built = await deps.runProcess(process.execPath, ['tools/build.mjs'], { cwd: root, shouldStream: true });
  if (built.code !== 0) {
    return { label: STAGE_LABELS.e2e, status: 'fail', durationMs: Date.now() - started, note: 'ビルドが失敗' };
  }
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  const r = await deps.runProcess(
    process.execPath,
    [cli, 'test', ...E2E_SMOKE_SPECS, ...E2E_SMOKE_PROJECTS.map((p) => `--project=${p}`)],
    { cwd: root, shouldStream: true },
  );
  const port = process.env.E2E_PORT ?? '4173（既定）';
  return {
    label: STAGE_LABELS.e2e,
    status: r.code === 0 ? 'pass' : 'fail',
    durationMs: Date.now() - started,
    note: `${E2E_SMOKE_PROJECTS.join('・')}。ポート ${port}${r.code === 0 ? '' : `。終了コード ${r.code}`}`,
  };
}

/**
 * 飛ばした段の結果。
 * @param {string} label @param {string} note
 * @returns {StageResult}
 */
function skipped(label, note) {
  return { label, status: 'skip', durationMs: null, note };
}

/**
 * npm run check を回し、段の表を出して終了コードを返す（1 段でも不合格なら 1、そうでなければ 0）。
 * @param {{root: string, skip: string[], skipSource: string}} options
 * @param {GateDeps} [deps]
 * @returns {Promise<{code: number, results: StageResult[]}>}
 */
export async function runCheck({ root, skip, skipSource }, deps = DEFAULT_GATE_DEPS) {
  const started = Date.now();
  /** @type {StageResult[]} */
  const results = [];
  const skipNote = `省略（${skipSource}）`;

  results.push(skip.includes('lint') ? skipped(STAGE_LABELS.lint, skipNote) : await stageLint(root, deps));

  const tier = decideTestTier(deps.collectChangedPaths({ projectRoot: root }));
  const isSimRunning = !skip.includes('sim') && SIM_STAGE.enabled;
  const unitPromise = skip.includes('unit')
    ? Promise.resolve({ result: skipped(STAGE_LABELS.unit, skipNote), output: '' })
    : stageUnit(root, tier, { shouldStream: !isSimRunning, deps });
  const simPromise = Promise.resolve(skipped(STAGE_LABELS.sim, skip.includes('sim') ? skipNote : SIM_STAGE.skipNote));
  const [unit, sim] = await Promise.all([unitPromise, simPromise]);
  results.push(unit.result, sim);

  results.push(skip.includes('e2e') ? skipped(STAGE_LABELS.e2e, skipNote) : await stageE2e(root, deps));

  deps.log(`\nnpm run check の結果\n${formatStageTable(results, Date.now() - started)}`);
  return { code: results.some((r) => r.status === 'fail') ? 1 : 0, results };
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
  /** @type {{mode: 'check' | 'verify' | 'soak', skip: string[], skipSource: string}} */
  let args;
  try {
    args = parseGateArgs(process.argv.slice(2), process.env);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(2);
  }
  if (args.mode === 'check') {
    runCheck({ root: PROJECT_ROOT, skip: args.skip, skipSource: args.skipSource }).then(
      ({ code }) => {
        process.exitCode = code;
      },
      (e) => {
        console.error(e);
        process.exitCode = 1;
      },
    );
  } else {
    const later = args.mode === 'verify' ? 'sim accept・E2E の全部・性能の計測は T2d 以降' : 'soak は T8 以降';
    console.error(`npm run ${args.mode} はまだ作っていない（${later}）。合格とは言わずに終える`);
    process.exitCode = 1;
  }
}

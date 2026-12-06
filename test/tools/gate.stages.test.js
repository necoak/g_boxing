// @ts-check
// tools/gate.mjs の段の配線（BREAK-01）: 偽の子のプロセス・偽のカバレッジ・偽の git の一覧を渡して、② の合否、
// TEST_TIER=full の再実行、npm run check の終了コードと段の表を確かめる。本物の子のプロセスは runProcess の
// 復号（DET-05）だけで使う。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  STAGE_LABELS,
  UNIT_QUICK_ARGS,
  runCheck,
  runProcess,
  stageE2e,
  stageUnit,
} from '../../tools/gate.mjs';
import { DURATION_BUDGETS } from '../../tools/budget.mjs';
import { useTempDirs } from './helpers.js';

/**
 * 偽の外の物。runProcess は呼ばれた形を記録し、answer の終了コードを返す。
 * @param {{answer?: (call: {command: string, args: string[], tier: string | undefined}) => number,
 *   coverage?: {ok: boolean, summary: string} | Error,
 *   changed?: {ok: true, paths: string[]} | {ok: false, reason: string},
 *   fightFiles?: string[], durationMs?: number}} [options] durationMs は偽の子のプロセスが返す所要時間
 */
function fakeDeps({
  answer = () => 0,
  coverage = { ok: true, summary: 'カバレッジの表' },
  changed = { ok: true, paths: [] },
  fightFiles = [],
  durationMs = 0,
} = {}) {
  /** @type {{command: string, args: string[], tier: string | undefined}[]} */
  const calls = [];
  /** @type {string[]} */
  const logs = [];
  /** @type {import('../../tools/gate.mjs').GateDeps} */
  const deps = {
    runProcess: async (command, args, { env }) => {
      const call = { command, args, tier: env?.TEST_TIER };
      calls.push(call);
      return { code: answer(call), output: `出力 ${calls.length}\n`, durationMs };
    },
    runCoverage: () => {
      if (coverage instanceof Error) throw coverage;
      return coverage;
    },
    collectChangedPaths: () => changed,
    fightTestFiles: () => fightFiles,
    log: (text) => logs.push(text),
  };
  return { deps, calls, logs };
}

/** 偽の子のプロセスのうち、試合のテストを full で回す呼び出しか。 @param {{tier: string | undefined}} call */
const isFull = (call) => call.tier === 'full';
const QUICK = /** @type {const} */ ({ tier: 'quick', reason: '試合のファイルの変更なし' });
const FULL = /** @type {const} */ ({ tier: 'full', reason: '試合のファイルが変わった: src/core/fight/x.js' });

describe('gate: ② ユニットの段（stageUnit）', () => {
  const tempDir = useTempDirs('ringline-gate-stage-');

  test('quick は TEST_TIER=quick で、カバレッジ付き・test/unit と test/tools の 2 つの glob を 1 回だけ回す。全部よければ合格', async () => {
    const { deps, calls } = fakeDeps();
    const { result } = await stageUnit(tempDir(), QUICK, { shouldStream: false, deps });
    assert.equal(result.status, 'pass');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].tier, 'quick');
    assert.deepEqual(calls[0].args, [...UNIT_QUICK_ARGS]);
    assert.ok(calls[0].args.includes('--experimental-test-coverage'));
    assert.deepEqual(calls[0].args.slice(-2), ['test/unit/**/*.test.js', 'test/tools/**/*.test.js']);
  });

  test('quick の終了コードが 1 なら、カバレッジが合格でも不合格', async () => {
    const { deps } = fakeDeps({ answer: () => 1 });
    const { result } = await stageUnit(tempDir(), QUICK, { shouldStream: false, deps });
    assert.equal(result.status, 'fail');
    assert.match(result.note, /テストが失敗（終了コード 1）/);
  });

  test('カバレッジの判定が不合格なら、テストが通っても不合格', async () => {
    const { deps } = fakeDeps({ coverage: { ok: false, summary: '不合格の表' } });
    const { result, output } = await stageUnit(tempDir(), QUICK, { shouldStream: false, deps });
    assert.equal(result.status, 'fail');
    assert.match(result.note, /モジュール別カバレッジが下限に届かない/);
    assert.match(output, /不合格の表/);
  });

  test('カバレッジを判定できない（lcov が無いなど）ときも不合格', async () => {
    const { deps } = fakeDeps({ coverage: new Error('lcov が無い') });
    const { result } = await stageUnit(tempDir(), QUICK, { shouldStream: false, deps });
    assert.equal(result.status, 'fail');
    assert.match(result.note, /カバレッジを判定できない: lcov が無い/);
  });

  test('tier が full なら、2 回目に試合のテストだけを TEST_TIER=full（カバレッジなし）で回す。合格なら本数を出す', async () => {
    const fightFiles = ['test/unit/fight.a.test.js', 'test/unit/fight.b.test.js'];
    const { deps, calls } = fakeDeps({ fightFiles });
    const { result } = await stageUnit(tempDir(), FULL, { shouldStream: false, deps });
    assert.equal(result.status, 'pass');
    assert.deepEqual(
      calls.map((c) => c.tier),
      ['quick', 'full'],
    );
    assert.deepEqual(calls[1].args, ['--test', '--test-reporter=spec', ...fightFiles]);
    assert.match(result.note, /試合のテスト 2 本を full で合格/);
  });

  test('tier が full で、試合のテストが full で失敗すると、quick が通っていても不合格', async () => {
    const { deps } = fakeDeps({ fightFiles: ['test/unit/fight.a.test.js'], answer: (c) => (isFull(c) ? 1 : 0) });
    const { result } = await stageUnit(tempDir(), FULL, { shouldStream: false, deps });
    assert.equal(result.status, 'fail');
    assert.match(result.note, /試合のテスト（full）が失敗（終了コード 1）/);
  });

  test('tier が full でも、試合のテストがまだ無ければ 2 回目は回さず、そう書く', async () => {
    const { deps, calls } = fakeDeps({ fightFiles: [] });
    const { result } = await stageUnit(tempDir(), FULL, { shouldStream: false, deps });
    assert.equal(calls.length, 1);
    assert.equal(result.status, 'pass');
    assert.match(result.note, /試合のテスト（test\/unit\/fight\.\*\.test\.js）はまだ無い/);
  });

  test('quick が npm test の目安（DURATION_BUDGETS.unitMs）を超えたら備考に出す（合否は変えない）', async () => {
    const over = fakeDeps({ durationMs: DURATION_BUDGETS.unitMs + 1 });
    const slow = await stageUnit(tempDir(), QUICK, { shouldStream: false, deps: over.deps });
    assert.equal(slow.result.status, 'pass');
    assert.match(slow.result.note, new RegExp(`quick が目安 ${DURATION_BUDGETS.unitMs / 1000} 秒を超えた`));
    const within = fakeDeps({ durationMs: DURATION_BUDGETS.unitMs });
    const fast = await stageUnit(tempDir(), QUICK, { shouldStream: false, deps: within.deps });
    assert.doesNotMatch(fast.result.note, /目安/);
  });

  test('tier が quick なら、試合のテストがあっても full では回さない', async () => {
    const { deps, calls } = fakeDeps({ fightFiles: ['test/unit/fight.a.test.js'] });
    await stageUnit(tempDir(), QUICK, { shouldStream: false, deps });
    assert.deepEqual(
      calls.map((c) => c.tier),
      ['quick'],
    );
  });
});

describe('gate: npm run check の配線（runCheck）', () => {
  const tempDir = useTempDirs('ringline-gate-check-');
  const SKIP_E2E = { skip: ['e2e'], skipSource: '--skip=e2e' };

  /** lint の子のプロセス（npm run lint）か。 @param {{args: string[], command: string}} call */
  const isLint = (call) => call.args.includes('lint') || call.command.includes('npm run lint');
  /** ② の quick か。 @param {{tier: string | undefined}} call */
  const isQuick = (call) => call.tier === 'quick';

  test('全部の段が合格なら終了コード 0 で、表を 1 回出す（合計は合格）', async () => {
    const { deps, logs } = fakeDeps();
    const { code, results } = await runCheck({ root: tempDir(), ...SKIP_E2E }, deps);
    assert.equal(code, 0);
    assert.deepEqual(
      results.map((r) => [r.label, r.status]),
      [
        [STAGE_LABELS.lint, 'pass'],
        [STAGE_LABELS.unit, 'pass'],
        [STAGE_LABELS.sim, 'skip'],
        [STAGE_LABELS.e2e, 'skip'],
      ],
    );
    assert.equal(logs.filter((l) => l.includes('npm run check の結果')).length, 1);
    assert.match(logs.join('\n'), /\| 合計 \| [0-9.]+ 秒 \| 合格 \|/);
  });

  test('① lint が失敗すると終了コード 1（合計は不合格）', async () => {
    const { deps, logs } = fakeDeps({ answer: (c) => (isLint(c) ? 1 : 0) });
    const { code } = await runCheck({ root: tempDir(), ...SKIP_E2E }, deps);
    assert.equal(code, 1);
    assert.match(logs.join('\n'), /\| 合計 \| [0-9.]+ 秒 \| 不合格 \|/);
  });

  test('② のテストが 1 本でも落ちると終了コード 1（GA8・GA9 の変異で落ちる）', async () => {
    const { deps } = fakeDeps({ answer: (c) => (isQuick(c) ? 1 : 0) });
    const { code, results } = await runCheck({ root: tempDir(), ...SKIP_E2E }, deps);
    assert.equal(code, 1);
    assert.equal(results[1].status, 'fail');
  });

  test('② のカバレッジが下限に届かないと終了コード 1', async () => {
    const { deps } = fakeDeps({ coverage: { ok: false, summary: '' } });
    assert.equal((await runCheck({ root: tempDir(), ...SKIP_E2E }, deps)).code, 1);
  });

  test('変わったファイルに試合のファイルがあると、② は試合のテストを TEST_TIER=full でも回し、落ちれば終了コード 1', async () => {
    const { deps, calls } = fakeDeps({
      changed: { ok: true, paths: ['src/core/fight/x.js'] },
      fightFiles: ['test/unit/fight.tier.test.js'],
      answer: (c) => (isFull(c) ? 1 : 0),
    });
    const { code, results } = await runCheck({ root: tempDir(), ...SKIP_E2E }, deps);
    assert.ok(calls.some(isFull));
    assert.equal(code, 1);
    assert.match(results[1].note, /試合のファイルが変わった: src\/core\/fight\/x\.js/);
  });

  test('git が使えないと full に倒し、理由を表に出す', async () => {
    const { deps, calls } = fakeDeps({
      changed: { ok: false, reason: 'git が無い' },
      fightFiles: ['test/unit/fight.a.test.js'],
    });
    const { results } = await runCheck({ root: tempDir(), ...SKIP_E2E }, deps);
    assert.ok(calls.some(isFull));
    assert.match(results[1].note, /full に倒した: git が無い/);
  });

  test('試合の外のファイルだけが変わったなら、full では回さない', async () => {
    const { deps, calls } = fakeDeps({
      changed: { ok: true, paths: ['src/app/boot.js'] },
      fightFiles: ['test/unit/fight.a.test.js'],
    });
    await runCheck({ root: tempDir(), ...SKIP_E2E }, deps);
    assert.ok(!calls.some(isFull));
  });

  test('④ E2E: ビルドが失敗したら Playwright を動かさずに不合格で、終了コード 1', async () => {
    const { deps, calls } = fakeDeps({ answer: (c) => (c.args.includes('tools/build.mjs') ? 1 : 0) });
    const { code, results } = await runCheck({ root: tempDir(), skip: [], skipSource: '' }, deps);
    assert.equal(code, 1);
    assert.deepEqual([results[3].status, results[3].note], ['fail', 'ビルドが失敗']);
    assert.ok(!calls.some((c) => c.args.includes('test')));
  });

  test('④ E2E: Playwright に 2 つの spec と 4 つのプロジェクトを渡し、終了コードで合否を決める', async () => {
    const root = tempDir();
    const pass = fakeDeps();
    const passed = await stageE2e(root, pass.deps);
    const playwright = pass.calls[1];
    assert.equal(passed.status, 'pass');
    assert.deepEqual(playwright.args.slice(1), [
      'test',
      'test/e2e/smoke.spec.mjs',
      'test/e2e/fixtures.spec.mjs',
      '--project=iphone13-webkit',
      '--project=pixel7-chromium',
      '--project=desktop-chromium',
      '--project=file-chromium',
    ]);
    assert.equal(path.basename(path.dirname(playwright.args[0])), 'test');
    const fail = fakeDeps({ answer: (c) => (c.args.includes('test') ? 1 : 0) });
    assert.equal((await stageE2e(root, fail.deps)).status, 'fail');
  });
});

describe('gate: runProcess の出力の復号（DET-05）', () => {
  test('子が日本語の 1 文字を 2 つのチャンクに分けて書いても、化けずに 1 文字として読む', async () => {
    const child = [
      "const b = Buffer.from('あいう', 'utf8');",
      'process.stdout.write(b.subarray(0, 1));',
      'setTimeout(() => process.stdout.write(b.subarray(1)), 150);',
    ].join('\n');
    const r = await runProcess(process.execPath, ['-e', child], { cwd: process.cwd(), shouldStream: false });
    assert.equal(r.code, 0);
    assert.equal(r.output, 'あいう');
  });
});

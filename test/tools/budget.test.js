// @ts-check
// tools/budget.mjs のサイズ予算（guidelines §1.1、T1_spec AC-T1a-05）。期待値は guidelines の表を手で写したもの。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DURATION_BUDGETS, SIZE_BUDGETS, evaluateSizeBudget, sizeBudgetFor } from '../../tools/budget.mjs';

const PHASE1 = sizeBudgetFor(1);

test('budget: Phase1 は 生 警告 800,000・失敗 1,000,000、gzip 失敗 300,000 バイト（1MB = 1,000,000 バイト）', () => {
  assert.deepEqual({ ...PHASE1 }, { rawWarnBytes: 800_000, rawFailBytes: 1_000_000, gzipFailBytes: 300_000 });
});

test('budget: Phase2・3 は guidelines §1.1 の表のとおり', () => {
  assert.deepEqual(
    { ...SIZE_BUDGETS[2] },
    { rawWarnBytes: 1_000_000, rawFailBytes: 1_300_000, gzipFailBytes: 380_000 },
  );
  assert.deepEqual(
    { ...SIZE_BUDGETS[3] },
    { rawWarnBytes: 1_200_000, rawFailBytes: 1_500_000, gzipFailBytes: 450_000 },
  );
});

test('budget: 無い段階（0・4）は RangeError', () => {
  assert.throws(() => sizeBudgetFor(0), RangeError);
  assert.throws(() => sizeBudgetFor(4), RangeError);
});

test('budget: 生の大きさがちょうど警告の値 800,000 なら合格、800,001 で警告', () => {
  assert.equal(evaluateSizeBudget({ rawBytes: 800_000, gzipBytes: 1 }, PHASE1).verdict, 'pass');
  const warn = evaluateSizeBudget({ rawBytes: 800_001, gzipBytes: 1 }, PHASE1);
  assert.equal(warn.verdict, 'warn');
  assert.deepEqual(
    warn.findings.map((f) => f.level),
    ['warn'],
  );
});

test('budget: 生の大きさがちょうど失敗の値 1,000,000 なら警告どまり、1,000,001 で失敗', () => {
  assert.equal(evaluateSizeBudget({ rawBytes: 1_000_000, gzipBytes: 1 }, PHASE1).verdict, 'warn');
  const fail = evaluateSizeBudget({ rawBytes: 1_000_001, gzipBytes: 1 }, PHASE1);
  assert.equal(fail.verdict, 'fail');
  assert.deepEqual(
    fail.findings.map((f) => f.level),
    ['fail'],
  );
});

test('budget: gzip がちょうど 300,000 なら合格、300,001 で失敗（生が小さくても）', () => {
  assert.equal(evaluateSizeBudget({ rawBytes: 0, gzipBytes: 300_000 }, PHASE1).verdict, 'pass');
  const fail = evaluateSizeBudget({ rawBytes: 0, gzipBytes: 300_001 }, PHASE1);
  assert.equal(fail.verdict, 'fail');
  assert.match(fail.findings[0].message, /gzip/);
});

test('budget: 生の警告と gzip の失敗が重なると、2 件出て判定は失敗', () => {
  const r = evaluateSizeBudget({ rawBytes: 900_000, gzipBytes: 400_000 }, PHASE1);
  assert.equal(r.verdict, 'fail');
  assert.deepEqual(r.findings.map((f) => f.level).sort(), ['fail', 'warn']);
});

test('budget: 空（0 バイト）は合格', () => {
  assert.deepEqual(evaluateSizeBudget({ rawBytes: 0, gzipBytes: 0 }, PHASE1), { verdict: 'pass', findings: [] });
});

test('budget: コマンドの時間の目安は lint 60 秒・check 目標 5 分・上限 7 分', () => {
  assert.equal(DURATION_BUDGETS.lintMs, 60_000);
  assert.equal(DURATION_BUDGETS.checkTargetMs, 300_000);
  assert.equal(DURATION_BUDGETS.checkLimitMs, 420_000);
});

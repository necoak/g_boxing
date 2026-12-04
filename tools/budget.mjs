// @ts-check
// ビルド・テストが使う技術の予算（guidelines §1・§5.5・§10）。値はここ 1 か所に置き、guidelines の表と一致させる。
// アプリが使う予算（画像の上限・セーブの警告など）は src/config/budget.js（T4 以降）に置く。

/**
 * 単一 HTML の大きさの予算（guidelines §1.1）。1MB = 1,000,000 バイト、1KB = 1,000 バイト。
 * 警告・失敗は「その値を超えたら」。gzip は zlib.gzipSync(level 9) の大きさ。
 * @typedef {object} SizeBudget
 * @property {number} rawWarnBytes   生のバイト数の警告の値
 * @property {number} rawFailBytes   生のバイト数の失敗の値
 * @property {number} gzipFailBytes  gzip -9 の失敗の値
 */

/** @type {Readonly<Record<number, Readonly<SizeBudget>>>} 段階（PHASE）ごとの予算 */
export const SIZE_BUDGETS = Object.freeze({
  1: Object.freeze({ rawWarnBytes: 800_000, rawFailBytes: 1_000_000, gzipFailBytes: 300_000 }),
  2: Object.freeze({ rawWarnBytes: 1_000_000, rawFailBytes: 1_300_000, gzipFailBytes: 380_000 }),
  3: Object.freeze({ rawWarnBytes: 1_200_000, rawFailBytes: 1_500_000, gzipFailBytes: 450_000 }),
});

/**
 * 段階の予算を引く。
 * @param {number} phase 1〜3（src/config/version.js の PHASE）
 * @returns {Readonly<SizeBudget>}
 */
export function sizeBudgetFor(phase) {
  const budget = SIZE_BUDGETS[phase];
  if (!budget) throw new RangeError(`サイズ予算の段階が無い: PHASE=${phase}`);
  return budget;
}

/**
 * 予算の判定の 1 件。
 * @typedef {object} BudgetFinding
 * @property {'warn' | 'fail'} level
 * @property {string} message
 */

/**
 * 大きさを予算で判定する。
 * @param {{rawBytes: number, gzipBytes: number}} sizes
 * @param {Readonly<SizeBudget>} budget
 * @returns {{verdict: 'pass' | 'warn' | 'fail', findings: BudgetFinding[]}}
 */
export function evaluateSizeBudget(sizes, budget) {
  /** @type {BudgetFinding[]} */
  const findings = [];
  const { rawBytes, gzipBytes } = sizes;
  if (rawBytes > budget.rawFailBytes) {
    findings.push({ level: 'fail', message: `生の大きさ ${rawBytes} バイトが失敗の値 ${budget.rawFailBytes} を超えた` });
  } else if (rawBytes > budget.rawWarnBytes) {
    findings.push({ level: 'warn', message: `生の大きさ ${rawBytes} バイトが警告の値 ${budget.rawWarnBytes} を超えた` });
  }
  if (gzipBytes > budget.gzipFailBytes) {
    findings.push({
      level: 'fail',
      message: `gzip の大きさ ${gzipBytes} バイトが失敗の値 ${budget.gzipFailBytes} を超えた`,
    });
  }
  const verdict = findings.some((f) => f.level === 'fail')
    ? 'fail'
    : findings.some((f) => f.level === 'warn')
      ? 'warn'
      : 'pass';
  return { verdict, findings };
}

/**
 * コマンドの時間の目安（guidelines §10）。超えても落とさず、段の表に「目安を超えた」と出す
 * （check が上限を超えたら、テックリードとリードQA が遅いものを verify に移す。guidelines §10 の末尾）。
 */
export const DURATION_BUDGETS = Object.freeze({
  /** npm run lint: 60 秒以内（AC-T1a-04） */
  lintMs: 60_000,
  /** npm test: 60 秒以内 */
  unitMs: 60_000,
  /** npm run check: 目標 5 分 */
  checkTargetMs: 300_000,
  /** npm run check: 上限 7 分（AC-T1a-07） */
  checkLimitMs: 420_000,
});

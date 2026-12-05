// @ts-check
// tools/coverage.mjs のモジュール別のカバレッジの判定（guidelines §7.1、T1_spec AC-T1a-06）。
// 期待値は guidelines §7.1 の表と、手で数えた lcov の数から書く（テストの中で割合を計算し直さない）。

import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  AGGREGATE_RULES,
  FILE_RULES,
  evaluateCoverage,
  formatSummary,
  listSourceFiles,
  parseLcov,
  runCoverage,
  toProjectPath,
} from '../../tools/coverage.mjs';

/**
 * lcov の数（既定は全部 10/10）。
 * @param {Partial<import('../../tools/coverage.mjs').LcovCounts>} [over]
 * @returns {import('../../tools/coverage.mjs').LcovCounts}
 */
const counts = (over = {}) => ({ lf: 10, lh: 10, brf: 10, brh: 10, fnf: 10, fnh: 10, ...over });

/**
 * evaluateCoverage を、根 '/repo' と相対パスの記録で呼ぶ。
 * @param {string[]} files
 * @param {Record<string, import('../../tools/coverage.mjs').LcovCounts>} byFile
 */
const evaluate = (files, byFile) =>
  evaluateCoverage({ files, records: Object.entries(byFile).map(([sf, c]) => ({ sf, counts: c })), root: '/repo' });

describe('coverage: lcov を読む', () => {
  test('parseLcov: SF ごとに LF・LH・BRF・BRH・FNF・FNH を読み、CRLF でも同じ。end_of_record の無い記録は捨てる', () => {
    const text = [
      'TN:',
      'SF:src\\core\\rng.js',
      'FN:1,f',
      'FNF:4',
      'FNH:3',
      'DA:1,1',
      'LF:20',
      'LH:19',
      'BRF:8',
      'BRH:6',
      'end_of_record',
      'SF:src/config/version.js',
      'LF:4',
      'LH:4',
      'end_of_record',
      'SF:src/broken.js',
      'LF:1',
    ].join('\r\n');
    assert.deepEqual(parseLcov(text), [
      { sf: 'src\\core\\rng.js', counts: { lf: 20, lh: 19, brf: 8, brh: 6, fnf: 4, fnh: 3 } },
      { sf: 'src/config/version.js', counts: { lf: 4, lh: 4, brf: 0, brh: 0, fnf: 0, fnh: 0 } },
    ]);
  });

  test('parseLcov: 空の文字列は空の配列', () => {
    assert.deepEqual(parseLcov(''), []);
  });

  test('toProjectPath: Node 22 の相対パス（"\\" 区切り・"./" 付き）を "/" 区切りにする。根の外（"../"）は null', () => {
    assert.equal(toProjectPath('src\\core\\rng.js', '/repo'), 'src/core/rng.js');
    assert.equal(toProjectPath('./src/core/rng.js', '/repo'), 'src/core/rng.js');
    assert.equal(toProjectPath('..\\other\\src\\a.js', '/repo'), null);
  });

  test('toProjectPath: Windows の絶対パスは根を外す。大文字小文字は Windows の扱いだけ同一視する', () => {
    assert.equal(
      toProjectPath('C:\\dev\\g_boxing\\src\\core\\rng.js', 'C:\\dev\\g_boxing', { caseInsensitive: false }),
      'src/core/rng.js',
    );
    assert.equal(
      toProjectPath('c:\\DEV\\g_boxing\\src\\a.js', 'C:\\dev\\g_boxing', { caseInsensitive: true }),
      'src/a.js',
    );
    assert.equal(toProjectPath('c:\\DEV\\g_boxing\\src\\a.js', 'C:\\dev\\g_boxing', { caseInsensitive: false }), null);
  });

  test('toProjectPath: 名前の頭だけが同じ別のフォルダ（g_boxing2）や根の外の絶対パスは null', () => {
    assert.equal(toProjectPath('C:\\dev\\g_boxing2\\src\\a.js', 'C:\\dev\\g_boxing', { caseInsensitive: true }), null);
    assert.equal(toProjectPath('/home/u/other/src/a.js', '/home/u/g_boxing', { caseInsensitive: false }), null);
    assert.equal(
      toProjectPath('/home/u/g_boxing/src/a.js', '/home/u/g_boxing/', { caseInsensitive: false }),
      'src/a.js',
    );
  });

  test('toProjectPath: file:// の URL も読む', () => {
    const root = path.resolve(os.tmpdir(), 'ringline-coverage-root');
    const url = pathToFileURL(path.join(root, 'src', 'core', 'rng.js')).href;
    assert.equal(toProjectPath(url, root), 'src/core/rng.js');
  });
});

describe('coverage: 判定（guidelines §7.1 の表）', () => {
  test('表の下限は guidelines §7.1 のとおり（行/分岐/関数）', () => {
    assert.deepEqual(
      FILE_RULES.map((r) => [r.id, r.lines, r.branches, r.functions]),
      [
        ['core-base', 100, 95, 100],
        ['core-save', 95, 90, 100],
        ['core-fight', 90, 85, 95],
        ['core-career', 90, 80, 90],
        ['pure', 80, 70, 85],
      ],
    );
    assert.deepEqual(
      AGGREGATE_RULES.map((r) => [r.id, r.lines, r.branches, r.functions]),
      [['core-all', 90, 80, null]],
    );
    // core-base の表示は guidelines §7.1 v1.7 の表の行と同じ 6 ファイル（errors.js を含む。T1b のレビュー SPEC-10）
    assert.equal(FILE_RULES[0].label, 'core/rng.js・hash.js・seeds.js・math.js・text.js・errors.js');
  });

  test('どの行に当たるか: 最初に当てはまった行を使う（fight の *.calc.js は core-fight、portrait/render.js と ui は表の外）', () => {
    const files = [
      'src/core/rng.js',
      'src/core/text.js',
      'src/core/errors.js',
      'src/core/save/schema.js',
      'src/core/fight/engine.js',
      'src/core/fight/odds.calc.js',
      'src/core/stats.js',
      'src/core/career/age.js',
      'src/match/view.js',
      'src/portrait/parts.js',
      'src/portrait/render.js',
      'src/ui/match/layout.calc.js',
      'src/ui/title.js',
      'src/data/strings_ja.js',
    ];
    const r = evaluate(files, {});
    assert.deepEqual(
      r.rows.map((row) => [row.file, row.rule]),
      [
        ['src/core/rng.js', 'core-base'],
        ['src/core/text.js', 'core-base'],
        ['src/core/errors.js', 'core-base'],
        ['src/core/save/schema.js', 'core-save'],
        ['src/core/fight/engine.js', 'core-fight'],
        ['src/core/fight/odds.calc.js', 'core-fight'],
        ['src/core/stats.js', 'core-career'],
        ['src/core/career/age.js', 'core-career'],
        ['src/match/view.js', 'pure'],
        ['src/portrait/parts.js', 'pure'],
        ['src/ui/match/layout.calc.js', 'pure'],
      ],
    );
    assert.deepEqual(
      r.others.map((o) => o.file),
      ['src/portrait/render.js', 'src/ui/title.js', 'src/data/strings_ja.js'],
    );
  });

  test('表の対象のファイルをテストが import しない（lcov に無い）と、0% として不合格', () => {
    const r = evaluate(['src/core/rng.js'], {});
    assert.equal(r.ok, false);
    assert.equal(r.rows[0].counts, null);
    assert.deepEqual(r.rows[0].reasons, ['テストが import していない（0% として扱う）']);
  });

  test('lcov の SF が "\\" 区切りでも、表の対象のファイルに当たる', () => {
    const r = evaluate(['src/core/rng.js'], { 'src\\core\\rng.js': counts() });
    assert.equal(r.ok, true);
    assert.deepEqual(r.rows[0].counts, counts());
  });

  test('行が 100% でも、関数が下限より下なら不合格（1 行の関数は宣言の行で「行」が通るため）', () => {
    const r = evaluate(['src/core/rng.js'], { 'src/core/rng.js': counts({ fnf: 4, fnh: 3 }) });
    assert.equal(r.ok, false);
    assert.deepEqual(r.rows[0].reasons, ['関数 75.0% < 100%']);
  });

  test('境界: pure の行 80% は 80/100 で合格・79/100 で不合格。分岐 70% は 7/10 で合格・6/10 で不合格', () => {
    assert.equal(evaluate(['src/match/a.js'], { 'src/match/a.js': counts({ lf: 100, lh: 80 }) }).ok, true);
    assert.deepEqual(evaluate(['src/match/a.js'], { 'src/match/a.js': counts({ lf: 100, lh: 79 }) }).rows[0].reasons, [
      '行 79.0% < 80%',
    ]);
    assert.equal(evaluate(['src/match/a.js'], { 'src/match/a.js': counts({ brf: 10, brh: 7 }) }).ok, true);
    assert.deepEqual(evaluate(['src/match/a.js'], { 'src/match/a.js': counts({ brf: 10, brh: 6 }) }).rows[0].reasons, [
      '分岐 60.0% < 70%',
    ]);
  });

  test('境界: core-fight の関数 95% は 19/20 で合格・18/20 で不合格、core-base の分岐 95% は 19/20 で合格', () => {
    assert.equal(evaluate(['src/core/fight/a.js'], { 'src/core/fight/a.js': counts({ fnf: 20, fnh: 19 }) }).ok, true);
    assert.equal(evaluate(['src/core/fight/a.js'], { 'src/core/fight/a.js': counts({ fnf: 20, fnh: 18 }) }).ok, false);
    assert.equal(evaluate(['src/core/hash.js'], { 'src/core/hash.js': counts({ brf: 20, brh: 19 }) }).ok, true);
  });

  test('数が 0（分岐・関数の無いファイル）は 100% とみなし、行が 0 件でも合格', () => {
    const zero = counts({ lf: 0, lh: 0, brf: 0, brh: 0, fnf: 0, fnh: 0 });
    const r = evaluate(['src/core/math.js'], { 'src/core/math.js': zero });
    assert.equal(r.ok, true);
    assert.deepEqual(r.rows[0].reasons, []);
  });

  test('core 全体: 行を足して 16/20 = 80% は 90% に届かず不合格。関数は見ない（0/10 でも理由に出ない）', () => {
    const r = evaluate(['src/core/stats.js', 'src/core/other.js'], {
      'src/core/stats.js': counts({ lf: 10, lh: 10, fnh: 10 }),
      'src/core/other.js': counts({ lf: 10, lh: 6, fnh: 0 }),
    });
    assert.equal(r.aggregates.length, 1);
    assert.deepEqual(r.aggregates[0].counts, { lf: 20, lh: 16, brf: 20, brh: 20, fnf: 20, fnh: 10 });
    assert.deepEqual(r.aggregates[0].reasons, ['行 80.0% < 90%']);
    assert.equal(r.ok, false);
  });

  test('core 全体: 分岐を足して 31/40 = 77.5% は 80% に届かず不合格、32/40 = 80% は合格（表の行に入らない core のファイル。BREAK-09）', () => {
    const failing = evaluate(['src/core/util.js', 'src/core/other.js'], {
      'src/core/util.js': counts({ brf: 20, brh: 16 }),
      'src/core/other.js': counts({ brf: 20, brh: 15 }),
    });
    assert.deepEqual(failing.rows, [], 'どちらも表の 5 行に入らない（まとめだけで見る）');
    assert.deepEqual(failing.aggregates[0].counts, { lf: 20, lh: 20, brf: 40, brh: 31, fnf: 20, fnh: 20 });
    assert.deepEqual(failing.aggregates[0].reasons, ['分岐 77.5% < 80%']);
    assert.equal(failing.ok, false);
    const passing = evaluate(['src/core/util.js', 'src/core/other.js'], {
      'src/core/util.js': counts({ brf: 20, brh: 16 }),
      'src/core/other.js': counts({ brf: 20, brh: 16 }),
    });
    assert.deepEqual(passing.aggregates[0].reasons, []);
    assert.equal(passing.ok, true);
  });

  test('core 全体: import されないファイルが 1 つでもあると、まとめも不合格で名前が出る', () => {
    const r = evaluate(['src/core/stats.js', 'src/core/other.js'], { 'src/core/stats.js': counts() });
    assert.deepEqual(r.aggregates[0].reasons, ['テストが import していないファイルがある: src/core/other.js']);
  });

  test('core 全体: 全部が import されないと、まとめの数は null（表では「0（import なし）」）で、理由はファイルの名前だけ', () => {
    const r = evaluate(['src/core/fight/x.js'], {});
    assert.equal(r.aggregates[0].counts, null);
    assert.deepEqual(r.aggregates[0].reasons, ['テストが import していないファイルがある: src/core/fight/x.js']);
    assert.ok(formatSummary(r).includes('| core/** 全体（1 ファイル） | 0（import なし） | 0（import なし） | 90/80 | 不合格: '));
  });

  test('src/core/ にファイルが無ければ、まとめの行は作らない', () => {
    assert.deepEqual(evaluate(['src/config/version.js'], {}).aggregates, []);
  });

  test('根の外の記録（tools/・node_modules の外など）は無視する', () => {
    const r = evaluateCoverage({
      files: ['src/core/rng.js'],
      records: [{ sf: '/elsewhere/src/core/rng.js', counts: counts() }],
      root: '/repo',
      caseInsensitive: false,
    });
    assert.equal(r.rows[0].counts, null);
  });
});

describe('coverage: summary.md と一覧', () => {
  test('formatSummary: 表の対象が無いときは「対象 0 件」、参考の表が無いときは「なし」と出す', () => {
    const text = formatSummary(evaluate([], {}));
    assert.ok(text.includes('- 判定: **合格**'));
    assert.equal(text.match(/対象 0 件/g)?.length, 2);
    assert.ok(text.includes('\nなし\n'));
  });

  test('formatSummary: 不合格の行に理由、import されないファイルに「0（import なし）」を出す', () => {
    const text = formatSummary(evaluate(['src/core/rng.js', 'src/app/boot.js'], {}));
    assert.ok(text.includes('- 判定: **不合格**'));
    const none = '0（import なし）';
    const reason = '不合格: テストが import していない（0% として扱う）';
    assert.ok(text.includes(`| src/core/rng.js | ${none} | ${none} | ${none} | 100/95/100 | ${reason} |`));
    assert.ok(text.includes('| src/app/boot.js | 0（import なし） |'));
  });

  describe('一時フォルダの src/ を使う', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'ringline-coverage-test-'));
    after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(path.join(root, 'src', 'core'), { recursive: true });
    mkdirSync(path.join(root, 'src', 'styles'), { recursive: true });
    writeFileSync(path.join(root, 'src', 'main.js'), '');
    writeFileSync(path.join(root, 'src', 'core', 'rng.js'), '');
    mkdirSync(path.join(root, 'src', 'ui'), { recursive: true });
    writeFileSync(path.join(root, 'src', 'ui', 'gauge.calc.js'), '');
    writeFileSync(path.join(root, 'src', 'styles', 'base.css'), '');
    writeFileSync(path.join(root, 'src', 'index.html'), '');

    test('listSourceFiles: src/ の下の .js（*.calc.js も）だけを、"/" 区切り・辞書順で返す。src/ が無ければ空（BREAK-09）', () => {
      assert.deepEqual(listSourceFiles(root), ['src/core/rng.js', 'src/main.js', 'src/ui/gauge.calc.js']);
      assert.deepEqual(listSourceFiles(path.join(root, 'src', 'styles')), []);
    });

    test('runCoverage: lcov を読んで summary.md を書き、合否を返す。lcov が無ければ例外', () => {
      const lcovPath = path.join(root, 'lcov.info');
      const outPath = path.join(root, 'out', 'summary.md');
      const record = (/** @type {string} */ sf) => `SF:${sf}\nLF:3\nLH:3\nBRF:0\nBRH:0\nFNF:1\nFNH:1\nend_of_record\n`;
      writeFileSync(lcovPath, record('src\\core\\rng.js') + record('src\\ui\\gauge.calc.js'));
      const r = runCoverage({ root, lcovPath, outPath });
      assert.equal(r.ok, true);
      assert.equal(readFileSync(outPath, 'utf8'), `${r.summary}\n`);
      assert.ok(r.summary.includes('| src/core/rng.js | 100.0 | 100.0 | 100.0 | 100/95/100 | 合格 |'));
      assert.ok(r.summary.includes('| src/ui/gauge.calc.js | 100.0 | 100.0 | 100.0 |'), r.summary);
      assert.throws(() => runCoverage({ root, lcovPath: path.join(root, 'none.info'), outPath }), /lcov が無い/);
    });
  });
});

// @ts-check
// tools/check_graph.mjs の LINT-07（依存方向と循環）と LINT-08（純粋な層の禁止 API）。T1_spec §1.4、guidelines §5.2、
// AC-T1a-04。T1a-3 ① で check.test.js から分けた（TL-03）。依存方向の表は手で書いた全部の組み合わせで、import グラフは
// fixtures の小さなプロジェクト（graph_*）を esbuild で検査する。*.calc.js は、フォルダの層の行と純粋な層の行の両方が
// 許す先だけ（T1a-3 ② の TL-04）。LINT-08 のテストは、実装と同じ単位にするため check.test.js から移した（SPEC-08）。
// 期待の行番号と表示の名前は、入力のファイルを見て手で書いたもの（定数から作らない）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintFile, listLintTargets, runSourceCheck } from '../../tools/check.mjs';
import {
  MATH_ALLOWED,
  findCycles,
  isImportAllowed,
  isPureModule,
  layerOf,
  lintImportGraph,
} from '../../tools/check_graph.mjs';
import { REPO_ROOT } from './helpers.js';

const FIXTURES = fileURLToPath(new URL('./fixtures/check/', import.meta.url));

/** @param {string} name fixtures/check の下の名前 */
const fixture = (name) => readFileSync(path.join(FIXTURES, name), 'utf8');

/**
 * 入力を virtualPath のファイルとして検査し、「規則:行」を行・規則の順に並べて返す。
 * @param {string} virtualPath
 * @param {string} text
 * @returns {string[]}
 */
const hits = (virtualPath, text) =>
  lintFile(virtualPath, text)
    .sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule))
    .map((f) => `${f.rule}:${f.line}`);

/**
 * 規則と行番号の並びから「規則:行」の並びを作る（期待の値を短く書くため）。
 * @param {string} rule
 * @param {number[]} lines
 */
const at = (rule, ...lines) => lines.map((n) => `${rule}:${n}`);

describe('check: LINT-07（依存方向と循環）', () => {
  /** 表の列（import される先の代表）。 */
  const TARGETS = Object.freeze([
    'src/app/boot.js',
    'src/config/a.js',
    'src/data/a.js',
    'src/core/a.js',
    'src/core/types.js',
    'src/core/hash.js',
    'src/core/save/s.js',
    'src/match/a.js',
    'src/portrait/face.js',
    'src/portrait/render.js',
    'src/platform/a.js',
    'src/audio/a.js',
    'src/ui/a.js',
    'src/ui/a.calc.js',
    'src/platform/b.calc.js',
    'test/helpers/h.js',
    'src/main.js',
    'src/match/b.calc.js',
    'tools/c.calc.js',
  ]);
  /**
   * guidelines §5.2 の表を、行（import する側）× 列（TARGETS の順）の全部の組み合わせで手で書いたもの（o = 許す）。
   * render.js の行は guidelines §5.2（v1.6）の core・config・data・portrait。
   * *.calc.js の行は、フォルダの層の行と純粋な層の行（core・config・data と同じフォルダの層の *.calc.js）の両方が許す先
   * （T1a-3 ② の TL-04。src/platform/x.calc.js は core/a.js・platform/a.js に行けず、src/app/x.calc.js は app の行の src/**
   * ではなく core・config・data だけ）。src/match/x.calc.js → src/match/a.js と src/portrait/x.calc.js → src/portrait/face.js
   * が「許さない」なのは、§5.2 の「同じ層は、同じフォルダの層の *.calc.js」の字面どおり（確認済み（code_T1a-3 §3 (a)）。AC-01）。
   */
  const MATRIX = Object.freeze([
    ['src/main.js', 'o..................'],
    ['src/config/x.js', '...................'],
    ['src/data/x.js', '.o.................'],
    ['src/core/x.js', '.oooooo............'],
    ['src/match/x.js', '.ooooooo.........o.'],
    ['src/portrait/x.js', '.oooooo.o..........'],
    ['src/ui/x.calc.js', '.oooooo......o.....'],
    ['src/platform/x.calc.js', '.o..ooo.......o....'],
    ['src/core/x.calc.js', '.oooooo............'],
    ['src/match/x.calc.js', '.oooooo..........o.'],
    ['src/portrait/x.calc.js', '.oooooo............'],
    ['src/audio/x.calc.js', '.oo.o..............'],
    ['src/app/x.calc.js', '.oooooo............'],
    ['src/portrait/render.js', '.oooooo.oo.........'],
    ['src/platform/x.js', '.o..ooo...o...o....'],
    ['src/audio/x.js', '.oo.o.....oo..o....'],
    ['src/ui/x.js', '.oooooooooo.ooo..o.'],
    ['src/app/x.js', 'ooooooooooooooo.oo.'],
    ['test/unit/x.test.js', '.oooooooo....ooo.o.'],
    ['test/helpers/x.js', '.oooooooo....ooo.o.'], // test/unit と同じ行（T1a-4 の F。guidelines §5.2 v1.7）
    ['src/misc.js', '...................'],
    ['tools/x.mjs', '...................'],
  ]);

  test('isImportAllowed: guidelines §5.2 の表の全部の組み合わせ（行ごとに許す先と許さない先。BREAK-03）', () => {
    for (const [from, row] of MATRIX) {
      assert.equal(row.length, TARGETS.length, from);
      TARGETS.forEach((to, k) => assert.equal(isImportAllowed(from, to), row[k] === 'o', `${from} → ${to}`));
    }
    assert.equal(layerOf('src/misc.js'), 'unknown');
    assert.equal(layerOf('src/ui/x.calc.js'), 'uiCalc');
    assert.equal(layerOf('src/platform/x.calc.js'), 'platformCalc');
    assert.equal(layerOf('src/match/x.calc.js'), 'matchCalc');
    assert.equal(layerOf('src/platform/x.js'), 'platform');
    assert.equal(layerOf('src/ui/xcalc.js'), 'ui'); // ".calc.js" で終わる名前だけが calc（BREAK-07）
  });

  test('"\\" 区切りのパスは layerOf・isPureModule が RangeError（黙って unknown・対象外にしない。AC-07）', () => {
    assert.throws(() => layerOf('src\\core\\x.js'), RangeError);
    assert.throws(() => isPureModule('src\\core\\x.js'), RangeError);
    assert.throws(() => isImportAllowed('src\\ui\\x.js', 'src/core/a.js'), RangeError);
  });

  test('findCycles: 1 つの循環は 1 回だけ（最小の名前から）、自分への import も循環', () => {
    const graph = new Map([
      ['b', ['c']],
      ['c', ['a']],
      ['a', ['b']],
      ['d', ['d']],
      ['e', ['a']],
    ]);
    assert.deepEqual(findCycles(graph), [
      ['a', 'b', 'c', 'a'],
      ['d', 'd'],
    ]);
    assert.deepEqual(findCycles(new Map([['a', ['b']]])), []);
    // 循環の外（a）から入り、d から見つけた循環も、最小の名前 c から並べる
    const entered = new Map([
      ['a', ['d']],
      ['d', ['c']],
      ['c', ['d']],
    ]);
    assert.deepEqual(findCycles(entered), [['c', 'd', 'c']]);
  });

  test('違反の無いプロジェクトは誤りなし（test/unit から node: と純粋なモジュール）', async () => {
    const root = path.join(FIXTURES, 'graph_good');
    assert.deepEqual(await lintImportGraph({ root, files: listLintTargets(root) }), []);
  });

  test('依存方向の誤り・src からの node: の import・層の決まらない場所・循環が全部出る', async () => {
    const root = path.join(FIXTURES, 'graph_bad');
    const findings = await lintImportGraph({ root, files: listLintTargets(root) });
    assert.ok(findings.every((f) => f.rule === 'LINT-07' && f.level === 'error'));
    assert.deepEqual(findings.map((f) => f.message).sort(), [
      '依存方向の誤り: src/config/x.js → src/data/d.js',
      '依存方向の誤り: src/core/a.js → src/ui/screen.js',
      '依存方向の誤り: src/core/n.js → node:fs',
      '依存方向の誤り: src/main.js → src/core/a.js',
      '依存方向の誤り: src/platform/p.js → src/core/fight.js',
      '依存方向の誤り: test/unit/t.js → src/app/boot.js',
      '依存方向の誤り（層が決まっていない場所）: src/misc.js → src/core/fight.js',
      '循環 import: src/core/b.js → src/core/c.js → src/core/b.js',
    ]);
  });

  test('解決できない import は LINT-07 の誤り（ファイルと行を付ける）。対象が無ければ何もしない', async () => {
    const root = path.join(FIXTURES, 'graph_unresolved');
    const findings = await lintImportGraph({ root, files: listLintTargets(root) });
    assert.equal(findings.length, 1);
    assert.equal(findings[0].file, 'src/core/a.js');
    assert.equal(findings[0].line, 2);
    assert.match(findings[0].message, /^import を解決できない: .*missing\.js/);
    assert.deepEqual(await lintImportGraph({ root, files: ['tools/a.mjs'] }), []);
  });

  test(
    'LINT-12 は解決した後の import グラフでも見る（拡張子の無い import と export…from・require。1 つの import は 1 件。AC-03・SPEC-01）',
    async () => {
      const { findings } = await runSourceCheck({ root: path.join(FIXTURES, 'graph_runner') });
      assert.deepEqual(
        findings.map((f) => `${f.rule}:${f.file}:${f.line}`).sort(),
        ['LINT-12:src/ui/w.js:2', 'LINT-12:src/ui/x.js:2', 'LINT-12:src/ui/y.js:2', 'LINT-12:src/ui/z.js:2'],
      );
    },
  );

  test(
    '*.calc.js は純粋な層: platform/x.calc.js → platform/kv.js と ui/x.calc.js → platform/ は誤り、' +
      'core と test/unit からの node:fs は通る（AC-T1a-15）',
    async () => {
      const root = path.join(FIXTURES, 'graph_calc');
      const findings = await lintImportGraph({ root, files: listLintTargets(root) });
      assert.deepEqual(findings.map((f) => `${f.rule}:${f.file}:${f.message}`).sort(), [
        'LINT-07:src/platform/x.calc.js:依存方向の誤り: src/platform/x.calc.js → src/platform/kv.js',
        'LINT-07:src/ui/x.calc.js:依存方向の誤り: src/ui/x.calc.js → src/platform/kv.js',
      ]);
    },
  );

  test('src から束ねる .cjs・.json など、lint の対象の外のファイルは LINT-07 の誤り（中身を検査できない。SEC-04・SPEC-07）', async () => {
    const root = path.join(FIXTURES, 'graph_ext');
    const findings = await lintImportGraph({ root, files: listLintTargets(root) });
    assert.deepEqual(findings.map((f) => `${f.rule}:${f.file}:${f.message}`).sort(), [
      'LINT-07:src/app/sink.cjs:検査できない種類のファイルを束ねる（src・test/unit の JS は .js・.mjs にする）: src/app/sink.cjs',
      'LINT-07:src/data/table.json:検査できない種類のファイルを束ねる（src・test/unit の JS は .js・.mjs にする）: src/data/table.json',
    ]);
  });
});

describe('check: LINT-08（純粋な層の禁止 API）', () => {
  /** 表示の名前（ac15_lint08_bad.js の期待を短く書くため。check_graph.mjs の定数から作らず、手で書いた）。 */
  const MATH_VALUE = 'Math を値として使う形（分割代入・別名・引数など）';
  const DATE_ID = '識別子 Date（どの使い方も禁止）';
  const INTL = 'Intl（text.js の Intl.Segmenter のほか）';
  const GLOBAL = 'globalThis・self・global（文字列のキーでグローバルを引ける）';

  test('isPureModule: LINT-08 は config・data・core・match・portrait（render.js 以外）・*.calc.js だけ（T1a-4 の N で config・data）', () => {
    /** @type {[string, boolean][]} */
    const cases = [
      ['src/core/fight/engine.js', true],
      ['src/match/director.js', true],
      ['src/portrait/face.js', true],
      ['src/portrait/render.js', false],
      ['src/ui/layout.calc.js', true],
      ['src/ui/xcalc.js', false],
      ['src/ui/screen.js', false],
      ['src/app/boot.js', false],
      ['tools/core/a.js', false],
      ['src/core/a.css', false],
      // H の tsc の網の ③（T1_spec §1.1 の T1a-4 の H。代表のパス）
      ['src/config/x.js', true],
      ['src/data/x.js', true],
      ['src/core/a/b.js', true],
      ['src/match/x.js', true],
      ['src/portrait/x.js', true],
      ['src/ui/x.calc.js', true],
      ['src/platform/x.calc.js', true],
      ['src/ui/x.js', false],
      ['src/platform/x.js', false],
      ['src/app/x.js', false],
      ['src/main.js', false],
    ];
    for (const [rel, expected] of cases) assert.equal(isPureModule(rel), expected, rel);
  });

  test('LINT-08: 純粋なモジュールの禁止 API の選択肢ごと（コメント・文字列の中は見ない）。render.js と ui の画面には当てない', () => {
    const lines = at('LINT-08', ...Array.from({ length: 41 }, (_, k) => k + 2));
    for (const rel of ['src/core/x.js', 'src/match/x.js', 'src/portrait/face.js', 'src/ui/layout.calc.js']) {
      assert.deepEqual(hits(rel, fixture('lint08_bad.js')), lines, rel);
    }
    assert.deepEqual(hits('src/portrait/render.js', fixture('lint08_bad.js')), []);
    assert.deepEqual(hits('src/core/x.js', fixture('lint08_good.js')), []);
  });

  test('LINT-08: core/text.js だけは Intl.Segmenter と normalize を許す（ほかの Intl は当たる）', () => {
    assert.deepEqual(hits('src/core/text.js', fixture('lint08_text.js')), at('LINT-08', 4));
    assert.deepEqual(hits('src/core/other.js', fixture('lint08_text.js')), at('LINT-08', 2, 3, 4));
  });

  test('LINT-08（AC-T1a-15）: Math は "." か "?." と許された 18 の名前だけ。値として使う形・添字・一覧の外、Date・globalThis・self は誤り', () => {
    assert.deepEqual([...MATH_ALLOWED], [
      ...['sqrt', 'floor', 'ceil', 'round', 'trunc', 'abs', 'min', 'max', 'sign', 'imul'],
      ...['E', 'LN2', 'LN10', 'LOG2E', 'LOG10E', 'PI', 'SQRT1_2', 'SQRT2'],
    ]);
    // 19 行目から後はレビューの指摘の分: 識別子 global（AC-02）、スプレッドの "..."（BREAK-01・SPEC-02）、
    // プロパティの位置の Math・Date・Intl（AC-03・BREAK-01。14 行目の globalThis.Math.random() も 2 件になる）、
    // "1." と改行の後の識別子（28〜31 行。2 行で 1 つの文）
    const found = lintFile('src/core/x.js', fixture('ac15_lint08_bad.js'))
      .map((f) => `${f.rule}:${f.line}:${f.message}`);
    const expected = [
      [2, MATH_VALUE],
      [3, MATH_VALUE],
      [4, MATH_VALUE],
      [5, 'Math.random'],
      [6, DATE_ID],
      [7, DATE_ID],
      [8, INTL],
      [9, 'normalize'],
      [10, 'normalize'],
      [11, 'Math の一覧の外の名前（Math.fround。03 §3.2）'],
      [12, GLOBAL],
      [12, "添字のキー 'Math'"], // T1a-4 の G（添字のキー）。13・19・29 行も同じ
      [13, GLOBAL],
      [13, "添字のキー 'Math'"],
      [14, GLOBAL],
      [14, 'Math.random'],
      [15, '括弧の無い new Date'],
      [16, 'Math[ の添字'],
      [17, 'Math[ の添字'],
      [18, 'Date[ の添字'],
      [19, GLOBAL],
      [19, "添字のキー 'Math'"],
      [20, GLOBAL],
      [21, GLOBAL],
      [22, MATH_VALUE],
      [23, DATE_ID],
      [24, 'window'],
      [25, 'Math.random'],
      [26, 'Date.now'],
      [27, INTL],
      // 数の "1." と改行（コメントの改行も）の後は ASI で文が切れ、次の globalThis は識別子（プロパティではない）
      [29, GLOBAL],
      [29, "添字のキー 'Math'"],
      [31, GLOBAL],
      [31, 'Math.random'],
      // 32 行（T1a-4 の G で ac15_lint08_good.js の 11 行目から移した）: スプレッドの "...normalize" も語の normalize
      [32, 'normalize'],
    ];
    assert.deepEqual(
      found,
      expected.map(([line, label]) => `LINT-08:${line}:純粋なモジュールで禁止の API: ${label}`),
    );
    const dates = lintFile('src/core/x.js', '// @ts-check\nconst a = new Date();\nconst b = Date();\n');
    assert.deepEqual(
      dates.map((f) => f.message),
      ['純粋なモジュールで禁止の API: new Date(', '純粋なモジュールで禁止の API: new の無い Date('],
    );
    assert.deepEqual(hits('src/core/x.js', fixture('ac15_lint08_good.js')), []);
  });

  test('LINT-08（AC-T1a-15）: text.js の例外は Intl.Segmenter と normalize だけ' +
    '（Intl.Collator・Math.random は text.js でも落ちる）', () => {
    assert.deepEqual(hits('src/core/text.js', fixture('ac15_lint08_text.js')), at('LINT-08', 4, 5));
    assert.deepEqual(hits('src/core/x.js', fixture('ac15_lint08_text.js')), at('LINT-08', 2, 3, 4, 5));
    // 例外は src/core/text.js の完全一致だけ（名前の終わりが text.js のほかのファイルには広げない。AC-09）
    for (const rel of ['src/core/context.js', 'src/match/text.js', 'src/core/sub/text.js']) {
      assert.deepEqual(hits(rel, fixture('ac15_lint08_text.js')), at('LINT-08', 2, 3, 4, 5), rel);
    }
  });

  test('LINT-08（AC-T1a-15）: T1b の src/core の 7 ファイルは、直した網でも合格のまま', () => {
    const files = ['errors.js', 'hash.js', 'math.js', 'rng.js', 'seeds.js', 'text.js', 'types.js'];
    for (const name of files) {
      const rel = `src/core/${name}`;
      assert.deepEqual(lintFile(rel, readFileSync(path.join(REPO_ROOT, rel), 'utf8')), [], rel);
    }
  });
});

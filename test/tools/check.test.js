// @ts-check
// tools/check.mjs（ソースの静的検査。T1_spec §1.4 の LINT-01〔ソースの分〕・05〜14、AC-T1a-04）。
// 規則ごとに、違反を含む入力と違反の無い入力（test/tools/fixtures/check/）を「どのパスのファイルとして検査するか」を
// 決めて lintFile に渡し、当たる行を確かめる。期待の行番号は入力のファイルを見て手で書いたもの（式を計算し直さない）。
// 字句は check_lex.test.js、LINT-07（依存方向・循環）は check_graph.test.js に分けた（T1a-3 ①。TL-03）。LINT-08（純粋な
// 層）は実装と同じ check_graph.test.js に移した（T1a-3 の直し。SPEC-08）。
// T1a-3 ② の網（AC-T1a-15）の入力は fixtures/check/ac15_*.js。期待は入力を見て手で書いた（定数から作らない）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CHECK_RULES,
  DEFAULT_EXPORT_ALLOWED,
  DYNAMIC_IMPORT_ALLOWED,
  LINT_EXCLUDES,
  LINT_SCOPE,
  formatCheckFindings,
  isLintTarget,
  lintFile,
  listLintTargets,
  matchesPattern,
  parseCheckArgs,
  PROJECT_ROOT,
  runSourceCheck,
} from '../../tools/check.mjs';
import { EXTERNAL_FORBIDDEN } from '../../tools/check_external.mjs';
import { REPO_ROOT, useTempDirs } from './helpers.js';

const FIXTURES = fileURLToPath(new URL('./fixtures/check/', import.meta.url));
const CHECK_SCRIPT = fileURLToPath(new URL('../../tools/check.mjs', import.meta.url));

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

describe('check: 範囲と対象外', () => {
  test('対象外の一覧は tsconfig.node.json の exclude（node_modules を除く）と同じ（指定は 1 か所。T1_spec §1.4）', () => {
    const tsconfig = JSON.parse(readFileSync(path.join(REPO_ROOT, 'tsconfig.node.json'), 'utf8'));
    assert.deepEqual(
      tsconfig.exclude.filter((/** @type {string} */ p) => p !== 'node_modules'),
      [...LINT_EXCLUDES],
    );
  });

  test('default export の例外は playwright.config.mjs の 1 つだけ（§4 ⑤）', () => {
    assert.deepEqual([...DEFAULT_EXPORT_ALLOWED], ['playwright.config.mjs']);
  });

  test('対象の範囲は src/** と tsconfig.node.json の include（同じ並び）で、"**/" は 0 段以上のフォルダ（AC-09）', () => {
    const tsconfig = JSON.parse(readFileSync(path.join(REPO_ROOT, 'tsconfig.node.json'), 'utf8'));
    assert.deepEqual([...LINT_SCOPE], ['src/**', ...tsconfig.include]);
    /** @type {[string, string, boolean][]} */
    const cases = [
      ['tools/x.mjs', 'tools/**/*.mjs', true],
      ['tools/a/b/x.mjs', 'tools/**/*.mjs', true],
      ['tools/x.mjs.bak', 'tools/**/*.mjs', false],
      ['toolsx/x.mjs', 'tools/**/*.mjs', false],
      ['tools/x.mjs', 'tools/*.mjs', true],
      ['tools/a/x.mjs', 'tools/*.mjs', false],
      ['src/a/b.css', 'src/**', true],
    ];
    for (const [rel, pattern, expected] of cases) {
      assert.equal(matchesPattern(rel, pattern), expected, `${rel} ${pattern}`);
    }
  });

  test('isLintTarget: src/** と、tools・test の下の .mjs・.js と playwright.config.mjs だけで、対象外の場所は除く（AC-09）', () => {
    /** @type {[string, boolean][]} */
    const cases = [
      ['src/core/rng.js', true],
      ['src/ui/style.css', true],
      ['test/unit/a.test.js', true],
      ['test/tools/helpers.js', true],
      ['test/e2e/a.spec.mjs', true],
      ['tools/build.mjs', true],
      ['tools/sim/run.mjs', true],
      ['tools/lib/a.mjs', true],
      ['tools/x.js', true],
      ['playwright.config.mjs', true],
      ['tools/model_check/a.mjs', false],
      ['tools/model_check/x.mjs', false],
      ['tools/pmo/sync.mjs', false],
      ['tools/workflows/a.mjs', false],
      ['tools/handover/a.mjs', false],
      ['tools/a.cjs', false],
      ['test/unit/a.json', false],
      ['test/tools/fixtures/check/lint01_bad.js', false],
      ['other.config.mjs', false],
      ['srcx/a.js', false],
      ['a/tools/x.mjs', false], // 型は根から当てる（途中の tools/ には当てない。BREAK-07）
    ];
    for (const [rel, expected] of cases) assert.equal(isLintTarget(rel), expected, rel);
  });

  test('"\\" 区切りのパスは isLintTarget・lintFile が RangeError（黙って対象外・規則なしにしない。AC-07）', () => {
    for (const rel of ['src\\core\\x.js', 'tools\\lib\\a.mjs', 'tools\\x.js']) {
      assert.throws(() => isLintTarget(rel), RangeError, rel);
    }
    assert.throws(() => lintFile('src\\core\\x.js', '// @ts-check\nMath.random();\n'), RangeError);
  });

  test('listLintTargets: 小さなプロジェクトで、対象外のフォルダ（model_check・fixtures/check）に入らず名前順に並べる', () => {
    assert.deepEqual(listLintTargets(path.join(FIXTURES, 'tree_bad')), [
      'playwright.config.mjs',
      'src/app/boot.js',
      'src/index.html',
      'src/main.js',
      'src/styles/x.css',
      'tools/helper.mjs',
    ]);
  });
});

describe('check: ファイルごとの規則（違反あり・違反なし）', () => {
  test('LINT-01（ソース）: 一覧の 23 の入口と URL の形がそれぞれの行で当たる（前置きの重なり・?.・参照だけの形も）', () => {
    const findings = lintFile('src/app/x.js', fixture('lint01_bad.js'));
    assert.deepEqual(
      hits('src/app/x.js', fixture('lint01_bad.js')),
      [
        ...at('LINT-01', 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 16),
        ...at('LINT-01', 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40),
        ...at('LINT-01', 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52),
      ],
    );
    for (const [, label] of EXTERNAL_FORBIDDEN) {
      assert.ok(
        findings.some((f) => f.message === `外部へ出る API・入口がある: ${label}`),
        label,
      );
    }
    assert.ok(findings.some((f) => f.message === 'プロトコル省略の外部 URL がある: //intranet'));
  });

  test('LINT-01（ソース）: コメントの中・名前空間の URL・ほかのオブジェクトの open・わり算は当たらない', () => {
    assert.deepEqual(hits('src/app/x.js', fixture('lint01_good.js')), []);
  });

  test('LINT-01（ソース。AC-T1a-15・17）: JS の文字列は実行時の文字で数える（エスケープ・\\u{…}・行の継続。' +
    'タグ付きのテンプレートは書いたとおりと戻した形の両方）。httpEquiv と "http-equiv"', () => {
    const lines = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19];
    assert.deepEqual(hits('src/app/x.js', fixture('ac15_runtime_bad.js')), at('LINT-01', ...lines));
    const messages = lintFile('src/app/x.js', fixture('ac15_runtime_bad.js')).map((f) => f.message);
    const twoBackslashes = 'プロトコル省略の外部 URL がある: \\\\evil.example';
    const httpEquiv = '外部へ出る API・入口がある: httpEquiv・"http-equiv"（DOM で作る meta refresh）';
    assert.equal(messages[2], twoBackslashes); // '\x5c\x5c…' は実行時の 2 文字
    assert.equal(messages[3], 'プロトコル省略の外部 URL がある: /\\evil.example');
    assert.equal(messages[4], '外部 URL がある: https://evil.example');
    assert.equal(messages[6], httpEquiv);
    // 15〜18 行（レビューの指摘の分）: 大文字の 16 進の \x5C・\（BREAK-05）、テンプレートの `http-equiv`（BREAK-06）、
    // await の後のテンプレートはタグ無し（AC-09・BREAK-04）。19 行（T1a-4 ② の A で ac15_runtime_good.js の 7 行目から
    // 移した）: タグ付きのテンプレートの戻した形の "\\evil.example"
    assert.deepEqual(messages.slice(12), [twoBackslashes, httpEquiv, twoBackslashes, twoBackslashes, twoBackslashes]);
  });

  test('LINT-01（ソース。AC-T1a-15）: 実行時に "\\" が 1 文字の形・"\\e"・"\\\\x5c" の文字は当たらない', () => {
    assert.deepEqual(hits('src/app/x.js', fixture('ac15_runtime_good.js')), []);
  });

  test('LINT-01（ソース）: CSS と HTML も見る（コメントの中は見ない。書いたとおりの文字で数える）', () => {
    assert.deepEqual(hits('src/ui/x.css', '.a { background: url("\\\\evil.example/a.png"); }\n'), at('LINT-01', 1));
    assert.deepEqual(hits('src/index.html', '<p>x</p>\n<p>\\\\evil.example</p>\n'), at('LINT-01', 2));
    assert.deepEqual(hits('src/ui/x.css', fixture('lint01_bad.css')), at('LINT-01', 2, 3));
    assert.deepEqual(hits('src/ui/x.css', fixture('lint01_good.css')), []);
    assert.deepEqual(hits('src/index.html', fixture('lint01_bad.html')), at('LINT-01', 2, 2, 3, 4));
    assert.deepEqual(hits('src/index.html', fixture('lint01_good.html')), []);
  });

  test('製品のコードの規則は src/** の外（tools・test）に当てない（T1_spec §1.4）', () => {
    for (const rel of ['tools/x.mjs', 'test/unit/x.js', 'test/e2e/x.spec.js']) {
      assert.deepEqual(hits(rel, fixture('lint01_bad.js')), [], rel);
      assert.deepEqual(hits(rel, fixture('lint09_bad.js')), [], rel);
      assert.deepEqual(hits(rel, fixture('lint08_bad.js')), [], rel);
    }
  });

  test('LINT-05: (hover: hover) の外の :hover（not・並びの形も外）、dblclick・ondblclick、preventDefault だけではない contextmenu', () => {
    assert.deepEqual(hits('src/ui/x.css', fixture('lint05_bad.css')), at('LINT-05', 1, 3, 6, 9));
    assert.deepEqual(hits('src/ui/x.css', fixture('lint05_good.css')), []);
    assert.deepEqual(hits('src/ui/x.js', fixture('lint05_bad.js')), at('LINT-05', 2, 3, 7, 8, 9));
    assert.deepEqual(hits('src/ui/x.js', fixture('lint05_good.js')), []);
  });

  test('LINT-05: HTML の <style> の中の :hover も見る（SPEC-07）', () => {
    assert.deepEqual(hits('src/index.html', fixture('lint05_bad.html')), at('LINT-05', 3));
  });

  test('LINT-06: 下限で使えない API の選択肢ごと（1 行に 1 つ。最後の行は 2 つの行に当たる）と v フラグ', () => {
    const lines = [...Array.from({ length: 30 }, (_, k) => k + 2), 32, 32];
    assert.deepEqual(hits('src/ui/x.js', fixture('lint06_bad.js')), at('LINT-06', ...lines));
    assert.deepEqual(hits('src/ui/x.js', fixture('lint06_good.js')), []);
  });

  test(
    'LINT-07（test/unit の動的 import(）: 文字列のリテラルでない引数は誤り。例外は app.boot.test.js だけで、' +
      'test/unit の外は見ない（SPEC-08）',
    () => {
      assert.deepEqual([...DYNAMIC_IMPORT_ALLOWED], ['test/unit/app.boot.test.js']);
      const text = [
        '// @ts-check',
        'await import(url);',
        "await import('./a.js');",
        'await import(`./b.js`);',
        'await import(`./${n}.js`);',
        "await import('./a' + n);",
        "await import(new URL('../../src/app/boot.js', import.meta.url).href);",
        "await import('./c.json', { with: { type: 'json' } });",
        'await import (url);', // import と ( の間の空白・改行も同じ（BREAK-06）
        'await import',
        '(url);',
        "await import ('./d.js');",
        '',
      ].join('\n');
      assert.deepEqual(hits('test/unit/x.test.js', text), at('LINT-07', 2, 5, 6, 7, 9, 10));
      assert.deepEqual(hits('test/unit/app.boot.test.js', text), []);
      assert.deepEqual(hits('test/tools/x.test.js', text), []);
      // 例外は test/unit/app.boot.test.js の完全一致だけ（名前の終わりや別のフォルダには広げない。AC-09）
      for (const rel of ['test/unit/x.boot.test.js', 'test/unit/sub/app.boot.test.js']) {
        assert.deepEqual(hits(rel, text), at('LINT-07', 2, 5, 6, 7, 9, 10), rel);
      }
    },
  );

  test('LINT-09: HTML として入れる API（setHTMLUnsafe など）・インラインのイベント属性・javascript:・_blank・postMessage・message の購読', () => {
    const lines = at('LINT-09', ...Array.from({ length: 20 }, (_, k) => k + 2));
    assert.deepEqual(hits('src/ui/x.js', fixture('lint09_bad.js')), lines);
    assert.deepEqual(hits('src/ui/x.js', fixture('lint09_good.js')), []);
    assert.deepEqual(hits('src/index.html', fixture('lint09_bad.html')), at('LINT-09', 2, 3, 3));
    assert.deepEqual(hits('src/index.html', fixture('lint09_good.html')), []);
  });

  test('LINT-10: eval（(0, eval) と window.eval も）・new Function（globalThis. も）・文字列の setTimeout と setInterval', () => {
    assert.deepEqual(hits('src/ui/x.js', fixture('lint10_bad.js')), at('LINT-10', 2, 3, 4, 5, 6, 7, 8));
    assert.deepEqual(hits('src/ui/x.js', fixture('lint10_good.js')), []);
  });

  test('LINT-11: default export（5 つの形）と console（4 つの形）。tools では console を許し、default export は当たる', () => {
    assert.deepEqual(hits('src/ui/x.js', fixture('lint11_bad.js')), at('LINT-11', 2, 4, 5, 6, 7, 8, 9, 10, 11, 12));
    assert.deepEqual(hits('tools/x.mjs', fixture('lint11_bad.js')), at('LINT-11', 2, 4, 10, 11, 12));
    assert.deepEqual(hits('test/unit/x.js', fixture('lint11_bad.js')), at('LINT-11', 2, 4, 10, 11, 12));
    assert.deepEqual(hits('src/ui/x.js', fixture('lint11_good.js')), []);
  });

  test('LINT-11: playwright.config.mjs だけは default export を許す（console は許さない）', () => {
    assert.deepEqual(hits('playwright.config.mjs', fixture('lint11_bad.js')), at('LINT-11', 5, 6, 7, 8, 9));
    assert.deepEqual(hits('tools/playwright.config.mjs', fixture('lint11_bad.js')), at('LINT-11', 2, 4, 10, 11, 12));
  });

  test('LINT-11: 600 行までは何も出さず、601 行で警告（誤りにはしない）', () => {
    const body = (/** @type {number} */ n) => `// @ts-check\n${'const a = 1;\n'.repeat(n - 1)}`;
    assert.deepEqual(lintFile('tools/x.mjs', body(600)), []);
    assert.deepEqual(lintFile('tools/x.mjs', `${body(600)}// 最後の行の後に改行が無い`), [
      { rule: 'LINT-11', level: 'warn', file: 'tools/x.mjs', line: 0, message: '601 行（600 行を超えた。分割を検討する）' },
    ]);
    assert.equal(lintFile('tools/x.mjs', body(601))[0].message, '601 行（600 行を超えた。分割を検討する）');
  });

  test('LINT-12: ui・audio から runner.js の import（副作用の import も）、app・ui の choices: off と choices = off', () => {
    assert.deepEqual(hits('src/ui/x.js', fixture('lint12_bad.js')), at('LINT-12', 2, 3, 4, 5));
    assert.deepEqual(hits('src/audio/x.js', fixture('lint12_bad.js')), at('LINT-12', 2, 4));
    assert.deepEqual(hits('src/app/x.js', fixture('lint12_bad.js')), at('LINT-12', 3, 5));
    assert.deepEqual(hits('src/ui/x.js', fixture('lint12_good.js')), []);
  });

  test('LINT-13: 名前の入力欄の 3 つの属性。属性・type をその場に書かない形と、空白の入った h ( も誤り', () => {
    assert.deepEqual(hits('src/ui/x.js', fixture('lint13_bad.js')), at('LINT-13', 2, 3, 4, 5, 6));
    const messages = lintFile('src/ui/x.js', fixture('lint13_bad.js')).map((f) => f.message);
    assert.equal(messages[0], '名前の入力欄に autocomplete="off"・autocapitalize="off" が無い（DATA-12）');
    assert.equal(messages[2], '名前の入力欄に spellcheck="false"・autocapitalize="off" が無い（DATA-12）');
    assert.deepEqual(hits('src/ui/x.js', fixture('lint13_good.js')), []);
  });

  test('LINT-14: 先頭の // @ts-check と、@ts-ignore の指示（行・///・ブロック・JSDoc の形）。tools・test にも当てる', () => {
    assert.deepEqual(hits('src/ui/x.js', fixture('lint14_bad.js')), at('LINT-14', 1, 2, 4, 7, 10));
    assert.deepEqual(hits('test/tools/x.test.js', fixture('lint14_bad.js')), at('LINT-14', 1, 2, 4, 7, 10));
    assert.deepEqual(hits('src/ui/x.js', fixture('lint14_good.js')), []);
  });

  test('LINT-14: BOM・CRLF・#! の次の行の @ts-check は通し、// の後に空白が無い形は誤り。CSS には当てない', () => {
    assert.deepEqual(hits('tools/x.mjs', '\uFEFF// @ts-check\r\nconst a = 1;\r\n'), []);
    assert.deepEqual(hits('tools/x.mjs', '#!/usr/bin/env node\n// @ts-check\n'), []);
    assert.deepEqual(hits('tools/x.mjs', '//@ts-check\n'), at('LINT-14', 1));
    assert.deepEqual(hits('tools/x.mjs', ''), at('LINT-14', 1));
    assert.deepEqual(hits('src/ui/x.css', '.a { color: red; }\n'), []);
  });

  test('検査の道具とそのテストは、自分の規則に当たらない（行数の警告も出ない。AC-T1a-14 ①・AC-T1a-16 ①）', () => {
    const tools = ['check', 'check_lex', 'check_graph', 'check_dist', 'check_external', 'check_html', 'entry']
      .map((f) => `tools/${f}.mjs`);
    const tests = ['check', 'check_lex', 'check_graph', 'build.check', 'check_nets', 'check_dist_nets', 'check_tsc', 'check_eol']
      .map((f) => `test/tools/${f}.test.js`);
    for (const rel of [...tools, ...tests]) {
      assert.deepEqual(lintFile(rel, readFileSync(path.join(REPO_ROOT, rel), 'utf8')), [], rel);
    }
  });
});

describe('check: 全体・表示・コマンド', () => {
  /** 規則の一覧（表の行の順。手で書いたもの。BREAK-11）。 */
  const RULES = Object.freeze(['LINT-01', 'LINT-05', 'LINT-06', 'LINT-07', 'LINT-08', 'LINT-09', 'LINT-10']
    .concat(['LINT-11', 'LINT-12', 'LINT-13', 'LINT-14']));
  const tempDir = useTempDirs('ringline-check-test-');

  test('規則の一覧は T1_spec §1.4 のソースの規則の 11 個（BREAK-11）', () => {
    assert.deepEqual([...CHECK_RULES], RULES);
  });

  test('package.json の lint は ①静的検査・②tsc の 3 設定・③dist の検査をこの順で動かす（guidelines §10。AC-04）', () => {
    const pkg = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    assert.equal(
      pkg.scripts.lint,
      'node tools/check.mjs && tsc -p tsconfig.core.json && tsc -p tsconfig.web.json && tsc -p tsconfig.node.json' +
        ' && node tools/build.mjs --check-dist',
    );
  });

  test('runSourceCheck: 2 回動かしても同じ結果（決定的）。tree_bad は src の JS・HTML・CSS の 1 つずつが誤り（BREAK-04）', async () => {
    const root = path.join(FIXTURES, 'tree_bad');
    assert.deepEqual(listLintTargets(root), [
      'playwright.config.mjs',
      'src/app/boot.js',
      'src/index.html',
      'src/main.js',
      'src/styles/x.css',
      'tools/helper.mjs',
    ]);
    const first = await runSourceCheck({ root });
    const second = await runSourceCheck({ root });
    assert.deepEqual(first, second);
    assert.deepEqual(
      first.findings.map((f) => `${f.rule}:${f.file}:${f.line}`),
      ['LINT-01:src/app/boot.js:3', 'LINT-09:src/index.html:2', 'LINT-05:src/styles/x.css:1'],
    );
  });

  test('formatCheckFindings: 規則ごとに 合格・警告・不合格 と、件ごとの場所（行 0 はファイルだけ）', () => {
    const text = formatCheckFindings(
      [
        { rule: 'LINT-11', level: 'warn', file: 'a.js', line: 0, message: 'm' },
        { rule: 'LINT-05', level: 'error', file: 'b.js', line: 3, message: 'n' },
      ],
      7,
    );
    const lines = text.split('\n');
    assert.equal(lines[0], 'ソースの静的検査（LINT-01〔ソースの分〕・05〜14。対象 7 ファイル）');
    assert.equal(lines.length, 14);
    assert.ok(lines.includes('  LINT-05  不合格'));
    assert.ok(lines.includes('    - 誤り: b.js:3: n'));
    assert.ok(lines.includes('  LINT-11  警告'));
    assert.ok(lines.includes('    - 警告: a.js: m'));
    assert.ok(lines.includes('  LINT-07  合格'));
  });

  test('parseCheckArgs: 既定は根、--root で変え、値の無い --root と知らない引数は RangeError', () => {
    assert.equal(parseCheckArgs([]).root, PROJECT_ROOT);
    assert.equal(parseCheckArgs(['--root', 'x']).root, path.resolve('x'));
    assert.throws(() => parseCheckArgs(['--root']), RangeError);
    assert.throws(() => parseCheckArgs(['--bogus']), RangeError);
  });

  /** @param {string[]} args */
  const runCli = (args) => spawnSync(process.execPath, [CHECK_SCRIPT, ...args], { encoding: 'utf8', timeout: 60_000 });

  test('コマンド: 誤りがあれば終了コード 1、範囲の外・対象外・例外のファイルは表に出ない', () => {
    const r = runCli(['--root', path.join(FIXTURES, 'tree_bad')]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /対象 6 ファイル/);
    assert.match(r.stdout, /LINT-01 {2}不合格/);
    assert.match(r.stdout, /- 誤り: src\/app\/boot\.js:3: 外部へ出る API・入口がある: fetch\(/);
    assert.match(r.stdout, /- 誤り: src\/styles\/x\.css:1: @media \(hover: hover\) の外の :hover/);
    assert.match(r.stdout, /- 誤り: src\/index\.html:2: インラインのイベント属性/);
    assert.match(r.stdout, /LINT-11 {2}合格/);
    assert.doesNotMatch(r.stdout, /helper\.mjs|ignored\.js|playwright/);
  });

  test('コマンド: 違反の無いプロジェクトは終了コード 0 で全部「合格」、知らない引数は 2', () => {
    const r = runCli(['--root', path.join(FIXTURES, 'graph_good')]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const rule of RULES) assert.match(r.stdout, new RegExp(`${rule} {2}合格`));
    const bad = runCli(['--bogus']);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /知らない引数: --bogus/);
  });

  test('コマンド: 警告だけなら終了コード 0 で「警告」と出す（601 行のファイル 1 つ。BREAK-11）', () => {
    const root = tempDir();
    mkdirSync(path.join(root, 'src', 'app'), { recursive: true });
    writeFileSync(path.join(root, 'src', 'app', 'long.js'), `// @ts-check\nexport const a = 1;\n${'// 行\n'.repeat(599)}`);
    const r = runCli(['--root', root]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /LINT-11 {2}警告\n {4}- 警告: src\/app\/long\.js: 601 行/);
  });

  test('コマンド: src に対象が 1 つも無い根・src が読めない根は終了コード 1（根の指定違いで黙って緑にしない。SPEC-06）', () => {
    const noSrc = runCli(['--root', FIXTURES]);
    assert.equal(noSrc.status, 1, noSrc.stdout);
    assert.match(noSrc.stderr, /src の下に検査の対象が 1 つも無い/);
    const fileSrc = tempDir();
    writeFileSync(path.join(fileSrc, 'src'), 'フォルダでない');
    const notDir = runCli(['--root', fileSrc]);
    assert.equal(notDir.status, 1, notDir.stdout);
    assert.match(notDir.stderr, /ENOTDIR/);
  });
});

// @ts-check
// tools/check.mjs（ソースの静的検査。T1_spec §1.4 の LINT-01〔ソースの分〕・05〜14、AC-T1a-04）。
// 規則ごとに、違反を含む入力と違反の無い入力（test/tools/fixtures/check/）を「どのパスのファイルとして検査するか」を
// 決めて lintFile に渡し、当たる行を確かめる。期待の行番号は入力のファイルを見て手で書いたもの（式を計算し直さない）。
// LINT-07（依存方向・循環）は fixtures の小さなプロジェクト（graph_*）を esbuild の import グラフで検査する。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CHECK_RULES,
  DEFAULT_EXPORT_ALLOWED,
  LINT_EXCLUDES,
  findCycles,
  formatCheckFindings,
  isImportAllowed,
  isLintTarget,
  isPureModule,
  layerOf,
  lintFile,
  lintImportGraph,
  listLintTargets,
  parseCheckArgs,
  PROJECT_ROOT,
  runSourceCheck,
  scanCss,
  scanJs,
  stripHtmlComments,
} from '../../tools/check.mjs';
import { EXTERNAL_FORBIDDEN } from '../../tools/check_dist.mjs';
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

  test('isLintTarget: src・test・tools の直下の .mjs・tools/sim・playwright.config.mjs だけで、対象外の場所は除く', () => {
    /** @type {[string, boolean][]} */
    const cases = [
      ['src/core/rng.js', true],
      ['src/ui/style.css', true],
      ['test/unit/a.test.js', true],
      ['test/tools/helpers.js', true],
      ['tools/build.mjs', true],
      ['tools/sim/run.mjs', true],
      ['playwright.config.mjs', true],
      ['tools/model_check/a.mjs', false],
      ['tools/pmo/sync.mjs', false],
      ['tools/workflows/a.mjs', false],
      ['tools/handover/a.mjs', false],
      ['tools/lib/a.mjs', false],
      ['test/tools/fixtures/check/lint01_bad.js', false],
      ['other.config.mjs', false],
      ['srcx/a.js', false],
    ];
    for (const [rel, expected] of cases) assert.equal(isLintTarget(rel), expected, rel);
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

  test('isPureModule: LINT-08 は core・match・portrait（render.js 以外）・*.calc.js だけ', () => {
    /** @type {[string, boolean][]} */
    const cases = [
      ['src/core/fight/engine.js', true],
      ['src/match/director.js', true],
      ['src/portrait/face.js', true],
      ['src/portrait/render.js', false],
      ['src/ui/layout.calc.js', true],
      ['src/ui/screen.js', false],
      ['src/app/boot.js', false],
      ['tools/core/a.js', false],
      ['src/core/a.css', false],
    ];
    for (const [rel, expected] of cases) assert.equal(isPureModule(rel), expected, rel);
  });
});

describe('check: 字句（コメント・文字列・正規表現の見分け）', () => {
  test('正規表現の中の引用符と "//" は文字列・コメントにしない。わり算は正規表現にしない', () => {
    const src = 'const r = /\'"\\/\\//g; // コメント\nx = a / b / c;';
    const v = scanJs(src);
    assert.equal(v.code, 'const r = /\'"\\/\\//g;        \nx = a / b / c;');
    assert.equal(v.bare, 'const r = /      /g;        \nx = a / b / c;');
    assert.deepEqual(v.regexes, [{ start: 10, end: 19, flags: 'g' }]);
    assert.deepEqual(v.comments, [{ start: 21, end: 28, text: '// コメント' }]);
  });

  test('テンプレートの ${} の入れ子（中のオブジェクトの {} と、中のテンプレート）を追う', () => {
    const src = "s = `a${ {k: `b${c}`}.k }d` + '//x';";
    const v = scanJs(src);
    assert.equal(v.bare, "s = ` ${ {k: ` ${c}`}.k } ` + '   ';");
    assert.equal(v.code, src);
    assert.deepEqual(v.comments, []);
  });

  test('return の後の "/" は正規表現（[] の中の "/" で閉じない）、")" の後はわり算', () => {
    const v = scanJs('return /a[/]b/i.test(z) / 2;');
    assert.deepEqual(v.regexes, [{ start: 7, end: 15, flags: 'i' }]);
  });

  test('行の終わりまでに閉じない "/" は正規表現にしない（わり算とみなして読み進める）', () => {
    const src = 'x = /abc\ny = 1;';
    const v = scanJs(src);
    assert.deepEqual(v.regexes, []);
    assert.equal(v.code, src);
  });

  test('文字列の中の "//" はコメントにせず、コメントの中の引用符は文字列にしない', () => {
    const src = "a = '// x'; // 'y\nb = \"/* z */\";";
    const v = scanJs(src);
    assert.deepEqual(
      v.comments.map((c) => c.text),
      ["// 'y"],
    );
    assert.equal(v.code, "a = '// x';      \nb = \"/* z */\";");
    assert.equal(v.bare, "a = '    ';      \nb = \"       \";");
  });

  test('先頭の #! の行は空白にする', () => {
    const v = scanJs('#!/usr/bin/env node\n// @ts-check\n');
    assert.equal(v.code, `${' '.repeat(19)}\n${' '.repeat(12)}\n`);
    assert.deepEqual(
      v.comments.map((c) => c.text),
      ['// @ts-check'],
    );
  });

  test('どの入力でも、2 つの形は元と同じ長さで、改行の位置が変わらない（行番号がずれない）', () => {
    const names = [
      'lint01_bad.js',
      'lint05_bad.js',
      'lint06_bad.js',
      'lint09_bad.js',
      'lint13_good.js',
      'lint14_bad.js',
    ];
    for (const name of names) {
      const text = fixture(name);
      const v = scanJs(text);
      for (const view of [v.code, v.bare]) {
        assert.equal(view.length, text.length, name);
        assert.deepEqual(
          [...view.matchAll(/\n/g)].map((m) => m.index),
          [...text.matchAll(/\n/g)].map((m) => m.index),
          name,
        );
      }
    }
  });

  test('CSS: コメントを空白にし、bare では文字列の中も空白にする。HTML のコメントも空白にする', () => {
    const css = scanCss("a{b:url('x//y')}/* c:hover */");
    assert.equal(css.code, "a{b:url('x//y')}" + ' '.repeat(13));
    assert.equal(css.bare, "a{b:url('    ')}" + ' '.repeat(13));
    assert.equal(stripHtmlComments('<!-- a\nb -->c'), '      \n     c');
    // <!--> は 5 字、<!---> は 6 字、<!-- z --!> は 11 字、閉じないコメントは終わりまでの 9 字（SEC-01）
    assert.equal(
      stripHtmlComments('<!-->x<!--->y<!-- z --!>w<!-- 閉じない'),
      `${' '.repeat(5)}x${' '.repeat(6)}y${' '.repeat(11)}w${' '.repeat(9)}`,
    );
  });

  test('後置の ++・-- と "]" の後の "/" はわり算、ほかのオブジェクトの return などの名前の後もわり算（AC-02・BREAK-08）', () => {
    for (const src of [
      'const v = n++ / k + Math.random() / 2;',
      'const v = n-- / k + Math.random() / 2;',
      'const s = a[0] / 2 + w / 1;',
      'const q = o.return / b / c;',
    ]) {
      const v = scanJs(src);
      assert.deepEqual(v.regexes, [], src);
      assert.equal(v.bare, src, src);
    }
    assert.deepEqual(scanJs('x = ++/a/.lastIndex;').regexes, [{ start: 6, end: 9, flags: '' }]);
  });

  test('if・while の条件の ")" の後の "/" は正規表現、呼び出しの ")" の後はわり算（BREAK-08・SEC-07）', () => {
    const v = scanJs("if (ok) /[/*]/.test(s);\nwhile (x) /'/.test(s) && '//';\nf(a) / 2 / 3;");
    assert.deepEqual(v.regexes, [
      { start: 8, end: 14, flags: '' },
      { start: 34, end: 37, flags: '' },
    ]);
    assert.deepEqual(v.comments, []);
    assert.deepEqual(v.problems, []);
  });

  test('識別子の \\u エスケープは復号して見る（元と同じ長さになるよう後ろを空白で埋める。SEC-07）', () => {
    const v = scanJs('el.\\u0069nnerHTML = s; M.\\u{72}andom();');
    assert.equal(v.code, 'el.innerHTML      = s; M.random     ();');
    assert.equal(v.bare, v.code);
  });

  test('閉じないブロックのコメント・文字列・テンプレートは problems に出す（黙って後ろを空白にしない。BREAK-08）', () => {
    assert.deepEqual(
      scanJs('a = 1; /* x\nfetch(u);').problems.map((p) => p.index),
      [7],
    );
    assert.deepEqual(
      scanJs("a = 'x\nb;").problems.map((p) => p.index),
      [4],
    );
    assert.deepEqual(
      scanJs('a = `x').problems.map((p) => p.index),
      [4],
    );
    assert.deepEqual(scanJs('a = 1; /* x */ b = `${c}`;').problems, []);
  });

  test('字句の読み違いで後ろの違反が消えない（lintFile で確かめる。AC-02・BREAK-08・SEC-07）', () => {
    /** @type {[string, string, string[]][]} 検査するパス・2 行目からの本文・期待 */
    const cases = [
      ['src/core/x.js', 'const r = (i++ / n) * Math.random() / 3;\n', ['LINT-08:2']],
      ['src/core/x.js', 'let a = 1;\na++ / 2; const r = Math.random() / 3;\n', ['LINT-08:3']],
      ['src/core/x.js', 'const p = i++ / n + `/${k}`;\nconst r = Math.random();\nconst t = Date.now();\n', ['LINT-08:3', 'LINT-08:4']],
      ['src/core/x.js', 'const s = a[0] / 2; const w = window / 1;\n', ['LINT-08:2']],
      ['src/ui/x.js', 'const p = i-- / n; eval(s); const q = 1 / 2;\n', ['LINT-10:2']],
      ['src/ui/x.js', 'const p = i++ / n; console.log(p) / 2;\n', ['LINT-11:2']],
      ['src/ui/x.js', "if (s) /'/.test(s) && '//'; el.innerHTML = s;\n", ['LINT-09:2']],
      ['src/ui/x.js', 'el.\\u0069nnerHTML = s;\n', ['LINT-09:2']],
      ['src/app/x.js', 'if (ok) /[/*]/.test(s);\nfetch(u);\n', ['LINT-01:3']],
      ['src/app/x.js', 'const p = i++ / n + "/" + k; const u = "https://evil.example/a";\n', ['LINT-01:2']],
      ['src/app/x.js', 'a = 1; /* 閉じない\nfetch(u);\n', ['LINT-14:2']],
    ];
    for (const [rel, body, expected] of cases) assert.deepEqual(hits(rel, `// @ts-check\n${body}`), expected, body);
  });
});

describe('check: ファイルごとの規則（違反あり・違反なし）', () => {
  test('LINT-01（ソース）: 一覧の 22 の入口と URL の形がそれぞれの行で当たる（前置きの重なり・?.・参照だけの形も）', () => {
    const findings = lintFile('src/app/x.js', fixture('lint01_bad.js'));
    assert.deepEqual(
      hits('src/app/x.js', fixture('lint01_bad.js')),
      [
        ...at('LINT-01', 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 16),
        ...at('LINT-01', 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40),
        ...at('LINT-01', 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51),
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

  test('LINT-01（ソース）: CSS と HTML も見る（コメントの中は見ない）', () => {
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

  test('LINT-09: HTML として入れる API・インラインのイベント属性・javascript:・_blank・postMessage・message の購読（選択肢ごと）', () => {
    const lines = at('LINT-09', ...Array.from({ length: 17 }, (_, k) => k + 2));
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
    assert.deepEqual(hits('tools/x.mjs', '﻿// @ts-check\r\nconst a = 1;\r\n'), []);
    assert.deepEqual(hits('tools/x.mjs', '#!/usr/bin/env node\n// @ts-check\n'), []);
    assert.deepEqual(hits('tools/x.mjs', '//@ts-check\n'), at('LINT-14', 1));
    assert.deepEqual(hits('tools/x.mjs', ''), at('LINT-14', 1));
    assert.deepEqual(hits('src/ui/x.css', '.a { color: red; }\n'), []);
  });

  test('検査の道具とこのテスト自身は、自分の規則に当たらない（出てよいのは行数の警告だけ）', () => {
    for (const rel of ['tools/check_dist.mjs', 'tools/entry.mjs']) {
      assert.deepEqual(lintFile(rel, readFileSync(path.join(REPO_ROOT, rel), 'utf8')), [], rel);
    }
    for (const rel of ['tools/check.mjs', 'test/tools/check.test.js']) {
      const own = lintFile(rel, readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
      assert.deepEqual(
        own.filter((f) => f.rule !== 'LINT-11' || f.level !== 'warn'),
        [],
        rel,
      );
    }
  });
});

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
  ]);
  /**
   * guidelines §5.2 の表を、行（import する側）× 列（TARGETS の順）の全部の組み合わせで手で書いたもの（o = 許す）。
   * render.js は表に行が無いので、純粋な portrait の先に portrait（render.js を含む）を足した仮置き（questions）。
   */
  const MATRIX = Object.freeze([
    ['src/main.js', 'o................'],
    ['src/config/x.js', '.................'],
    ['src/data/x.js', '.o...............'],
    ['src/core/x.js', '.oooooo..........'],
    ['src/match/x.js', '.ooooooo.........'],
    ['src/portrait/x.js', '.oooooo.o........'],
    ['src/ui/x.calc.js', '.oooooo......o...'],
    ['src/portrait/render.js', '.oooooo.oo.......'],
    ['src/platform/x.js', '.o..ooo...o...o..'],
    ['src/audio/x.js', '.oo.o.....oo..o..'],
    ['src/ui/x.js', '.oooooooooo.ooo..'],
    ['src/app/x.js', 'ooooooooooooooo.o'],
    ['test/unit/x.test.js', '.oooooooo....ooo.'],
    ['src/misc.js', '.................'],
    ['tools/x.mjs', '.................'],
  ]);

  test('isImportAllowed: guidelines §5.2 の表の全部の組み合わせ（行ごとに許す先と許さない先。BREAK-03）', () => {
    for (const [from, row] of MATRIX) {
      assert.equal(row.length, TARGETS.length, from);
      TARGETS.forEach((to, k) => assert.equal(isImportAllowed(from, to), row[k] === 'o', `${from} → ${to}`));
    }
    assert.equal(layerOf('src/misc.js'), 'unknown');
    assert.equal(layerOf('src/ui/x.calc.js'), 'uiCalc');
    assert.equal(layerOf('src/platform/x.calc.js'), 'platform');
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

  test('LINT-12 は解決した後の import グラフでも見る（拡張子の無い import と export…from・require。1 つの import は 1 件。AC-03・SPEC-01）', async () => {
    const { findings } = await runSourceCheck({ root: path.join(FIXTURES, 'graph_runner') });
    assert.deepEqual(
      findings.map((f) => `${f.rule}:${f.file}:${f.line}`).sort(),
      ['LINT-12:src/ui/w.js:2', 'LINT-12:src/ui/x.js:2', 'LINT-12:src/ui/y.js:2', 'LINT-12:src/ui/z.js:2'],
    );
  });

  test('src から束ねる .cjs・.json など、lint の対象の外のファイルは LINT-07 の誤り（中身を検査できない。SEC-04・SPEC-07）', async () => {
    const root = path.join(FIXTURES, 'graph_ext');
    const findings = await lintImportGraph({ root, files: listLintTargets(root) });
    assert.deepEqual(findings.map((f) => `${f.rule}:${f.file}:${f.message}`).sort(), [
      'LINT-07:src/app/sink.cjs:検査できない種類のファイルを束ねる（src・test/unit の JS は .js・.mjs にする）: src/app/sink.cjs',
      'LINT-07:src/data/table.json:検査できない種類のファイルを束ねる（src・test/unit の JS は .js・.mjs にする）: src/data/table.json',
    ]);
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

// @ts-check
// T1a-4 の H の tsc の網（T1_spec §1.1 の T1a-4 の H、AC-T1a-17。リードQA の M-6）: tsc（tsconfig.core.json。lib は ES2022、
// types は無し）を純粋な層の決定性の網の一部と数えるので、設定が黙ってずれて網が抜けない（lib に DOM が足される・types の
// [] が消えるなど）ことを確かめる。① 設定の中身 ② tsc が見るファイルと純粋な層が同じ集合 ④ fixture に tsc を当てる
// （③ 代表のパスの isPureModule は check_graph.test.js）。期待は手で書いた。tsconfig は書き換えない。
// T1a-5a ①（SEC-01。AC-T1a-18）: .d.ts の "/// <reference" は lint の対象の外なので、ここで受ける。core の --listFilesOnly が
// src の下と、名前が lib.es・lib.decorators で始まる lib だけ（⑤）。判定の決め方はリードQA の m-33、逆の例は m-32（⑥〜⑧）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPureModule } from '../../tools/check_graph.mjs';
import { REPO_ROOT, useTempDirs } from './helpers.js';

const FIXTURES = fileURLToPath(new URL('./fixtures/check/', import.meta.url));
const TSC = path.join(REPO_ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
const CORE_CONFIG = path.join(REPO_ROOT, 'tsconfig.core.json');

/** @param {string[]} args */
const tsc = (args) => spawnSync(process.execPath, [TSC, ...args], { cwd: REPO_ROOT, encoding: 'utf8', timeout: 120_000 });

/**
 * dir の下の .js（根からの相対。'/' 区切り）。
 * @param {string} dir
 * @returns {string[]}
 */
const jsFilesUnder = (dir) =>
  readdirSync(path.join(REPO_ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    if (d.isDirectory()) return jsFilesUnder(`${dir}/${d.name}`);
    return d.isFile() && d.name.endsWith('.js') ? [`${dir}/${d.name}`] : [];
  });

/** @param {import('node:child_process').SpawnSyncReturns<string>} r @returns {string[]} --listFilesOnly の行（空行を除く） */
const listed = (r) => r.stdout.split(/\r?\n/).filter(Boolean);

/**
 * 比べるための形: 絶対パスにし、"/" 区切りにする（tsc は "/" 区切りで出す）。Windows では大文字・小文字をそろえる。
 * @param {string} p
 * @returns {string}
 */
const comparable = (p) => {
  const s = path.resolve(p).replace(/\\/g, '/');
  return process.platform === 'win32' ? s.toLowerCase() : s;
};

/**
 * T1a-5a ①: --listFilesOnly の一覧のうち、許す一覧の外のもの。許すのは、リポジトリの根の src/ の下（作業用のフォルダの
 * 道に /src/ が入っても取り違えない）と、TypeScript の lib のフォルダの直下で名前が lib.es・lib.decorators で始まる
 * ファイル。lib のフォルダは一覧の中の lib.es5.d.ts のフォルダで決める（TypeScript 7 は require.resolve で引けず、場所は
 * 環境で違う。m-33）。lib.es5.d.ts がちょうど 1 つでなければ落とす（空振りで合格にしない）。
 * @param {string[]} files
 * @param {string} root リポジトリの根
 * @returns {string[]}
 */
const outsideAllowed = (files, root) => {
  const es5 = files.filter((f) => path.basename(f) === 'lib.es5.d.ts');
  assert.equal(es5.length, 1, `一覧に lib.es5.d.ts がちょうど 1 つ無い: ${es5.join(', ')}`);
  const libDir = `${comparable(path.dirname(es5[0]))}/`;
  const srcDir = `${comparable(path.join(root, 'src'))}/`;
  return files.filter((f) => {
    const p = comparable(f);
    if (p.startsWith(srcDir)) return false;
    const name = p.startsWith(libDir) ? p.slice(libDir.length) : '';
    return !(/^lib\.(?:es|decorators)/.test(name) && !name.includes('/'));
  });
};

/** @param {string[]} files @returns {boolean} node_modules/@types/node/ の下のファイルがある（"/" まで見る。@typescript/ と分ける） */
const hasNodeTypes = (files) => files.some((f) => f.replace(/\\/g, '/').includes('/node_modules/@types/node/'));

describe('H の tsc の網（tsconfig.core.json を純粋な層の決定性の網に数える）', () => {
  const tempDir = useTempDirs('ringline-tsc-test-');

  test('① lib はちょうど ["ES2022"]、types はちょうど []（キーがある）、include の .js の行と exclude は手で書いた一覧', () => {
    const config = JSON.parse(readFileSync(CORE_CONFIG, 'utf8'));
    assert.deepEqual(config.compilerOptions.lib, ['ES2022']);
    assert.ok(Object.hasOwn(config.compilerOptions, 'types'), 'types のキーが無い（@types が全部読まれる）');
    assert.deepEqual(config.compilerOptions.types, []);
    // .d.ts の行は比べない（T1c-1 が src/types/globals.d.ts を足すため）
    assert.deepEqual(
      config.include.filter((/** @type {string} */ p) => p.endsWith('.js')),
      [
        'src/config/**/*.js',
        'src/data/**/*.js',
        'src/core/**/*.js',
        'src/match/**/*.js',
        'src/portrait/**/*.js',
        'src/**/*.calc.js',
      ],
    );
    assert.deepEqual(config.exclude, ['src/portrait/render.js']);
  });

  test('② tsc --listFilesOnly の src の .js と、src の .js のうち純粋な層（isPureModule）のものは同じ集合', () => {
    const r = tsc(['-p', CORE_CONFIG, '--listFilesOnly']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const listed = r.stdout
      .split(/\r?\n/)
      .filter(Boolean)
      .map((f) => path.relative(REPO_ROOT, f).replace(/\\/g, '/'))
      .filter((f) => f.startsWith('src/') && f.endsWith('.js'));
    const pure = jsFilesUnder('src').filter(isPureModule);
    assert.ok(pure.length > 0, '純粋な層のファイルが無い（比べる意味が無い）');
    assert.deepEqual([...listed].sort(), [...pure].sort());
  });

  test('④ 本物の設定を継いだ一時の設定で、DOM・Node の名前は行ごとに「名前が見つからない」誤り、Math.floor・Map だけなら 0', () => {
    const dir = tempDir();
    /** @param {string} name fixtures/check の下の名前 */
    const run = (name) => {
      const config = path.join(dir, `tsconfig.${name}.json`);
      const fixture = path.join(FIXTURES, name).replace(/\\/g, '/');
      // オプションは写さない（写すと、本物の設定のずれが見えなくなる）
      writeFileSync(config, JSON.stringify({ extends: CORE_CONFIG.replace(/\\/g, '/'), include: [], files: [fixture] }));
      return tsc(['-p', config, '--pretty', 'false']);
    };
    const bad = run('tsc_names_bad.js');
    assert.notEqual(bad.status, 0, bad.stdout);
    const errors = [...bad.stdout.matchAll(/tsc_names_bad\.js\((\d+),\d+\): error (TS\d+): Cannot find name '(\w+)'/g)]
      .map((m) => `${m[1]}:${m[2]}:${m[3]}`);
    // parent は「Did you mean」の TS2552、process は @types/node を勧める TS2591 になる
    assert.deepEqual(errors, ['2:TS2304:top', '3:TS2552:parent', '4:TS2304:crypto', '5:TS2304:setTimeout', '6:TS2591:process']);
    const good = run('tsc_names_good.js');
    assert.equal(good.status, 0, good.stdout + good.stderr);
  });
});

describe('T1a-5a ①（AC-T1a-18。SEC-01）: core の tsc が読むのは src の下と lib.es・lib.decorators の lib だけ', () => {
  const tempDir = useTempDirs('ringline-tsc-ref-test-');

  /**
   * 本物の設定を継いだ一時の設定（include は空、files は fixture だけ。オプションは写さない）で --listFilesOnly を流す。
   * @param {string} dir 一時フォルダ
   * @param {string} name fixtures/check の下の名前
   * @returns {{files: string[], fixture: string}} fixture は一覧の中の fixture の行（ちょうど 1 つあることを確かめた）
   */
  const listWith = (dir, name) => {
    const config = path.join(dir, `tsconfig.${name}.json`);
    const fixturePath = path.join(FIXTURES, name).replace(/\\/g, '/');
    const extendsPath = CORE_CONFIG.replace(/\\/g, '/');
    writeFileSync(config, JSON.stringify({ extends: extendsPath, include: [], files: [fixturePath] }));
    const r = tsc(['-p', config, '--listFilesOnly']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const files = listed(r);
    const mine = files.filter((f) => comparable(f) === comparable(fixturePath));
    assert.equal(mine.length, 1, `一覧に fixture ${name} がちょうど 1 つ無い（空振り）:\n${r.stdout}`);
    return { files, fixture: mine[0] };
  };

  test('⑤ 本物の tsconfig.core.json の --listFilesOnly は、src の下と lib.es・lib.decorators の lib だけ（外は 0 件）', () => {
    const r = tsc(['-p', CORE_CONFIG, '--listFilesOnly']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const files = listed(r);
    assert.ok(files.some((f) => comparable(f).startsWith(`${comparable(path.join(REPO_ROOT, 'src'))}/`)), 'src の下が無い');
    assert.ok(files.some((f) => path.basename(f) === 'lib.decorators.d.ts'), 'lib.decorators.d.ts が無い');
    assert.deepEqual(outsideAllowed(files, REPO_ROOT), []);
  });

  test('⑥ 判定は手で書いた一覧でも正しい（根の道の /src/、lib のフォルダの外の lib.es、@typescript/ と @types/）', () => {
    const root = path.resolve('/w/src/repo');
    /** @param {string} rel @returns {string} tsc と同じく "/" 区切りの絶対パス */
    const at = (rel) => path.join(root, rel).replace(/\\/g, '/');
    const lib = 'node_modules/@typescript/typescript-win32-x64/lib';
    const files = [
      at(`${lib}/lib.es5.d.ts`),
      at(`${lib}/lib.es2022.array.d.ts`),
      at(`${lib}/lib.decorators.legacy.d.ts`),
      at('src/core/math.js'),
      at('src/types/globals.d.ts'),
      at(`${lib}/lib.dom.d.ts`),
      at(`${lib}/lib.webworker.d.ts`),
      at(`${lib}/lib.scripthost.d.ts`),
      at(`${lib}/sub/lib.es2015.d.ts`),
      at(`${lib}/lib.es2015.x/y.d.ts`),
      at('node_modules/@types/node/index.d.ts'),
      at('test/types/x.d.ts'),
      at('srcx/a.js'),
      at('other/lib/lib.es2015.d.ts'),
    ];
    // 期待（手で書いた）: 先の 5 つは許す一覧の中、外は次の 9 つ（根の道に /src/ があっても test/ と srcx/ は外。lib の
    // フォルダの下のフォルダの中は、フォルダの名前が lib.es で始まっても外）
    assert.deepEqual(outsideAllowed(files, root), [
      at('node_modules/@typescript/typescript-win32-x64/lib/lib.dom.d.ts'),
      at('node_modules/@typescript/typescript-win32-x64/lib/lib.webworker.d.ts'),
      at('node_modules/@typescript/typescript-win32-x64/lib/lib.scripthost.d.ts'),
      at('node_modules/@typescript/typescript-win32-x64/lib/sub/lib.es2015.d.ts'),
      at('node_modules/@typescript/typescript-win32-x64/lib/lib.es2015.x/y.d.ts'),
      at('node_modules/@types/node/index.d.ts'),
      at('test/types/x.d.ts'),
      at('srcx/a.js'),
      at('other/lib/lib.es2015.d.ts'),
    ]);
    // lib.es5.d.ts が無い一覧は判定できないので落とす（空振りで合格にしない）
    assert.throws(() => outsideAllowed([at('src/core/math.js')], root), assert.AssertionError);
  });

  test('⑦ 逆の例: reference の lib の .js の一覧に lib.dom.d.ts、reference の types の .d.ts の一覧に @types/node の下がある', () => {
    const dir = tempDir();
    const withLib = listWith(dir, 'tsc_reference_lib.js');
    const libDir = comparable(path.dirname(withLib.files.find((f) => path.basename(f) === 'lib.es5.d.ts') ?? ''));
    assert.ok(withLib.files.some((f) => comparable(f) === `${libDir}/lib.dom.d.ts`), withLib.files.join('\n'));
    const others = withLib.files.filter((f) => f !== withLib.fixture);
    assert.deepEqual(outsideAllowed(others, REPO_ROOT).map((f) => path.basename(f)), ['lib.dom.d.ts']);
    const withTypes = listWith(dir, 'tsc_reference_types.d.ts');
    assert.ok(hasNodeTypes(withTypes.files), withTypes.files.join('\n'));
    const typesOthers = withTypes.files.filter((f) => f !== withTypes.fixture);
    assert.ok(hasNodeTypes(outsideAllowed(typesOthers, REPO_ROOT)), '判定が @types/node の下を外と読まない');
  });

  test('⑧ 対照: reference の無い同じ形の .js・.d.ts は、fixture を除いた一覧が許す一覧に収まる（lib.dom も @types も無い）', () => {
    const dir = tempDir();
    for (const name of ['tsc_plain.js', 'tsc_plain.d.ts']) {
      const { files, fixture } = listWith(dir, name);
      assert.deepEqual(outsideAllowed(files.filter((f) => f !== fixture), REPO_ROOT), [], name);
      assert.equal(hasNodeTypes(files), false, name);
    }
  });
});

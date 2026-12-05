// @ts-check
// T1a-4 の H の tsc の網（T1_spec §1.1 の T1a-4 の H、AC-T1a-17。リードQA の M-6）: tsc（tsconfig.core.json。lib は ES2022、
// types は無し）を純粋な層の決定性の網の一部と数えるので、設定が黙ってずれて網が抜けない（lib に DOM が足される・types の
// [] が消えるなど）ことを確かめる。① 設定の中身 ② tsc が見るファイルと純粋な層が同じ集合 ④ fixture に tsc を当てる
// （③ 代表のパスの isPureModule は check_graph.test.js）。期待は手で書いた。tsconfig は書き換えない。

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

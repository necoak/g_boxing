// @ts-check
// tools/build.mjs をコマンドとして動かす（引数、--check-dist の終了コード、PHASE からサイズ予算を引く配線。AC-T1a-05・
// BREAK-07）。水増しした dist を一時フォルダに置き、node tools/build.mjs --check-dist --no-build --out <フォルダ> で検査する。
// 期待の大きさの境目は guidelines §1.1 の Phase1 の表を手で写したもの（生 警告 800,000・失敗 1,000,000、gzip 失敗 300,000）。

import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { UsageError, build, parseBuildArgs } from '../../tools/build.mjs';
import { makeIcons } from '../../tools/icon.mjs';
import { REPO_ROOT, useTempDirs } from './helpers.js';

const BUILD_SCRIPT = fileURLToPath(new URL('../../tools/build.mjs', import.meta.url));
/** 決まった buildTime（1970-01-02T00:00:00Z）。 */
const ENV = Object.freeze({ SOURCE_DATE_EPOCH: '86400' });

/**
 * --check-dist --no-build を動かす。
 * @param {string} outDir
 */
const checkDistCli = (outDir) =>
  spawnSync(process.execPath, [BUILD_SCRIPT, '--check-dist', '--no-build', '--out', outDir], {
    encoding: 'utf8',
    timeout: 120_000,
  });

describe('build: コマンド', () => {
  const tempDir = useTempDirs('ringline-build-cli-');
  /** @type {string} */
  let goodDir;
  /** @type {Buffer} */
  let goodBytes;

  before(async () => {
    goodDir = tempDir();
    await build({ outDir: goodDir, env: ENV, icons: makeIcons() });
    goodBytes = readFileSync(path.join(goodDir, 'index.html'));
  });

  /**
   * 正しい dist の </body> の前にコメントを入れ、生の大きさをちょうど rawBytes にした dist を作る。
   * @param {number} rawBytes
   * @param {(length: number) => string} filler コメントの中身（ASCII）を length 文字で作る
   * @returns {string} 出力先のフォルダ
   */
  const paddedDist = (rawBytes, filler) => {
    const html = goodBytes.toString('utf8');
    const padLength = rawBytes - goodBytes.length - '<!---->'.length;
    assert.ok(padLength > 0);
    const padded = html.replace('</body>', () => `<!--${filler(padLength)}--></body>`);
    const dir = tempDir();
    writeFileSync(path.join(dir, 'index.html'), padded);
    copyFileSync(path.join(goodDir, 'build-report.json'), path.join(dir, 'build-report.json'));
    assert.equal(readFileSync(path.join(dir, 'index.html')).length, rawBytes);
    return dir;
  };
  /** 圧縮しやすい詰め物。 @param {number} n */
  const plain = (n) => 'x'.repeat(n);
  /** 圧縮しにくい詰め物（SHA-256 の連鎖の 16 進。記号を含まないので、ほかの規則に掛からない）。 @param {number} n */
  const hexNoise = (n) => {
    const parts = [];
    let h = createHash('sha256').update('ringline').digest();
    for (let total = 0; total < n; total += 64) {
      h = createHash('sha256').update(h).digest();
      parts.push(h.toString('hex'));
    }
    return parts.join('').slice(0, n);
  };

  test('parseBuildArgs: --dev・--check-dist・--no-build・--out を読み、誤りは UsageError', () => {
    assert.equal(parseBuildArgs(['--out', 'x']).outDir, path.resolve('x'));
    assert.deepEqual(
      { ...parseBuildArgs(['--check-dist', '--no-build']), outDir: '' },
      { isDev: false, isCheckDist: true, shouldSkipBuild: true, outDir: '' },
    );
    assert.throws(() => parseBuildArgs(['--bogus']), UsageError);
    assert.throws(() => parseBuildArgs(['--dev', '--check-dist']), UsageError);
    assert.throws(() => parseBuildArgs(['--no-build']), UsageError);
    assert.throws(() => parseBuildArgs(['--out']), UsageError);
  });

  test('parseBuildArgs: --dev の既定の出力先は根の out/dev（dist に書かない。AC-T1a-11 の注・SEC-07）、--out で変えられる', () => {
    assert.equal(parseBuildArgs(['--dev']).outDir, path.join(REPO_ROOT, 'out', 'dev'));
    assert.equal(parseBuildArgs([]).outDir, path.join(REPO_ROOT, 'dist'));
    assert.equal(parseBuildArgs(['--check-dist']).outDir, path.join(REPO_ROOT, 'dist'));
    assert.equal(parseBuildArgs(['--out', 'x', '--dev']).outDir, path.resolve('x'));
    assert.equal(parseBuildArgs(['--dev', '--out', 'x']).outDir, path.resolve('x'));
  });

  test('--check-dist --no-build: 正しい dist は終了コード 0 で、5 つの規則がどれも合格', () => {
    const r = checkDistCli(goodDir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    for (const rule of ['LINT-01', 'LINT-02', 'LINT-03', 'LINT-04', 'LINT-15']) {
      assert.match(r.stdout, new RegExp(`${rule} {2}合格`));
    }
  });

  test('--check-dist --no-build は壊した dist で終了コード 1、知らない引数は 2', () => {
    const dir = tempDir();
    writeFileSync(path.join(dir, 'index.html'), goodBytes.toString('utf8').replace('boot:start', 'boot:Start'));
    const r = checkDistCli(dir);
    assert.equal(r.status, 1);
    assert.match(r.stdout, /LINT-02 {2}不合格/);
    const bad = spawnSync(process.execPath, [BUILD_SCRIPT, '--bogus'], { encoding: 'utf8' });
    assert.equal(bad.status, 2);
  });

  test('生の大きさ 800,001 バイト（Phase1 の警告の値を 1 超える）は「警告」で終了コード 0（BREAK-07）', () => {
    const r = checkDistCli(paddedDist(800_001, plain));
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /LINT-15 {2}警告/);
    assert.match(r.stdout, /生の大きさ 800001 バイトが警告の値 800000 を超えた/);
  });

  test('生の大きさ 1,000,001 バイト（Phase1 の失敗の値を 1 超える）は「不合格」で終了コード 1（PHASE の配線。BREAK-07）', () => {
    const r = checkDistCli(paddedDist(1_000_001, plain));
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /LINT-15 {2}不合格/);
    assert.match(r.stdout, /生の大きさ 1000001 バイトが失敗の値 1000000 を超えた/);
  });

  test('gzip が 300,000 バイトを超える（生は警告の値より小さい）は「不合格」で終了コード 1（BREAK-07）', () => {
    const dir = paddedDist(700_000, hexNoise);
    const gzipBytes = gzipSync(readFileSync(path.join(dir, 'index.html')), { level: 9 }).length;
    assert.ok(gzipBytes > 300_000 && gzipBytes < 450_000, `gzip ${gzipBytes}`);
    const r = checkDistCli(dir);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /LINT-15 {2}不合格/);
    assert.match(r.stdout, new RegExp(`gzip の大きさ ${gzipBytes} バイトが失敗の値 300000 を超えた`));
  });
});

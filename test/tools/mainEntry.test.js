// @ts-check
// 道具の入口の判定（DET-01）。tools/ をジャンクション（Windows）かシンボリックリンクで別のパスから開いても、
// build・coverage・gate・serve の本体が動く（何もせずに終了コード 0 にならない）ことを、知らない引数の終了コード 2 で確かめる。
// Node は import.meta.url を実体のパスにするが、process.argv[1] は打ったパスのまま残るので、文字列の比較だけでは一致しない。
// 後片付けはリンクを unlinkSync で外し、空になった専用のフォルダを rmdirSync で消すだけにする（再帰の削除でリンクの先を
// たどると本物の tools/ が消えるので、再帰の削除は使わない）。

import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, rmdirSync, symlinkSync, unlinkSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS_DIR = fileURLToPath(new URL('../../tools/', import.meta.url));

/** 入口ごとの「知らない引数」（どれも終了コード 2 になるはず）。 */
const ENTRIES = Object.freeze([
  { script: 'build.mjs', args: ['--bogus'] },
  { script: 'coverage.mjs', args: ['--bogus'] },
  { script: 'gate.mjs', args: ['bogus'] },
  { script: 'serve.mjs', args: ['--port', 'abc'] },
]);

describe('道具の入口: リンクを経由したパスから開いても本体が動く（DET-01）', () => {
  const base = mkdtempSync(path.join(os.tmpdir(), 'ringline-entry-test-'));
  const link = path.join(base, 'tools-link');
  symlinkSync(TOOLS_DIR, link, process.platform === 'win32' ? 'junction' : 'dir');
  after(() => {
    // リンクだけを外す（先の tools/ には触れない）。外せたときだけ、空のフォルダを消す
    unlinkSync(link);
    if (!existsSync(link)) rmdirSync(base);
  });

  test('リンクは本当にリンク（ジャンクションかシンボリックリンク）で、先に build.mjs が見える', () => {
    assert.equal(lstatSync(link).isSymbolicLink(), true);
    assert.ok(existsSync(path.join(link, 'build.mjs')));
  });

  for (const { script, args } of ENTRIES) {
    test(`${script} ${args.join(' ')}: リンクの経由でも、実体のパスと同じく終了コード 2 と使い方の誤りを出す`, () => {
      const viaLink = spawnSync(process.execPath, [path.join(link, script), ...args], {
        encoding: 'utf8',
        timeout: 60_000,
      });
      const direct = spawnSync(process.execPath, [path.join(TOOLS_DIR, script), ...args], {
        encoding: 'utf8',
        timeout: 60_000,
      });
      assert.equal(direct.status, 2, `実体のパス: ${direct.stderr}`);
      assert.equal(viaLink.status, 2, `リンクの経由: stdout=${viaLink.stdout} stderr=${viaLink.stderr}`);
      assert.notEqual(viaLink.stderr.trim(), '');
    });
  }
});

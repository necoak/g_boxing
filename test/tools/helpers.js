// @ts-check
// 道具のテストの共通の補助（テストではない。名前を *.test.js にしない）。
// - 一時フォルダは describe の中で useTempDirs() を呼んで作り、その describe の終わりに消す（モジュールの最上位に
//   可変の状態を置かない。guidelines §7.4）。中にリンク（ジャンクション）を作るテストはここを使わない（mainEntry.test.js）。
// - フォルダの再帰のコピーは fs.cp／cpSync を使わず、readdirSync・mkdirSync・copyFileSync で書く
//   （Node 22.23.4 の cpSync は Windows の日本語を含むパスでプロセスごと落ち、文字化けした別のフォルダに書く。DET-02）。

import { after } from 'node:test';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** リポジトリの根。 */
export const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

/**
 * 一時フォルダを作る関数を返す（呼んだ describe の終わりに消す）。
 * @param {string} [prefix] mkdtemp の接頭辞（日本語・空白を含めてよい）
 * @returns {() => string}
 */
export function useTempDirs(prefix = 'ringline-tools-test-') {
  /** @type {string[]} */
  const dirs = [];
  after(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });
  return () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
    dirs.push(dir);
    return dir;
  };
}

/**
 * フォルダを再帰でコピーする（通常のファイルとフォルダだけ。リンクはたどらずに飛ばす）。
 * @param {string} from
 * @param {string} to
 * @returns {number} コピーしたファイルの数
 */
export function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  let count = 0;
  for (const d of readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, d.name);
    const dest = path.join(to, d.name);
    if (d.isDirectory()) count += copyTree(src, dest);
    else if (d.isFile()) {
      copyFileSync(src, dest);
      count++;
    }
  }
  return count;
}

/**
 * ビルドできる小さなプロジェクト（src/ と package.json の写し）を root に作る。
 * @param {string} root 作る先（無ければ作る）
 * @returns {string} root
 */
export function copyProject(root) {
  copyTree(path.join(REPO_ROOT, 'src'), path.join(root, 'src'));
  copyFileSync(path.join(REPO_ROOT, 'package.json'), path.join(root, 'package.json'));
  return root;
}

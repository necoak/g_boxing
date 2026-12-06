// @ts-check
// 道具の入口の判定（DET-01）。build・check・coverage・gate・serve の 5 本が同じ判定を使う（T1a-1 のレビュー SPEC-08。
// 前は 4 本に同じ関数の写しがあった）。Node は import.meta.url を実体のパスにするが、process.argv[1] は
// ジャンクション・シンボリックリンクを経由した打ったパスのまま残るので、両方を実体のパスに直して比べる。

import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * パスをそろえる（リンク・subst・8.3 の短い名前を実体のパスに直し、Windows では小文字にする）。入口の判定と、
 * 配信するフォルダの判定に使う。無いパスは、いちばん近い既存の祖先を実体に直し、残りを打ったままつなぐ
 * （TEMP がジャンクションの環境でも、無いパスと既存のパスの比べ方がずれない。DET-02）。
 * @param {string} p
 * @returns {string}
 */
export function canonicalPath(p) {
  const resolved = path.resolve(p);
  /** @type {string[]} */
  const rest = [];
  let head = resolved;
  let real = resolved;
  for (;;) {
    try {
      real = path.join(realpathSync.native(head), ...rest);
      break;
    } catch {
      // 意図的に無視: 実体のパスを引けない（無い・権限が無い）ときは 1 つ上で試し、根まで無ければ打ったパスのまま比べる
      const parent = path.dirname(head);
      if (parent === head) break;
      rest.unshift(path.basename(head));
      head = parent;
    }
  }
  return process.platform === 'win32' ? real.toLowerCase() : real;
}

/**
 * 呼んだファイルが node で直接実行されたか。
 * 'unknown' は、名前が自分と同じなのに実体が一致しないとき（本体を動かさずに終了コード 0 で終わらないように誤りにする）。
 * @param {string} selfUrl 呼ぶ側の import.meta.url
 * @param {string | undefined} [entry] 打ったパス（既定は process.argv[1]。テストで差し替える）
 * @returns {'main' | 'imported' | 'unknown'}
 */
export function entryState(selfUrl, entry = process.argv[1]) {
  if (!entry) return 'imported';
  const self = fileURLToPath(selfUrl);
  if (canonicalPath(entry) === canonicalPath(self)) return 'main';
  return path.basename(entry).toLowerCase() === path.basename(self).toLowerCase() ? 'unknown' : 'imported';
}

/**
 * 呼んだファイルが入口なら true。判定できない（'unknown'）ときは誤りを出し、終了コードを 1 にして false を返す。
 * @param {string} selfUrl 呼ぶ側の import.meta.url
 * @returns {boolean}
 */
export function isMainEntry(selfUrl) {
  const state = entryState(selfUrl);
  if (state === 'unknown') {
    console.error(`入口を判定できない（打ったパス ${process.argv[1]} が、このファイルの実体と一致しない）。何もせずに失敗で終える`);
    process.exitCode = 1;
  }
  return state === 'main';
}

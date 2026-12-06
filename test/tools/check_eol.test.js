// @ts-check
// T1a-4 の K（T1_spec §1.1 の T1a-4 の K、AC-T1a-17。リードQA の m-22。AC-T1a-02 の続き）: tools の下の新しいフォルダの道具も
// 改行が LF に固定される（.gitattributes の tools/**/*.mjs・tools/**/*.js の行。LINT_SCOPE とそろえた）。git の check-attr で
// 確かめ、git が使えないとき（.git の無い作業用のコピー。AC-T1a-13）は .gitattributes の行を読んで確かめる形に倒す
// （省略にしない）。期待は手で書いた。
// あわせて、道具とそのテストのソースに見えない非文字（U+FFFE・U+FFFF など）が無いことも確かめる（T1a-4 のレビュー AC-08・
// BREAK-08・SEC-10。エディタやコピーで化けたり消えたりしやすいので、正規表現の範囲などはエスケープで書く）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { matchesPattern } from '../../tools/check.mjs';
import { REPO_ROOT, useTempDirs } from './helpers.js';

/** 代表のパス（tools の直下の .js と、tools の下のフォルダの .mjs・.js）。 */
const PATHS = Object.freeze(['tools/x.js', 'tools/lib/a.mjs', 'tools/lib/a.js']);

/**
 * .gitattributes の行を読んで、rel の eol を決める（読む形）。git の規則のうち、ここで要る分だけ: "/" を含まないパターンは
 * ファイルの名前に、含むパターンは根からのパスに当てる（"**\/" は 0 段以上のフォルダ。matchesPattern）。合う行のうち後の行が
 * 勝つ（binary・-text は eol を外す）。
 * @param {string} text .gitattributes の中身
 * @param {string} rel
 * @returns {string | null}
 */
function eolFromAttributes(text, rel) {
  /** @type {string | null} */
  let eol = null;
  for (const line of text.split(/\r?\n/)) {
    const [pattern, ...attrs] = line.trim().split(/\s+/);
    if (!pattern || pattern.startsWith('#')) continue;
    if (!matchesPattern(pattern.includes('/') ? rel : path.posix.basename(rel), pattern)) continue;
    for (const a of attrs) {
      if (a.startsWith('eol=')) eol = a.slice('eol='.length);
      else if (a === 'binary' || a === '-text') eol = null;
    }
  }
  return eol;
}

/**
 * root の下の rels の eol を決める。git の check-attr が使えればそれで、使えなければ（.git が無い）.gitattributes を読む。
 * root の上のフォルダの .git は探さない（GIT_CEILING_DIRECTORIES。一時フォルダが別のリポジトリの中でも、その設定を読まない）。
 * @param {string} root
 * @param {readonly string[]} rels
 * @returns {{how: 'git' | 'file', eols: (string | null)[]}}
 */
function eolOf(root, rels) {
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(path.resolve(root)) };
  const r = spawnSync('git', ['check-attr', 'eol', '--', ...rels], { cwd: root, encoding: 'utf8', env, timeout: 30_000 });
  if (r.status === 0) {
    const lines = r.stdout.split(/\r?\n/);
    return { how: 'git', eols: rels.map((rel) => lines.find((l) => l.startsWith(`${rel}: eol: `))?.slice(`${rel}: eol: `.length) ?? null) };
  }
  const text = readFileSync(path.join(root, '.gitattributes'), 'utf8');
  return { how: 'file', eols: rels.map((rel) => eolFromAttributes(text, rel)) };
}

describe('K: tools の下の新しいフォルダの道具も LF（.gitattributes）', () => {
  const tempDir = useTempDirs('ringline-eol-test-');
  const attributes = readFileSync(path.join(REPO_ROOT, '.gitattributes'), 'utf8');

  test('リポジトリで、代表の 3 つのパスが eol: lf（git が使えれば check-attr、使えなければ .gitattributes を読む）', () => {
    const { how, eols } = eolOf(REPO_ROOT, PATHS);
    assert.deepEqual(eols, ['lf', 'lf', 'lf'], how);
  });

  test('.git の無いコピー（.gitattributes だけ）でも、読む形で 3 つのパスが lf と判定される', () => {
    const root = tempDir();
    writeFileSync(path.join(root, '.gitattributes'), attributes);
    assert.deepEqual(eolOf(root, PATHS), { how: 'file', eols: ['lf', 'lf', 'lf'] });
    // .gitattributes が CRLF で取り出されていても（Windows の作業ツリー）同じ
    const crlf = tempDir();
    writeFileSync(path.join(crlf, '.gitattributes'), attributes.split(/\r?\n/).join('\r\n'));
    assert.deepEqual(eolOf(crlf, PATHS), { how: 'file', eols: ['lf', 'lf', 'lf'] });
  });

  test('tools/** の 2 行を消した .gitattributes では、3 つのパスが lf にならない（読む形の網が効いている）', () => {
    const removed = ['tools/**/*.mjs text eol=lf', 'tools/**/*.js text eol=lf'];
    for (const line of removed) assert.ok(attributes.split(/\r?\n/).includes(line), `.gitattributes に無い: ${line}`);
    const root = tempDir();
    writeFileSync(path.join(root, '.gitattributes'), attributes.split(/\r?\n/).filter((l) => !removed.includes(l)).join('\n'));
    assert.deepEqual(eolOf(root, PATHS), { how: 'file', eols: [null, null, null] });
    // 読む形の約束（"/" の無いパターンは名前に当たり、後の行が勝つ）
    assert.equal(eolFromAttributes('*.png binary\n', 'tools/lib/a.png'), null);
    assert.equal(eolFromAttributes('tools/**/*.js text eol=lf\ntools/lib/** -text\n', 'tools/lib/a.js'), null);
    assert.equal(eolFromAttributes('*.js text eol=crlf\ntools/**/*.js text eol=lf\n', 'tools/lib/a.js'), 'lf');
  });
});

describe('道具とそのテストのソースの字面（T1a-4 のレビュー AC-08・BREAK-08・SEC-10）', () => {
  /**
   * 非文字（U+FDD0〜U+FDEF と U+FFFE・U+FFFF）の位置。文字の番号で比べる（このファイルにも非文字を書かないため）。
   * @param {string} text
   * @returns {string[]}
   */
  const nonCharacters = (text) => {
    /** @type {string[]} */
    const found = [];
    for (let k = 0; k < text.length; k++) {
      const code = text.charCodeAt(k);
      if ((code >= 0xfdd0 && code <= 0xfdef) || code === 0xfffe || code === 0xffff) found.push(`${k}:U+${code.toString(16)}`);
    }
    return found;
  };

  /** @param {string} rel 根からの相対のフォルダ @returns {string[]} その下の .js・.mjs（根からの相対。再帰） */
  const scripts = (rel) =>
    readdirSync(path.join(REPO_ROOT, rel), { withFileTypes: true }).flatMap((d) =>
      d.isDirectory() ? scripts(`${rel}/${d.name}`) : /\.m?js$/.test(d.name) ? [`${rel}/${d.name}`] : [],
    );

  test('tools/check*.mjs と test/tools の下の .js・.mjs に非文字が無い（正規表現の範囲の端の U+FFFF もエスケープで書く）', () => {
    const files = [
      ...readdirSync(path.join(REPO_ROOT, 'tools')).filter((n) => /^check.*\.mjs$/.test(n)).map((n) => `tools/${n}`),
      ...scripts('test/tools'),
    ];
    assert.ok(files.includes('tools/check_external.mjs') && files.includes('test/tools/check_eol.test.js'), files.join('\n'));
    for (const rel of files) assert.deepEqual(nonCharacters(readFileSync(path.join(REPO_ROOT, rel), 'utf8')), [], rel);
    // 網が効いている（U+FFFF を 1 つ入れた文字列は当たる）
    assert.deepEqual(nonCharacters(`a${String.fromCharCode(0xffff)}b`), ['1:U+ffff']);
  });
});

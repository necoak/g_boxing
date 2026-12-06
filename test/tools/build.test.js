// @ts-check
// tools/build.mjs のビルドの部品と全体（03 §10.2、guidelines §4.2、T1_spec AC-T1a-02・03・05・11）。
// dist の検査の規則は build.check.test.js、コマンドとしての動きは build.cli.test.js。
// 出力はすべて一時フォルダに書く（リポジトリの dist/ には触らない）。期待のハッシュは、実装と別の道具（openssl）で
// 出した literal か、dist のバイト列から node:crypto で直接計算した値にする（同じ関数で期待値を作らない。BREAK-02・12）。

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { rmSync } from 'node:fs';
import path from 'node:path';
import {
  BuildError,
  REPORT_TOP_MODULES,
  assembleHtml,
  build,
  escapeInlineScript,
  formatReport,
  inlineScriptsWithCsp,
  makeCsp,
  normalizeEol,
  resolveBuildTime,
  runGitWith,
  summarizeMetafiles,
} from '../../tools/build.mjs';
import { CSP_TEMPLATES, checkDist, checkDistHtml, expectedCsp, sha256Base64 } from '../../tools/check_dist.mjs';
import { sizeBudgetFor } from '../../tools/budget.mjs';
import { makeIcons } from '../../tools/icon.mjs';
import { REPO_ROOT, copyProject, useTempDirs } from './helpers.js';

/** 決まった buildTime（1970-01-02T00:00:00Z）。 */
const ENV = Object.freeze({ SOURCE_DATE_EPOCH: '86400' });
const BUDGET = sizeBudgetFor(1);
/** アイコン一式（決定的なので 1 回だけ作り、読むだけで使い回す。SPEC-06）。 */
const ICONS = makeIcons();

/** guidelines §4.2 の本番の CSP（ハッシュ 'AAAA' 1 つ）を手で写したもの。 */
const PRODUCTION_CSP_AAAA =
  "default-src 'none'; script-src 'sha256-AAAA'; style-src 'unsafe-inline'; img-src data: blob:; " +
  "font-src 'none'; connect-src 'none'; media-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; " +
  "manifest-src data:; base-uri 'none'; form-action 'none'";

/** @param {Buffer | string} bytes @returns {string} */
const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * dist のバイト列から、インラインの <script> の本文のバイト列を取り出して SHA-256（base64）にする。
 * 文字列に直さずに計算するので、実装の sha256Base64（文字列 → UTF-8）と独立している。
 * @param {Buffer} bytes
 * @returns {string[]}
 */
function scriptHashesFromBytes(bytes) {
  /** @type {string[]} */
  const hashes = [];
  let from = 0;
  for (;;) {
    const open = bytes.indexOf('<script>', from, 'latin1');
    if (open === -1) return hashes;
    const close = bytes.indexOf('</script>', open, 'latin1');
    const body = bytes.subarray(open + '<script>'.length, close);
    hashes.push(createHash('sha256').update(body).digest('base64'));
    from = close + 1;
  }
}

/**
 * dist の CSP の content を取り出す。
 * @param {string} html
 * @returns {string}
 */
const cspOf = (html) => /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html)?.[1] ?? '';

describe('build: 部品', () => {
  test('normalizeEol: CRLF・CR を LF にし、先頭の BOM を除く', () => {
    assert.equal(normalizeEol('\uFEFFa\r\nb\rc\n'), 'a\nb\nc\n');
  });

  test('escapeInlineScript: "</script"（大文字も）は "<\\/script" になり、"<!--" は置き換えない（v0.9.6。止めるのは assembleHtml）', () => {
    assert.equal(
      escapeInlineScript('a="</script>";b="</SCRIPT x";c="<!--";d=/<\\/script/u'),
      'a="<\\/script>";b="<\\/SCRIPT x";c="<!--";d=/<\\/script/u',
    );
  });

  test('escapeInlineScript の後の正規表現 "<\\/script"（u・v フラグ）は、元と同じ文字列に一致する（意味が変わらない）', () => {
    const escaped = escapeInlineScript('/<\\/script>/u;/<\\/script>/v;/</script>/');
    assert.equal(escaped, '/<\\/script>/u;/<\\/script>/v;/<\\/script>/');
    for (const flags of ['', 'u', 'v']) assert.ok(new RegExp('<\\/script>', flags).test('</script>'), flags);
  });

  test('assembleHtml: スクリプトに "<!--" があると BuildError（置き換えずに止める。AC-T1a-03・SEC-05）', () => {
    const template = '<head><!--HEAD--><!--CSS--></head><body><!--JS--></body>';
    assert.throws(
      () => assembleHtml(template, { head: '', css: '', scripts: ['const re=/<!--/u;'] }),
      (e) => e instanceof BuildError && /スクリプト（esbuild の出力）に "<!--" がある/.test(e.message),
    );
  });

  test('inlineScriptsWithCsp: CSP のハッシュは "</script" を置き換えた後の本文の SHA-256（esbuild を通さずに確かめる。AC-04・BREAK-02）', () => {
    const raw = 'a="</script>";';
    const escaped = 'a="<\\/script>";';
    const sha = (/** @type {string} */ s) => createHash('sha256').update(s, 'utf8').digest('base64');
    const prod = inlineScriptsWithCsp(raw, { isDev: false });
    assert.deepEqual(prod.scripts, [escaped]);
    assert.equal(prod.csp, makeCsp([sha(escaped)], { isDev: false }));
    assert.ok(!prod.csp.includes(sha(raw)));
    const dev = inlineScriptsWithCsp(raw, { isDev: true });
    assert.equal(dev.scripts.length, 2);
    assert.equal(dev.scripts[1], escaped);
    assert.equal(dev.csp, makeCsp([sha(dev.scripts[0]), sha(escaped)], { isDev: true }));
  });

  test('sha256Base64: 既知の値（"" と "abc"）', () => {
    assert.equal(sha256Base64(''), '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=');
    assert.equal(sha256Base64('abc'), 'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=');
  });

  test('sha256Base64: 日本語は UTF-8 のバイト列で計算する（"あ" と "リング<\\!--" の値は openssl で出したもの）', () => {
    // printf '\xe3\x81\x82' | openssl dgst -sha256 -binary | base64
    assert.equal(sha256Base64('あ'), '3FpNPYL34VeSlZ3GYVOK4OVBzmZJRRb1yc/ZzTMISU0=');
    // printf 'リング<\\!--' | openssl dgst -sha256 -binary | base64
    assert.equal(sha256Base64('リング<\\!--'), '90teEFhzs5G/Jk7wEcVNwtPn9Kch43AwHFG5iklBsbM=');
  });

  test('makeCsp: 本番の文字列は guidelines §4.2 と完全に一致する', () => {
    assert.equal(makeCsp(['AAAA'], { isDev: false }), PRODUCTION_CSP_AAAA);
  });

  test("makeCsp: 開発はハッシュが 2 つと connect-src 'self'（ほかは本番と同じ）", () => {
    assert.equal(
      makeCsp(['AAAA', 'BBBB'], { isDev: true }),
      "default-src 'none'; script-src 'sha256-AAAA' 'sha256-BBBB'; style-src 'unsafe-inline'; img-src data: blob:; " +
        "font-src 'none'; connect-src 'self'; media-src 'none'; worker-src 'none'; " +
        "frame-src 'none'; object-src 'none'; " +
        "manifest-src data:; base-uri 'none'; form-action 'none'",
    );
  });

  test('expectedCsp（dist の検査の期待値。makeCsp と別に持つ凍結した文字列。SEC-04）は guidelines §4.2 と一致する', () => {
    assert.equal(expectedCsp(['AAAA'], { isDev: false }), PRODUCTION_CSP_AAAA);
    assert.equal(CSP_TEMPLATES.dev, CSP_TEMPLATES.production.replace("connect-src 'none'", "connect-src 'self'"));
    assert.ok(Object.isFrozen(CSP_TEMPLATES));
    // ハッシュに "$&" などの置換の記号が入っても、そのまま入る
    assert.ok(expectedCsp(['$&$1'], { isDev: true }).includes("script-src 'sha256-$&$1';"));
  });

  test('assembleHtml: 差し込み口を埋め、本文の "$&" をそのまま残す', () => {
    const html = assembleHtml('<head>\n<!--HEAD-->\n<!--CSS-->\n</head><body><!--JS--></body>', {
      head: '<meta charset="utf-8">',
      css: 'a{b:c}',
      scripts: ['x="$&$1"'],
    });
    assert.equal(
      html,
      '<head>\n<meta charset="utf-8">\n<style>a{b:c}</style>\n</head><body><script>x="$&$1"</script></body>',
    );
  });

  test('assembleHtml: 差し込み口が無い・2 つある・CSS に "</style" があると BuildError', () => {
    const parts = { head: '', css: '', scripts: ['x'] };
    assert.throws(() => assembleHtml('<!--HEAD--><!--CSS-->', parts), BuildError);
    assert.throws(() => assembleHtml('<!--HEAD--><!--HEAD--><!--CSS--><!--JS-->', parts), BuildError);
    assert.throws(() => assembleHtml('<!--HEAD--><!--CSS--><!--JS-->', { ...parts, css: 'a{}</style>' }), BuildError);
    assert.throws(
      () => assembleHtml('<!--HEAD--><!--CSS--><!--JS-->', { ...parts, scripts: ['"</script>"'] }),
      BuildError,
    );
  });

  test('summarizeMetafiles: 出力のバイト数の大きい順に上位 20 件、同じ大きさは名前順（AC-T1a-05・AC-07）', () => {
    /** @type {Record<string, {bytesInOutput: number}>} */
    const inputs = {};
    // 25 件。大きさは 100,99,…（i=0..24）だが、m10 と m11 は同じ 90 にする（名前順で m10 が先）
    for (let i = 0; i < 25; i++) {
      inputs[`src/m${String(i).padStart(2, '0')}.js`] = { bytesInOutput: i === 11 ? 90 : 100 - i };
    }
    const meta = {
      inputs: {
        'src/main.js': { bytes: 1, imports: [{ path: 'src/b.js', kind: 'import-statement', original: './b.js' }] },
      },
      outputs: { 'dist/main.js': { bytes: 1, inputs, imports: [], exports: [], entryPoint: 'src/main.js' } },
    };
    const { modules, importGraph } = summarizeMetafiles([/** @type {any} 試験用の最小の metafile */ (meta)]);
    assert.equal(REPORT_TOP_MODULES, 20);
    assert.equal(modules.length, 20);
    assert.deepEqual(modules.slice(0, 3), [
      { path: 'src/m00.js', bytes: 100 },
      { path: 'src/m01.js', bytes: 99 },
      { path: 'src/m02.js', bytes: 98 },
    ]);
    assert.deepEqual(modules.slice(9, 12), [
      { path: 'src/m09.js', bytes: 91 },
      { path: 'src/m10.js', bytes: 90 },
      { path: 'src/m11.js', bytes: 90 },
    ]);
    assert.deepEqual(modules[19], { path: 'src/m19.js', bytes: 81 });
    assert.deepEqual(importGraph, { 'src/main.js': ['src/b.js'] });
  });

  test('summarizeMetafiles: 同じ入力が 2 つの出力（JS と CSS）にあれば足す', () => {
    const one = (/** @type {number} */ n) => ({
      inputs: {},
      outputs: { o: { bytes: 1, inputs: { 'src/a.js': { bytesInOutput: n } }, imports: [], exports: [] } },
    });
    const { modules } = summarizeMetafiles([/** @type {any} 試験用 */ (one(3)), /** @type {any} 試験用 */ (one(4))]);
    assert.deepEqual(modules, [{ path: 'src/a.js', bytes: 7 }]);
  });
});

describe('build: buildTime（03 §10.2）', () => {
  /** @type {import('../../tools/build.mjs').RunGit} */
  const gitOk = () => ({ status: 0, stdout: '86400\n', stderr: '' });
  /** @type {import('../../tools/build.mjs').RunGit} */
  const gitFail = () => ({ status: 128, stdout: '', stderr: 'fatal: not a git repository' });

  test('SOURCE_DATE_EPOCH があればそれを使う（0 は 1970-01-01）', () => {
    assert.deepEqual(resolveBuildTime({ root: '.', env: { SOURCE_DATE_EPOCH: '0' }, runGit: gitFail }), {
      iso: '1970-01-01T00:00:00.000Z',
      source: 'SOURCE_DATE_EPOCH',
    });
  });

  test('SOURCE_DATE_EPOCH が無い・空なら、根で git log -1 --format=%ct -- . を実行した時刻（AC-T1c-16 ②）', () => {
    const expected = { iso: '1970-01-02T00:00:00.000Z', source: 'git' };
    /** @type {[string[], string][]} */
    const calls = [];
    /** @type {import('../../tools/build.mjs').RunGit} */
    const spy = (args, cwd) => (calls.push([args, cwd]), gitOk(args, cwd));
    assert.deepEqual(resolveBuildTime({ root: 'R', env: {}, runGit: spy }), expected);
    assert.deepEqual(resolveBuildTime({ root: '.', env: { SOURCE_DATE_EPOCH: '' }, runGit: gitOk }), expected);
    assert.deepEqual(calls, [[['log', '-1', '--format=%ct', '--', '.'], 'R']]);
  });

  test('どちらも無い（git が失敗・出力が空）ときは今の時刻を使わずに 0 で none（AC-T1c-16 ③。T1a の BuildError から変更）', () => {
    const none = { iso: '1970-01-01T00:00:00.000Z', source: 'none' };
    const outs = [gitFail([], '.'), { status: 0, stdout: '\n', stderr: '' }, { status: null, stdout: '', stderr: 'x' }];
    for (const out of outs) assert.deepEqual(resolveBuildTime({ root: '.', env: {}, runGit: () => out }), none);
  });

  test("none のときだけ、ビルドの表示に警告の行が出る（AC-T1c-16 ③）", () => {
    const report = /** @type {any} 表示に使う項目だけ */ ({
      dev: false,
      buildTime: '1970-01-01T00:00:00.000Z',
      buildTimeSource: 'none',
      versions: { node: 'v', esbuild: 'e', zlib: 'z' },
      dist: { rawBytes: 1, gzipBytes: 1, sha256: 's' },
      budget: { phase: 1, verdict: 'ok', findings: [] },
      modules: [],
    });
    assert.match(formatReport(report, 'dist'), /^ {2}警告: buildTime を決められなかった/m);
    assert.doesNotMatch(formatReport({ ...report, buildTimeSource: 'git' }, 'dist'), /警告/);
  });

  test('SOURCE_DATE_EPOCH が整数の秒でない（負・小数・文字）と BuildError', () => {
    for (const bad of ['-1', '1.5', 'abc', '1e9']) {
      assert.throws(
        () => resolveBuildTime({ root: '.', env: { SOURCE_DATE_EPOCH: bad }, runGit: gitOk }),
        BuildError,
        bad,
      );
    }
  });
});

describe('build: ビルドの全体（一時フォルダに出す）', () => {
  const tempDir = useTempDirs('ringline-build-test-');
  /** @type {string} */
  let outDir;
  /** @type {Awaited<ReturnType<typeof build>>} */
  let first;

  before(async () => {
    outDir = tempDir();
    first = await build({ outDir, env: ENV, icons: ICONS });
  });

  test('dist には index.html と build-report.json だけができ、検査はすべて通る', () => {
    assert.deepEqual(readdirSync(outDir).sort(), ['build-report.json', 'index.html']);
    assert.deepEqual(checkDist({ outDir, budget: BUDGET }), []);
  });

  test('build-report.json に Node・esbuild・zlib の版、dist の SHA-256 と大きさ、上位 20 件、import のグラフがある', () => {
    const report = JSON.parse(readFileSync(path.join(outDir, 'build-report.json'), 'utf8'));
    const bytes = readFileSync(path.join(outDir, 'index.html'));
    assert.equal(report.versions.node, process.version);
    assert.equal(report.versions.esbuild, '0.28.2');
    assert.equal(report.versions.zlib, process.versions.zlib);
    assert.equal(report.dist.sha256, sha256Hex(bytes));
    assert.equal(report.dist.rawBytes, bytes.length);
    assert.ok(report.dist.gzipBytes > 0 && report.dist.gzipBytes < bytes.length);
    assert.ok(report.modules.length > 0 && report.modules.length <= 20);
    for (let i = 1; i < report.modules.length; i++) assert.ok(report.modules[i - 1].bytes >= report.modules[i].bytes);
    assert.ok(report.importGraph['src/main.js'].includes('src/app/boot.js'));
    assert.equal(report.buildTime, '1970-01-02T00:00:00.000Z');
    assert.equal(report.buildTimeSource, 'SOURCE_DATE_EPOCH');
  });

  test('CSP の script-src のハッシュは、dist のバイト列の <script> の本文の SHA-256（node:crypto で直接計算）と一致する', () => {
    const bytes = readFileSync(path.join(outDir, 'index.html'));
    const hashes = scriptHashesFromBytes(bytes);
    assert.equal(hashes.length, 1);
    assert.equal(cspOf(first.html), PRODUCTION_CSP_AAAA.replace('AAAA', hashes[0]));
  });

  test('同じソースで 2 回ビルドすると SHA-256 が一致する（決定性。AC-T1a-02）', async () => {
    const second = await build({ env: ENV, icons: ICONS });
    assert.equal(second.report.dist.sha256, first.report.dist.sha256);
    assert.equal(second.html, first.html);
  });

  test('SOURCE_DATE_EPOCH を変えると dist の SHA-256 が変わり、buildTime の文字列が dist に入る（define が効く。AC-T1c-16 (a)）', async () => {
    const other = await build({ env: { SOURCE_DATE_EPOCH: '172800' }, icons: ICONS });
    assert.notEqual(other.report.dist.sha256, first.report.dist.sha256);
    assert.ok(first.html.includes('1970-01-02T00:00:00.000Z'));
    assert.ok(other.html.includes('1970-01-03T00:00:00.000Z'));
    assert.ok(!other.html.includes('1970-01-02T00:00:00.000Z'));
  });

  test('アイコンを渡さなくても（makeIcons を中で呼んでも）同じ dist になる', async () => {
    const own = await build({ env: ENV });
    assert.equal(own.report.dist.sha256, first.report.dist.sha256);
  });

  /**
   * フォルダの中のファイルの改行を CRLF にする（何度かけても同じ。DET-03: 既に CRLF の木でも \r\r\n を作らない）。
   * @param {string} dir
   * @returns {number} 変えたファイルの数
   */
  const toCrlf = (dir) => {
    let converted = 0;
    for (const name of readdirSync(dir)) {
      const p = path.join(dir, name);
      if (statSync(p).isDirectory()) converted += toCrlf(p);
      else {
        writeFileSync(p, readFileSync(p, 'utf8').replace(/\r?\n/g, '\r\n'));
        converted++;
      }
    }
    return converted;
  };

  test('改行が CRLF のコピーから作っても同じ SHA-256（core.autocrlf=true の clone の代わり。AC-T1a-02）', async () => {
    const copy = copyProject(tempDir());
    assert.ok(toCrlf(path.join(copy, 'src')) >= 5);
    const main = readFileSync(path.join(copy, 'src/main.js'), 'utf8');
    assert.match(main, /\r\n/);
    assert.doesNotMatch(main, /\r\r/);
    const crlf = await build({ root: copy, env: ENV, icons: ICONS });
    assert.equal(crlf.report.dist.sha256, first.report.dist.sha256);
  });

  test('CRLF への変換を 2 回かけても \\r\\r\\n にならず、同じ SHA-256（作業ツリーが既に CRLF のとき。DET-03）', async () => {
    const copy = copyProject(tempDir());
    toCrlf(path.join(copy, 'src'));
    toCrlf(path.join(copy, 'src'));
    const html = readFileSync(path.join(copy, 'src/index.html'), 'utf8');
    assert.doesNotMatch(html, /\r\r/);
    assert.match(html, /\r\n/);
    const twice = await build({ root: copy, env: ENV, icons: ICONS });
    assert.equal(twice.report.dist.sha256, first.report.dist.sha256);
  });

  test('日本語と空白を含むパスのコピーから作っても同じ SHA-256（コピーは fs.cpSync を使わない。DET-02）', async () => {
    const parent = makeChildDir(tempDir(), 'ビルド テスト 日本語');
    const copy = copyProject(path.join(parent, 'リング ライン'));
    assert.ok(existsSync(path.join(copy, 'src', 'main.js')));
    const ja = await build({ root: copy, outDir: path.join(copy, 'dist'), env: ENV, icons: ICONS });
    assert.equal(ja.report.dist.sha256, first.report.dist.sha256);
    assert.deepEqual(readdirSync(path.join(copy, 'dist')).sort(), ['build-report.json', 'index.html']);
  });

  test('package.json と APP_VERSION が食い違うと BuildError で止まる', async () => {
    const copy = copyProject(tempDir());
    const pkg = JSON.parse(readFileSync(path.join(copy, 'package.json'), 'utf8'));
    writeFileSync(path.join(copy, 'package.json'), JSON.stringify({ ...pkg, version: '9.9.9' }));
    await assert.rejects(
      build({ root: copy, env: ENV, icons: ICONS }),
      (e) => e instanceof BuildError && /9\.9\.9/.test(e.message),
    );
  });

  /**
   * src/main.js の末尾に 1 行を足したコピーを作る。
   * @param {string} line
   * @returns {string} コピーの根
   */
  const copyWithMainLine = (line) => {
    const copy = copyProject(tempDir());
    const mainPath = path.join(copy, 'src', 'main.js');
    writeFileSync(mainPath, `${readFileSync(mainPath, 'utf8')}${line}\n`);
    return copy;
  };

  test('"<!--" を文字列に含む src は、置き換えずに BuildError で止まり、何も書かない（v0.9.6。AC-T1a-03）', async () => {
    const copy = copyWithMainLine("document.documentElement.dataset.probe = 'リング<!--';");
    await assert.rejects(
      build({ root: copy, outDir: path.join(copy, 'dist'), env: ENV, icons: ICONS }),
      (e) => e instanceof BuildError && /"<!--" がある/.test(e.message) && /\['<', '!--'\]\.join\(''\)/.test(e.message),
    );
    assert.equal(existsSync(path.join(copy, 'dist', 'index.html')), false);
  });

  test('"<!--" を u フラグの正規表現に含む src も BuildError（"<\\!--" に置き換えると構文の誤りになるため）', async () => {
    const copy = copyWithMainLine("document.documentElement.dataset.probe = String(/<!--/u.test('x'));");
    await assert.rejects(build({ root: copy, env: ENV, icons: ICONS }), (e) => e instanceof BuildError);
    // 置き換えたものは u フラグの正規表現として読めない（止める理由。03 §10.2 の 3）
    assert.throws(() => new RegExp('<\\!--', 'u'), SyntaxError);
  });

  test("勧める書き方（['<', '!--'].join('')・/<[!]--/u）と日本語の src は通り、本文の SHA-256 が CSP に入る（BREAK-02）", async () => {
    const copy = copyWithMainLine(
      "document.documentElement.dataset.probe = ['リング<', '!--'].join('') + String(/<[!]--/u.test('x'));",
    );
    const probe = await build({ root: copy, outDir: path.join(copy, 'dist'), env: ENV, icons: ICONS });
    const bytes = readFileSync(path.join(copy, 'dist', 'index.html'));
    assert.ok(bytes.toString('utf8').includes('"リング<","!--"'), '分けた文字列が 1 つに戻っていない');
    const hashes = scriptHashesFromBytes(bytes);
    assert.equal(hashes.length, 1);
    assert.equal(cspOf(probe.html), PRODUCTION_CSP_AAAA.replace('AAAA', hashes[0]));
    assert.deepEqual(checkDistHtml(probe.html, { budget: BUDGET }), []);
  });

  test('--dev のビルド: スクリプトが 2 本で、CSP に両方の本文のハッシュと connect-src \'self\'、ライブリロードが入る（AC-T1a-11）', async () => {
    const dev = await build({ isDev: true, env: ENV, icons: ICONS });
    const hashes = scriptHashesFromBytes(Buffer.from(dev.html, 'utf8'));
    assert.equal(hashes.length, 2);
    assert.equal(
      cspOf(dev.html),
      PRODUCTION_CSP_AAAA.replace("'sha256-AAAA'", `'sha256-${hashes[0]}' 'sha256-${hashes[1]}'`).replace(
        "connect-src 'none'",
        "connect-src 'self'",
      ),
    );
    assert.ok(dev.html.includes('__reload') && dev.html.includes('EventSource'));
    assert.deepEqual(checkDistHtml(dev.html, { budget: BUDGET, isDev: true }), []);
    const asProduction = checkDistHtml(dev.html, { budget: BUDGET });
    assert.equal(asProduction.filter((f) => f.rule === 'LINT-15' && f.level === 'error').length, 3);
  });

  test('本番のビルドに __reload・EventSource・connect-src \'self\' が無い（AC-T1a-11）', () => {
    for (const needle of ['__reload', 'EventSource', "connect-src 'self'"]) {
      assert.ok(!first.html.includes(needle), needle);
    }
  });
});

/**
 * 一時フォルダの中に、名前を指定した子のフォルダを作る（日本語・空白の名前を試すため）。
 * @param {string} parent
 * @param {string} name
 * @returns {string}
 */
function makeChildDir(parent, name) {
  const dir = path.join(parent, name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

// (b)(c) は out/test/ の下に一意の名前で作る（repo は入れ子の使い捨てのリポジトリ、loose は g_boxing の中の .git の無い
// コピー。SEC-07）。git は GIT_ で始まる変数を外し、add の前に .git が repo のものかを確かめる（SEC-02・DET-03）。
// 利用者の git の設定（署名・改行の変換・名前）を読まず、コミットの時刻を 1767323045 秒に固定する。
describe('build: buildTime の git の道と none の道（使い捨ての git のリポジトリ。AC-T1c-16 (b)(c)）', () => {
  let [base, repo] = ['', ''];
  before(() => {
    mkdirSync(path.join(REPO_ROOT, 'out', 'test'), { recursive: true });
    base = mkdtempSync(path.join(REPO_ROOT, 'out', 'test', 'buildtime-'));
    repo = path.join(base, 'repo');
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
    Object.assign(env, { GIT_CONFIG_GLOBAL: path.join(base, 'no-gitconfig'), GIT_CONFIG_NOSYSTEM: '1' });
    Object.assign(env, { GIT_AUTHOR_DATE: '1767323045 +0000', GIT_COMMITTER_DATE: '1767323045 +0000' });
    const opts = ['-c', 'user.name=ringline-test', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false'];
    const git = (/** @type {string[]} */ a) => spawnSync('git', [...opts, ...a], { cwd: repo, env, encoding: 'utf8' });
    copyProject(path.join(repo, 'app'));
    copyProject(path.join(base, 'loose')); // コミットしない
    assert.equal(git(['-c', 'init.defaultBranch=main', 'init', '-q']).status, 0);
    const gitDir = path.resolve(git(['rev-parse', '--absolute-git-dir']).stdout.trim());
    assert.equal(gitDir.toLowerCase(), path.join(repo, '.git').toLowerCase(), '使い捨ての .git だけに書く');
    for (const r of [git(['add', 'app']), git(['commit', '-q', '-m', 'test'])]) assert.equal(r.status, 0, r.stderr);
  });
  after(() => rmSync(base, { recursive: true, force: true }));

  test('コミットのある使い捨てのリポジトリで 2 回ビルドすると、SHA-256 と buildTime（git・手で換算）が一致（(b)）', async () => {
    const one = await build({ root: path.join(repo, 'app'), env: {}, icons: ICONS });
    const two = await build({ root: path.join(repo, 'app'), env: {}, icons: ICONS });
    // 1767323045 秒 = 2026-01-02 03:04:05 UTC（20455 日と 11045 秒）
    assert.deepEqual([one.report.buildTimeSource, one.report.buildTime], ['git', '2026-01-02T03:04:05.000Z']);
    assert.equal(two.report.dist.sha256, one.report.dist.sha256);
    assert.ok(one.html.includes('2026-01-02T03:04:05.000Z'));
  });

  test('外側のリポジトリ（g_boxing の無視される out/）の中の .git の無いコピーは none で 0（(c)）', async () => {
    const loose = await build({ root: path.join(base, 'loose'), env: {}, icons: ICONS });
    assert.deepEqual([loose.report.buildTimeSource, loose.report.buildTime], ['none', '1970-01-01T00:00:00.000Z']);
    assert.ok(!loose.html.includes('2026-01-02T03:04:05.000Z'));
  });

  test('GIT_DIR が別の .git を指しても、根から見つかる .git だけを見る（既定の runGit も。SEC-02・DET-03）', () => {
    const run = (/** @type {string} */ root, /** @type {string} */ GIT_DIR) =>
      resolveBuildTime({ root, env: {}, runGit: runGitWith({ ...process.env, GIT_DIR }) });
    assert.deepEqual(run(path.join(base, 'loose'), path.join(repo, '.git')).source, 'none');
    assert.deepEqual(run(path.join(repo, 'app'), path.join(base, 'no', '.git')).iso, '2026-01-02T03:04:05.000Z');
    const code = `import('${new URL('../../tools/build.mjs', import.meta.url)}')` +
      '.then((m) => process.stdout.write(m.resolveBuildTime({ root: process.argv[1], env: {} }).source))';
    const env = { ...process.env, GIT_DIR: path.join(repo, '.git') };
    const child = spawnSync(process.execPath, ['-e', code, path.join(base, 'loose')], { env, encoding: 'utf8' });
    assert.equal(child.stdout, 'none', child.stderr);
  });
});

describe('build: 出力先の守り（何も消す前に確かめる。AC-01・SPEC-01）', () => {
  const tempDir = useTempDirs('ringline-build-out-');

  /**
   * フォルダの中のファイルを、相対パスの一覧にする（消えていないことを比べる）。
   * @param {string} dir
   * @returns {string[]}
   */
  const listFiles = (dir) => {
    /** @type {string[]} */
    const out = [];
    const walk = (/** @type {string} */ rel) => {
      for (const d of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
        const child = rel ? `${rel}/${d.name}` : d.name;
        if (d.isDirectory()) walk(child);
        else out.push(child);
      }
    };
    walk('');
    return out.sort();
  };

  test('根・根の上・package.json か .git のあるフォルダは BuildError で、中身は消えない（一時フォルダの中で試す）', async () => {
    // 本物のリポジトリを出力先にしない（守りが壊れたときにリポジトリが消えないように）
    const parent = tempDir();
    const root = copyProject(path.join(parent, 'project'));
    writeFileSync(path.join(parent, 'keep.txt'), 'keep');
    const withGit = path.join(parent, 'other-repo');
    mkdirSync(path.join(withGit, '.git'), { recursive: true });
    writeFileSync(path.join(withGit, 'index.html'), 'keep');
    const withPackage = path.join(parent, 'other-package');
    mkdirSync(withPackage);
    writeFileSync(path.join(withPackage, 'package.json'), '{}');
    const before = listFiles(parent);
    for (const outDir of [root, parent, withGit, withPackage]) {
      await assert.rejects(build({ root, outDir, env: ENV, icons: ICONS }), BuildError, outDir);
    }
    assert.deepEqual(listFiles(parent), before);
  });

  test('プロジェクトの中の docs・src に当たるフォルダは、何も消さずに BuildError（打ち間違いの --out docs など）', async () => {
    const root = copyProject(tempDir());
    const docs = path.join(root, 'docs');
    mkdirSync(path.join(docs, 'tech'), { recursive: true });
    writeFileSync(path.join(docs, '00_requirements.md'), '# 要件');
    writeFileSync(path.join(docs, 'tech', 'guidelines.md'), '# 指針');
    writeFileSync(path.join(docs, 'index.html'), '<p>docs の index</p>');
    const before = listFiles(root);
    for (const outDir of [docs, path.join(root, 'src')]) {
      await assert.rejects(build({ root, outDir, env: ENV, icons: ICONS }), (e) => {
        assert.ok(e instanceof BuildError);
        assert.match(e.message, /以外がある/);
        return true;
      });
    }
    assert.deepEqual(listFiles(root), before);
    assert.equal(readFileSync(path.join(docs, 'index.html'), 'utf8'), '<p>docs の index</p>');
  });

  test('package.json の無いふつうのフォルダ（ほかのファイルとサブフォルダがある）も、何も消さずに BuildError', async () => {
    const victim = tempDir();
    mkdirSync(path.join(victim, 'sub'));
    writeFileSync(path.join(victim, 'keep.txt'), 'keep');
    writeFileSync(path.join(victim, 'sub', 'inner.js'), 'x');
    writeFileSync(path.join(victim, 'build-report.json'), '{}');
    await assert.rejects(build({ outDir: victim, env: ENV, icons: ICONS }), BuildError);
    assert.deepEqual(listFiles(victim), ['build-report.json', 'keep.txt', 'sub/inner.js']);
  });

  test('index.html という名前のフォルダがあっても、消さずに BuildError', async () => {
    const out = tempDir();
    mkdirSync(path.join(out, 'index.html'));
    writeFileSync(path.join(out, 'index.html', 'keep.txt'), 'keep');
    await assert.rejects(build({ outDir: out, env: ENV, icons: ICONS }), BuildError);
    assert.ok(existsSync(path.join(out, 'index.html', 'keep.txt')));
  });

  test('前のビルドの 2 つ（index.html・build-report.json）だけがあれば置き換え、無いフォルダは作る', async () => {
    const out = tempDir();
    writeFileSync(path.join(out, 'index.html'), 'old');
    writeFileSync(path.join(out, 'build-report.json'), 'old');
    const r = await build({ outDir: out, env: ENV, icons: ICONS });
    assert.deepEqual(readdirSync(out).sort(), ['build-report.json', 'index.html']);
    assert.equal(sha256Hex(readFileSync(path.join(out, 'index.html'))), r.report.dist.sha256);
    const fresh = path.join(tempDir(), 'new', 'dist');
    await build({ outDir: fresh, env: ENV, icons: ICONS });
    assert.deepEqual(readdirSync(fresh).sort(), ['build-report.json', 'index.html']);
  });
});

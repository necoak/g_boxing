// @ts-check
// tools/serve.mjs（03 §10.4、guidelines §4.8、T1_spec AC-T1a-10）。パスの正規化とメソッドを、関数と本物のサーバーの両方で
// 確かめる。要求のパスは http.request({path}) で生のまま送る（fetch は ".." をたたんでしまい、試験にならないため）。

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { connect } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_URL_LENGTH,
  ServeRootError,
  UsageError,
  assertServableRoot,
  createStaticServer,
  formatBanner,
  listLanAddresses,
  parseServeArgs,
  resolveRequestPath,
} from '../../tools/serve.mjs';
import { REPO_ROOT, useTempDirs } from './helpers.js';

const SERVE_SCRIPT = fileURLToPath(new URL('../../tools/serve.mjs', import.meta.url));

/** AC-T1a-10 の「dist の外を指すパス」と、配信しないもの。 */
const OUTSIDE_PATHS = Object.freeze([
  '/../package.json',
  '/%2e%2e/package.json',
  '/%2e%2e%5cpackage.json',
  '/%252e%252e/package.json',
  '/index.html%00.txt',
  '/docs/',
  '/.git/',
  '/..%2fpackage.json',
  '/%2E%2E/%2E%2E/package.json',
  '/INDEX.HTML',
  '/index.html.',
  '/index.html/',
  '//package.json',
  '/sub/',
  '/sub/inner.html',
  '/sub',
]);

describe('serve: resolveRequestPath（パスの正規化）', () => {
  const files = ['index.html', 'build-report.json'];

  test('"/" と "/index.html" は index.html、問い合わせの文字列は無視する', () => {
    assert.deepEqual(resolveRequestPath('/', files), { ok: true, name: 'index.html' });
    assert.deepEqual(resolveRequestPath('/index.html', files), { ok: true, name: 'index.html' });
    assert.deepEqual(resolveRequestPath('/?debug=1', files), { ok: true, name: 'index.html' });
    assert.deepEqual(resolveRequestPath('/index.html#x', files), { ok: true, name: 'index.html' });
  });

  test('root の外を指す形は 400 か 404（".."・%2e%2e・二重エンコード・大文字・末尾のドット）', () => {
    const expected = /** @type {const} */ ([
      ['/../package.json', 404],
      ['/%2e%2e/package.json', 404],
      ['/%252e%252e/package.json', 404],
      ['/INDEX.HTML', 404],
      ['/index.html.', 404],
      ['/docs/', 404],
      ['/.git/', 404],
      ['/.gitignore', 404],
    ]);
    for (const [url, status] of expected) {
      assert.deepEqual(resolveRequestPath(url, [...files, '.gitignore']), { ok: false, status }, url);
    }
  });

  test('"\\"（生・%5c）・NUL・制御文字・壊れた %・"/" で始まらないものは 400', () => {
    const badUrls = ['/%2e%2e%5cpackage.json', '/a\\b', '/index.html%00.txt', '/a%0ab', '/%E0%A4%A', 'index.html', ''];
    for (const url of badUrls) {
      assert.deepEqual(resolveRequestPath(url, files), { ok: false, status: 400 }, JSON.stringify(url));
    }
  });

  test(`長さがちょうど ${MAX_URL_LENGTH} 文字までは読み、1 文字超えると 414`, () => {
    const atLimit = `/index.html?${'a'.repeat(MAX_URL_LENGTH - '/index.html?'.length)}`;
    assert.equal(atLimit.length, MAX_URL_LENGTH);
    assert.deepEqual(resolveRequestPath(atLimit, files), { ok: true, name: 'index.html' });
    assert.deepEqual(resolveRequestPath(`${atLimit}a`, files), { ok: false, status: 414 });
  });

  test('root にファイルが無ければ "/" も 404', () => {
    assert.deepEqual(resolveRequestPath('/', []), { ok: false, status: 404 });
  });
});

describe('serve: 本物のサーバー（127.0.0.1 の空いているポート）', () => {
  /** @type {string} */
  let base;
  /** @type {import('node:http').Server} */
  let server;
  /** @type {number} */
  let port;

  before(async () => {
    base = mkdtempSync(path.join(os.tmpdir(), 'ringline-serve-test-'));
    const root = path.join(base, 'dist');
    mkdirSync(path.join(root, 'sub'), { recursive: true });
    writeFileSync(path.join(root, 'index.html'), '<p>INDEX</p>');
    writeFileSync(path.join(root, 'app.js'), 'x');
    writeFileSync(path.join(root, 'sub', 'inner.html'), 'INNER');
    writeFileSync(path.join(base, 'package.json'), '{"secret":"SECRET-OUTSIDE"}');
    server = createStaticServer({ root });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
    const address = server.address();
    port = typeof address === 'object' && address ? address.port : 0;
  });

  after(async () => {
    await new Promise((resolve) => server.close(() => resolve(undefined)));
    rmSync(base, { recursive: true, force: true });
  });

  /**
   * 生のパスで要求を送る。
   * @param {string} method
   * @param {string} rawPath
   * @returns {Promise<{status: number, headers: import('node:http').IncomingHttpHeaders, body: string}>}
   */
  const send = (method, rawPath) =>
    new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, method, path: rawPath, agent: false }, (res) => {
        /** @type {Buffer[]} */
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body });
        });
      });
      req.on('error', reject);
      req.end();
    });

  test('GET / と /index.html は 200・text/html・Cache-Control: no-store', async () => {
    for (const p of ['/', '/index.html']) {
      const r = await send('GET', p);
      assert.equal(r.status, 200, p);
      assert.equal(r.body, '<p>INDEX</p>');
      assert.equal(r.headers['content-type'], 'text/html; charset=utf-8');
      assert.equal(r.headers['cache-control'], 'no-store');
    }
  });

  test('HEAD / は GET と同じヘッダーで 200、本文なし', async () => {
    const get = await send('GET', '/');
    const head = await send('HEAD', '/');
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
    for (const h of ['content-type', 'content-length', 'cache-control']) {
      assert.equal(head.headers[h], get.headers[h], h);
    }
  });

  test('GET・HEAD 以外（POST・PUT・DELETE・PATCH・OPTIONS・TRACE）は 405 と Allow: GET, HEAD', async () => {
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'TRACE']) {
      const r = await send(method, '/index.html');
      assert.equal(r.status, 405, method);
      assert.equal(r.headers.allow, 'GET, HEAD');
    }
  });

  test('dist の外を指すパス・ディレクトリは 400・403・404 のどれかで、外のファイルの中身もディレクトリの一覧も返さない', async () => {
    for (const p of OUTSIDE_PATHS) {
      const r = await send('GET', p);
      assert.ok([400, 403, 404].includes(r.status), `${p} → ${r.status}`);
      assert.ok(!r.body.includes('SECRET-OUTSIDE') && !r.body.includes('INNER') && !r.body.includes('inner.html'), p);
      assert.equal(r.headers['cache-control'], 'no-store', p);
    }
  });

  /**
   * 生のソケットで 1 つの要求を送り、相手が閉じるまでの応答を全部読む。
   * @param {string} raw
   * @returns {Promise<string>}
   */
  const sendRaw = (raw) =>
    new Promise((resolve, reject) => {
      const socket = connect({ host: '127.0.0.1', port }, () => socket.write(raw));
      /** @type {Buffer[]} */
      const chunks = [];
      socket.on('data', (c) => chunks.push(c));
      socket.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      socket.on('error', reject);
      socket.setTimeout(5000, () => socket.destroy(new Error('応答が来ない')));
    });

  test('CONNECT（パスの形も authority の形も）も 405 と Allow: GET, HEAD を返して閉じる（AC-09）', async () => {
    for (const target of ['/index.html', '127.0.0.1:1']) {
      const response = await sendRaw(`CONNECT ${target} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n`);
      const [head, body] = response.split('\r\n\r\n');
      const lines = head.split('\r\n');
      assert.equal(lines[0], 'HTTP/1.1 405 Method Not Allowed', target);
      assert.ok(lines.includes('Allow: GET, HEAD'), target);
      assert.ok(lines.includes('Cache-Control: no-store'), target);
      assert.equal(body, '405 Method Not Allowed\n', target);
    }
  });

  test('.js の Content-Type は text/javascript', async () => {
    const r = await send('GET', '/app.js');
    assert.equal(r.status, 200);
    assert.equal(r.headers['content-type'], 'text/javascript; charset=utf-8');
  });
});

describe('serve: 配信するフォルダの確かめ（SEC-06・SPEC-10）', () => {
  const tempDir = useTempDirs('ringline-serve-root-');

  test('assertServableRoot: ふつうのフォルダは通し、無い・ファイル・根・根の上・package.json か .git のあるフォルダは ServeRootError', () => {
    const project = tempDir();
    writeFileSync(path.join(project, 'package.json'), '{}');
    const dist = path.join(project, 'dist');
    mkdirSync(dist);
    writeFileSync(path.join(dist, 'index.html'), 'x');
    assert.doesNotThrow(() => assertServableRoot(dist, { projectRoot: project }));
    const other = tempDir();
    mkdirSync(path.join(other, '.git'));
    const cases = [
      [path.join(project, 'no_such_dir'), /^配信するフォルダが無い: /],
      [path.join(dist, 'index.html'), /^配信するフォルダがフォルダでない: /],
      [project, /^リポジトリの根・その上・package\.json か \.git のあるフォルダは配信しない: /],
      [path.dirname(project), /配信しない/],
      [other, /配信しない/],
    ];
    for (const [root, message] of cases) {
      assert.throws(
        () => assertServableRoot(/** @type {string} */ (root), { projectRoot: path.join(project, 'sub-not-project') }),
        (e) =>
          e instanceof ServeRootError && e.code === 'serve-root' && /** @type {RegExp} */ (message).test(e.message),
        String(root),
      );
    }
    // リポジトリの根とその上は、package.json が無くても拒む
    const bare = tempDir();
    const inner = path.join(bare, 'a', 'b');
    mkdirSync(inner, { recursive: true });
    for (const root of [bare, path.join(bare, 'a')]) {
      assert.throws(() => assertServableRoot(root, { projectRoot: inner }), ServeRootError, root);
    }
  });

  /**
   * serve.mjs を動かし、終わるまで待つ（待ち受けまで行ったら止める）。
   * @param {string[]} args
   * @returns {Promise<{code: number | null, stderr: string, isListening: boolean}>}
   */
  const runServe = (args) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [SERVE_SCRIPT, '--port', '0', '--host', '127.0.0.1', ...args], {
        cwd: REPO_ROOT, // '--root .' をリポジトリの根に解くため
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stderr = '';
      let isListening = false;
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (text) => {
        if (text.includes('開発サーバー')) {
          isListening = true;
          child.kill();
        }
      });
      child.stderr.on('data', (text) => {
        stderr += text;
      });
      child.on('close', (code) => resolve({ code, stderr, isListening }));
    });

  test('コマンド: --root がリポジトリの根・無いフォルダなら、待ち受けずに終了コード 1 で理由を出す', async () => {
    for (const [root, message] of [
      [REPO_ROOT, /配信しない/],
      ['.', /配信しない/],
      [path.join(tempDir(), 'no_such_dir'), /配信するフォルダが無い/],
    ]) {
      const r = await runServe(['--root', /** @type {string} */ (root)]);
      assert.equal(r.isListening, false, String(root));
      assert.equal(r.code, 1, String(root));
      assert.match(r.stderr, /** @type {RegExp} */ (message), String(root));
    }
  });

  test('コマンド: ふつうのフォルダなら待ち受ける', async () => {
    const root = tempDir();
    writeFileSync(path.join(root, 'index.html'), 'x');
    const r = await runServe(['--root', root]);
    assert.equal(r.isListening, true, r.stderr);
  });
});

describe('serve: 起動の案内と引数', () => {
  /** @type {ReturnType<typeof os.networkInterfaces>} */
  const fake = {
    'Wi-Fi': [
      {
        address: '192.168.1.23',
        netmask: '255.255.255.0',
        family: 'IPv4',
        mac: '00:00:00:00:00:01',
        internal: false,
        cidr: null,
      },
      {
        address: 'fe80::1',
        netmask: 'ffff::',
        family: 'IPv6',
        mac: '00:00:00:00:00:01',
        internal: false,
        cidr: null,
        scopeid: 1,
      },
    ],
    'Loopback Pseudo-Interface 1': [
      {
        address: '127.0.0.1',
        netmask: '255.0.0.0',
        family: 'IPv4',
        mac: '00:00:00:00:00:00',
        internal: true,
        cidr: null,
      },
    ],
    vEthernet: [
      {
        address: '172.20.10.2',
        netmask: '255.255.255.0',
        family: 'IPv4',
        mac: '00:00:00:00:00:02',
        internal: false,
        cidr: null,
      },
    ],
  };

  test('listLanAddresses: 内部でない IPv4 を全部（仮想アダプタも）挙げ、IPv6 と 127.0.0.1 は入れない', () => {
    assert.deepEqual(listLanAddresses(fake), [
      { iface: 'Wi-Fi', address: '192.168.1.23' },
      { iface: 'vEthernet', address: '172.20.10.2' },
    ]);
  });

  test('formatBanner: LAN の IPv4 を全部ポートつきで出す。127.0.0.1 で待つときはスマホから開けないと書く', () => {
    const addresses = listLanAddresses(fake);
    const lan = formatBanner({ port: 5173, host: '0.0.0.0', root: 'dist', addresses });
    assert.ok(lan.includes('http://localhost:5173/'));
    assert.ok(lan.includes('http://192.168.1.23:5173/') && lan.includes('http://172.20.10.2:5173/'));
    assert.ok(lan.includes('ファイアウォール'));
    const local = formatBanner({ port: 4173, host: '127.0.0.1', root: 'dist', addresses });
    assert.ok(local.includes('スマホからは開けない'));
    assert.ok(formatBanner({ port: 1, host: '0.0.0.0', root: 'dist', addresses: [] }).includes('見つからない'));
  });

  test('parseServeArgs: 既定は 0.0.0.0:5173 の dist、--port・--host・--root・--no-reload を読む', () => {
    const d = parseServeArgs([]);
    assert.equal(d.port, 5173);
    assert.equal(d.host, '0.0.0.0');
    const a = parseServeArgs(['--port', '4173', '--host', '127.0.0.1', '--root', 'dist', '--no-reload']);
    assert.deepEqual(
      { port: a.port, host: a.host, root: a.root },
      { port: 4173, host: '127.0.0.1', root: path.resolve('dist') },
    );
  });

  test('parseServeArgs: ポートが数でない・範囲外、知らない引数、値の抜けは UsageError（code は usage）', () => {
    for (const argv of [['--port', 'abc'], ['--port', '65536'], ['--port', '-1'], ['--bogus'], ['--host']]) {
      assert.throws(() => parseServeArgs(argv), (e) => e instanceof UsageError && e.code === 'usage', argv.join(' '));
    }
  });

  test('コマンド: そのポートに別のサーバーがいると、終了コード 1 で知らせる', async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'ringline-serve-busy-'));
    writeFileSync(path.join(root, 'index.html'), 'x');
    const blocker = createStaticServer({ root });
    await new Promise((resolve) => blocker.listen(0, '127.0.0.1', () => resolve(undefined)));
    const address = blocker.address();
    const busyPort = typeof address === 'object' && address ? address.port : 0;
    try {
      const child = spawn(
        process.execPath,
        [SERVE_SCRIPT, '--port', String(busyPort), '--host', '127.0.0.1', '--root', root],
        { stdio: ['ignore', 'pipe', 'pipe'] },
      );
      let stderr = '';
      child.stderr.on('data', (b) => {
        stderr += b.toString('utf8');
      });
      const code = await new Promise((resolve) => child.on('close', resolve));
      assert.equal(code, 1);
      assert.match(stderr, /起動できない/);
    } finally {
      await new Promise((resolve) => blocker.close(() => resolve(undefined)));
      rmSync(root, { recursive: true, force: true });
    }
  });
});

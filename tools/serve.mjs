// @ts-check
// 開発用の LAN サーバー（03 §10.4、guidelines §4.8、T1_spec AC-T1a-10）。node:http だけで dist/ を配信する（http だけ。
// https・--ca は T1c-2、/__reload のライブリロードは tools/dev.mjs〔T1c-2〕）。
//
// 守ること: 配信するのは root の直下の通常のファイルだけ（ディレクトリ・その下・シンボリックリンクは配信しない）。
// 名前は readdir(root) の名前と完全に一致するものだけを返すので、大文字小文字・末尾のドット・".."・%2e%2e・%5c・
// 二重エンコード・NUL などの root の外を指すパスは、どれも 400 か 404 になる。GET・HEAD だけ（ほかは 405。CONNECT は
// Node が 'connect' に回すので、そこで 405 を返して閉じる。AC-09）。ディレクトリの一覧は出さない。Cache-Control: no-store。
// 起動時に --root を確かめる: 無い・フォルダでない・リポジトリの根かその上・package.json か .git のあるフォルダは、
// 配信せずに終了コード 1（guidelines §4.8「リポジトリのルートは配信しない」。SEC-06・SPEC-10）。
// Host のヘッダーは見ない（配信するのは dist の公開物だけ。DNS の再結合の守りは https と一緒に T1c-2 で決める）。
//
// 使い方: node tools/serve.mjs [--port 5173] [--host 0.0.0.0] [--root dist] [--no-reload]
//   --no-reload は 03 §11.4 の webServer のコマンドとそろえるために受け付ける（今は何もしない。ライブリロードは dev.mjs）。

import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** リポジトリの根（このファイルの 1 つ上）。 */
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 既定の待ち受けのポート（03 §10.4）。 */
export const DEFAULT_PORT = 5173;
/** 既定の待ち受けのアドレス（03 §10.4。LAN のスマホから開くため）。 */
export const DEFAULT_HOST = '0.0.0.0';

/** 受け付ける URL の長さの上限（文字）。超えたら 414。 */
export const MAX_URL_LENGTH = 2048;

/** 拡張子ごとの Content-Type（03 §10.4）。 */
export const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
});

/** 配信してよいファイル名の形（英数字・ドット・下線・ハイフンだけ。先頭はドットにしない）。 */
const SAFE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/**
 * 要求の URL（生の req.url）から、root の直下のどのファイルを返すかを決める。
 * new URL() は ".." や "%2e%2e" を先にたたんでしまうので使わず、生の文字列を自分で読む。
 * @param {string} rawUrl 例 '/index.html?x=1'
 * @param {readonly string[]} fileNames root の直下の通常のファイルの名前
 * @returns {{ok: true, name: string} | {ok: false, status: 400 | 404 | 414}}
 */
export function resolveRequestPath(rawUrl, fileNames) {
  if (rawUrl.length > MAX_URL_LENGTH) return { ok: false, status: 414 };
  const cut = rawUrl.search(/[?#]/);
  const rawPath = cut === -1 ? rawUrl : rawUrl.slice(0, cut);
  if (!rawPath.startsWith('/') || rawPath.includes('\\')) return { ok: false, status: 400 };
  /** @type {string} */
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return { ok: false, status: 400 };
  }
  // 制御文字（NUL を含む）と、復号の後の "\" は root の外へ出る手口なので拒む
  if (/[\u0000-\u001f\u007f\\]/.test(decoded)) return { ok: false, status: 400 };
  const name = decoded === '/' ? 'index.html' : decoded.slice(1);
  if (!SAFE_NAME.test(name) || !fileNames.includes(name)) return { ok: false, status: 404 };
  return { ok: true, name };
}

/**
 * root の直下の通常のファイルの名前（ディレクトリ・シンボリックリンクは入れない）。
 * @param {string} root
 * @returns {string[]}
 */
function listServableFiles(root) {
  try {
    return readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isFile())
      .map((d) => d.name);
  } catch {
    // 意図的に無視: 起動の後に root が消えた・読めなくなったときは、どの要求も 404 にする（起動時の root の誤りは
    // assertServableRoot が終了コード 1 で知らせる）
    return [];
  }
}

/** 配信するフォルダの誤り（終了コード 1）。 */
export class ServeRootError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'ServeRootError';
    this.code = 'serve-root';
  }
}

/**
 * 配信してよいフォルダかを確かめる。無い・フォルダでない・リポジトリの根かその上・package.json か .git を直下に
 * 持つフォルダは ServeRootError（SEC-06・SPEC-10。build.mjs の出力先の守りと同じ考え）。
 * @param {string} root
 * @param {{projectRoot?: string}} [options] リポジトリの根（テストで差し替える）
 * @returns {void}
 */
export function assertServableRoot(root, { projectRoot = PROJECT_ROOT } = {}) {
  const abs = path.resolve(root);
  /** @type {import('node:fs').Stats} */
  let stat;
  try {
    stat = statSync(abs);
  } catch {
    throw new ServeRootError(`配信するフォルダが無い: ${abs}（dist なら先に npm run build）`);
  }
  if (!stat.isDirectory()) throw new ServeRootError(`配信するフォルダがフォルダでない: ${abs}`);
  const rel = path.relative(canonicalPath(abs), canonicalPath(projectRoot));
  const isProjectOrAbove = rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  if (isProjectOrAbove || existsSync(path.join(abs, 'package.json')) || existsSync(path.join(abs, '.git'))) {
    throw new ServeRootError(
      `リポジトリの根・その上・package.json か .git のあるフォルダは配信しない: ${abs}（配信するのは dist/ など）`,
    );
  }
}

/**
 * 応答のヘッダー（どの応答にも Cache-Control: no-store）。
 * @param {string} contentType
 * @param {number} length
 * @returns {Record<string, string | number>}
 */
function headersFor(contentType, length) {
  return {
    'Content-Type': contentType,
    'Content-Length': length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
}

/** 誤りの応答の状態の文。 */
const STATUS_TEXT = Object.freeze({
  400: 'Bad Request',
  404: 'Not Found',
  405: 'Method Not Allowed',
  414: 'URI Too Long',
  500: 'Internal Server Error',
});

/** CONNECT への応答（405。本文つきで閉じる。AC-09）。 */
const CONNECT_RESPONSE = (() => {
  const body = '405 Method Not Allowed\n';
  return [
    'HTTP/1.1 405 Method Not Allowed',
    'Allow: GET, HEAD',
    'Content-Type: text/plain; charset=utf-8',
    `Content-Length: ${Buffer.byteLength(body)}`,
    'Cache-Control: no-store',
    'X-Content-Type-Options: nosniff',
    'Connection: close',
    '',
    body,
  ].join('\r\n');
})();

/**
 * root を配信する http.Server を作る（listen はしない。root の確かめは assertServableRoot）。
 * @param {{root: string}} options
 * @returns {import('node:http').Server}
 */
export function createStaticServer({ root }) {
  const absRoot = path.resolve(root);
  const server = createServer((req, res) => {
    /** @param {400 | 404 | 405 | 414 | 500} status @param {Record<string, string>} [extra] */
    const fail = (status, extra = {}) => {
      const body = Buffer.from(`${status} ${STATUS_TEXT[status]}\n`, 'utf8');
      res.writeHead(status, { ...headersFor('text/plain; charset=utf-8', body.length), ...extra });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      fail(405, { Allow: 'GET, HEAD' });
      return;
    }
    const resolved = resolveRequestPath(req.url ?? '', listServableFiles(absRoot));
    if (!resolved.ok) {
      fail(resolved.status);
      return;
    }
    /** @type {Buffer} */
    let body;
    try {
      body = readFileSync(path.join(absRoot, resolved.name));
    } catch {
      fail(404);
      return;
    }
    const ext = path.extname(resolved.name).toLowerCase();
    const type = Object.hasOwn(MIME_TYPES, ext)
      ? MIME_TYPES[/** @type {keyof typeof MIME_TYPES} */ (ext)]
      : 'application/octet-stream';
    res.writeHead(200, headersFor(type, body.length));
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  // Node の http は CONNECT を 'connect' に回し、受け手がいないと何も返さずに閉じる。ほかのメソッドと同じく 405 にする
  server.on('connect', (_req, socket) => {
    socket.on('error', () => {
      // 意図的に無視: 相手が先に切ったときの誤り（405 を返して閉じるだけなので、続きは無い）
    });
    socket.end(CONNECT_RESPONSE);
  });
  return server;
}

/**
 * LAN の IPv4（内部のものを除く）を全部挙げる（03 §10.4。仮想アダプタのものも出る）。
 * @param {ReturnType<typeof networkInterfaces>} interfaces os.networkInterfaces() の結果
 * @returns {{iface: string, address: string}[]}
 */
export function listLanAddresses(interfaces) {
  /** @type {{iface: string, address: string}[]} */
  const out = [];
  for (const [iface, entries] of Object.entries(interfaces)) {
    for (const e of entries ?? []) {
      const isV4 = e.family === 'IPv4' || /** @type {unknown} */ (e.family) === 4;
      if (isV4 && !e.internal) out.push({ iface, address: e.address });
    }
  }
  return out;
}

/**
 * 起動時の案内（03 §10.4）。
 * @param {{port: number, host: string, root: string, addresses: {iface: string, address: string}[]}} options
 * @returns {string}
 */
export function formatBanner({ port, host, root, addresses }) {
  const lines = [
    'リングライン 開発サーバー',
    `  配信するフォルダ: ${root}`,
    `  PC:      http://localhost:${port}/`,
  ];
  if (addresses.length === 0) lines.push('  スマホ:  （LAN の IPv4 が見つからない）');
  addresses.forEach(({ iface, address }, i) => {
    lines.push(`  ${i === 0 ? 'スマホ:' : '       '}  http://${address}:${port}/   （${iface}）`);
  });
  if (addresses.length > 0) {
    lines.push('           同じ Wi-Fi に接続して開く。仮想アダプタのアドレスも出るので、Wi-Fi のものを選ぶ');
  }
  if (host !== '0.0.0.0' && host !== '::') {
    lines.push(`  ※ --host ${host} で待ち受けているので、スマホからは開けない（LAN から開くときは --host 0.0.0.0）`);
  } else {
    lines.push('  ※ Windows のファイアウォールの確認が出たら「プライベート ネットワーク」を許可する');
    lines.push('  ※ 0.0.0.0 で待ち受けるのは、信頼できる LAN で開発するときだけにする');
  }
  return lines.join('\n');
}

/** 引数の誤り（終了コード 2）。 */
export class UsageError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'UsageError';
    this.code = 'usage';
  }
}

/**
 * 引数を読む。
 * @param {string[]} argv
 * @returns {{port: number, host: string, root: string}}
 */
export function parseServeArgs(argv) {
  const args = { port: DEFAULT_PORT, host: DEFAULT_HOST, root: path.join(PROJECT_ROOT, 'dist') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined) throw new UsageError(`${a} の後に値が無い`);
      return v;
    };
    if (a === '--port') {
      const v = value();
      const port = Number(v);
      if (!/^\d+$/.test(v) || port < 0 || port > 65535) throw new UsageError(`--port が正しくない: ${v}`);
      args.port = port;
    } else if (a === '--host') args.host = value();
    else if (a === '--root') args.root = path.resolve(value());
    else if (a === '--no-reload') {
      // 意図的に何もしない: ライブリロードは tools/dev.mjs（T1c-2）が受け持つ
    } else throw new UsageError(`知らない引数: ${a}`);
  }
  return args;
}

/**
 * 入口の判定のためにパスをそろえる（リンク・subst を実体のパスに直し、Windows では小文字にする）。
 * @param {string} p
 * @returns {string}
 */
function canonicalPath(p) {
  let resolved = path.resolve(p);
  try {
    resolved = realpathSync.native(resolved);
  } catch {
    // 意図的に無視: 実体のパスを引けない（消えた・権限が無い）ときは、打ったパスのまま比べる
  }
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * このファイルが node で直接実行されたか（DET-01）。Node は import.meta.url を実体のパスにするが、process.argv[1] は
 * ジャンクション・シンボリックリンクを経由した打ったパスのまま残るので、両方を実体のパスに直して比べる。
 * 'unknown' は、名前が自分と同じなのに実体が一致しないとき（本体を動かさずに終了コード 0 で終わらないように誤りにする）。
 * build・coverage・gate・serve に同じ形で置く（まとめる先の新しいファイルは T1a-1 の作ってよいパスの外）。
 * @returns {'main' | 'imported' | 'unknown'}
 */
function entryState() {
  const entry = process.argv[1];
  if (!entry) return 'imported';
  const self = fileURLToPath(import.meta.url);
  if (canonicalPath(entry) === canonicalPath(self)) return 'main';
  return path.basename(entry).toLowerCase() === path.basename(self).toLowerCase() ? 'unknown' : 'imported';
}

const ENTRY_STATE = entryState();
if (ENTRY_STATE === 'unknown') {
  console.error(`入口を判定できない（打ったパス ${process.argv[1]} が、このファイルの実体と一致しない）。何もせずに失敗で終える`);
  process.exitCode = 1;
}

if (ENTRY_STATE === 'main') {
  /** @type {{port: number, host: string, root: string}} */
  let args;
  try {
    args = parseServeArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(2);
  }
  try {
    assertServableRoot(args.root);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
  const server = createStaticServer({ root: args.root });
  server.on('error', (e) => {
    console.error(`サーバーを起動できない（${args.host}:${args.port}）: ${e.message}`);
    process.exit(1);
  });
  server.listen(args.port, args.host, () => {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : args.port;
    const addresses = listLanAddresses(networkInterfaces());
    console.log(formatBanner({ port, host: args.host, root: args.root, addresses }));
  });
}

// @ts-check
// ビルド（03 §10.2、guidelines §1.1・§4.2・§10、T1_spec §1.1・AC-T1a-02・03・05・11）。
// src/main.js を esbuild で IIFE 1 本に、src/styles/main.css を CSS 1 本にまとめ、src/index.html の差し込み口に入れて
// dist/index.html を 1 枚だけ作る（ほかに dist/build-report.json）。CSP の script-src はインラインの <script> の SHA-256。
//
// 使い方:
//   node tools/build.mjs                    本番のビルド
//   node tools/build.mjs --dev              開発のビルド（ライブリロードのスクリプトとそのハッシュ、connect-src 'self' を足す）
//   node tools/build.mjs --check-dist       本番をビルドしてから dist を検査する（npm run lint の ③。LINT-01〔dist の分〕〜04・15）
//   node tools/build.mjs --check-dist --no-build   今の dist をビルドし直さずに検査する（dist を手で壊して網を確かめるとき）
//   --out <dir>                             出力先（既定は dist）
//
// 決定性: 読み込んだ文字列の改行は LF に直し（.gitattributes と二重に守る）、buildTime は SOURCE_DATE_EPOCH、
// 無ければ最後のコミットの時刻（03 §10.2）。どちらも無いときは今の時刻を使わずに止める。

import * as esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { evaluateSizeBudget, sizeBudgetFor } from './budget.mjs';
import { ICON_SIZES, inspectPng, makeIcons } from './icon.mjs';

/** リポジトリの根（このファイルの 1 つ上）。 */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** esbuild の target（guidelines §2.2、ADR-0007）。JS と CSS の両方に使う。 */
export const ESBUILD_TARGET = Object.freeze(['es2022', 'safari16.4', 'chrome120', 'edge120', 'firefox128']);

/** theme-color とマニフェストの色（04 §2 の --bg-0）。T4 で config/ui.js に移す。 */
export const THEME_COLOR = '#0D1016';

/** dist の本体（AC-T1a-02: 配布物は index.html 1 枚）。 */
export const DIST_HTML = 'index.html';
/** ビルドの記録（AC-T1a-05。配布物ではないが dist に置く）。 */
export const BUILD_REPORT = 'build-report.json';
/** dist に置いてよいファイル（AC-T1a-02: index.html と build-report.json だけ）。 */
export const DIST_ALLOWED_FILES = Object.freeze([DIST_HTML, BUILD_REPORT]);

/** 外部 URL の検査で許す名前空間の URL（guidelines §4.1 N2）。 */
export const ALLOWED_NAMESPACE_URLS = Object.freeze([
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/1999/xhtml',
]);

/**
 * 開発のビルドだけに入れるライブリロードのスクリプト（03 §10.2）。/__reload の Server-Sent Events を購読して読み直す。
 * 配信するのは tools/dev.mjs（T1c-2）。http(s) で開いたときだけ動く。
 */
export const DEV_RELOAD_SCRIPT =
  "(()=>{if(!/^https?:$/.test(location.protocol))return;const s=new EventSource('/__reload');" +
  's.onmessage=()=>location.reload();})();';

/** ビルドの失敗（設定・入力の誤り）。メッセージを出して終了コード 1 にする。 */
export class BuildError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'BuildError';
    this.code = 'build';
  }
}

/** 引数の誤り（終了コード 2）。 */
export class UsageError extends BuildError {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'UsageError';
  }
}

/**
 * 改行を LF にし、先頭の BOM を除く（core.autocrlf=true の clone でも同じ dist にする。AC-T1a-02）。
 * @param {string} text
 * @returns {string}
 */
export function normalizeEol(text) {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/**
 * インラインの <script> の本文を HTML のパーサーに誤読させないように置き換える（03 §10.2 の 3）。
 * "</script" は "<\/script"、"<!--" は "<\!--" にする（JS としての意味は変わらない）。
 * @param {string} js
 * @returns {string}
 */
export function escapeInlineScript(js) {
  return js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
}

/**
 * 文字列（UTF-8）の SHA-256 を base64 で返す（CSP のハッシュの形）。
 * @param {string} text
 * @returns {string}
 */
export function sha256Base64(text) {
  return createHash('sha256').update(text, 'utf8').digest('base64');
}

/**
 * CSP の文字列（guidelines §4.2、ADR-0006）。本番と開発の違いは script-src のハッシュの数と connect-src だけ。
 * @param {readonly string[]} scriptHashes インラインの <script> の SHA-256（base64）を出てくる順に
 * @param {{isDev: boolean}} options
 * @returns {string}
 */
export function makeCsp(scriptHashes, { isDev }) {
  const scriptSrc = scriptHashes.map((h) => `'sha256-${h}'`).join(' ');
  return [
    "default-src 'none'",
    `script-src ${scriptSrc}`,
    "style-src 'unsafe-inline'",
    'img-src data: blob:',
    "font-src 'none'",
    `connect-src ${isDev ? "'self'" : "'none'"}`,
    "media-src 'none'",
    "worker-src 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    'manifest-src data:',
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

/**
 * guidelines §4.2 の CSP の文字列を、そのまま写して凍結したもの（dist の検査〔LINT-02〕の期待値。SEC-04）。
 * makeCsp（ビルドが書く側）と別に持つので、makeCsp を壊すと lint も落ちる。{hashes} に 'sha256-…' を空白区切りで入れる。
 */
export const CSP_TEMPLATES = Object.freeze({
  production:
    "default-src 'none'; script-src {hashes}; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; " +
    "connect-src 'none'; media-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; " +
    "manifest-src data:; base-uri 'none'; form-action 'none'",
  dev:
    "default-src 'none'; script-src {hashes}; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; " +
    "connect-src 'self'; media-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; " +
    "manifest-src data:; base-uri 'none'; form-action 'none'",
});

/**
 * dist の検査が期待する CSP の文字列（CSP_TEMPLATES に script のハッシュを入れたもの）。
 * @param {readonly string[]} scriptHashes インラインの <script> の SHA-256（base64）を出てくる順に
 * @param {{isDev: boolean}} options
 * @returns {string}
 */
export function expectedCsp(scriptHashes, { isDev }) {
  const hashes = scriptHashes.map((h) => `'sha256-${h}'`).join(' ');
  return (isDev ? CSP_TEMPLATES.dev : CSP_TEMPLATES.production).replace('{hashes}', () => hashes);
}

/**
 * git を実行する（差し替えられるように関数で渡す）。
 * @typedef {(args: string[], cwd: string) => {status: number | null, stdout: string, stderr: string}} RunGit
 */

/** @type {RunGit} */
export function runGitDefault(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  return {
    status: r.error ? null : r.status,
    stdout: r.stdout ?? '',
    stderr: r.error ? String(r.error) : (r.stderr ?? ''),
  };
}

/**
 * buildTime を決める（03 §10.2）: SOURCE_DATE_EPOCH（整数の秒）か、無ければ最後のコミットの時刻。
 * どちらも無いときは BuildError（今の時刻にすると同じソースから同じ dist ができなくなるため）。
 * @param {{root: string, env: Record<string, string | undefined>, runGit?: RunGit}} options
 * @returns {{iso: string, source: 'SOURCE_DATE_EPOCH' | 'git'}}
 */
export function resolveBuildTime({ root, env, runGit = runGitDefault }) {
  const raw = env.SOURCE_DATE_EPOCH;
  if (raw !== undefined && raw !== '') {
    if (!/^\d{1,12}$/.test(raw)) throw new BuildError(`SOURCE_DATE_EPOCH が 0 以上の整数の秒でない: ${raw}`);
    return { iso: new Date(Number(raw) * 1000).toISOString(), source: 'SOURCE_DATE_EPOCH' };
  }
  const r = runGit(['log', '-1', '--format=%ct'], root);
  const out = r.status === 0 ? r.stdout.trim() : '';
  if (!/^\d+$/.test(out)) {
    throw new BuildError(
      'buildTime を決められない: SOURCE_DATE_EPOCH が無く、git の最後のコミットの時刻も読めない' +
        `（${r.stderr.trim() || 'git の出力が空'}）。SOURCE_DATE_EPOCH を指定するか、コミットのある git のリポジトリの中でビルドする`,
    );
  }
  return { iso: new Date(Number(out) * 1000).toISOString(), source: 'git' };
}

/**
 * 読み込む文字列の改行を LF に直す esbuild のプラグイン。
 * @returns {esbuild.Plugin}
 */
function eolPlugin() {
  return {
    name: 'ringline-normalize-eol',
    setup(b) {
      b.onLoad({ filter: /\.(?:m?js|css)$/ }, (args) => ({
        contents: normalizeEol(readFileSync(args.path, 'utf8')),
        loader: args.path.endsWith('.css') ? 'css' : 'js',
      }));
    },
  };
}

/**
 * ソースの側から読む情報（版・段階・アプリ名）。
 * @typedef {object} ProjectInfo
 * @property {string} appVersion
 * @property {number} phase
 * @property {string} appName     正式のタイトル（D-063）
 * @property {string} shortName   ホーム画面・マニフェストの短い名前（03 §5.6）
 */

/**
 * package.json・src/config/version.js・src/data/strings_ja.js を読む。版が食い違えば止める。
 * @param {string} root
 * @returns {Promise<ProjectInfo>}
 */
export async function loadProjectInfo(root) {
  const pkg = JSON.parse(normalizeEol(readFileSync(path.join(root, 'package.json'), 'utf8')));
  /** @type {{APP_VERSION: unknown, PHASE: unknown}} */
  const version = await import(pathToFileURL(path.join(root, 'src/config/version.js')).href);
  /** @type {{STRINGS_JA: ReadonlyArray<{id: string, text: string}>}} */
  const strings = await import(pathToFileURL(path.join(root, 'src/data/strings_ja.js')).href);
  if (version.APP_VERSION !== pkg.version) {
    throw new BuildError(
      `版が食い違う: package.json は ${pkg.version}、src/config/version.js の APP_VERSION は ${version.APP_VERSION}`,
    );
  }
  if (typeof version.PHASE !== 'number') throw new BuildError('src/config/version.js に PHASE が無い');
  /** @param {string} id @returns {string} */
  const textOf = (id) => {
    const record = strings.STRINGS_JA.find((r) => r.id === id);
    if (!record) throw new BuildError(`src/data/strings_ja.js に ${id} が無い`);
    return record.text;
  };
  return {
    appVersion: pkg.version,
    phase: version.PHASE,
    appName: textOf('app.name'),
    shortName: textOf('app.shortName'),
  };
}

/** build-report.json に載せるモジュールの数（guidelines §1.1・AC-T1a-05: 大きさの上位 20 件）。 */
export const REPORT_TOP_MODULES = 20;

/**
 * metafile からモジュール別の大きさ（出力に入ったバイト数。大きい順・同じなら名前順で上位 20 件）と import のグラフを取り出す。
 * @param {readonly Pick<esbuild.Metafile, 'inputs' | 'outputs'>[]} metafiles
 * @returns {{modules: {path: string, bytes: number}[], importGraph: Record<string, string[]>}}
 */
export function summarizeMetafiles(metafiles) {
  /** @type {Map<string, number>} */
  const sizes = new Map();
  /** @type {Record<string, string[]>} */
  const importGraph = {};
  for (const meta of metafiles) {
    for (const output of Object.values(meta.outputs)) {
      for (const [p, info] of Object.entries(output.inputs)) sizes.set(p, (sizes.get(p) ?? 0) + info.bytesInOutput);
    }
    for (const [p, info] of Object.entries(meta.inputs)) {
      importGraph[p] = info.imports.map((i) => i.path).sort();
    }
  }
  const modules = [...sizes.entries()]
    .map(([p, bytes]) => ({ path: p, bytes }))
    .sort((a, b) => b.bytes - a.bytes || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .slice(0, REPORT_TOP_MODULES);
  /** @type {Record<string, string[]>} */
  const sortedGraph = {};
  for (const key of Object.keys(importGraph).sort()) sortedGraph[key] = importGraph[key];
  return { modules, importGraph: sortedGraph };
}

/**
 * JS と CSS を esbuild でまとめる。
 * @param {{root: string, isDev: boolean, buildTimeIso: string, appVersion: string}} options
 * @returns {Promise<{js: string, css: string, modules: {path: string, bytes: number}[],
 *   importGraph: Record<string, string[]>}>}
 */
async function bundle({ root, isDev, buildTimeIso, appVersion }) {
  /** @type {esbuild.BuildOptions} */
  const common = {
    absWorkingDir: root,
    bundle: true,
    write: false,
    metafile: true,
    target: [...ESBUILD_TARGET],
    charset: 'utf8',
    legalComments: 'none',
    logLevel: 'silent',
    minify: !isDev,
    plugins: [eolPlugin()],
  };
  try {
    const js = await esbuild.build({
      ...common,
      entryPoints: ['src/main.js'],
      outfile: 'dist/main.js',
      format: 'iife',
      platform: 'browser',
      sourcemap: isDev ? 'inline' : false,
      define: {
        __DEV__: String(isDev),
        __APP_VERSION__: JSON.stringify(appVersion),
        __BUILD_TIME__: JSON.stringify(buildTimeIso),
      },
    });
    const css = await esbuild.build({ ...common, entryPoints: ['src/styles/main.css'], outfile: 'dist/main.css' });
    const jsText = js.outputFiles?.[0]?.text;
    const cssText = css.outputFiles?.[0]?.text;
    if (jsText === undefined || cssText === undefined || !js.metafile || !css.metafile) {
      throw new BuildError('esbuild の出力が無い');
    }
    return { js: jsText.trimEnd(), css: cssText.trimEnd(), ...summarizeMetafiles([js.metafile, css.metafile]) };
  } catch (e) {
    if (e instanceof BuildError) throw e;
    throw new BuildError(`esbuild が失敗した: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/**
 * 属性の値に入れる文字をエスケープする。
 * @param {string} s
 * @returns {string}
 */
function escapeAttr(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * head の中身（03 §5.6(1)。<meta charset> が最初、CSP が 2 番目）。
 * @param {{csp: string, appName: string, shortName: string, iconSvg: string, pngs: Map<number, Buffer>}} options
 * @returns {string}
 */
export function buildHeadHtml({ csp, appName, shortName, iconSvg, pngs }) {
  /** @param {number} size @returns {string} */
  const pngUri = (size) => {
    const png = pngs.get(size);
    if (!png) throw new BuildError(`アイコンの PNG が無い: ${size}`);
    return `data:image/png;base64,${png.toString('base64')}`;
  };
  const manifest = {
    name: appName,
    short_name: shortName,
    display: 'standalone',
    orientation: 'portrait',
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: ICON_SIZES.manifest.map((size) => ({ src: pngUri(size), sizes: `${size}x${size}`, type: 'image/png' })),
  };
  const manifestUri = `data:application/manifest+json,${encodeURIComponent(JSON.stringify(manifest))}`;
  const iconUri = `data:image/svg+xml,${encodeURIComponent(iconSvg)}`;
  const touch = ICON_SIZES.appleTouch;
  return [
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<meta name="theme-color" content="${THEME_COLOR}">`,
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    `<meta name="apple-mobile-web-app-title" content="${escapeAttr(shortName)}">`,
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
    `<meta name="application-name" content="${escapeAttr(shortName)}">`,
    '<meta name="format-detection" content="telephone=no">',
    `<link rel="icon" type="image/svg+xml" href="${iconUri}">`,
    `<link rel="apple-touch-icon" sizes="${touch}x${touch}" href="${pngUri(touch)}">`,
    `<link rel="manifest" href="${manifestUri}">`,
    `<title>${escapeAttr(shortName)}</title>`,
  ].join('\n');
}

/**
 * テンプレートの差し込み口（<!--HEAD--> <!--CSS--> <!--JS-->）を埋める。各口はちょうど 1 つ。
 * 置き換えは関数の形で行う（本文の "$&" などを置換の記号として読ませない）。
 * @param {string} template
 * @param {{head: string, css: string, scripts: readonly string[]}} parts
 * @returns {string}
 */
export function assembleHtml(template, { head, css, scripts }) {
  if (/<\/style/i.test(css)) throw new BuildError('CSS に "</style" がある（インライン化できない）');
  for (const s of scripts) if (/<\/script/i.test(s)) throw new BuildError('スクリプトに "</script" が残っている');
  /** @type {[string, string][]} */
  const slots = [
    ['<!--HEAD-->', head],
    ['<!--CSS-->', `<style>${css}</style>`],
    ['<!--JS-->', scripts.map((s) => `<script>${s}</script>`).join('\n')],
  ];
  let html = template;
  for (const [slot, value] of slots) {
    const count = html.split(slot).length - 1;
    if (count !== 1) throw new BuildError(`src/index.html の差し込み口 ${slot} が ${count} 個（1 個にする）`);
    html = html.replace(slot, () => value);
  }
  return html;
}

/**
 * 出力先に書いてよいか確かめる（何も消す前に全部確かめる。AC-01・SPEC-01）。
 * 書いてよいのは、無いフォルダか、ビルドが作る 2 つ（index.html・build-report.json の通常のファイル）だけを持つフォルダ。
 * ほかの物が 1 つでもあれば（docs・src を打ち間違えたときなど）、何も消さずに BuildError で止める。
 * リポジトリの根・その上・package.json か .git のあるフォルダは、中身に関わらず拒む。
 * @param {string} outDir
 * @param {string} root
 * @returns {void}
 */
function assertSafeOutDir(outDir, root) {
  const out = path.resolve(outDir);
  const rel = path.relative(out, path.resolve(root));
  const isRootOrAncestor = rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  if (isRootOrAncestor || existsSync(path.join(out, 'package.json')) || existsSync(path.join(out, '.git'))) {
    throw new BuildError(`出力先がリポジトリの根・その上・package.json か .git のあるフォルダを指している（書かない）: ${out}`);
  }
  if (!existsSync(out)) return;
  if (!statSync(out).isDirectory()) throw new BuildError(`出力先がフォルダでない: ${out}`);
  const others = readdirSync(out, { withFileTypes: true }).filter(
    (d) => !DIST_ALLOWED_FILES.includes(d.name) || !d.isFile(),
  );
  if (others.length > 0) {
    const more = others.length > 5 ? ` ほか ${others.length - 5} 件` : '';
    const names = others.slice(0, 5).map((d) => d.name).join('・') + more;
    throw new BuildError(
      `出力先に、ビルドが作る物（${DIST_ALLOWED_FILES.join('・')}）以外がある（何も消さずに止める）: ${names}\n` +
        `    出力先: ${out}\n    dist の古い物なら、手で片づけてから作り直す`,
    );
  }
}

/**
 * 出力先を用意する（無ければ作り、前のビルドの 2 つのファイルだけを消す。ほかの物は消さない）。
 * @param {string} outDir
 * @param {string} root
 * @returns {void}
 */
function prepareOutDir(outDir, root) {
  assertSafeOutDir(outDir, root);
  const out = path.resolve(outDir);
  mkdirSync(out, { recursive: true });
  for (const name of DIST_ALLOWED_FILES) rmSync(path.join(out, name), { force: true });
}

/**
 * ビルドの報告（dist/build-report.json。コミットしない）。
 * @typedef {object} BuildReport
 * @property {string} app
 * @property {number} phase
 * @property {boolean} dev  開発のビルドか（build-report.json の項目の名前。--dev の旗にそろえて is を付けない）
 * @property {string} buildTime
 * @property {'SOURCE_DATE_EPOCH' | 'git'} buildTimeSource
 * @property {{node: string, esbuild: string, zlib: string}} versions  同じ dist を作り直すための版（AC-T1a-05）
 * @property {{file: string, sha256: string, rawBytes: number, gzipBytes: number}} dist
 * @property {{phase: number, rawWarnBytes: number, rawFailBytes: number, gzipFailBytes: number,
 *   verdict: string, findings: {level: string, message: string}[]}} budget
 * @property {{path: string, bytes: number}[]} modules  大きさの上位 20 件（JS と CSS）
 * @property {Record<string, string[]>} importGraph
 */

/**
 * ビルドの引数。
 * @typedef {object} BuildOptions
 * @property {string} [root]    リポジトリの根（既定はこのファイルの 1 つ上）
 * @property {string} [outDir]  書く先（無ければ書かない）。ビルドが作る 2 つ以外の物があれば止める（assertSafeOutDir）
 * @property {boolean} [isDev]  開発のビルド（ライブリロードと connect-src 'self'）
 * @property {Record<string, string | undefined>} [env]  SOURCE_DATE_EPOCH を読む環境
 * @property {RunGit} [runGit]  git の実行（テストで差し替える）
 * @property {{svg: string, png: Map<number, Buffer>}} [icons]  アイコン一式（既定は makeIcons()。結果は決定的なので、
 *   ビルドを何度も回すテストは 1 回作って渡す。SPEC-06: カバレッジの計測の下では 1 回 2 秒ほどかかる）
 */

/**
 * ビルドする。outDir を渡すと、そこに index.html と build-report.json を書く（前のビルドの 2 つだけを置き換える）。
 * @param {BuildOptions} [options]
 * @returns {Promise<{html: string, report: BuildReport}>}
 */
export async function build({ root = PROJECT_ROOT, outDir, isDev = false, env = process.env, runGit, icons } = {}) {
  if (outDir) assertSafeOutDir(outDir, root);
  const info = await loadProjectInfo(root);
  const time = resolveBuildTime({ root, env, runGit });
  const { js, css, modules, importGraph } = await bundle({
    root,
    isDev,
    buildTimeIso: time.iso,
    appVersion: info.appVersion,
  });
  const { svg: iconSvgText, png: iconPngs } = icons ?? makeIcons();
  const scripts = isDev ? [DEV_RELOAD_SCRIPT, escapeInlineScript(js)] : [escapeInlineScript(js)];
  const csp = makeCsp(scripts.map(sha256Base64), { isDev });
  const head = buildHeadHtml({
    csp,
    appName: info.appName,
    shortName: info.shortName,
    iconSvg: iconSvgText,
    pngs: iconPngs,
  });
  const template = normalizeEol(readFileSync(path.join(root, 'src/index.html'), 'utf8'));
  const html = assembleHtml(template, { head, css, scripts });
  const bytes = Buffer.from(html, 'utf8');
  const gzipBytes = gzipSync(bytes, { level: 9 }).length;
  const budget = sizeBudgetFor(info.phase);
  const verdict = evaluateSizeBudget({ rawBytes: bytes.length, gzipBytes }, budget);
  /** @type {BuildReport} */
  const report = {
    app: info.appVersion,
    phase: info.phase,
    dev: isDev,
    buildTime: time.iso,
    buildTimeSource: time.source,
    versions: { node: process.version, esbuild: esbuild.version, zlib: process.versions.zlib ?? 'unknown' },
    dist: {
      file: DIST_HTML,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      rawBytes: bytes.length,
      gzipBytes,
    },
    budget: { phase: info.phase, ...budget, verdict: verdict.verdict, findings: verdict.findings },
    modules,
    importGraph,
  };
  if (outDir) {
    prepareOutDir(outDir, root);
    writeFileSync(path.join(outDir, DIST_HTML), bytes);
    writeFileSync(path.join(outDir, BUILD_REPORT), `${JSON.stringify(report, null, 2)}\n`);
  }
  return { html, report };
}

// ---------------------------------------------------------------------------------------------
// dist の検査（npm run lint の ③。LINT-01〔dist の分〕・02・03・04・15。T1_spec §1.4）
// ---------------------------------------------------------------------------------------------

/**
 * 検査の結果の 1 件。
 * @typedef {object} Finding
 * @property {string} rule     'LINT-01' など
 * @property {'error' | 'warn'} level
 * @property {string} message
 */

/**
 * 外部へ出る API と、HTML の中の外部への入口（guidelines §4.1 N2 と dor_backlog DATA-12 の追加）。
 * 'stun:' などは引用符で始まる文字列だけを見る（オブジェクトのキーの turn: などを誤って拾わない）。
 * @type {ReadonlyArray<readonly [RegExp, string]>}
 */
export const DIST_FORBIDDEN_APIS = Object.freeze([
  [/\bfetch\s*\(/, 'fetch('],
  [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
  [/\bWebSocket\b/, 'WebSocket'],
  [/\bEventSource\b/, 'EventSource'],
  [/\bsendBeacon\b/, 'sendBeacon'],
  [/\bimportScripts\b/, 'importScripts'],
  [/\bimport\s*\(/, '動的 import('],
  [/\bnew\s+Worker\s*\(/, 'new Worker('],
  [/\bnavigator\.serviceWorker\b/, 'navigator.serviceWorker'],
  [/\bwindow\.open\s*\(/, 'window.open('],
  [/\blocation\.(?:assign|replace)\s*\(/, 'location.assign/replace('],
  [/\blocation\.href\s*=(?!=)/, 'location.href ='],
  [/<a\b[^>]*\bhref\s*=\s*["']?\s*https?:/i, '<a href="http'],
  [/<form\b/i, '<form'],
  [/<iframe\b/i, '<iframe'],
  [
    /<link\b[^>]*\brel\s*=\s*["']?(?:preconnect|dns-prefetch|prefetch|preload|modulepreload)\b/i,
    '<link rel=preconnect 等',
  ],
  [/\bRTCPeerConnection\b/, 'RTCPeerConnection'],
  [/\bRTCDataChannel\b/, 'RTCDataChannel'],
  [/\bnavigator\.mediaDevices\b/, 'navigator.mediaDevices'],
  [/["'`](?:stun|turn|mailto|sms|tel):/i, "'stun:'・'turn:'・'mailto:'・'sms:'・'tel:'"],
]);

/**
 * 文字列の中の data: URI のうち、base64 でないもの（%エンコード）を復号して返す（中の URL も検査するため）。
 * 入れ子（マニフェストの JSON の中の data: URI）もたどる。
 * @param {string} text
 * @returns {{decoded: string[], errors: string[]}}
 */
export function decodeTextDataUris(text) {
  /** @type {string[]} */
  const decoded = [];
  /** @type {string[]} */
  const errors = [];
  const queue = [text];
  while (queue.length > 0) {
    const current = /** @type {string} */ (queue.shift());
    for (const m of current.matchAll(/data:([a-z0-9.+-]+\/[a-z0-9.+-]+)?((?:;[^,;"'\s]*)*),([^"'\s)<>]*)/gi)) {
      if (/;base64/i.test(m[2])) continue;
      try {
        const body = decodeURIComponent(m[3]);
        decoded.push(body);
        queue.push(body);
      } catch {
        errors.push(`data: URI を復号できない（${m[0].slice(0, 60)}…）`);
      }
    }
  }
  return { decoded, errors };
}

/**
 * タグの属性を読む（ビルドが書く単純な形だけを相手にする）。
 * @param {string} attrText
 * @returns {Record<string, string>}
 */
function parseAttrs(attrText) {
  /** @type {Record<string, string>} */
  const attrs = {};
  for (const m of attrText.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

/**
 * 文書の開始タグを出てくる順に並べる。
 * @param {string} html
 * @returns {{name: string, attrs: Record<string, string>, index: number}[]}
 */
function startTags(html) {
  return [...html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)].map((m) => ({
    name: m[1].toLowerCase(),
    attrs: parseAttrs(m[2]),
    index: m.index ?? 0,
  }));
}

/**
 * インラインの <script> の本文を出てくる順に並べる。
 * @param {string} html
 * @returns {{attrs: Record<string, string>, body: string}[]}
 */
export function inlineScripts(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].map((m) => ({
    attrs: parseAttrs(m[1]),
    body: m[2],
  }));
}

/**
 * LINT-01（dist の分）: 外部 URL・外部へ出る API が無い（開発のビルドはライブリロードの EventSource だけを許す）。
 * @param {string} html
 * @param {{isDev: boolean}} options
 * @returns {Finding[]}
 */
function checkExternal(html, { isDev }) {
  /** @type {Finding[]} */
  const findings = [];
  const { decoded, errors } = decodeTextDataUris(html);
  for (const message of errors) findings.push({ rule: 'LINT-01', level: 'error', message });
  for (const text of [html, ...decoded]) {
    for (const m of text.matchAll(/\b(?:https?|wss?):\/\/[^\s"'`<>)\\]*/gi)) {
      if (!ALLOWED_NAMESPACE_URLS.includes(m[0])) {
        findings.push({ rule: 'LINT-01', level: 'error', message: `外部 URL がある: ${m[0].slice(0, 120)}` });
      }
    }
    for (const m of text.matchAll(/(?:^|[^\w:/\\])(\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)) {
      findings.push({ rule: 'LINT-01', level: 'error', message: `プロトコル省略の外部 URL がある: ${m[1].slice(0, 120)}` });
    }
  }
  for (const [re, label] of DIST_FORBIDDEN_APIS) {
    if (isDev && label === 'EventSource') continue;
    if (re.test(html)) findings.push({ rule: 'LINT-01', level: 'error', message: `外部へ出る API・入口がある: ${label}` });
  }
  return findings;
}

/**
 * LINT-02: <meta charset> が最初、CSP が 2 番目でどの script・style・link よりも前、文字列が本番と完全に一致し、
 * script-src のハッシュがインラインの <script> の本文の SHA-256 と一致する。
 * @param {string} html
 * @param {{isDev: boolean}} options
 * @returns {Finding[]}
 */
function checkCsp(html, { isDev }) {
  /** @type {Finding[]} */
  const findings = [];
  /** @param {string} message */
  const error = (message) => findings.push({ rule: 'LINT-02', level: 'error', message });
  const headMatch = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html);
  if (!headMatch) {
    error('<head> が無い');
    return findings;
  }
  // パースした後に CSP のメタが本当に head の子になるか（SEC-02）。HTML のパーサーは、<head> より前の要素・文字や、
  // head の中で CSP のメタより前にある文字（U+200B なども）で head を閉じ、CSP のメタを body に入れて無効にする。
  // 読み飛ばされるのは ASCII の空白・コメント・<!doctype>・<html>（<head> の前）と、ASCII の空白・コメント（head の中）だけ。
  const beforeHead = html
    .slice(0, headMatch.index)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!doctype\b[^>]*>/i, '')
    .replace(/<html\b[^>]*>/i, '');
  if (/[^\t\n\f\r ]/.test(beforeHead)) {
    error('<head> より前に要素か文字がある（パーサーが head を閉じ、CSP のメタが body に入って効かない）');
  }
  const cspInHead = /<meta\b[^>]*\bhttp-equiv\s*=\s*["']?content-security-policy\b/i.exec(headMatch[1]);
  if (cspInHead) {
    const beforeCsp = headMatch[1]
      .slice(0, cspInHead.index)
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<meta\b[^>]*\bcharset\b[^>]*>/i, '');
    if (/[^\t\n\f\r ]/.test(beforeCsp)) {
      error('head の中で CSP のメタより前に、<meta charset> と空白のほかの物（文字を含む）がある（CSP のメタが body に入る）');
    }
  }
  const headTags = startTags(headMatch[1]);
  const first = headTags[0];
  const second = headTags[1];
  if (!first || first.name !== 'meta' || (first.attrs.charset ?? '').toLowerCase() !== 'utf-8') {
    error('head の最初の要素が <meta charset="utf-8"> でない');
  }
  const isCsp = (/** @type {{name: string, attrs: Record<string, string>}} */ t) =>
    t.name === 'meta' && (t.attrs['http-equiv'] ?? '').toLowerCase() === 'content-security-policy';
  if (!second || !isCsp(second)) error('head の 2 番目の要素が CSP のメタでない');
  const all = startTags(html);
  const cspTags = all.filter(isCsp);
  if (cspTags.length !== 1) error(`CSP のメタが ${cspTags.length} 個（1 個にする）`);
  const firstResource = all.find((t) => t.name === 'script' || t.name === 'style' || t.name === 'link');
  if (cspTags[0] && firstResource && firstResource.index < cspTags[0].index) {
    error(`CSP のメタより前に <${firstResource.name}> がある`);
  }
  const scripts = inlineScripts(html);
  if (scripts.some((s) => 'src' in s.attrs)) error('外部の src を持つ <script> がある');
  const expectedCount = isDev ? 2 : 1;
  if (scripts.length !== expectedCount) error(`インラインの <script> が ${scripts.length} 本（${expectedCount} 本にする）`);
  if (cspTags[0]) {
    const actual = cspTags[0].attrs.content ?? '';
    const expected = expectedCsp(
      scripts.map((s) => sha256Base64(s.body)),
      { isDev },
    );
    if (actual !== expected) {
      error(`CSP の文字列が本番の文字列と一致しない（スクリプトのハッシュを含む）\n    実際: ${actual}\n    期待: ${expected}`);
    }
  }
  return findings;
}

/**
 * base64 の PNG の data: URI を読む（大きさと、チャンクの CRC・IHDR などの形の外れ。BREAK-03）。
 * @param {string | undefined} uri
 * @returns {{width: number, height: number, problems: string[]} | null} PNG の data: URI でなければ null
 */
function pngUriInfo(uri) {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(uri ?? '');
  return m ? inspectPng(Buffer.from(m[1], 'base64')) : null;
}

/**
 * LINT-03: ホーム画面用の meta・アイコン（SVG と PNG の 180・192・512）・data URI のマニフェスト（03 §5.6(1)）。
 * @param {string} html
 * @returns {Finding[]}
 */
function checkHomeScreen(html) {
  /** @type {Finding[]} */
  const findings = [];
  /** @param {string} message */
  const error = (message) => findings.push({ rule: 'LINT-03', level: 'error', message });
  const tags = startTags(html);
  /** @param {string} name @returns {string | undefined} */
  const metaContent = (name) => tags.find((t) => t.name === 'meta' && t.attrs.name === name)?.attrs.content;
  /** @param {string} rel @returns {Record<string, string> | undefined} */
  const link = (rel) => tags.find((t) => t.name === 'link' && (t.attrs.rel ?? '').toLowerCase() === rel)?.attrs;

  const viewport = metaContent('viewport') ?? '';
  if (!/\bwidth=device-width\b/.test(viewport) || !/\bviewport-fit=cover\b/.test(viewport)) {
    error('viewport のメタに width=device-width と viewport-fit=cover が無い');
  }
  if (!/^#[0-9a-f]{6}$/i.test(metaContent('theme-color') ?? '')) error('theme-color のメタが無い');
  if (metaContent('mobile-web-app-capable') !== 'yes') error('mobile-web-app-capable のメタが無い');
  if (metaContent('apple-mobile-web-app-capable') !== 'yes') error('apple-mobile-web-app-capable のメタが無い');
  if (!metaContent('apple-mobile-web-app-title')) error('apple-mobile-web-app-title のメタが無い');
  if (!metaContent('apple-mobile-web-app-status-bar-style')) error('apple-mobile-web-app-status-bar-style のメタが無い');

  const icon = link('icon')?.href ?? '';
  let hasSvgIcon = false;
  if (icon.startsWith('data:image/svg+xml,')) {
    try {
      hasSvgIcon = decodeURIComponent(icon.slice('data:image/svg+xml,'.length)).startsWith('<svg');
    } catch {
      hasSvgIcon = false; // 壊れた %エンコードは「SVG のアイコンが無い」として下で誤りにする
    }
  }
  if (!hasSvgIcon) error('SVG のアイコン（<link rel="icon" href="data:image/svg+xml,…">）が無い');

  /**
   * PNG のアイコン 1 つを確かめる（大きさが違えば 1 件、形が壊れていれば外れごとに 1 件）。
   * @param {string} missing 大きさが違う・無いときの文
   * @param {string} label 壊れているときの文の頭
   * @param {string | undefined} uri
   * @param {number} size
   */
  const checkPngIcon = (missing, label, uri, size) => {
    const info = pngUriInfo(uri);
    if (!info || info.width !== size || info.height !== size) error(missing);
    else for (const problem of info.problems) error(`${label}の PNG が壊れている: ${problem}`);
  };
  const t = ICON_SIZES.appleTouch;
  checkPngIcon(`apple-touch-icon が ${t}×${t} の PNG でない`, 'apple-touch-icon ', link('apple-touch-icon')?.href, t);

  const manifestHref = link('manifest')?.href ?? '';
  const prefix = 'data:application/manifest+json,';
  if (!manifestHref.startsWith(prefix)) {
    error('マニフェスト（<link rel="manifest" href="data:application/manifest+json,…">）が無い');
    return findings;
  }
  /** @type {{name?: unknown, short_name?: unknown, display?: unknown, icons?: {src?: string, sizes?: string}[]}} */
  let manifest;
  try {
    manifest = JSON.parse(decodeURIComponent(manifestHref.slice(prefix.length)));
  } catch {
    error('マニフェストの JSON を読めない');
    return findings;
  }
  if (typeof manifest.name !== 'string' || manifest.name === '') error('マニフェストに name が無い');
  if (typeof manifest.short_name !== 'string' || manifest.short_name === '') error('マニフェストに short_name が無い');
  if (manifest.display !== 'standalone') error('マニフェストの display が standalone でない');
  for (const size of ICON_SIZES.manifest) {
    const entry = (manifest.icons ?? []).find((i) => i.sizes === `${size}x${size}`);
    checkPngIcon(`マニフェストに ${size}×${size} の PNG のアイコンが無い`, `マニフェストの ${size}×${size} `, entry?.src, size);
  }
  return findings;
}

/**
 * LINT-04: 音声・画像のデータが無い（アイコンの PNG と SVG を除く）。
 * @param {string} html
 * @returns {Finding[]}
 */
function checkMedia(html) {
  /** @type {Finding[]} */
  const findings = [];
  const texts = [html, ...decodeTextDataUris(html).decoded];
  let pngCount = 0;
  for (const text of texts) {
    if (/data:(?:audio|video)\//i.test(text)) {
      findings.push({ rule: 'LINT-04', level: 'error', message: '音声・動画のデータ（data:audio/・data:video/）がある' });
    }
    for (const m of text.matchAll(/data:image\/([a-z0-9.+-]+)/gi)) {
      const type = m[1].toLowerCase();
      if (type === 'png') pngCount++;
      else if (type !== 'svg+xml') {
        findings.push({ rule: 'LINT-04', level: 'error', message: `画像のデータ（data:image/${type}）がある` });
      }
    }
  }
  const iconCount = 1 + ICON_SIZES.manifest.length;
  if (pngCount > iconCount) {
    findings.push({
      rule: 'LINT-04',
      level: 'error',
      message: `PNG のデータが ${pngCount} 個ある（アイコンの ${iconCount} 個だけにする）`,
    });
  }
  return findings;
}

/**
 * LINT-15: サイズ予算（guidelines §1.1）と、本番のビルドに開発用の物（__reload・EventSource・connect-src 'self'）が無い。
 * @param {string} html
 * @param {{budget: import('./budget.mjs').SizeBudget, isDev: boolean}} options
 * @returns {Finding[]}
 */
function checkBudgetAndDev(html, { budget, isDev }) {
  /** @type {Finding[]} */
  const findings = [];
  const bytes = Buffer.from(html, 'utf8');
  const gzipBytes = gzipSync(bytes, { level: 9 }).length;
  const result = evaluateSizeBudget({ rawBytes: bytes.length, gzipBytes }, budget);
  for (const f of result.findings) {
    findings.push({ rule: 'LINT-15', level: f.level === 'fail' ? 'error' : 'warn', message: f.message });
  }
  if (!isDev) {
    for (const [needle, label] of [
      ['__reload', '__reload'],
      ['EventSource', 'EventSource'],
      ["connect-src 'self'", "connect-src 'self'"],
    ]) {
      if (html.includes(needle)) {
        findings.push({ rule: 'LINT-15', level: 'error', message: `本番のビルドに開発用の物がある: ${label}` });
      }
    }
  }
  return findings;
}

/**
 * dist の HTML を検査する（LINT-01〔dist の分〕・02・03・04・15）。
 * @param {string} html
 * @param {{budget: import('./budget.mjs').SizeBudget, isDev?: boolean}} options
 * @returns {Finding[]}
 */
export function checkDistHtml(html, { budget, isDev = false }) {
  if (html.includes('\r')) {
    return [{ rule: 'LINT-02', level: 'error', message: 'dist に CR がある（ハッシュが HTML のパーサーの改行の正規化とずれる）' }];
  }
  return [
    ...checkExternal(html, { isDev }),
    ...checkCsp(html, { isDev }),
    ...checkHomeScreen(html),
    ...checkMedia(html),
    ...checkBudgetAndDev(html, { budget, isDev }),
  ];
}

/**
 * dist のファイルの一覧を検査する（LINT-01: index.html 1 枚と build-report.json だけ。LINT-04: 音声・画像のファイルが無い）。
 * @param {readonly string[]} names dist の直下の名前（ディレクトリを含む）
 * @returns {Finding[]}
 */
export function checkDistFiles(names) {
  /** @type {Finding[]} */
  const findings = [];
  if (!names.includes(DIST_HTML)) findings.push({ rule: 'LINT-01', level: 'error', message: 'dist/index.html が無い' });
  for (const name of names) {
    if (!DIST_ALLOWED_FILES.includes(name)) {
      const message = `dist に index.html と build-report.json 以外がある: ${name}`;
      findings.push({ rule: 'LINT-01', level: 'error', message });
    }
    if (/\.(?:png|jpe?g|gif|webp|avif|bmp|ico|svg|mp3|m4a|aac|ogg|oga|wav|flac|opus|mp4|webm|mov)$/i.test(name)) {
      findings.push({ rule: 'LINT-04', level: 'error', message: `dist に音声・画像のファイルがある: ${name}` });
    }
  }
  return findings;
}

/**
 * dist を検査する。
 * @param {{outDir: string, budget: import('./budget.mjs').SizeBudget}} options
 * @returns {Finding[]}
 */
export function checkDist({ outDir, budget }) {
  if (!existsSync(outDir)) return [{ rule: 'LINT-01', level: 'error', message: `dist が無い: ${outDir}` }];
  const names = readdirSync(outDir);
  const findings = checkDistFiles(names);
  if (names.includes(DIST_HTML)) {
    findings.push(...checkDistHtml(readFileSync(path.join(outDir, DIST_HTML), 'utf8'), { budget }));
  }
  return findings;
}

/** dist の検査で見る規則（表の行の順）。 */
const DIST_RULES = Object.freeze(['LINT-01', 'LINT-02', 'LINT-03', 'LINT-04', 'LINT-15']);

/**
 * 検査の結果を表にする。
 * @param {readonly Finding[]} findings
 * @returns {string}
 */
export function formatFindings(findings) {
  const lines = ['dist の検査（LINT-01〔dist の分〕・02・03・04・15）'];
  for (const rule of DIST_RULES) {
    const mine = findings.filter((f) => f.rule === rule);
    const verdict = mine.some((f) => f.level === 'error') ? '不合格' : mine.length > 0 ? '警告' : '合格';
    lines.push(`  ${rule}  ${verdict}`);
    for (const f of mine) lines.push(`    - ${f.level === 'error' ? '誤り' : '警告'}: ${f.message}`);
  }
  return lines.join('\n');
}

/**
 * 引数を読む。
 * @param {string[]} argv
 * @returns {{isDev: boolean, isCheckDist: boolean, shouldSkipBuild: boolean, outDir: string}}
 */
export function parseBuildArgs(argv) {
  const args = { isDev: false, isCheckDist: false, shouldSkipBuild: false, outDir: path.join(PROJECT_ROOT, 'dist') };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dev') args.isDev = true;
    else if (a === '--check-dist') args.isCheckDist = true;
    else if (a === '--no-build') args.shouldSkipBuild = true;
    else if (a === '--out') {
      const value = argv[++i];
      if (!value) throw new UsageError('--out の後に出力先が無い');
      args.outDir = path.resolve(value);
    } else throw new UsageError(`知らない引数: ${a}`);
  }
  if (args.isDev && args.isCheckDist) throw new UsageError('--check-dist は本番のビルドを検査する（--dev と一緒に使わない）');
  if (args.shouldSkipBuild && !args.isCheckDist) throw new UsageError('--no-build は --check-dist と一緒に使う');
  return args;
}

/**
 * ビルドの結果を短く表示する（guidelines §1.1: モジュールの大きさの上位 20 件）。
 * @param {BuildReport} report
 * @param {string} outDir
 * @returns {string}
 */
function formatReport(report, outDir) {
  const lines = [
    `ビルド完了（${report.dev ? '開発' : '本番'}）: ${path.join(outDir, DIST_HTML)}`,
    `  大きさ ${report.dist.rawBytes} バイト（gzip ${report.dist.gzipBytes}）  SHA-256 ${report.dist.sha256}`,
    `  buildTime ${report.buildTime}（${report.buildTimeSource}）  ` +
      `Node ${report.versions.node}・esbuild ${report.versions.esbuild}・zlib ${report.versions.zlib}`,
    `  サイズ予算（Phase${report.budget.phase}）: ${report.budget.verdict}`,
    ...report.budget.findings.map((f) => `    - ${f.level}: ${f.message}`),
    '  モジュールの大きさの上位:',
    ...report.modules.map((m) => `    ${String(m.bytes).padStart(8)}  ${m.path}`),
  ];
  return lines.join('\n');
}

/**
 * コマンドとして動かす。
 * @param {string[]} argv
 * @returns {Promise<number>} 終了コード
 */
async function main(argv) {
  const args = parseBuildArgs(argv);
  if (!args.isCheckDist) {
    const { report } = await build({ outDir: args.outDir, isDev: args.isDev });
    console.log(formatReport(report, args.outDir));
    return 0;
  }
  if (!args.shouldSkipBuild) await build({ outDir: args.outDir, isDev: false });
  const { phase } = await loadProjectInfo(PROJECT_ROOT);
  const findings = checkDist({ outDir: args.outDir, budget: sizeBudgetFor(phase) });
  console.log(formatFindings(findings));
  return findings.some((f) => f.level === 'error') ? 1 : 0;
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
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (e) => {
      console.error(e instanceof BuildError ? `ビルドの誤り: ${e.message}` : e);
      process.exitCode = e instanceof UsageError ? 2 : 1;
    },
  );
}

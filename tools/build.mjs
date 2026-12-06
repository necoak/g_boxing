// @ts-check
// ビルド（03 §10.2、guidelines §1.1・§4.2・§10、T1_spec §1.1・AC-T1a-02・03・05・11）。
// src/main.js を esbuild で IIFE 1 本に、src/styles/main.css を CSS 1 本にまとめ、src/index.html の差し込み口に入れて
// dist/index.html を 1 枚だけ作る（ほかに dist/build-report.json）。CSP の script-src はインラインの <script> の SHA-256。
//
// 使い方:
//   node tools/build.mjs                    本番のビルド
//   node tools/build.mjs --dev              開発のビルド（ライブリロードのスクリプトとそのハッシュ、connect-src 'self' を足す）。
//                                           既定の出力先は out/dev/（dist に書かない。開発用を配置しないため。SEC-07）
//   node tools/build.mjs --check-dist       本番をビルドしてから dist を検査する（npm run lint の ③。LINT-01〔dist の分〕〜04・15）
//   node tools/build.mjs --check-dist --no-build   今の dist をビルドし直さずに検査する（dist を手で壊して網を確かめるとき）
//   --out <dir>                             出力先（既定は dist。--dev のときは out/dev）
//
// 決定性: 読み込んだ文字列の改行は LF に直し（.gitattributes と二重に守る）、buildTime は SOURCE_DATE_EPOCH、
// 無ければ根の下を変えた最後のコミットの時刻（03 §10.2）。どちらも無いときは今の時刻を使わずに 0（1970-01-01）にし、
// 表示に警告を出す（AC-T1c-16）。buildTime は define の __BUILD_TIME__ で dist に埋める（読むのは src/config/build_info.js）。

import * as esbuild from 'esbuild';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { evaluateSizeBudget, sizeBudgetFor } from './budget.mjs';
import {
  BUILD_REPORT,
  DIST_ALLOWED_FILES,
  DIST_HTML,
  checkDist,
  formatFindings,
  sha256Base64,
} from './check_dist.mjs';
import { isMainEntry } from './entry.mjs';
import { ICON_SIZES, makeIcons } from './icon.mjs';

/** リポジトリの根（このファイルの 1 つ上）。 */
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** esbuild の target（guidelines §2.2、ADR-0007）。JS と CSS の両方に使う。 */
export const ESBUILD_TARGET = Object.freeze(['es2022', 'safari16.4', 'chrome120', 'edge120', 'firefox128']);

/** theme-color とマニフェストの色（04 §2 の --bg-0）。T4 で config/ui.js に移す。 */
export const THEME_COLOR = '#0D1016';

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
 * "</script" は "<\/script" にする（正規表現の "\/" はフラグなし・u・v のどれでも "/" と同じで、意味は変わらない）。
 * "<!--" は置き換えない（"<\!--" は u・v フラグの正規表現を構文の誤りにする）。残っていれば assembleHtml が止める。
 * @param {string} js
 * @returns {string}
 */
export function escapeInlineScript(js) {
  return js.replace(/<\/(script)/gi, '<\\/$1');
}

/** 開発のビルドの既定の出力先（根からの相対。03 §10.2・AC-T1a-11 の注。dist に書かない。SEC-07）。 */
export const DEV_OUT_DIR = 'out/dev';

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
 * esbuild の出力から、インラインの <script> の本文（開発のビルドはライブリロードが先）と CSP を作る。
 * ハッシュは "</script" を置き換えた後の本文で計算する（ブラウザが読む本文。AC-T1a-03）。
 * @param {string} js esbuild の出力
 * @param {{isDev: boolean}} options
 * @returns {{scripts: string[], csp: string}}
 */
export function inlineScriptsWithCsp(js, { isDev }) {
  const scripts = isDev ? [DEV_RELOAD_SCRIPT, escapeInlineScript(js)] : [escapeInlineScript(js)];
  return { scripts, csp: makeCsp(scripts.map(sha256Base64), { isDev }) };
}

/**
 * git を実行する（差し替えられるように関数で渡す）。
 * @typedef {(args: string[], cwd: string) => {status: number | null, stdout: string, stderr: string}} RunGit
 */

/**
 * git を動かす関数を作る（GIT_ で始まる変数〔フックの中の GIT_DIR など〕を外し、cwd の .git だけを見る。SEC-02・DET-03）。
 * @param {Record<string, string | undefined>} baseEnv
 * @returns {RunGit}
 */
export function runGitWith(baseEnv) {
  const env = Object.fromEntries(Object.entries(baseEnv).filter(([key]) => !/^GIT_/i.test(key)));
  return (args, cwd) => {
    const r = spawnSync('git', args, { cwd, env, encoding: 'utf8', windowsHide: true });
    const stderr = r.error ? String(r.error) : (r.stderr ?? '');
    return { status: r.error ? null : r.status, stdout: r.stdout ?? '', stderr };
  };
}

/** @typedef {'SOURCE_DATE_EPOCH' | 'git' | 'none'} BuildTimeSource buildTime の出どころ（none は 0 にしたとき） */
/** どちらも無いときの buildTime（0 秒。今の時刻にすると同じソースから同じ dist ができなくなるため。AC-T1c-16）。 */
export const BUILD_TIME_NONE_ISO = '1970-01-01T00:00:00.000Z';
const BUILD_TIME_NONE_WARNING = '  警告: buildTime を決められなかった（SOURCE_DATE_EPOCH も根の下を変えたコミットも無い）。' +
  '0（1970-01-01）を埋めた。SOURCE_DATE_EPOCH を指定するか、コミットのある git のリポジトリの中でビルドする';

/**
 * buildTime を決める（03 §10.2、AC-T1c-16）: ① SOURCE_DATE_EPOCH（整数の秒）② 無ければ、根で実行した
 * git log -1 --format=%ct -- .（根の下を変えた最後のコミット。外側のリポジトリの時刻を拾わない）③ どちらも無ければ 0
 * （source は 'none'。表示の警告は formatReport）。SOURCE_DATE_EPOCH が整数の秒でなければ BuildError。
 * @param {{root: string, env: Record<string, string | undefined>, runGit?: RunGit}} options
 * @returns {{iso: string, source: BuildTimeSource}}
 */
export function resolveBuildTime({ root, env, runGit = runGitWith(process.env) }) {
  const raw = env.SOURCE_DATE_EPOCH;
  if (raw !== undefined && raw !== '') {
    if (!/^\d{1,12}$/.test(raw)) throw new BuildError(`SOURCE_DATE_EPOCH が 0 以上の整数の秒でない: ${raw}`);
    return { iso: new Date(Number(raw) * 1000).toISOString(), source: 'SOURCE_DATE_EPOCH' };
  }
  const r = runGit(['log', '-1', '--format=%ct', '--', '.'], root);
  const out = r.status === 0 ? r.stdout.trim() : '';
  if (!/^\d{1,12}$/.test(out)) return { iso: BUILD_TIME_NONE_ISO, source: 'none' };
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
  for (const s of scripts) {
    if (/<\/script/i.test(s)) throw new BuildError('スクリプトに "</script" が残っている');
    const at = s.indexOf('<!--');
    if (at !== -1) {
      throw new BuildError(
        `スクリプト（esbuild の出力）に "<!--" がある（…${s.slice(Math.max(0, at - 30), at + 10)}…）。` +
          'HTML のパーサーがスクリプトの終わりを取り違えうるので止める（置き換えは u・v フラグの正規表現を壊す。03 §10.2 の 3）。' +
          "文字列は ['<', '!--'].join('')、正規表現は /<[!]--/ のように書く（'<' + '!--' は esbuild が 1 つの文字列に戻す）",
      );
    }
  }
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
 * @property {BuildTimeSource} buildTimeSource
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
  const { scripts, csp } = inlineScriptsWithCsp(js, { isDev });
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

/**
 * 引数を読む。
 * @param {string[]} argv
 * @returns {{isDev: boolean, isCheckDist: boolean, shouldSkipBuild: boolean, outDir: string}}
 */
export function parseBuildArgs(argv) {
  const args = { isDev: false, isCheckDist: false, shouldSkipBuild: false, outDir: '' };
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
  if (args.outDir === '') args.outDir = path.join(PROJECT_ROOT, args.isDev ? DEV_OUT_DIR : 'dist');
  return args;
}

/**
 * ビルドの結果を短く表示する（guidelines §1.1: モジュールの大きさの上位 20 件）。buildTime を決められず 0 にしたときは
 * 警告の行を足す（AC-T1c-16）。
 * @param {BuildReport} report
 * @param {string} outDir
 * @returns {string}
 */
export function formatReport(report, outDir) {
  const lines = [
    `ビルド完了（${report.dev ? '開発' : '本番'}）: ${path.join(outDir, DIST_HTML)}`,
    `  大きさ ${report.dist.rawBytes} バイト（gzip ${report.dist.gzipBytes}）  SHA-256 ${report.dist.sha256}`,
    `  buildTime ${report.buildTime}（${report.buildTimeSource}）  ` +
      `Node ${report.versions.node}・esbuild ${report.versions.esbuild}・zlib ${report.versions.zlib}`,
    ...(report.buildTimeSource === 'none' ? [BUILD_TIME_NONE_WARNING] : []),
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

if (isMainEntry(import.meta.url)) {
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

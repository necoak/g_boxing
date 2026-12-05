// @ts-check
// dist の検査（npm run lint の ③。LINT-01〔dist の分〕・02・03・04・15。T1_spec §1.4、guidelines §4.1 N2・§4.2・§10）。
// tools/build.mjs から分けた（SPEC-08）。build.mjs と check.mjs が import し、ここは字句の部品（check_lex.mjs）だけを import
// する。外部通信の禁止の一覧（LINT-01）は dist とソース（check.mjs）の検査でここの 1 つの定数を共有する。CSP の期待値
// （CSP_TEMPLATES）は、ビルドが書く側（build.mjs の makeCsp）と別に持つ（SEC-04）。

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { evaluateSizeBudget } from './budget.mjs';
import { jsRuntimeView, scanJs, stripHtmlComments } from './check_lex.mjs';
import { ICON_SIZES, inspectPng } from './icon.mjs';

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
 * 文字列（UTF-8）の SHA-256 を base64 で返す（CSP のハッシュの形）。
 * @param {string} text
 * @returns {string}
 */
export function sha256Base64(text) {
  return createHash('sha256').update(text, 'utf8').digest('base64');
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
 * 外部通信の禁止の一覧（LINT-01。guidelines §4.1 N2 v1.5 を正とする。dor_backlog DATA-12 の分を含む）。
 * **dist の検査（checkExternal）とソースの検査（tools/check.mjs の LINT-01）で、この 1 つの定数を共有する**。
 * - WebRTC は接頭辞つき（webkitRTCPeerConnection など）も拾うので、先頭に語の区切りを求めない（SEC-01）。
 * - 'stun:' などは引用符で始まる文字列だけを見る（オブジェクトのキーの turn: などを誤って拾わない）。
 * - 画面の遷移（SEC-03）: open( は素の呼び出しと window.・self. などの付いたもの（ほかのオブジェクトの open、open の
 *   宣言・メソッドの定義は対象外）。location は直接の代入（window. などの付いたものも）と、別の URL へ移る項目への代入。
 * - 書き方の違いも拾う（T1a-2 のレビュー AC-01・BREAK-01・SEC-02）: 前置きの重なり（window.parent.location =）と
 *   document.defaultView. の前置き、"?." の形（window?.open(・fetch?.( など）、呼び出さない参照（window.open.call・
 *   const o = window.open）、代入の演算子 +=・&&=・||=・??=、location['href'] =。
 * - DOM で作る meta refresh（N2 ②。SEC-05）: httpEquiv の語と、引用符で囲んだ http-equiv（大文字・小文字を問わない）。JS の
 *   ための行だが HTML・CSS にも当たる（テンプレートの <meta http-equiv="…"> は引用符で囲まないので当たらない）。
 * @type {ReadonlyArray<readonly [RegExp, string]>}
 */
export const EXTERNAL_FORBIDDEN = (() => {
  const dot = String.raw`\s*\??\.\s*`; // "." か "?."
  const assign = String.raw`\s*(?:\+|&&|\|\||\?\?)?=(?![=>])`; // =・+=・&&=・||=・??=（== と => は除く）
  const urlParts = '(?:href|protocol|host|hostname|port|pathname|search)';
  const winLike = '(?:window|self|globalThis|top|parent|defaultView)'; // defaultView は document.defaultView（SEC-02）
  /** @type {ReadonlyArray<readonly [RegExp, string]>} */
  const table = [
    [new RegExp(String.raw`\bfetch\s*(?:\?\.\s*)?\(|\bfetch${dot}(?:call|apply|bind)\b`), 'fetch('],
    [/\bXMLHttpRequest\b/, 'XMLHttpRequest'],
    [/\bWebSocket\b/, 'WebSocket'],
    [/\bEventSource\b/, 'EventSource'],
    [/\bsendBeacon\b/, 'sendBeacon'],
    [/\bimportScripts\b/, 'importScripts'],
    [/\bimport\s*\(/, '動的 import('],
    [/\bnew\s+Worker\s*\(/, 'new Worker('],
    [new RegExp(String.raw`\bnavigator${dot}serviceWorker\b`), 'navigator.serviceWorker'],
    [
      new RegExp(
        String.raw`(?<![\w$.])(?<!\bfunction\s+)open\s*` +
          String.raw`(?:\?\.\s*\(|\((?![^()\n]*\)[ \t]*\{)|\.\s*(?:call|apply|bind)\b)` +
          String.raw`|\b${winLike}${dot}open\b`,
      ),
      'open(',
    ],
    [new RegExp(String.raw`\blocation${dot}(?:assign|replace)\b`), 'location.assign/replace('],
    [
      new RegExp(
        String.raw`\blocation${dot}${urlParts}${assign}` +
          String.raw`|\blocation\s*(?:\?\.\s*)?\[\s*(['"${'`'}])${urlParts}\1\s*\]${assign}`,
      ),
      'location.href = など',
    ],
    [
      new RegExp(String.raw`(?<![\w$.])(?:(?:window|document|self|top|parent|globalThis|defaultView)${dot})*location${assign}`),
      'location への代入',
    ],
    [/<a\b[^>]*\bhref\s*=\s*["']?\s*https?:/i, '<a href="http'],
    [/<form\b/i, '<form'],
    [/<iframe\b/i, '<iframe'],
    [
      /<link\b[^>]*\brel\s*=\s*["']?(?:preconnect|dns-prefetch|prefetch|preload|modulepreload)\b/i,
      '<link rel=preconnect 等',
    ],
    [/<meta\b[^>]*\bhttp-equiv\s*=\s*["']?\s*refresh\b/i, '<meta http-equiv="refresh"'],
    [/RTCPeerConnection/, 'RTCPeerConnection'],
    [/RTCDataChannel/, 'RTCDataChannel'],
    [new RegExp(String.raw`\bnavigator${dot}mediaDevices\b`), 'navigator.mediaDevices'],
    [/["'`](?:stuns?|turns?|mailto|sms|tel):/i, "'stun:'・'stuns:'・'turn:'・'turns:'・'mailto:'・'sms:'・'tel:'"],
    [/\bhttpEquiv\b|(["'`])http-equiv\1/i, 'httpEquiv・"http-equiv"（DOM で作る meta refresh）'],
  ];
  return Object.freeze(table);
})();

/**
 * URL の形（guidelines §4.1 N2 ③）: http:・https:・ws:・wss: の後に区切り（空白・引用符・<・>・)）でない文字が 1 つ以上続くもの。
 * "//" の無い形・"\" を使う形も拾う（URL の解析は特別なスキームの "\" を "/" と同じに読む）。素の 'https:' は許す。
 */
const URL_WITH_SCHEME = /\b(?:https?|wss?):[^\s"'`<>)]+/gi;
/**
 * プロトコル省略の URL: "/" か "\" が 2 つ以上続いた後のホスト（"//ホスト"・"\\ホスト"・"/\ホスト"・"\/ホスト"。URL の解析は
 * 特別なスキームの "\" を "/" と同じに読む）。**実際の文字で数える**: JS の本文は jsRuntimeView で実行時の文字にしてから
 * 当て（"\\d" は実行時の 1 文字なので当たらない）、HTML と CSS は書いたとおりに当てる（T1a-3 ②。N2 ③ の注）。
 * ホストはドットの無いもの・IPv6・%エンコード・下線・全角も拾う（SEC-06）。前の文字が語・"/"・"\" のとき（"a//b"）と、
 * "https:" などの直後（URL_WITH_SCHEME が数える）は数えず、ほかのスキームの後（intent:// など）は数える（SEC-03）。日本語の
 * 文の "//" の直後に文字が続くと当たる（誤検知の側。当たったら "//" の後に空白を入れる）。
 */
const SCHEMELESS_HOST = new RegExp(
  String.raw`(?<![\w/\\])(?<!\b(?:https?|wss?):)` +
    String.raw`([\/\\]{2,}(?:\[[0-9a-f:.]+\]|[\w%\u0080-\uffff-]+(?:\.[\w%\u0080-\uffff-]+)*))`,
  'gi',
);

/**
 * base64 の data: URI の中身を同じ長さの "A" で隠す（"+//8A" を "//ホスト" と拾わない。中は URL として読まれない）。
 * @param {string} text
 * @returns {string}
 */
function maskBase64Payloads(text) {
  return text.replace(/(;base64,)([A-Za-z0-9+/=]+)/gi, (_, head, body) => head + 'A'.repeat(body.length));
}

/**
 * 外部通信の禁止の一覧（API・入口の行）を text に、URL の形を urlText に当てる（LINT-01。dist とソースの共通の部分）。
 * @param {string} text dist の HTML か復号した data: URI、またはソース（JS は正規表現の中身を残した実行時の文字）
 * @param {{skipLabels?: readonly string[], urlText?: string}} [options] skipLabels は数えない一覧の名前（開発のビルドの
 *   EventSource）。urlText は text と位置のそろった形（JS は正規表現の中身を空白にした形。BREAK-02・SEC-01）
 * @returns {{index: number, message: string}[]} index は text の中の位置
 */
export function scanExternal(text, { skipLabels = [], urlText = text } = {}) {
  /** @type {{index: number, message: string}[]} */
  const hits = [];
  for (const [re, label] of EXTERNAL_FORBIDDEN) {
    if (skipLabels.includes(label)) continue;
    for (const m of text.matchAll(new RegExp(re.source, `${re.flags}g`))) {
      hits.push({ index: m.index ?? 0, message: `外部へ出る API・入口がある: ${label}` });
    }
  }
  const masked = maskBase64Payloads(urlText);
  for (const m of masked.matchAll(URL_WITH_SCHEME)) {
    const index = m.index ?? 0;
    const url = urlText.slice(index, index + m[0].length);
    if (!ALLOWED_NAMESPACE_URLS.includes(url)) hits.push({ index, message: `外部 URL がある: ${url.slice(0, 120)}` });
  }
  for (const m of masked.matchAll(SCHEMELESS_HOST)) {
    const index = (m.index ?? 0) + m[0].length - m[1].length;
    hits.push({ index, message: `プロトコル省略の外部 URL がある: ${m[1].slice(0, 120)}` });
  }
  return hits.sort((a, b) => a.index - b.index);
}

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

/** インラインの <script>（開きのタグ・本文・閉じのタグ）。 */
const SCRIPT_RE = /(<script\b([^>]*)>)([\s\S]*?)(<\/script\s*>)/gi;

/**
 * インラインの <script> の本文を出てくる順に並べる。
 * @param {string} html
 * @returns {{attrs: Record<string, string>, body: string}[]}
 */
export function inlineScripts(html) {
  return [...html.matchAll(SCRIPT_RE)].map((m) => ({ attrs: parseAttrs(m[2]), body: m[3] }));
}

/**
 * LINT-01（dist の分）: 外部 URL・外部へ出る API が無い（開発のビルドはライブリロードの EventSource だけを許す）。
 * script の本文は実行時の文字（jsRuntimeView。API の行は正規表現の中身を残した形）で、HTML の部分・復号した data: URI・script
 * のコメント（配る物に残る。"//" などの印は除く）は書いたとおりに当てる（AC-05・SEC-01）。分けきれない script は誤りにする。
 * @param {string} html
 * @param {{isDev: boolean}} options
 * @returns {Finding[]}
 */
function checkExternal(html, { isDev }) {
  /** @type {Finding[]} */
  const findings = [];
  /** @param {string} message */
  const error = (message) => findings.push({ rule: 'LINT-01', level: 'error', message });
  const { decoded, errors } = decodeTextDataUris(html);
  for (const message of errors) error(message);
  const scripts = /** @type {[string, string][]} API の行を当てる形と URL の形を当てる形の組 */ ([]);
  const whole = (/** @type {string} */ t) => /** @type {[string, string]} */ ([t, t]);
  const outside = html.replace(SCRIPT_RE, (_, open, _attrs, body, close) => {
    const lex = scanJs(body);
    const view = jsRuntimeView(body, lex);
    for (const p of view.problems) error(`インラインの <script> の本文を字句に分けきれない: ${p.message}`);
    const comments = lex.comments.map((c) => c.text.replace(/^\/[/*]|\*\/$/g, (m) => ' '.repeat(m.length)));
    scripts.push([view.withRegex, view.text], ...comments.map(whole));
    return open + close;
  });
  const seen = /** @type {Set<string>} */ (new Set());
  for (const [text, urlText] of [whole(outside), ...scripts, ...decoded.map(whole)]) {
    for (const { message } of scanExternal(text, { skipLabels: isDev ? ['EventSource'] : [], urlText })) {
      if (seen.has(message)) continue; // 同じ誤りは 1 回だけ出す
      seen.add(message);
      findings.push({ rule: 'LINT-01', level: 'error', message });
    }
  }
  return findings;
}

/**
 * LINT-02: <meta charset> が最初、CSP が 2 番目でどの script・style・link よりも前、文字列が本番と完全に一致し、
 * インラインの <script> の本文に U+0000・"<!--" が無く、script-src のハッシュが本文の SHA-256 と一致する。
 * @param {string} html
 * @param {{isDev: boolean}} options
 * @returns {Finding[]}
 */
function checkCsp(html, { isDev }) {
  /** @type {Finding[]} */
  const findings = [];
  /** @param {string} message */
  const error = (message) => findings.push({ rule: 'LINT-02', level: 'error', message });
  // コメントは HTML のパーサーと同じ読み方で空白にしてから見る（位置は変えない。SEC-01）
  const visible = stripHtmlComments(html);
  const headMatch = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(visible);
  if (!headMatch) {
    error('<head> が無い');
    return findings;
  }
  // パースした後に CSP のメタが本当に head の子になるか（SEC-02）。HTML のパーサーは、<head> より前の要素・文字や、
  // head の中で CSP のメタより前にある文字（U+200B なども）で head を閉じ、CSP のメタを body に入れて無効にする。
  // 読み飛ばされるのは ASCII の空白・コメント・<!doctype>・<html>（<head> の前）と、ASCII の空白・コメント（head の中）だけ。
  const beforeHead = visible
    .slice(0, headMatch.index)
    .replace(/<!doctype\b[^>]*>/i, '')
    .replace(/<html\b[^>]*>/i, '');
  if (/[^\t\n\f\r ]/.test(beforeHead)) {
    error('<head> より前に要素か文字がある（パーサーが head を閉じ、CSP のメタが body に入って効かない）');
  }
  const cspInHead = /<meta\b[^>]*\bhttp-equiv\s*=\s*["']?content-security-policy\b/i.exec(headMatch[1]);
  if (cspInHead) {
    const beforeCsp = headMatch[1].slice(0, cspInHead.index).replace(/<meta\b[^>]*\bcharset\b[^>]*>/i, '');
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
  // 本文の U+0000 は HTML のパーサーが U+FFFD に置き換えてハッシュが合わなくなり、"<!--" はパーサーがスクリプトの
  // 終わりを取り違えうる（CR と同じく、ハッシュを計算した本文とブラウザが読む本文がずれる。SEC-05）
  scripts.forEach((s, i) => {
    if (s.body.includes('\0')) error(`インラインの <script>（${i + 1} 本目）の本文に U+0000 がある（ハッシュが合わなくなる）`);
    if (s.body.includes('<!--')) {
      error(`インラインの <script>（${i + 1} 本目）の本文に "<!--" がある（パーサーがスクリプトの終わりを取り違えうる）`);
    }
  });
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

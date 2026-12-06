// @ts-check
// 外部通信の禁止の一覧と照合（LINT-01。T1_spec §1.4、guidelines §4.1 N2）。T1a-4 ① で tools/check_dist.mjs から分けた
// （T1a-3 のレビュー §5 の M。check_dist.mjs がちょうど 600 行だったため。振る舞いは変えていない）。
// 外部通信の禁止の一覧（LINT-01）は、dist の検査（tools/check_dist.mjs の checkExternal）とソースの検査（tools/check.mjs）で、
// ここの 1 つの定数を共有する。check_dist.mjs と check.mjs が import し、ここは字句の部品（check_lex.mjs・check_html.mjs）
// だけを import する（逆向きの import はしない）。
// T1a-4 ② で網を足した（T1_spec §1.1 の T1a-4 ②）: JS の本文の形の和（jsExternalHits。A のタグ付きのテンプレートの戻した形、
// C のリテラルごとの TAB・LF・CR を除いた形、J の正規表現の中の "/" を "/" と読む形）、HTML の部分の形の和
// （htmlExternalHits。B の文字参照を戻した形と一覧の外の名前の参照、C の属性値）、E の URL の部品への代入（urlPartAssignments）。
// どれも、今までの形を置き換えず、形を足して同じ当たりを 1 つにする（形の和）。
// T1a-5a ⓪（DEF-005）: htmlExternalHits で、meta refresh を字句の規則で読んだタグの属性でも見る（src と dist）。
// src の .html の 2 つの読み方の和は tools/check.mjs（uniqueHits をここから使う）。

import { blankHtmlTexts, readHtmlTagsEverywhere, stripHtmlComments } from './check_html.mjs';
import { cookJs, isCookableTemplate, jsRuntimeView, scanJs, subscriptKeys } from './check_lex.mjs';

/** 外部 URL の検査で許す名前空間の URL（guidelines §4.1 N2）。 */
export const ALLOWED_NAMESPACE_URLS = Object.freeze([
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/1999/xhtml',
]);

/** meta refresh の一覧の名前（行の正規表現と、htmlExternalHits のタグの読み〔T1a-5a ⓪〕で同じ文言にする）。 */
const META_REFRESH_LABEL = '<meta http-equiv="refresh"';

/**
 * 外部通信の禁止の一覧（LINT-01。guidelines §4.1 N2 v1.5 を正とする。dor_backlog DATA-12 の分を含む）。
 * **dist の検査（checkExternal）とソースの検査（tools/check.mjs の LINT-01）で、この 1 つの定数を共有する**。
 * - WebRTC は接頭辞つき（webkitRTCPeerConnection など）も拾うので、先頭に語の区切りを求めない（SEC-01）。
 * - 'stun:' などは引用符で始まる文字列だけを見る（オブジェクトのキーの turn: などを誤って拾わない）。
 * - 画面の遷移（SEC-03）: open( は素の呼び出しと window.・self.・globalThis.・top.・parent. の付いたもの
 *   （indexedDB.open( などほかのオブジェクトの open と、function open( の宣言・open(){…} のメソッドの定義は対象外）。
 *   location は直接の代入
 *   （window.・document.・self.・top.・parent.・globalThis. の付いたものも）と、別の URL へ移る項目への代入。
 * - 書き方の違いも拾う（T1a-2 のレビュー AC-01・BREAK-01・SEC-02）: 前置きの重なり（window.parent.location =）と
 *   document.defaultView. の前置き、
 *   "?." の形（window?.open(・open?.(・fetch?.(・location?.assign(・navigator?.serviceWorker）、呼び出さない参照
 *   （window.open.call・const o = window.open・location.replace.call）、代入の演算子 +=・&&=・||=・??=、
 *   location['href'] =。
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
    [/<meta\b[^>]*\bhttp-equiv\s*=\s*["']?\s*refresh\b/i, META_REFRESH_LABEL],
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
 * ホストはドットの無いもの・IPv6 のリテラル・%エンコード・下線・全角も拾う（URL の解析ではどれも外のホストになる。SEC-06）。
 * 前の文字が語・"/"・"\" のとき（"a//b"）と、URL_WITH_SCHEME が数える "https:" などの直後は
 * 数えない。ほかのスキームの後（`${s}://`・intent://・googlechromes:// など）は数える（SEC-03）。
 * ホストに ASCII の外の文字を許すので、日本語の文の中の "//" の直後に文字が続くと当たる（誤検知の側に倒れる。
 * 当たったら文言の "//" の後に空白を入れる）。
 */
const SCHEMELESS_HOST = new RegExp(
  String.raw`(?<![\w/\\])(?<!\b(?:https?|wss?):)` +
    String.raw`([\/\\]{2,}(?:\[[0-9a-f:.]+\]|[\w%\u0080-\uffff-]+(?:\.[\w%\u0080-\uffff-]+)*))`,
  'gi',
);

/**
 * base64 の data: URI の中身を同じ長さの "A" で隠す（"+//8A" のような並びを "//ホスト" と誤って拾わないため。
 * 位置は変えない）。base64 の中は URL として読まれない。
 * @param {string} text
 * @returns {string}
 */
function maskBase64Payloads(text) {
  return text.replace(/(;base64,)([A-Za-z0-9+/=]+)/gi, (_, head, body) => head + 'A'.repeat(body.length));
}

/**
 * 外部通信の禁止の一覧（API・入口の行）を text に、URL の形を urlText に当てる（LINT-01。dist とソースの共通の部分）。
 * @param {string} text dist の HTML か復号した data: URI、またはソース（JS は正規表現の中身を残した実行時の文字）
 * @param {{skipLabels?: readonly string[], urlText?: string, api?: boolean, schemeless?: boolean}} [options]
 *   skipLabels は数えない一覧の名前（開発のビルドの EventSource）。urlText は text と位置のそろった形（JS は正規表現の中身を
 *   空白にした形。BREAK-02・SEC-01）。api が偽なら API・入口の行を当てない（T1a-4 の C は URL の形の行だけ）。schemeless が
 *   偽ならスキームの無い "//ホスト" の行を当てない（T1a-4 の J。正規表現の中では見ない）
 * @returns {{index: number, message: string}[]} index は text の中の位置
 */
export function scanExternal(text, { skipLabels = [], urlText = text, api = true, schemeless = true } = {}) {
  /** @type {{index: number, message: string}[]} */
  const hits = [];
  for (const [re, label] of api ? EXTERNAL_FORBIDDEN : []) {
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
  for (const m of schemeless ? masked.matchAll(SCHEMELESS_HOST) : []) {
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

/** インラインの <script>（開きのタグ・本文・閉じのタグ）。 */
export const SCRIPT_RE = /(<script\b([^>]*)>)([\s\S]*?)(<\/script\s*>)/gi;

/**
 * LINT-01（dist の分）: 外部 URL・外部へ出る API が無い（開発のビルドはライブリロードの EventSource だけを許す）。
 * script の本文は実行時の文字（jsRuntimeView。API の行は正規表現の中身を残した形）で、HTML の部分・復号した data: URI・script
 * のコメント（配る物に残る。"//" などの印は除く）は書いたとおりに当てる（AC-05・SEC-01）。分けきれない script は誤りにする。
 * T1a-4 ②: script の本文はソースと同じ形の和（jsExternalHits。A・C・J）、HTML の部分（script の外）は htmlExternalHits
 * （B・C。文字参照を戻すのは style の外だけ）でも見る。
 * @param {string} html
 * @param {{isDev: boolean}} options
 * @returns {{rule: 'LINT-01', level: 'error', message: string}[]}
 */
export function checkExternal(html, { isDev }) {
  /** @type {{rule: 'LINT-01', level: 'error', message: string}[]} */
  const findings = [];
  /** @param {string} message */
  const error = (message) => findings.push({ rule: 'LINT-01', level: 'error', message });
  const { decoded, errors } = decodeTextDataUris(html);
  for (const message of errors) error(message);
  const skipLabels = isDev ? ['EventSource'] : [];
  /** @type {{index: number, message: string}[][]} 当たりの並び（形ごと。後で同じ文言を 1 つにする） */
  const groups = [];
  const outside = html.replace(SCRIPT_RE, (_, open, _attrs, body, close) => {
    const lex = scanJs(body);
    for (const p of lex.problems) error(`インラインの <script> の本文を字句に分けきれない: ${p.message}`);
    groups.push(jsExternalHits(body, lex, { skipLabels }));
    const comments = lex.comments.map((c) => c.text.replace(/^\/[/*]|\*\/$/g, (m) => ' '.repeat(m.length)));
    groups.push(...comments.map((t) => scanExternal(t, { skipLabels })));
    return open + close;
  });
  groups.unshift(htmlExternalHits(outside, { skipLabels }));
  // SCRIPT_RE は属性値の中の "<script" からも本文を切り出す（その後の HTML が LINT-01 の HTML の部分から抜ける）ので、
  // HTML の字句の規則で読んだ script の中身だけを空白にした形にも当てる（形の和。T1a-4 のレビュー SEC-02）
  groups.push(htmlExternalHits(blankHtmlTexts(html, ['script']), { skipLabels }));
  groups.push(...decoded.map((t) => scanExternal(t, { skipLabels })));
  const seen = /** @type {Set<string>} */ (new Set());
  for (const { message } of groups.flat()) {
    if (seen.has(message)) continue; // 同じ誤りは 1 回だけ出す
    seen.add(message);
    findings.push({ rule: 'LINT-01', level: 'error', message });
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// T1a-4 ② の網（形の和）: JS の本文（A・C・J）、HTML の部分（B・C）、URL の部品への代入（E）
// ---------------------------------------------------------------------------------------------

/**
 * 当たりを位置の順に並べ、同じ位置の同じ文言を 1 つにする（形の和で、同じ所を 2 回数えない）。
 * @param {{index: number, message: string}[]} hits
 * @returns {{index: number, message: string}[]}
 */
export function uniqueHits(hits) {
  const seen = /** @type {Set<string>} */ (new Set());
  return hits
    .filter((h) => {
      const key = `${h.index}\n${h.message}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.index - b.index);
}

/** URL の解析が除く文字（TAB・LF・CR。T1a-4 の C）。 */
const URL_STRIPPED = /[\t\n\r]/g;

/**
 * LINT-01 の JS の本文（src の .js・.mjs と dist のインラインの script）: 次の形の和に一覧を当てる。
 * - ② の前の形: API・入口の行は正規表現の中身を残した実行時の文字（jsRuntimeView の withRegex）、URL の形は正規表現の中身を
 *   除いた形（text）。タグ付きのテンプレートは書いたとおり。
 * - A: タグ付きのテンプレートを戻した形（タグの関数は戻した文字も受け取る。戻せないもの〔\xZZ・\u{110000} など〕は
 *   書いたとおりのまま。例外は出さない）。String.raw の中のエスケープも落ちる（誤検知の側として受け入れる。m-19）。
 * - C: 文字列とテンプレートの文字の部分の値（リテラルごと。タグ付きは書いたとおりと戻した形）から TAB・LF・CR を除いた形に、
 *   URL の形の行だけを当てる（URL の解析が除くため。リテラルをまたいでは除かない）。位置はリテラルの始まり。
 * - J: 正規表現の中身の "\" と英数字でない 1 文字を、その文字と読んだ形に、API・入口の行とスキーム付きの URL の行を当てる
 *   （/https:\/\/evil.example/・/fetch\(/ が落ちる）。スキームの無い "//ホスト" の行は当てない（/\/\// の誤検知を避ける）。
 *   位置は正規表現の始まり。
 * @param {string} src
 * @param {import('./check_lex.mjs').JsView} [view] scanJs(src) の結果
 * @param {{skipLabels?: readonly string[]}} [options]
 * @returns {{index: number, message: string}[]} index は src の中の位置
 */
export function jsExternalHits(src, view = scanJs(src), { skipLabels = [] } = {}) {
  /** @type {{index: number, message: string}[]} */
  const hits = [];
  /** @param {{index: number, message: string}[]} list @param {(index: number) => number} toSource */
  const put = (list, toSource) => {
    for (const h of list) hits.push({ index: toSource(h.index), message: h.message });
  };
  const forms = [jsRuntimeView(src, view)];
  if (view.literals.some((lit) => lit.isTagged)) forms.push(jsRuntimeView(src, view, { cookTagged: true })); // A
  for (const f of forms) put(scanExternal(f.withRegex, { skipLabels, urlText: f.text }), f.toSource);
  for (const lit of view.literals) {
    const raw = src.slice(lit.start, lit.end);
    const values = lit.isTagged ? [raw, ...(isCookableTemplate(raw) ? [cookJs(raw).text] : [])] : [cookJs(raw).text];
    for (const value of values) {
      if (value.search(URL_STRIPPED) === -1) continue; // 除く文字が無ければ、上の形と同じ
      put(scanExternal('', { urlText: value.replace(URL_STRIPPED, ''), api: false }), () => lit.start); // C
    }
  }
  for (const r of view.regexes) {
    const body = src.slice(r.start + 1, r.end - r.flags.length - 1).replace(/\\([^A-Za-z0-9])/g, '$1');
    // 中身を残した形が同じ正規表現の中で同じ文言を数えていれば、足さない（1 か所に 1 件）
    const isKnown = (/** @type {string} */ m) => hits.some((h) => h.message === m && h.index >= r.start && h.index < r.end);
    put(scanExternal(body, { skipLabels, schemeless: false }).filter((h) => !isKnown(h.message)), () => r.start); // J
  }
  return uniqueHits(hits);
}

/**
 * HTML の名前の文字参照のうち戻すもの（T1a-4 の B。一覧はこれで閉じる。ほかの名前の参照〔"&" と英字 1 字・英数字 0 字以上・
 * ";"〕は、知らない参照で抜けないように LINT-01 の誤り）。";" の無い古い名前の参照（&amp など）は URL に効く文字を作らないので
 * 見ない。
 */
export const HTML_NAMED_REFERENCES = /** @type {Readonly<Record<string, string>>} */ (
  Object.freeze({
    ...{ sol: '/', bsol: '\\', colon: ':', period: '.', Tab: '\t', NewLine: '\n', quest: '?', num: '#', commat: '@' },
    ...{ equals: '=', lpar: '(', rpar: ')', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' },
  })
);

/**
 * HTML の文字参照を 1 回だけ戻す（ブラウザと同じ。"&amp;#47;" は "&#47;" になり、もう一度は戻さない）。数値の参照
 * （&#NN;・&#xHH;・&#XHH;。最後の ";" の無い形も）と、HTML_NAMED_REFERENCES の名前の参照を戻す。
 * @param {string} text
 * @returns {{text: string, from: number[], unknown: {index: number, name: string}[]}} from は戻した形の UTF-16 の単位ごとの
 *   text の中の位置。unknown は一覧の外の名前の参照（戻さずに残す）
 */
export function decodeHtmlReferences(text) {
  let out = '';
  /** @type {number[]} */
  const from = [];
  /** @type {{index: number, name: string}[]} */
  const unknown = [];
  /** @param {string} s @param {number} at @param {boolean} isOne s 全体を at の 1 か所から来たとするか */
  const put = (s, at, isOne) => {
    out += s;
    for (let n = 0; n < s.length; n++) from.push(isOne ? at : at + n);
  };
  let last = 0;
  for (const m of text.matchAll(/&#[xX]([0-9a-fA-F]+);?|&#([0-9]+);?|&([A-Za-z][A-Za-z0-9]*);/g)) {
    const at = m.index ?? 0;
    if (m[3] !== undefined && !Object.hasOwn(HTML_NAMED_REFERENCES, m[3])) {
      unknown.push({ index: at, name: m[0] });
      continue;
    }
    const point = m[3] === undefined ? parseInt(m[1] ?? m[2], m[1] === undefined ? 10 : 16) : -1;
    const isBad = point === 0 || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff);
    const decoded = m[3] === undefined ? (isBad ? '\ufffd' : String.fromCodePoint(point)) : HTML_NAMED_REFERENCES[m[3]];
    put(text.slice(last, at), last, false);
    put(decoded, at, true);
    last = at + m[0].length;
  }
  put(text.slice(last), last, false);
  return { text: out, from, unknown };
}

/**
 * LINT-01 の HTML の部分（src の .html と、dist の script の外）: 次の形の和に一覧を当てる。
 * - ② の前の形: 書いたとおり（html をそのまま）。
 * - B: コメントと <script>・<style> の中身を空白にし、文字参照を戻した形（decodeHtmlReferences。ブラウザも script と style の
 *   中身は戻さない）。一覧の外の名前の参照は誤り。コメントと script・style の範囲は、HTML の字句の規則どおりに左から読む
 *   （check_html.mjs の stripHtmlComments・blankHtmlTexts。属性値の中の "<!--"・"<style>"・"<script>" は始まりにしない。
 *   最初の svg・math・noscript の開きのタグから後は空白にしない。SEC-02）。
 * - C: B の形の属性値（値ごと）から TAB・LF・CR を除いた形に、URL の形の行だけを当てる。位置は属性の "="。属性値は、B の形の
 *   どの "<" からもタグを字句の規則どおりに読んで取る（readHtmlTagsEverywhere。noscript などの中も読む）。
 * - T1a-5a ⓪（DEF-005）: CSP が止めない meta refresh は、受け取った html のどの "<" からもタグを字句の規則どおりに読み
 *   （readHtmlTagsEverywhere。属性値の中の "<!--…-->"・">" を越えて読む）、名前が meta で、http-equiv の値（文字参照を戻し、
 *   前後の ASCII の空白を除く）が大文字・小文字を区別せずに refresh のタグを、タグの始まりの位置に行の正規表現と同じ文言で
 *   数える（行の正規表現の当たりも位置はタグの始まりなので、1 つのタグで 1 件）。受け取る html は今のまま（src の .html は
 *   コメントを空白にした形なので、本当のコメントの中は当てない。dist は script の本文を除いた形なので、コメントの中も当てる）。
 * @param {string} html
 * @param {{skipLabels?: readonly string[]}} [options]
 * @returns {{index: number, message: string}[]} index は html の中の位置
 */
export function htmlExternalHits(html, { skipLabels = [] } = {}) {
  const hits = scanExternal(html, { skipLabels });
  for (const tag of skipLabels.includes(META_REFRESH_LABEL) ? [] : readHtmlTagsEverywhere(html)) {
    if (tag.isEnd || tag.name !== 'meta' || !tag.attributes.some(isRefreshEquiv)) continue;
    hits.push({ index: tag.start, message: `外部へ出る API・入口がある: ${META_REFRESH_LABEL}` });
  }
  const stripped = stripHtmlComments(html);
  const body = blankHtmlTexts(stripped, ['script', 'style']);
  const decoded = decodeHtmlReferences(body);
  for (const u of decoded.unknown) {
    hits.push({ index: u.index, message: `一覧の外の名前の文字参照がある: ${u.name}（戻すのは HTML_NAMED_REFERENCES だけ）` });
  }
  for (const h of scanExternal(decoded.text, { skipLabels })) {
    hits.push({ index: decoded.from[h.index] ?? h.index, message: h.message });
  }
  /** C: 属性値 1 つ。 @param {number} at "=" の位置 @param {string} raw 書いたとおりの値 */
  const attributeHits = (at, raw) => {
    const value = decodeHtmlReferences(raw).text;
    if (value.search(URL_STRIPPED) === -1) return; // 除く文字が無ければ、B の形と同じ
    for (const h of scanExternal('', { urlText: value.replace(URL_STRIPPED, ''), api: false })) {
      hits.push({ index: at, message: h.message });
    }
  };
  for (const tag of readHtmlTagsEverywhere(body)) for (const a of tag.attributes) if (a.value !== null) attributeHits(a.at, a.value);
  return uniqueHits(hits);
}

/**
 * 属性が http-equiv で、値（文字参照を戻し、前後の ASCII の空白〔TAB・LF・FF・CR・空白〕を除いた形）が大文字・小文字を
 * 区別せずに refresh か（T1a-5a ⓪。JS の trim は ASCII の外の空白も除くので使わない）。
 * @param {import('./check_html.mjs').HtmlAttribute} attribute
 * @returns {boolean}
 */
function isRefreshEquiv({ name, value }) {
  if (name !== 'http-equiv' || value === null) return false;
  return /^refresh$/i.test(decodeHtmlReferences(value).text.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, ''));
}

/** 代入の演算子（=・+=・&&=・??= など。== と => は除く）。 */
const ASSIGN_OP = String.raw`\s*(?:\*\*|<<|>>>?|&&|\|\||\?\?|[-+*/%&|^])?=(?![=>])`;
/** URL の部品の名前（T1a-4 の E。.href は書き出しのダウンロードで使うので許す〔代入する URL は一覧で見る〕）。 */
const URL_PART_NAMES = Object.freeze(['host', 'hostname', 'protocol', 'port']);

/**
 * LINT-01 の E（src の JS）: .host・.hostname・.protocol・.port への代入と、添字（check_lex.mjs の subscriptKeys）のキーが
 * その名前の代入（a['host'] = h・a['ho\x73t'] = h）。CSP が止めない遷移（a 要素の URL の部品を書き換える形）。location の
 * それは EXTERNAL_FORBIDDEN の「location.href = など」が数えるので、ここでは数えない（1 か所に 1 件）。Object.assign などで
 * 部品を書き換える形は既知の見逃し（guidelines §4.1 N2 ③）。
 * @param {import('./check_lex.mjs').JsView} view
 * @returns {{index: number, message: string}[]}
 */
export function urlPartAssignments(view) {
  /** @type {{index: number, message: string}[]} */
  const hits = [];
  const text = view.bareKeepRegex;
  const message = (/** @type {string} */ name) => `URL の部品への代入がある: ${name}（CSP が止めない遷移。T1a-4 の E）`;
  const dotted = new RegExp(String.raw`(?<!\blocation\s*)\.\s*(${URL_PART_NAMES.join('|')})(?![\w$])${ASSIGN_OP}`, 'g');
  for (const m of text.matchAll(dotted)) hits.push({ index: m.index ?? 0, message: message(`.${m[1]}`) });
  for (const s of subscriptKeys(view)) {
    if (s.key === null || !URL_PART_NAMES.includes(s.key) || !new RegExp(`^${ASSIGN_OP}`).test(text.slice(s.end))) continue;
    if (!/\blocation\s*(?:\?\.\s*)?$/.test(text.slice(Math.max(0, s.start - 40), s.start))) {
      hits.push({ index: s.start, message: message(`['${s.key}']`) });
    }
  }
  return hits;
}

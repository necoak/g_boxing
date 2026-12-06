// @ts-check
// ソースの静的検査（tools/check.mjs）と dist の検査（tools/check_dist.mjs）の、HTML と CSS の字句の部分（T1a-4 ① で
// tools/check_lex.mjs から分けた。T1_spec §1.1 の T1a-4 ①。振る舞いは変えていない）。
// CSS と HTML を、位置と改行を保ったままコメント（CSS は文字列も）を空白に置き換えた形にする（scanCss・stripHtmlComments）。
// あわせて、その形の上で読む LINT-05 の :hover（CSS のブロックと @media、HTML の <style>）もここに置く。T1a-4 ② で、
// LINT-05 の JS の部分（dblclick・contextmenu）も check.mjs から移し、LINT-05 をここにまとめた（check.mjs の 600 行の線）。
// T1a-4 のレビュー SEC-02 で、HTML を字句の規則どおりに左から読む scanHtml を足した（属性値の中の "<!--"・"<style>" で
// コメントや要素の範囲を読み違えないため）。コメント（stripHtmlComments）と B・C の範囲（check_external.mjs）が使う。
// ここは葉のモジュールで、check.mjs・check_dist.mjs・check_external.mjs から import され、どれも import しない。

// ---------------------------------------------------------------------------------------------
// 字句（CSS・HTML）。位置と改行を保ったまま、コメント・文字列を空白に置き換えた形を作る
// ---------------------------------------------------------------------------------------------

/**
 * CSS のコメントを空白にした形と、さらに文字列の中も空白にした形（位置と改行を保つ）。
 * @param {string} src
 * @returns {{code: string, bare: string}}
 */
export function scanCss(src) {
  const code = src.split('');
  const bare = src.split('');
  let i = 0;
  while (i < src.length) {
    if (src[i] === '/' && src[i + 1] === '*') {
      const close = src.indexOf('*/', i + 2);
      const end = close === -1 ? src.length : close + 2;
      for (let k = i; k < end; k++) if (src[k] !== '\n') code[k] = bare[k] = ' ';
      i = end;
    } else if (src[i] === '"' || src[i] === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== src[i] && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      for (let k = i + 1; k < Math.min(j, src.length); k++) bare[k] = ' ';
      i = j + 1;
    } else i++;
  }
  return { code: code.join(''), bare: bare.join('') };
}

/**
 * HTML のコメントを、HTML の字句の規則どおりに読んで空白にする（位置と改行を保つ）。"<!-->" と "<!--->" はその場で閉じ、
 * "-->" か "--!>" で閉じ、閉じなければ終わりまで（"<!--[\s\S]*?-->" で読むと、間の文字が隠れる。SEC-01）。
 * dist の検査（tools/check_dist.mjs の LINT-02）とソースの検査（HTML）で同じ読み方をする（T1a-3 ② で check_dist.mjs の
 * blankHtmlComments をここに移し、名前を 1 つにした。SPEC-11）。
 * T1a-4 のレビュー SEC-02: コメントの始まりは、タグ（属性値の中）・script や style などの中身・偽のコメントの外の "<!--" だけ
 * （scanHtml）。空白にするのは、scanHtml のコメントと、T1a-3 までの読み方（stripHtmlCommentsLegacy）のコメントの両方に入る
 * 文字で、最初の svg・math・noscript の開きのタグより前のものだけ（T1a-3 までより隠す所を増やさない。splitStart）。
 * @param {string} text
 * @returns {string}
 */
export function stripHtmlComments(text) {
  const marks = new Uint8Array(text.length);
  for (const m of text.matchAll(LEGACY_COMMENT_RE)) marks.fill(1, m.index ?? 0, (m.index ?? 0) + m[0].length);
  const view = scanHtml(text);
  const limit = splitStart(view, text.length);
  for (const c of view.comments) for (let k = c.start; k < Math.min(c.end, limit); k++) marks[k] |= 2;
  return text.replace(/[^\n]/g, (ch, k) => (marks[k] === 3 ? ' ' : ch));
}

/** T1a-3 までのコメントの読み方（どこの "<!--" もコメントの始まり。終わりは字句の規則と同じ）。 */
const LEGACY_COMMENT_RE = /<!--(?:-?>|[\s\S]*?(?:--!?>|$))/g;

/**
 * T1a-3 までの stripHtmlComments（どこの "<!--" もコメントの始まり。属性値の中のものも）。dist の LINT-02 の head の検査が、
 * 今の読み方と両方で見て誤りを和にするためだけに使う（T1a-3 までより通る形を作らない。T1a-4 のレビュー SEC-02）。
 * @param {string} text
 * @returns {string}
 */
export function stripHtmlCommentsLegacy(text) {
  return text.replace(LEGACY_COMMENT_RE, (m) => m.replace(/[^\n]/g, ' '));
}

/**
 * ブラウザの読み方が scanHtml と分かれうる要素（T1a-4 のレビュー SEC-02 の直しで足した）。
 * - svg・math: 中は外の名前空間。style・script の中身もタグ・コメント・文字参照として読まれ、<![CDATA[ … ]]> の中の "<!--" は
 *   コメントにならない（Chromium の DOMParser で確かめた）。
 * - noscript: スクリプトが動かないときは中身をタグとして読む（scanHtml はスクリプトが動くときの読み方。JS を切った WebKit・
 *   Chromium で、中の属性値の "</noscript><style>" の後のリンクが生きることを確かめた）。
 */
const SPLIT_READING_TAGS = Object.freeze(['svg', 'math', 'noscript']);

/**
 * 最初の SPLIT_READING_TAGS の開きのタグの位置（無ければ length）。scanHtml はそこから後の分かれた読み方をしないので、
 * 使う側はこの位置から後はコメントも要素の中身も空白にしない（誤検知の側）。
 * @param {HtmlView} view
 * @param {number} length
 * @returns {number}
 */
function splitStart(view, length) {
  const tag = view.tags.find((t) => !t.isEnd && SPLIT_READING_TAGS.includes(t.name));
  return tag ? tag.start : length;
}

/** HTML の字句の空白（TAB・LF・FF・空白と、パーサーの前処理で LF になる CR）。 */
const isHtmlSpace = (/** @type {string | undefined} */ c) => c === ' ' || c === '\t' || c === '\n' || c === '\f' || c === '\r';

/**
 * 開きのタグの後、同じ名前の閉じのタグまでを文字として読む要素（RAWTEXT・RCDATA。中ではタグとコメントを読まない）。
 * noscript はスクリプトが動くときの読み方。script は scriptDataEnd、plaintext は終わりまで。
 */
const HTML_TEXT_ELEMENTS = Object.freeze(['style', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript', 'title', 'textarea']);

/**
 * @typedef {{name: string, at: number, value: string | null}} HtmlAttribute at は "=" の位置（値の無い属性は名前の位置）。
 *   value は書いたとおりの値（引用符の中。文字参照は戻さない）
 * @typedef {{start: number, end: number, name: string, isEnd: boolean, attributes: HtmlAttribute[]}} HtmlTag
 * @typedef {{start: number, end: number}} HtmlRange
 * @typedef {{comments: HtmlRange[], tags: HtmlTag[], texts: (HtmlRange & {name: string})[]}} HtmlView
 */

/**
 * HTML を、HTML の字句の規則（HTML の名前空間）どおりに左から読む（T1a-4 のレビュー SEC-02）。
 * - コメントは、タグ・要素の中身・偽のコメントの外の "<!--" から（終わりは stripHtmlComments と同じ）。
 * - 偽のコメント（"<!" の後が "--" でないもの〔DOCTYPE を含む〕・"<?"・"</" の後が英字でないもの）は最初の ">" まで。
 *   中は隠さず（comments に入れない）、タグとコメントの始まりを読まないためだけに飛ばす。
 * - タグ（"<" か "</" の後が英字）は、属性の名前と値を規則どおりに読む。引用符は "=" の後でだけ値を始める（属性の名前の中の
 *   '"' は名前の一部）。">" で閉じ、閉じなければ終わりまで（ブラウザはそのタグを捨てる。隠さない側）。
 * - 開きのタグの後の script・HTML_TEXT_ELEMENTS・plaintext の中身は texts に入れる（中ではタグとコメントを読まない）。
 * svg・math の中（外の名前空間）の読み方の違い（style・script の中身もタグとして読む・<![CDATA[）と、スクリプトが動かない
 * ときの noscript の読み方はしない。使う側が splitStart から後を空白にしない。
 * @param {string} text
 * @returns {HtmlView}
 */
export function scanHtml(text) {
  /** @type {HtmlView} */
  const view = { comments: [], tags: [], texts: [] };
  const comment = /<!--(?:-?>|[\s\S]*?(?:--!?>|$))/y;
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt === -1) break;
    const next = text[lt + 1] ?? '';
    const isEnd = next === '/';
    comment.lastIndex = lt;
    const c = comment.exec(text);
    if (c) {
      view.comments.push({ start: lt, end: lt + c[0].length });
      i = lt + c[0].length;
    } else if (isEnd && text[lt + 2] === '>') {
      i = lt + 3; // "</>" は捨てる
    } else if (next === '!' || next === '?' || (isEnd && !/[A-Za-z]/.test(text[lt + 2] ?? ''))) {
      const gt = text.indexOf('>', lt + 2);
      i = gt === -1 ? text.length : gt + 1; // 偽のコメント・DOCTYPE
    } else if (/[A-Za-z]/.test(text[lt + (isEnd ? 2 : 1)] ?? '')) {
      const tag = readHtmlTag(text, lt, isEnd);
      view.tags.push(tag);
      i = tag.end;
      if (isEnd) continue; // 閉じないタグ（終わりまで）の後の中身は空になる
      const end =
        tag.name === 'script'
          ? scriptDataEnd(text, i)
          : tag.name === 'plaintext'
            ? text.length
            : HTML_TEXT_ELEMENTS.includes(tag.name)
              ? textElementEnd(text, i, tag.name)
              : -1;
      if (end === -1) continue;
      view.texts.push({ start: i, end, name: tag.name });
      i = end;
    } else i = lt + 1;
  }
  return view;
}

/**
 * タグを 1 つ読む（HTML の字句の規則の tag name・attribute name・attribute value の状態）。
 * @param {string} text
 * @param {number} start "<" の位置
 * @param {boolean} isEnd 閉じのタグ（"</"）か
 * @returns {HtmlTag} end は ">" の次（閉じなければ text の長さ）
 */
function readHtmlTag(text, start, isEnd) {
  const n = text.length;
  let i = start + (isEnd ? 2 : 1);
  const nameStart = i;
  while (i < n && !isHtmlSpace(text[i]) && text[i] !== '/' && text[i] !== '>') i++;
  /** @type {HtmlTag} */
  const tag = { start, end: n, name: text.slice(nameStart, i).toLowerCase(), isEnd, attributes: [] };
  while (i < n) {
    if (isHtmlSpace(text[i]) || text[i] === '/') {
      i++;
      continue;
    }
    if (text[i] === '>') {
      tag.end = i + 1;
      return tag;
    }
    const at = i++; // 名前の 1 字目（"=" でもよい）
    while (i < n && !isHtmlSpace(text[i]) && !'/>='.includes(text[i])) i++;
    const name = text.slice(at, i).toLowerCase();
    let j = i;
    while (isHtmlSpace(text[j])) j++;
    if (text[j] !== '=') {
      tag.attributes.push({ name, at, value: null });
      i = j;
      continue;
    }
    const eq = j++;
    while (isHtmlSpace(text[j])) j++;
    const quote = text[j];
    if (quote === '"' || quote === "'") {
      const close = text.indexOf(quote, j + 1);
      tag.attributes.push({ name, at: eq, value: text.slice(j + 1, close === -1 ? n : close) });
      i = close === -1 ? n : close + 1;
    } else {
      const valueStart = j;
      while (j < n && !isHtmlSpace(text[j]) && text[j] !== '>') j++;
      tag.attributes.push({ name, at: eq, value: text.slice(valueStart, j) });
      i = j;
    }
  }
  return tag;
}

/**
 * RAWTEXT・RCDATA の中身の終わり（同じ名前の閉じのタグ "</名前" の後が空白・"/"・">"。無ければ終わりまで）。
 * @param {string} text
 * @param {number} from
 * @param {string} name
 * @returns {number}
 */
function textElementEnd(text, from, name) {
  const re = /<\/([A-Za-z]+)(?=[\t\n\f\r />])/g;
  re.lastIndex = from;
  for (let m = re.exec(text); m !== null; m = re.exec(text)) if (m[1].toLowerCase() === name) return m.index;
  return text.length;
}

/**
 * script の中身の終わり（HTML の字句の規則の script data の状態）。"<!--" の後の "<script" から、次の "</script" までは
 * 終わりにならない（double escaped）。"-->" で元に戻る。
 * @param {string} text
 * @param {number} from
 * @returns {number}
 */
function scriptDataEnd(text, from) {
  const re = /<!--|-->|<(\/?)script(?=[\t\n\f\r />])/gi;
  re.lastIndex = from;
  let state = 0; // 0: script data、1: escaped、2: double escaped
  for (let m = re.exec(text); m !== null; m = re.exec(text)) {
    if (m[0] === '<!--') {
      if (state === 0) state = 1;
      re.lastIndex = m.index + 2; // "<!-->" の "-->" も読む
    } else if (m[0] === '-->') state = 0;
    else if (m[1] === '/') {
      if (state !== 2) return m.index;
      state = 1;
    } else if (state === 1) state = 2;
  }
  return text.length;
}

/**
 * scanHtml の texts のうち、names の要素の中身を空白にする（位置と改行を保つ）。最初の svg・math・noscript の開きのタグ
 * から後は空白にしない（splitStart。外の名前空間の style・script の中身はタグと文字参照として読まれる、など）。
 * @param {string} text
 * @param {readonly string[]} names
 * @returns {string}
 */
export function blankHtmlTexts(text, names) {
  const view = scanHtml(text);
  const limit = splitStart(view, text.length);
  let out = '';
  let last = 0;
  for (const t of view.texts) {
    if (!names.includes(t.name) || t.start >= limit) continue;
    const end = Math.min(t.end, limit);
    out += text.slice(last, t.start) + text.slice(t.start, end).replace(/[^\n]/g, ' ');
    last = end;
  }
  return out + text.slice(last);
}

/**
 * どの "<" ＋英字・"</" ＋英字からも、タグを字句の規則どおりに読む（readHtmlTag。コメント・要素の中身・ほかのタグの中の
 * 字面も読む）。ブラウザが読むタグはどれもここに入るので、属性値を取りこぼさない（読みすぎは誤検知の側。T1a-4 の C）。
 * @param {string} text
 * @returns {HtmlTag[]}
 */
export function readHtmlTagsEverywhere(text) {
  return [...text.matchAll(/<\/?[A-Za-z]/g)].map((m) => readHtmlTag(text, m.index ?? 0, m[0][1] === '/'));
}

// ---------------------------------------------------------------------------------------------
// LINT-05 の :hover（CSS のブロックと @media、HTML の <style>）
// ---------------------------------------------------------------------------------------------

/**
 * @media の prelude が「ホバーのできる端末だけ」に当たるか。条件の並び（","）の全部の項が (hover: hover) を含み、
 * not で始まらないときだけ真（`not (hover: hover)` と `(hover: hover), (pointer: coarse)` はタッチの端末に当たる。BREAK-07）。
 * @param {string} prelude
 * @returns {boolean}
 */
function isHoverOnlyMedia(prelude) {
  const m = /^\s*@media\b([\s\S]*)$/i.exec(prelude);
  return m !== null && m[1].split(',').every((q) => /\(\s*hover\s*:\s*hover\s*\)/i.test(q) && !/^\s*not\b/i.test(q));
}

/**
 * LINT-05 の CSS: @media (hover: hover) の外の :hover（ホバーだけで表示が変わる規則。03 §11.4）。
 * @param {string} bare コメントと文字列を除いた CSS
 * @returns {number[]} :hover の位置
 */
export function hoverOutsideMedia(bare) {
  /** @type {number[]} */
  const hits = [];
  /** @type {boolean[]} 開いているブロックごとに、(hover: hover) の @media の中か */
  const stack = [];
  let preludeStart = 0;
  for (let k = 0; k < bare.length; k++) {
    const c = bare[k];
    if (c === '{') {
      const prelude = bare.slice(preludeStart, k);
      const isInHover = stack.some(Boolean);
      const isHoverMedia = isHoverOnlyMedia(prelude);
      const at = prelude.search(/:hover\b/);
      if (!/^\s*@/.test(prelude) && at !== -1 && !isInHover) hits.push(preludeStart + at);
      stack.push(isHoverMedia);
      preludeStart = k + 1;
    } else if (c === '}') {
      stack.pop();
      preludeStart = k + 1;
    } else if (c === ';') preludeStart = k + 1;
  }
  return hits;
}

/**
 * LINT-05 の HTML: <style> の中身にも hoverOutsideMedia を当てる（位置は HTML の中の位置。SPEC-07）。
 * @param {string} html コメントを除いた HTML
 * @returns {number[]}
 */
export function htmlStyleHovers(html) {
  /** @type {number[]} */
  const hits = [];
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
    const offset = (m.index ?? 0) + m[0].indexOf('>') + 1;
    for (const at of hoverOutsideMedia(scanCss(m[1]).bare)) hits.push(offset + at);
  }
  return hits;
}

// ---------------------------------------------------------------------------------------------
// LINT-05 の JS（dblclick・contextmenu。T1a-4 ② で tools/check.mjs から移した。check.mjs が 600 行を超えないため）
// ---------------------------------------------------------------------------------------------

/** LINT-05: contextmenu の購読で許す形（preventDefault だけを呼ぶ関数。03 §11.4）。 */
const PREVENT_DEFAULT_ONLY = (() => {
  const param = String.raw`([A-Za-z_$][\w$]*)`; // 引数の名前（\1 で本体と結ぶ）
  const call = String.raw`\1\s*\.\s*preventDefault\s*\(\s*\)`;
  const block = String.raw`\{\s*${call}\s*;?\s*\}`;
  return Object.freeze([
    new RegExp(String.raw`^\(\s*${param}\s*\)\s*=>\s*(?:${block}|${call})`),
    new RegExp(String.raw`^${param}\s*=>\s*(?:${block}|${call})`),
    new RegExp(String.raw`^function\s*[\w$]*\s*\(\s*${param}\s*\)\s*${block}`),
  ]);
})();

/**
 * LINT-05 の JS: dblclick の購読と、preventDefault だけではない contextmenu の処理。
 * @param {string} code コメントを除いた JS（文字列は残す）
 * @returns {{index: number, label: string}[]}
 */
export function pointerOnlyEvents(code) {
  /** @type {{index: number, label: string}[]} */
  const hits = [];
  for (const m of code.matchAll(/\bondblclick\b|['"`]dblclick['"`]/g)) {
    hits.push({ index: m.index ?? 0, label: 'dblclick の購読' });
  }
  for (const m of code.matchAll(/['"`]contextmenu['"`]|\boncontextmenu\b/g)) {
    const index = m.index ?? 0;
    const rest = code.slice(index + m[0].length);
    const lead = (m[0].startsWith('on') ? /^\s*=(?!=)\s*/ : /^\s*,\s*/).exec(rest);
    const handler = lead ? rest.slice(lead[0].length) : '';
    const isPreventOnly = PREVENT_DEFAULT_ONLY.some((re) => {
      const h = re.exec(handler);
      return h !== null && /^\s*(?:[,);}]|$)/.test(handler.slice(h[0].length));
    });
    if (!isPreventOnly) hits.push({ index, label: 'contextmenu を使う処理（preventDefault だけは許す）' });
  }
  return hits;
}

// @ts-check
// ソースの静的検査（tools/check.mjs）の字句の部分（T1a-3 ① で check.mjs から分けた。TL-03）。
// JS を、位置と改行を保ったままコメント・文字列を空白に置き換えた形にする（scanJs）。
// あわせて、字句の形の上で読む小さな部品（位置から行、正規表現の一覧の照合、@ts-ignore の指示）もここに置く。
// 規則の当て方（どのファイルにどの規則か）は check.mjs が決める。
// T1a-3 ②: JS の本文の URL を実行時の文字で数える形（jsRuntimeView。LINT-01・AC-05）もここに置く。
// T1a-4 ①: CSS と HTML の字句（scanCss・stripHtmlComments と LINT-05 の :hover）は tools/check_html.mjs に分けた。
// ここは葉のモジュールで、check.mjs・check_graph.mjs・check_external.mjs から import され、どれも import しない。

// ---------------------------------------------------------------------------------------------
// 字句（JS）。位置と改行を保ったまま、コメント・文字列を空白に置き換えた形を作る
// ---------------------------------------------------------------------------------------------

/** 直後の "/" が正規表現の始まりになり、直後のテンプレートがタグ無しになるキーワード（default・extends は SEC-04）。 */
const REGEX_AFTER_WORDS = new Set([
  ...['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete'],
  ...['void', 'throw', 'case', 'do', 'else', 'yield', 'await', 'default', 'extends'],
]);

/** JS の行の終わり（LF・U+2028・U+2029。lintFile は CR を LF に直してから渡す。行のコメントはここで閉じる。SEC-05）。 */
const LINE_END = /[\n\u2028\u2029]/g;

/**
 * from から後ろで最初の行の終わりの位置（無ければ src の長さ）。
 * @param {string} src
 * @param {number} from
 * @returns {number}
 */
function lineEnd(src, from) {
  LINE_END.lastIndex = from;
  return LINE_END.exec(src)?.index ?? src.length;
}

/** 条件の括弧の後に文が続くキーワード（その ")" の後の "/" は正規表現。if (x) /re/.test(s) など。BREAK-08・SEC-07）。 */
const PAREN_BEFORE_STATEMENT = new Set(['if', 'while', 'for', 'with']);

/** 語（識別子・キーワード）。\u エスケープを含めてよい。 */
const WORD_RE = /^(?:[\w$\u0080-\uffff]|\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\})+/;

/**
 * JS の字句を分けた結果。
 * @typedef {object} JsView
 * @property {string} code      コメントを空白にした形（文字列・正規表現の中は残す。識別子の \u エスケープは復号する）
 * @property {string} bare      コメント・文字列・テンプレートの文字の部分・正規表現の中身を空白にした形（引用符と "/" は残す）
 * @property {{start: number, end: number, text: string}[]} comments
 * @property {{start: number, end: number, flags: string}[]} regexes
 * @property {JsLiteral[]} literals  文字列とテンプレートの文字の部分（T1a-3 ②。jsRuntimeView が使う）
 * @property {{index: number, message: string}[]} problems  閉じないコメント・文字列・テンプレート（字句の読み違いの疑い）
 * @property {number[]} subscripts  添字と読む "[" の位置（T1a-4 ②。subscriptKeys が使う。定義は isSubscriptBracket）
 * @property {string} bareKeepRegex  bare の正規表現の中身を code のまま残した形（T1a-4 ② の §6。"}" の後の "/" を
 *   正規表現と読み違えても、その範囲のコードを LINT-08・LINT-10 などで見るため）
 */

/**
 * 文字列とテンプレートの文字の部分の 1 つ（中身は start〜end。引用符は含まない）。
 * @typedef {object} JsLiteral
 * @property {number} start
 * @property {number} end       閉じる引用符・"`"・"${" の位置（閉じなければ終わり）
 * @property {string} quote     end にある閉じる引用符か "`"（"${" の前と閉じないときは空）
 * @property {boolean} isTagged タグ付きのテンプレート（String.raw`…` など）の部分か
 */

/**
 * 字句を読む途中の状態（scanJs と字句の種類ごとの関数だけで使う）。
 * @typedef {object} LexState
 * @property {string} src
 * @property {number} i         次に読む位置
 * @property {string[]} code
 * @property {string[]} bare
 * @property {JsView['comments']} comments
 * @property {JsView['regexes']} regexes
 * @property {JsLiteral[]} literals
 * @property {JsView['problems']} problems
 * @property {number[]} subscripts
 * @property {number[]} braces  テンプレートの ${ の中の { の深さ（入れ子のテンプレートごとに 1 つ）
 * @property {boolean[]} tags   開いているテンプレートの ${ ごとに、そのテンプレートがタグ付きか
 * @property {boolean[]} parens 開いている "(" ごとに、if・while・for・with の条件の括弧か
 * @property {boolean} isRegexAllowed 次の "/" を正規表現の始まりと読むか
 * @property {string} last      直前の字句（空白・コメントを除く）
 */

/** @param {string[]} arr @param {number} from @param {number} to */
function blankRange(arr, from, to) {
  for (let k = from; k < to; k++) if (arr[k] !== '\n') arr[k] = ' ';
}

/**
 * JS を字句に分け、位置を保った 2 つの形を作る（正規表現とわり算は、直前の字句で見分ける）。
 * ここは振り分けだけにし、字句の種類ごとの読み取りは lexComment などに分ける（guidelines §5.1。SPEC-04）。
 * @param {string} src
 * @returns {JsView}
 */
export function scanJs(src) {
  /** @type {LexState} */
  const st = {
    src,
    i: 0,
    code: src.split(''),
    bare: src.split(''),
    comments: [],
    regexes: [],
    literals: [],
    problems: [],
    subscripts: [],
    braces: [],
    tags: [],
    parens: [],
    isRegexAllowed: true,
    last: '',
  };
  if (src.startsWith('#!')) {
    st.i = lineEnd(src, 0);
    blankRange(st.code, 0, st.i);
    blankRange(st.bare, 0, st.i);
  }
  while (st.i < src.length) {
    const c = src[st.i];
    const next = src[st.i + 1] ?? '';
    if (c === '/' && (next === '/' || next === '*')) lexComment(st);
    else if (c === '"' || c === "'") lexString(st);
    else if (c === '`') lexTemplate(st, st.i++, isTagPosition(st));
    else if (c === '/' && st.isRegexAllowed && lexRegex(st)) continue;
    else if (/[A-Za-z_$\u0080-\uffff]/.test(c) || (c === '\\' && next === 'u')) lexWord(st);
    else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(next))) lexNumber(st);
    else lexPunct(st); // 閉じない "/" もここでわり算として読む
  }
  const { comments, regexes, literals, problems, subscripts } = st;
  const keep = [...st.bare];
  for (const r of regexes) for (let k = r.start + 1; k < r.end - r.flags.length - 1; k++) keep[k] = st.code[k];
  const bareKeepRegex = keep.join('');
  return { code: st.code.join(''), bare: st.bare.join(''), comments, regexes, literals, problems, subscripts, bareKeepRegex };
}

/**
 * st.i の 1 つ前の "[" が添字か（T1_spec §1.1 の T1a-4 の「添字」。E・G・I で共有する定義。リードQA の m-21）。
 * 「/」ならわり算と読む位置（名前・数・文字列・テンプレート・")"・"]" の直後。REGEX_AFTER_WORDS の語の後と、if (…) などの
 * 条件の括弧〔PAREN_BEFORE_STATEMENT〕の後は除く）の "[" と、"?.[" だけを添字と読む。配列のリテラル（= ['now']・
 * return ['Date']・of ['Math']）は添字ではない。
 * @param {LexState} st
 * @returns {boolean}
 */
function isSubscriptBracket(st) {
  if (!st.isRegexAllowed) return true;
  let k = st.i - 2;
  while (k >= 0 && /\s/.test(st.src[k])) k--;
  return st.src[k] === '.' && st.src[k - 1] === '?';
}

/**
 * 直前の字句の後の "`" がタグ付きのテンプレートか（名前・プロパティ・")"・"]"・テンプレートの終わりの後。
 * return などのキーワードの後と、if・while などの条件の ")" の後は、式・文の始まりなのでタグではない。
 * "..."（スプレッド）の後もタグではない: last が "." 1 文字なのは "..." の後だけ（プロパティは ".名前"。SEC-04）。
 * @param {LexState} st
 * @returns {boolean}
 */
function isTagPosition({ last, isRegexAllowed }) {
  if (last === ')') return !isRegexAllowed; // 条件の ")" の後は正規表現を許す所（文の始まり）
  if (/^(?:\.[^.]|[\]`])/.test(last)) return true;
  // 名前は全体で見る（テンプレートの式の始まりの "${" は "$" で始まるが名前ではない）
  return /^[A-Za-z_$\u0080-\uffff][\w$\u0080-\uffff]*$/.test(last) && !REGEX_AFTER_WORDS.has(last);
}

/**
 * 行のコメントとブロックのコメント。行のコメントは JS の行の終わり（LF・U+2028・U+2029）で閉じる（SEC-05）。
 * 閉じないブロックのコメントは problems に出す（黙って終わりまで空白にしない。BREAK-08）。
 * @param {LexState} st
 */
function lexComment(st) {
  const { src, i } = st;
  let end = src.length;
  if (src[i + 1] === '/') end = lineEnd(src, i);
  else if (src.indexOf('*/', i + 2) !== -1) end = src.indexOf('*/', i + 2) + 2;
  else st.problems.push({ index: i, message: 'ブロックのコメントが閉じない（字句を読み切れず、後ろを検査できない）' });
  st.comments.push({ start: i, end, text: src.slice(i, end) });
  blankRange(st.code, i, end);
  blankRange(st.bare, i, end);
  st.i = end;
}

/**
 * 引用符の文字列。行の中で閉じないものは problems に出す（正しい JS では起きないので、読み違いの疑い）。
 * @param {LexState} st
 */
function lexString(st) {
  const { src, i } = st;
  let j = i + 1;
  while (j < src.length && src[j] !== src[i] && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
  if (j >= src.length || src[j] === '\n') {
    st.problems.push({ index: i, message: '文字列が行の中で閉じない（字句の読み違いの疑い。後ろを検査できない）' });
  }
  blankRange(st.bare, i + 1, Math.min(j, src.length));
  const end = Math.min(j, src.length);
  st.literals.push({ start: i + 1, end, quote: src[end] === src[i] ? src[i] : '', isTagged: false });
  st.i = j + 1;
  st.isRegexAllowed = false;
  st.last = '"';
}

/**
 * テンプレートの文字の部分を st.i から読み、"`" か "${" で止まる。閉じなければ problems に出す。
 * @param {LexState} st
 * @param {number} openedAt テンプレートの始まり（"`" か、式の後の "}"）の位置
 * @param {boolean} isTagged タグ付きのテンプレートか（式の後の続きは、始まりの "`" で決めた値）
 */
function lexTemplate(st, openedAt, isTagged) {
  const { src } = st;
  const start = st.i;
  while (st.i < src.length) {
    if (src[st.i] === '\\') st.i += 2;
    else if (src[st.i] === '`' || (src[st.i] === '$' && src[st.i + 1] === '{')) {
      blankRange(st.bare, start, st.i);
      const isEnd = src[st.i] === '`';
      st.literals.push({ start, end: st.i, quote: isEnd ? '`' : '', isTagged });
      st.i += isEnd ? 1 : 2;
      if (!isEnd) st.braces.push(0);
      if (!isEnd) st.tags.push(isTagged);
      st.isRegexAllowed = !isEnd;
      st.last = isEnd ? '`' : '${';
      return;
    } else st.i++;
  }
  blankRange(st.bare, start, src.length);
  st.literals.push({ start, end: src.length, quote: '', isTagged });
  st.problems.push({ index: openedAt, message: 'テンプレートが閉じない（字句を読み切れず、後ろを検査できない）' });
}

/**
 * 正規表現のリテラル（[] の中の "/" では閉じない）。行の中で閉じなければ何もせずに false（わり算として読み直す）。
 * @param {LexState} st
 * @returns {boolean}
 */
function lexRegex(st) {
  const { src, i } = st;
  let j = i + 1;
  let isInClass = false;
  while (j < src.length && src[j] !== '\n' && (src[j] !== '/' || isInClass)) {
    if (src[j] === '\\') j++;
    else if (src[j] === '[') isInClass = true;
    else if (src[j] === ']') isInClass = false;
    j++;
  }
  if (j >= src.length || src[j] === '\n') return false;
  const flags = /^[a-z]*/.exec(src.slice(j + 1, j + 17))?.[0] ?? '';
  st.regexes.push({ start: i, end: j + 1 + flags.length, flags });
  blankRange(st.bare, i + 1, j);
  st.i = j + 1 + flags.length;
  st.isRegexAllowed = false;
  st.last = '/';
  return true;
}

/**
 * 語。識別子の \u エスケープは復号して 2 つの形に書き込む（元と同じ長さになるよう後ろを空白で埋める。
 * "el.innerHTML" が規則をすり抜けないように。SEC-07）。"." の後の語は名前（o.return / 2 はわり算）。
 * @param {LexState} st
 */
function lexWord(st) {
  const raw = WORD_RE.exec(st.src.slice(st.i, st.i + 256))?.[0] ?? st.src[st.i];
  let word = raw;
  if (raw.includes('\\')) {
    word = raw.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (m, braced, plain) => {
      const point = parseInt(braced ?? plain, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : m;
    });
    const shown = word.padEnd(raw.length, ' ');
    for (let k = 0; k < raw.length; k++) st.code[st.i + k] = st.bare[st.i + k] = shown[k];
  }
  const isProperty = st.last === '.';
  st.i += raw.length;
  st.isRegexAllowed = !isProperty && REGEX_AFTER_WORDS.has(word);
  st.last = isProperty ? `.${word}` : word;
}

/** 数。 @param {LexState} st */
function lexNumber(st) {
  st.i += /^[\w.]+/.exec(st.src.slice(st.i, st.i + 64))?.[0].length ?? 1;
  st.isRegexAllowed = false;
  st.last = '0';
}

/**
 * 記号と空白。"++"・"--" は直前のまま（後置なら次の "/" はわり算、前置なら値が続く。AC-02）。")" は対応する "(" が
 * if・while・for・with の条件なら正規表現を許す。"]" の後はわり算。"}" がテンプレートの式を閉じたら文字の部分に戻る。
 * @param {LexState} st
 */
function lexPunct(st) {
  const c = st.src[st.i++];
  if (/\s/.test(c)) return;
  if ((c === '+' || c === '-') && st.src[st.i] === c) {
    st.i++;
    st.last = c + c;
    return;
  }
  const top = st.braces.length - 1;
  if (c === '}' && top >= 0 && st.braces[top] === 0) {
    st.braces.pop();
    lexTemplate(st, st.i - 1, st.tags.pop() ?? false);
    return;
  }
  if (c === '{' && top >= 0) st.braces[top]++;
  else if (c === '}' && top >= 0) st.braces[top]--;
  if (c === '(') st.parens.push(PAREN_BEFORE_STATEMENT.has(st.last));
  if (c === '[' && isSubscriptBracket(st)) st.subscripts.push(st.i - 1);
  st.isRegexAllowed = c === ')' ? (st.parens.pop() ?? false) : c !== ']';
  st.last = c;
}

// ---------------------------------------------------------------------------------------------
// JS の本文を実行時の文字にした形（LINT-01 の URL の形。guidelines §4.1 N2 ③ の注、T1_spec AC-05。T1a-3 ②）
// ---------------------------------------------------------------------------------------------

/** 1 文字のエスケープの実行時の文字（ほかの知らない 1 文字は、その文字そのもの）。 */
const SINGLE_ESCAPES = /** @type {Readonly<Record<string, string>>} */ (
  Object.freeze({ b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' })
);

/**
 * 文字列・テンプレートの中身（引用符の内側）を、JS の規則どおりに実行時の文字に戻す: 1 文字のエスケープ（\n など）、
 * \xHH・\uHHHH・\u{…}、古い 8 進（\0〜\377）、行の継続（"\" と改行は消える）、知らない 1 文字（\e は e、\\ は \）。
 * テンプレートの生の CR・CRLF は LF にする。
 * @param {string} raw
 * @returns {{text: string, from: number[]}} from は text の UTF-16 の単位ごとの、raw の中の位置（エスケープの始まり）
 */
export function cookJs(raw) {
  let text = '';
  /** @type {number[]} */
  const from = [];
  /** @param {string} s @param {number} at */
  const put = (s, at) => {
    text += s;
    for (let n = 0; n < s.length; n++) from.push(at);
  };
  let k = 0;
  while (k < raw.length) {
    if (raw[k] === '\\') k += cookEscape(raw, k, put);
    else if (raw[k] === '\r') {
      put('\n', k);
      k += raw[k + 1] === '\n' ? 2 : 1;
    } else put(raw[k], k++);
  }
  return { text, from };
}

/**
 * raw[k] の "\" から始まるエスケープを 1 つ実行時の文字に戻して put に渡し、読んだ長さを返す。
 * @param {string} raw
 * @param {number} k
 * @param {(s: string, at: number) => void} put
 * @returns {number}
 */
function cookEscape(raw, k, put) {
  const e = raw[k + 1] ?? '';
  if (e === '\r') return raw[k + 2] === '\n' ? 3 : 2; // 行の継続
  if (e === '\n' || e === '\u2028' || e === '\u2029') return 2;
  if (Object.hasOwn(SINGLE_ESCAPES, e)) {
    put(SINGLE_ESCAPES[e], k);
    return 2;
  }
  const x = e === 'x' ? /^[0-9a-fA-F]{2}/.exec(raw.slice(k + 2, k + 4)) : null;
  const u = e === 'u' ? /^(?:[0-9a-fA-F]{4}|\{([0-9a-fA-F]+)\})/.exec(raw.slice(k + 2, k + 64)) : null;
  const point = u ? parseInt(u[1] ?? u[0], 16) : -1;
  const oct = /^(?:[0-3][0-7]{0,2}|[4-7][0-7]?)/.exec(raw.slice(k + 1, k + 4));
  if (x) put(String.fromCharCode(parseInt(x[0], 16)), k);
  else if (u && point <= 0x10ffff) put(String.fromCodePoint(point), k);
  else if (oct) put(String.fromCharCode(parseInt(oct[0], 8)), k);
  else put(e, k); // 知らない 1 文字（\e → e、\\ → \、\' → ' など。壊れた \x・\u もここ）
  if (x) return 4;
  if (u && point <= 0x10ffff) return 2 + u[0].length;
  if (oct) return 1 + oct[0].length;
  return e === '' ? 1 : 2;
}

/**
 * JS の本文の URL を、実行時の文字で数えるための形（LINT-01。src の .js・.mjs と dist のインラインの script に使う）。
 * - コメントは空白。正規表現のリテラルの中身も空白（"\/\/" などを URL と見ない。正規表現は既知の見逃し。N2 ③ の注）。
 * - 普通の文字列とタグの無いテンプレートの文字の部分は、エスケープを戻した実行時の文字（cookJs）にする。
 *   戻すと短くなるので、戻した文字と閉じる引用符を前に詰め、余りを空白で埋める（全体の長さは変えない。
 *   1 文字ずつその場で埋めると "https\x3a//" が "https:   //" に割れる）。
 * - タグ付きのテンプレート（String.raw`…` など）は、既定では書いたとおり。cookTagged のときは、戻せるもの
 *   （isCookableTemplate）を戻した形にする（T1a-4 ② の A: タグの関数は戻した文字も受け取るので、LINT-01 は書いたとおりの形と
 *   戻した形の両方に当てる。v0.9.10 の「書いたとおりだけ」は改めた。戻せないものは書いたとおりのまま）。
 * - withRegex は、正規表現の中身を残した同じ形（API・入口の行を当てる。"}" の後の "/" を正規表現と読み違えても、中の
 *   本物のコードの fetch( などを見逃さない。② の前と同じ範囲。BREAK-02・SEC-01）。text と位置は同じ。
 * @param {string} src
 * @param {JsView} [view] scanJs(src) の結果（作ってあれば渡す）
 * @param {{cookTagged?: boolean}} [options]
 * @returns {{text: string, withRegex: string, toSource: (index: number) => number, problems: JsView['problems']}}
 *   toSource は text・withRegex の位置を src の位置に戻す（行番号を元のファイルで数えるため）
 */
export function jsRuntimeView(src, view = scanJs(src), { cookTagged = false } = {}) {
  const out = view.code.split('');
  /** @type {number[]} out の位置ごとの、src の位置 */
  const origin = out.map((_, k) => k);
  for (const lit of view.literals) {
    if (lit.isTagged && !(cookTagged && isCookableTemplate(src.slice(lit.start, lit.end)))) continue;
    const cooked = cookJs(src.slice(lit.start, lit.end));
    const shown = cooked.text + lit.quote;
    const regionEnd = lit.end + lit.quote.length;
    for (let k = lit.start; k < regionEnd; k++) {
      const n = k - lit.start;
      out[k] = n < shown.length ? shown[n] : ' ';
      origin[k] = n < cooked.from.length ? lit.start + cooked.from[n] : lit.end;
    }
  }
  const withRegex = out.join('');
  for (const r of view.regexes) blankRange(out, r.start + 1, r.end - r.flags.length - 1);
  return { text: out.join(''), withRegex, toSource: (index) => origin[index] ?? index, problems: view.problems };
}

/**
 * テンプレートの文字の部分（タグ付き）が、戻した値を持つか（T1a-4 ② の A）。タグ付きでは、戻せない字句（\xZZ・\u{110000}・
 * \1〜\9・数字の続く \0）は構文の誤りにならず、タグの関数が受け取る戻した値が undefined になる（書いたとおりの形だけ）。
 * @param {string} raw
 * @returns {boolean}
 */
export function isCookableTemplate(raw) {
  for (let k = 0; k < raw.length; k++) {
    if (raw[k] !== '\\') continue;
    const rest = raw.slice(k + 1, k + 64);
    if (/^(?:0\d|[1-9])/.test(rest) || (rest[0] === 'x' && !/^x[0-9a-fA-F]{2}/.test(rest))) return false;
    const u = rest[0] === 'u' ? /^u(?:[0-9a-fA-F]{4}|\{([0-9a-fA-F]+)\})/.exec(rest) : null;
    if (rest[0] === 'u' && (!u || parseInt(u[1] ?? '0', 16) > 0x10ffff)) return false;
    k++; // "\" の次の 1 文字（"\\" の 2 つ目など）は読み飛ばす
  }
  return true;
}

/**
 * 添字（scanJs の subscripts）のキー（T1_spec §1.1 の T1a-4 の「添字」。E・G・I で共有する）。キーは、"[" の直後の文字列
 * （'…'・"…"）かタグの無いテンプレート（${ の無いもの。o[`Math`]）で、"]" で閉じるものの戻した値（cookJs）。ほかの形
 * （変数・式）は key が null（変数に入れたキーは既知の見逃し。guidelines §5.2）。
 * @param {JsView} view
 * @returns {{start: number, end: number, key: string | null}[]} start は "[" の位置、end は "]" の次（key が null なら start + 1）
 */
export function subscriptKeys(view) {
  const byStart = new Map(view.literals.map((lit) => [lit.start, lit]));
  return view.subscripts.map((start) => {
    let k = start + 1;
    while (/\s/.test(view.code[k] ?? '')) k++;
    const lit = byStart.get(k + 1);
    if (!lit || !/^['"`]$/.test(view.code[k]) || lit.quote !== view.code[k]) return { start, end: start + 1, key: null };
    let close = lit.end + 1;
    while (/\s/.test(view.code[close] ?? '')) close++;
    if (view.code[close] !== ']') return { start, end: start + 1, key: null };
    return { start, end: close + 1, key: cookJs(view.code.slice(lit.start, lit.end)).text };
  });
}

/**
 * 文字列とタグの無いテンプレートの文字の部分の、戻した値（cookJs。T1a-4 ② の D）。タグ付きのテンプレートは含めない。
 * @param {JsView} view
 * @returns {{start: number, raw: string, value: string}[]} start は中身の始まりの位置、raw は書いたとおりの中身
 */
export function literalValues(view) {
  return view.literals
    .filter((lit) => !lit.isTagged)
    .map((lit) => {
      const raw = view.code.slice(lit.start, lit.end);
      return { start: lit.start, raw, value: cookJs(raw).text };
    });
}

// ---------------------------------------------------------------------------------------------
// 字句の形の上で読む部品（位置から行、正規表現の一覧、@ts-ignore の指示）
// ---------------------------------------------------------------------------------------------

/**
 * 位置から行番号（1 から）を引く関数を作る。
 * @param {string} text
 * @returns {(index: number) => number}
 */
export function lineFinder(text) {
  /** @type {number[]} */
  const starts = [0];
  for (let k = 0; k < text.length; k++) if (text[k] === '\n') starts.push(k + 1);
  return (index) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

/** 正規表現と表示の名前の組の表。 @typedef {ReadonlyArray<readonly [RegExp, string]>} RuleTable */

/**
 * 正規表現の一覧で text を調べ、当たった所ごとに 1 件にする。
 * @param {string} text
 * @param {RuleTable} table
 * @returns {{index: number, label: string}[]}
 */
export function scanTable(text, table) {
  /** @type {{index: number, label: string}[]} */
  const hits = [];
  for (const [re, label] of table) {
    for (const m of text.matchAll(new RegExp(re.source, `${re.flags}g`))) hits.push({ index: m.index ?? 0, label });
  }
  return hits;
}

/**
 * LINT-14 の後半: tsc の指示（@ts-ignore。T1a-4 ② の H で @ts-nocheck・@ts-expect-error も）の位置。tsc と同じく、行の
 * コメントの先頭か、ブロックのコメントの行の先頭にあるもの。
 * @param {{start: number, text: string}[]} comments
 * @param {'ts-ignore' | 'ts-nocheck' | 'ts-expect-error'} name
 * @returns {number[]} 位置
 */
export function tsDirectives(comments, name) {
  const lineHead = new RegExp(String.raw`^\/\/\/?\s*@${name}\b`);
  const blockHead = new RegExp(String.raw`^\s*(?:\/|\*)*\s*@${name}\b`);
  /** @type {number[]} */
  const hits = [];
  for (const c of comments) {
    if (c.text.startsWith('//')) {
      if (lineHead.test(c.text)) hits.push(c.start);
      continue;
    }
    let offset = 0;
    for (const line of c.text.split('\n')) {
      if (blockHead.test(line)) hits.push(c.start + offset);
      offset += line.length + 1;
    }
  }
  return hits;
}

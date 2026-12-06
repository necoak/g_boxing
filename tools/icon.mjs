// @ts-check
// アプリのアイコン（03 §5.6(1)、04 §2.6「ホーム画面アイコン」）。SVG と、iOS のホーム画面・マニフェスト用の PNG
// （180・192・512）を手続きで作る。PNG は自前の簡単なラスタライザで図形を塗り、node:zlib で組み立てる（画像ファイルを
// 持たない。REQ-025・050）。同じ Node（zlib の版）なら同じバイト列になる（決定的。build-report.json に Node と zlib の版を
// 残す。AC-T1a-05）。
// 図柄（04 §2.6）: 180×180。--bg-0 の角丸四角に、白いロープ（--rope）3 本を水平に引き、左下から右上へ朱（--self）の
// 折れ線（3 回ジグザグして上端に触れる）を太さ 14 で描く。文字は入れない。
// PNG は角を丸めず、四角の全面を --bg-0 で塗る不透明の RGB にする（iOS・Android がそれぞれの形に切り抜く。iOS は
// apple-touch-icon の透明の部分を黒で埋めるため。角丸は SVG だけ。04 §2.6 との違いとして報告する）。

import { deflateSync, inflateSync } from 'node:zlib';

/** 04 §2 の色（--bg-0・--rope・--self）。 */
const COLORS = Object.freeze({
  bg: '#0D1016',
  rope: '#E8ECF2',
  line: '#FF6B3D',
});

/** 図形の座標の広さ（04 §2.6 の 180×180。y は下向き）。 */
const VIEW_SIZE = 180;

/** 図形（0〜180 の座標）。SVG と PNG の両方をここから作る。 */
const SHAPES = Object.freeze({
  /** 角丸四角の角の半径（SVG だけ。PNG は四角） */
  plateRadius: 36,
  /** ロープ 3 本（上から。太さは 04 §2 の --rope の 2.5／2／2px の比） */
  ropes: Object.freeze([
    Object.freeze({ y: 58, width: 6 }),
    Object.freeze({ y: 92, width: 5 }),
    Object.freeze({ y: 126, width: 5 }),
  ]),
  ropeX0: 18,
  ropeX1: 162,
  /** 折れ線: 左下から、上がって下がるを 3 回（ジグザグ 3 回）くり返し、最後は太さの半分の y=7 まで上がって上端に触れる */
  polyline: Object.freeze({
    points: Object.freeze([
      [26, 150],
      [54, 106],
      [70, 126],
      [92, 80],
      [106, 98],
      [124, 52],
      [134, 66],
      [142, 7],
    ]),
    width: 14,
  }),
});

/** 画素あたりの標本（4×4 の超標本化。縁をなめらかにする）。 */
const SAMPLES_PER_AXIS = 4;

/** PNG のファイルの先頭の 8 バイト。 */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * アイコンの SVG の文字列（viewBox 0 0 180 180）。
 * @returns {string}
 */
export function iconSvg() {
  const { plateRadius, ropes, ropeX0, ropeX1, polyline } = SHAPES;
  const points = polyline.points.map(([x, y]) => `${x},${y}`).join(' ');
  const ropePaths = ropes
    .map((r) => `<path d="M${ropeX0} ${r.y}H${ropeX1}" stroke="${COLORS.rope}" stroke-width="${r.width}"/>`)
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_SIZE} ${VIEW_SIZE}">` +
    `<rect width="${VIEW_SIZE}" height="${VIEW_SIZE}" rx="${plateRadius}" fill="${COLORS.bg}"/>` +
    ropePaths +
    `<polyline points="${points}" fill="none" stroke="${COLORS.line}" stroke-width="${polyline.width}"` +
    ' stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>'
  );
}

/**
 * '#RRGGBB' を [r, g, b] にする。
 * @param {string} hex
 * @returns {[number, number, number]}
 */
function rgbOf(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/**
 * 点 (px, py) から線分 (ax, ay)-(bx, by) までの距離の 2 乗。
 * @param {number} px @param {number} py @param {number} ax @param {number} ay @param {number} bx @param {number} by
 * @returns {number}
 */
function distSqToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const qx = ax + t * dx - px;
  const qy = ay + t * dy - py;
  return qx * qx + qy * qy;
}

/** 塗る色を数にしたもの（標本ごとに文字列を読み直さない）。 */
const RGB = Object.freeze({
  bg: rgbOf(COLORS.bg),
  rope: rgbOf(COLORS.rope),
  line: rgbOf(COLORS.line),
});

/**
 * 0〜180 の座標の 1 点が、どの色で塗られるか（上に重なる図形が勝つ: 折れ線 → ロープ → 面）。
 * @param {number} x @param {number} y
 * @returns {readonly number[]}
 */
function colorAt(x, y) {
  const { ropes, ropeX0, ropeX1, polyline } = SHAPES;
  const half = polyline.width / 2;
  const pts = polyline.points;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    // 線分を太さの半分だけ広げた外接矩形の外なら、距離を計算しない（速さのためだけ。結果は変わらない）
    if (x < Math.min(ax, bx) - half || x > Math.max(ax, bx) + half) continue;
    if (y < Math.min(ay, by) - half || y > Math.max(ay, by) + half) continue;
    if (distSqToSegment(x, y, ax, ay, bx, by) <= half * half) return RGB.line;
  }
  if (x >= ropeX0 && x <= ropeX1) {
    for (const rope of ropes) {
      if (Math.abs(y - rope.y) <= rope.width / 2) return RGB.rope;
    }
  }
  return RGB.bg;
}

/**
 * アイコンを size×size の RGB（1 画素 3 バイト、行の順）に塗る。
 * @param {number} size 1 以上の整数
 * @returns {Uint8Array}
 */
export function renderIconRgb(size) {
  if (!Number.isInteger(size) || size < 1) throw new RangeError(`アイコンの大きさが正しくない: ${size}`);
  const out = new Uint8Array(size * size * 3);
  const scale = VIEW_SIZE / size;
  const n = SAMPLES_PER_AXIS;
  const count = n * n;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const c = colorAt((px + (sx + 0.5) / n) * scale, (py + (sy + 0.5) / n) * scale);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const i = (py * size + px) * 3;
      out[i] = Math.round(r / count);
      out[i + 1] = Math.round(g / count);
      out[i + 2] = Math.round(b / count);
    }
  }
  return out;
}

/** CRC-32（PNG の各チャンクの末尾。多項式 0xEDB88320）の表。 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/**
 * CRC-32 を計算する。
 * @param {Uint8Array} bytes
 * @returns {number} 符号なし 32 ビット
 */
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * PNG のチャンク（長さ・種類・中身・CRC）を作る。
 * @param {string} type 4 文字
 * @param {Uint8Array} data
 * @returns {Buffer}
 */
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const typeAndData = Buffer.concat([head.subarray(4), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData), 0);
  return Buffer.concat([head, data, crc]);
}

/**
 * RGB の画素から PNG（8 ビット・カラー形式 2・各行のフィルターは 0）を作る。
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} rgb width×height×3 バイト
 * @returns {Buffer}
 */
export function encodePng(width, height, rgb) {
  if (rgb.length !== width * height * 3) throw new RangeError('画素の数が大きさと合わない');
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // ビットの深さ
  ihdr[9] = 2; // カラー形式: RGB
  ihdr[10] = 0; // 圧縮
  ihdr[11] = 0; // フィルター
  ihdr[12] = 0; // インターレースなし
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    raw.set(rgb.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

/**
 * PNG の幅と高さを IHDR から読む。PNG でない・短すぎるときは null。
 * @param {Uint8Array} bytes
 * @returns {{width: number, height: number} | null}
 */
export function readPngSize(bytes) {
  if (bytes.length < 24) return null;
  for (let i = 0; i < PNG_SIGNATURE.length; i++) if (bytes[i] !== PNG_SIGNATURE[i]) return null;
  const view = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.toString('latin1', 12, 16) !== 'IHDR') return null;
  return { width: view.readUInt32BE(16), height: view.readUInt32BE(20) };
}

/**
 * PNG を読み、ビルドが作る形からの外れを挙げる（LINT-03 が使う。BREAK-03）: 署名と IHDR、各チャンクの CRC、
 * IHDR が 8 ビット・カラー形式 2（RGB）・圧縮 0・フィルター 0・インターレースなし、IDAT を伸ばした長さが (3w+1)h、
 * IEND で終わり後ろに余りが無い。
 * @param {Uint8Array} bytes
 * @returns {{width: number, height: number, problems: string[]}} 署名か IHDR が読めないときは width・height が 0
 */
export function inspectPng(bytes) {
  const size = readPngSize(bytes);
  if (!size) return { width: 0, height: 0, problems: ['PNG の署名か IHDR が無い'] };
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  /** @type {string[]} */
  const problems = [];
  /** @type {Buffer[]} */
  const idat = [];
  /** @type {Buffer | null} */
  let ihdr = null;
  let isEnded = false;
  let pos = PNG_SIGNATURE.length;
  while (pos < buf.length) {
    if (pos + 12 > buf.length) {
      problems.push('チャンクの頭が途中で切れている');
      break;
    }
    const dataEnd = pos + 8 + buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    if (dataEnd + 4 > buf.length) {
      problems.push(`${type} のチャンクが途中で切れている`);
      break;
    }
    if (buf.readUInt32BE(dataEnd) !== crc32(buf.subarray(pos + 4, dataEnd))) problems.push(`${type} の CRC が合わない`);
    const data = buf.subarray(pos + 8, dataEnd);
    pos = dataEnd + 4;
    if (type === 'IHDR') ihdr = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') {
      isEnded = true;
      break;
    }
  }
  if (!isEnded) problems.push('IEND で終わっていない');
  else if (pos !== buf.length) problems.push('IEND の後ろに余分なバイトがある');
  if (!ihdr || ihdr.length !== 13) problems.push('IHDR の長さが 13 でない');
  else {
    const format = [...ihdr.subarray(8, 13)];
    if (format.join(',') !== '8,2,0,0,0') {
      problems.push(`IHDR が 8 ビット・RGB・圧縮 0・フィルター 0・インターレースなしでない（${format.join(',')}）`);
    }
  }
  if (idat.length === 0) problems.push('IDAT が無い');
  else {
    try {
      const rawLength = inflateSync(Buffer.concat(idat)).length;
      const expected = (size.width * 3 + 1) * size.height;
      if (rawLength !== expected) problems.push(`IDAT を伸ばした長さが ${rawLength}（${expected} のはず）`);
    } catch {
      problems.push('IDAT を伸ばせない（壊れた deflate）');
    }
  }
  return { width: size.width, height: size.height, problems };
}

/**
 * 1 辺 size の PNG のアイコン。
 * @param {number} size
 * @returns {Buffer}
 */
export function iconPng(size) {
  return encodePng(size, size, renderIconRgb(size));
}

/** ビルドが使うアイコンの大きさ（03 §5.6(1): apple-touch-icon は 180、マニフェストは 192 と 512）。 */
export const ICON_SIZES = Object.freeze({ appleTouch: 180, manifest: Object.freeze([192, 512]) });

/**
 * ビルドが使うアイコン一式。
 * @returns {{svg: string, png: Map<number, Buffer>}}
 */
export function makeIcons() {
  const png = new Map();
  for (const size of [ICON_SIZES.appleTouch, ...ICON_SIZES.manifest]) png.set(size, iconPng(size));
  return { svg: iconSvg(), png };
}

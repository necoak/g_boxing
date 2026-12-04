// @ts-check
// tools/icon.mjs のアイコン（03 §5.6(1)、04 §2.6、AC-T1a-03・05）。PNG の形・大きさ・決定性と、図柄・塗った色を確かめる。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32 as zlibCrc32, inflateSync } from 'node:zlib';
import {
  crc32,
  encodePng,
  iconPng,
  iconSvg,
  inspectPng,
  makeIcons,
  readPngSize,
  renderIconRgb,
} from '../../tools/icon.mjs';

test('icon: crc32 は既知の値（"123456789" → 0xCBF43926、"IEND" → 0xAE426082、空 → 0）', () => {
  assert.equal(crc32(Buffer.from('123456789', 'latin1')), 0xcbf43926);
  assert.equal(crc32(Buffer.from('IEND', 'latin1')), 0xae426082);
  assert.equal(crc32(new Uint8Array(0)), 0);
});

test('icon: makeIcons は 180・192・512 の PNG と SVG を作り、PNG の大きさは IHDR のとおり', () => {
  const { svg, png } = makeIcons();
  assert.deepEqual([...png.keys()], [180, 192, 512]);
  for (const [size, bytes] of png) assert.deepEqual(readPngSize(bytes), { width: size, height: size });
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">'));
});

test('icon: 同じ大きさの PNG は 2 回作っても同じバイト列（決定的）', () => {
  assert.ok(iconPng(180).equals(iconPng(180)));
});

test('icon: PNG の末尾は IEND のチャンク（長さ 0・CRC AE426082）', () => {
  const bytes = iconPng(16);
  const IEND_CHUNK = [0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
  assert.deepEqual([...bytes.subarray(bytes.length - 12)], IEND_CHUNK);
});

test('icon: 180×180 で塗ると、隅は --bg-0・ロープ 3 本は --rope・折れ線は --self で、上端（1 行目）に触れる（04 §2.6。SPEC-03）', () => {
  const size = 180;
  const rgb = renderIconRgb(size);
  /** @param {number} x @param {number} y */
  const at = (x, y) => [...rgb.subarray((y * size + x) * 3, (y * size + x) * 3 + 3)];
  const BG_0 = [0x0d, 0x10, 0x16];
  const ROPE = [0xe8, 0xec, 0xf2];
  const SELF = [0xff, 0x6b, 0x3d];
  for (const [x, y] of [
    [0, 0],
    [179, 0],
    [0, 179],
    [179, 179],
    [20, 75],
  ]) {
    assert.deepEqual(at(x, y), BG_0, `(${x}, ${y})`);
  }
  for (const y of [58, 92, 126]) assert.deepEqual(at(20, y), ROPE, `ロープ y=${y}`);
  assert.deepEqual(at(62, 116), SELF);
  assert.deepEqual(at(142, 0), SELF, '上端に触れる');
  const hasGold = [...Array(size * size).keys()].some((i) => rgb[i * 3] === 0xf5 && rgb[i * 3 + 1] === 0xc5);
  assert.equal(hasGold, false, '04 §2.6 に無い金の点は描かない');
});

test('icon: 折れ線は左下から右上へ、3 回ジグザグして、太さ 14 の端が上端に触れる（04 §2.6。SPEC-03）', () => {
  const svg = iconSvg();
  const pointsText = svg.match(/<polyline points="([^"]+)"/)?.[1] ?? '';
  const points = pointsText.split(' ').map((pair) => pair.split(',').map(Number));
  assert.match(svg, /<polyline [^>]*stroke-width="14"/);
  const [first, last] = [points[0], points[points.length - 1]];
  assert.ok(first[0] < 90 && first[1] > 90, `始まりは左下: ${first}`);
  assert.ok(last[0] > 90, `終わりは右: ${last}`);
  assert.equal(last[1], 14 / 2, '終わりの y は太さの半分（丸い端が y=0 に触れる）');
  const downs = points.slice(1).filter((pt, i) => pt[1] > points[i][1]).length;
  assert.equal(downs, 3, '下がる区間が 3 つ（ジグザグ 3 回）');
});

test('icon: PNG の IDAT を復号すると、各行の先頭のフィルターは 0 で、画素は renderIconRgb と同じ', () => {
  const size = 8;
  const bytes = iconPng(size);
  // IHDR（8+13+4）の後ろに IDAT が 1 つだけある
  const idatStart = 8 + 25;
  const length = bytes.readUInt32BE(idatStart);
  assert.equal(bytes.toString('latin1', idatStart + 4, idatStart + 8), 'IDAT');
  const raw = inflateSync(bytes.subarray(idatStart + 8, idatStart + 8 + length));
  const rgb = renderIconRgb(size);
  assert.equal(raw.length, (size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    assert.equal(raw[y * (size * 3 + 1)], 0);
    assert.deepEqual(
      [...raw.subarray(y * (size * 3 + 1) + 1, (y + 1) * (size * 3 + 1))],
      [...rgb.subarray(y * size * 3, (y + 1) * size * 3)],
    );
  }
});

/**
 * PNG のチャンクを順にたどる（実装の crc32 を使わず、CRC は node:zlib の crc32 で照合する。BREAK-03）。
 * @param {Buffer} png
 * @returns {{type: string, data: Buffer, crcOk: boolean}[]}
 */
function walkChunks(png) {
  const chunks = [];
  let pos = 8;
  while (pos < png.length) {
    const length = png.readUInt32BE(pos);
    const type = png.toString('latin1', pos + 4, pos + 8);
    const data = png.subarray(pos + 8, pos + 8 + length);
    const crcOk = png.readUInt32BE(pos + 8 + length) === zlibCrc32(png.subarray(pos + 4, pos + 8 + length));
    chunks.push({ type, data, crcOk });
    pos += 12 + length;
  }
  assert.equal(pos, png.length, 'チャンクの長さの合計がファイルの長さと合う');
  return chunks;
}

test('icon: 180・192・512 の PNG は、どのチャンクの CRC も zlib.crc32 と一致し、IHDR が 8 ビット・RGB・インターレースなし（BREAK-03）', () => {
  for (const [size, png] of makeIcons().png) {
    const chunks = walkChunks(png);
    assert.deepEqual(
      chunks.map((c) => [c.type, c.crcOk]),
      [
        ['IHDR', true],
        ['IDAT', true],
        ['IEND', true],
      ],
      String(size),
    );
    const ihdr = chunks[0].data;
    assert.equal(ihdr.length, 13);
    assert.deepEqual([ihdr.readUInt32BE(0), ihdr.readUInt32BE(4)], [size, size]);
    assert.deepEqual([...ihdr.subarray(8, 13)], [8, 2, 0, 0, 0], `${size}: 深さ・カラー形式・圧縮・フィルター・インターレース`);
    assert.equal(inflateSync(chunks[1].data).length, (3 * size + 1) * size, `${size}: IDAT を伸ばした長さ`);
  }
});

test('icon: inspectPng は正しい PNG に外れなし、CRC・IHDR・IDAT の長さ・IEND の後ろの余りを見つける（LINT-03 が使う）', () => {
  const png = iconPng(8);
  assert.deepEqual(inspectPng(png), { width: 8, height: 8, problems: [] });
  const badCrc = Buffer.from(png);
  badCrc[8 + 8 + 13] ^= 0xff;
  assert.deepEqual(inspectPng(badCrc).problems, ['IHDR の CRC が合わない']);
  const interlaced = Buffer.from(png);
  interlaced[8 + 8 + 12] = 1;
  interlaced.writeUInt32BE(zlibCrc32(interlaced.subarray(12, 8 + 8 + 13)), 8 + 8 + 13);
  assert.deepEqual(inspectPng(interlaced).problems, ['IHDR が 8 ビット・RGB・圧縮 0・フィルター 0・インターレースなしでない（8,2,0,0,1）']);
  const wide = Buffer.from(png);
  wide.writeUInt32BE(9, 16); // 幅だけ 9 に（中身は 8 のまま）
  wide.writeUInt32BE(zlibCrc32(wide.subarray(12, 8 + 8 + 13)), 8 + 8 + 13);
  assert.deepEqual(inspectPng(wide).problems, [`IDAT を伸ばした長さが ${(3 * 8 + 1) * 8}（${(3 * 9 + 1) * 8} のはず）`]);
  assert.deepEqual(inspectPng(Buffer.concat([png, Buffer.from([0])])).problems, ['IEND の後ろに余分なバイトがある']);
  assert.deepEqual(inspectPng(png.subarray(0, png.length - 12)).problems, ['IEND で終わっていない']);
  assert.deepEqual(inspectPng(Buffer.from('not a png at all, really not')), {
    width: 0,
    height: 0,
    problems: ['PNG の署名か IHDR が無い'],
  });
});

test('icon: readPngSize は PNG でない・短い・IHDR でないものに null を返す', () => {
  const png = iconPng(4);
  assert.equal(readPngSize(Buffer.from('GIF89a this is not a png at all')), null);
  assert.equal(readPngSize(png.subarray(0, 20)), null);
  const broken = Buffer.from(png);
  broken.write('XXXX', 12, 'latin1');
  assert.equal(readPngSize(broken), null);
});

test('icon: 大きさ 0・小数・画素の数の食い違いは RangeError', () => {
  assert.throws(() => renderIconRgb(0), RangeError);
  assert.throws(() => renderIconRgb(1.5), RangeError);
  assert.throws(() => encodePng(2, 2, new Uint8Array(11)), RangeError);
});

test('icon: 1×1 でも作れる（最小）', () => {
  assert.deepEqual(readPngSize(iconPng(1)), { width: 1, height: 1 });
});

test('icon: SVG は --bg-0 の角丸四角・白いロープ 3 本・朱の折れ線だけで、文字も外部への参照も無い（04 §2.6。SPEC-03）', () => {
  const svg = iconSvg();
  assert.match(svg, /<rect width="180" height="180" rx="36" fill="#0D1016"\/>/);
  assert.equal(svg.match(/<path [^>]*stroke="#E8ECF2"/g)?.length, 3);
  assert.match(svg, /<polyline [^>]*stroke="#FF6B3D"/);
  for (const absent of ['#151A23', '#3A4456', '#F5C542', '<text', '<circle']) assert.ok(!svg.includes(absent), absent);
  assert.deepEqual(svg.match(/https?:\/\/[^"]+/g), ['http://www.w3.org/2000/svg']);
});

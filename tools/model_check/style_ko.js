// スタイル相性別の決着分布（v=55・10R・25組×600）: node style_ko.js <params>
import fs from 'node:fs';
import { runSet } from './sets.js';
import { STYLES, styleS } from './engine.js';
import { getParams } from './params.js';
import './fixes.js';
const name = process.argv[2] || 'spec'; const P = getParams(name); const N = 600;
const groups = { adv: [], even: [], mirror: [] }; const perStyle = {};
for (const a of STYLES) for (const b of STYLES) {
  const rs = runSet(N, 55, 10, P, { styleA: a, styleB: b, seedBase: 60000 + 100000 * (STYLES.indexOf(a) * 5 + STYLES.indexOf(b)), record: false });
  const s = styleS(a, b);
  for (const r of rs) {
    // 有利側視点に揃える（s=-1 は B を有利側とみなす）
    const advIsA = s >= 0; const winAdv = advIsA ? r.winner === 'A' : r.winner === 'B'; const winDis = advIsA ? r.winner === 'B' : r.winner === 'A';
    const rec = { ko: r.method === 'KO' || r.method === 'TKO', dec: r.method === 'DEC', draw: r.method === 'DRAW', winAdv, winDis };
    if (a === b) groups.mirror.push(rec); else if (s === 0) groups.even.push(rec); else groups.adv.push(rec);
    for (const [st, side] of [[a, 'A'], [b, 'B']]) { const o = (perStyle[st] ||= { n: 0, ko: 0, koWin: 0, koLoss: 0, dec: 0, draw: 0 }); o.n++; if (rec.ko) { o.ko++; if (r.winner === side) o.koWin++; else o.koLoss++; } if (rec.dec) o.dec++; if (rec.draw) o.draw++; }
  }
}
const agg = (arr) => ({ n: arr.length, ko: arr.filter((x) => x.ko).length / arr.length, dec: arr.filter((x) => x.dec).length / arr.length, draw: arr.filter((x) => x.draw).length / arr.length, koByAdv: arr.filter((x) => x.ko && x.winAdv).length / arr.length, koByDis: arr.filter((x) => x.ko && x.winDis).length / arr.length, winAdv: arr.filter((x) => x.winAdv).length / arr.length });
const out = { name, groups: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, agg(v)])), perStyle: Object.fromEntries(Object.entries(perStyle).map(([k, o]) => [k, { n: o.n, ko: o.ko / o.n, koWin: o.koWin / o.n, koLoss: o.koLoss / o.n, dec: o.dec / o.n, draw: o.draw / o.n }])) };
fs.writeFileSync(`results/style_ko_${name}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));

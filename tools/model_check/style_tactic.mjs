// スタイル×作戦の相乗: A=(スタイル s, 作戦 t)、B=5スタイル均等・作戦はスタイルの傾向（主50/副30/第三20）から抽選。v=55、10R。
import { runSet } from './sets.js';
import { STYLES, mulberry32 } from './engine.js';
import { getParams } from './params.js';
import './fixes.js';
const name = process.argv[2] || 'ld1'; const N = +(process.argv[3] || 300); const V = +(process.argv[4] || 55);
const P = getParams(name);
const TEND = { IN: ['P', 'B', 'K'], OUT: ['O', 'C', 'P'], SLG: ['K', 'P', 'B'], CTR: ['C', 'O', 'K'], BF: ['P', 'O', 'B'] };
const rng = mulberry32(12345);
const pickB = (i, sa, sb) => { const u = ((i * 2654435761) >>> 0) / 4294967296; const t = TEND[sb]; return u < 0.5 ? t[0] : u < 0.8 ? t[1] : t[2]; };
const out = {};
for (const s of STYLES) {
  const row = {};
  for (const t of ['P', 'O', 'C', 'B', 'K', 'N']) {
    let w = 0, n = 0;
    for (const b of STYLES) { const rs = runSet(N, V, 10, P, { styleA: s, styleB: b, tacticA: () => t, tacticB: () => 'N', seedBase: 90000 + 1000 * STYLES.indexOf(b) }); for (const r of rs) { w += r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0; n++; } }
    row[t] = +(100 * w / n).toFixed(1);
  }
  const vals = Object.entries(row).filter(([k]) => k !== 'N').map(([, v]) => v);
  row.best = Math.max(...vals); out[s] = row;
  console.log(name, `v=${V}`, s, JSON.stringify(row));
}

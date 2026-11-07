// B-12: 予想勝率の較正を σ=4 固定と σ(R)=3.75+10/R で比べる: node calib_q.js <params> [sCoef]
import { simulateFight, mulberry32, styleS } from './engine.js';
import { getParams } from './params.js';
import './fixes.js';
import { genNPC, scoutCenter, ovr } from './npc.js';
const P = getParams(process.argv[2] || 'spec'); const sC = +(process.argv[3] || 2.0);
const res = {};
for (const R of [4, 6, 8, 10, 12]) {
  const pts = [];
  for (let i = 0; i < 10000; i++) {
    const r = mulberry32(1234567 + i);
    const a = genNPC(45 + 20 * r(), r); const b = genNPC(ovr(a.stats) + (r() * 2 - 1) * 10, r);
    const est = scoutCenter(b.stats, 2, r);
    const f = simulateFight({ R, seed: 700000 + 7919 * i, A: { stats: a.stats, style: a.style, tactic: 'N' }, B: { stats: b.stats, style: b.style, tactic: 'N', traits: b.traits }, choiceA: true }, P);
    pts.push({ d: ovr(a.stats) - ovr(est), s: styleS(a.style, b.style), w: f.winner === 'A' ? 1 : f.winner === 'D' ? 0.5 : 0 });
  }
  const dev = (sg, sc) => { const q = pts.map((p) => ({ ph: 1 / (1 + Math.exp(-(p.d + sc * p.s) / sg)), w: p.w })).sort((x, y) => x.ph - y.ph); let mx = 0; for (let k = 0; k < 10; k++) { const seg = q.slice(k * 1000, (k + 1) * 1000); const a = seg.reduce((x, p) => x + p.ph, 0) / 1000, b = seg.reduce((x, p) => x + p.w, 0) / 1000; mx = Math.max(mx, Math.abs(a - b)); } return mx; };
  let best = null; for (let sg = 2; sg <= 10; sg += 0.25) for (let sc = 0; sc <= 6; sc += 0.5) { let ll = 0; for (const p of pts) { const q = 1 / (1 + Math.exp(-(p.d + sc * p.s) / sg)); ll += p.w * Math.log(q) + (1 - p.w) * Math.log(1 - q); } if (!best || ll > best.ll) best = { sg, sc, ll }; }
  res[R] = { dev4: +(100 * dev(4, 2)).toFixed(1), devR: +(100 * dev(3.75 + 10 / R, sC)).toFixed(1), fitSigma: best.sg, fitS: best.sc };
}
console.log(process.argv[2], JSON.stringify(res));

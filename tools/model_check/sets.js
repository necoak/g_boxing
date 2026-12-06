// §12.1 の検証セットと、§13 の指標＋グラフの面白さの補助指標
'use strict';
import { simulateFight, STYLES, fightSeconds, mulberry32 } from './engine.js';

export const KEYS = ['POW', 'SPD', 'TEC', 'DEF', 'STA', 'TGH', 'HRT'];
export function flat(v) { const o = {}; for (const k of KEYS) o[k] = v; return o; }

/** 標準対戦セット(N, v, R)。opts.delta で能力差セット、opts.statsA/statsB で上書き */
export function runSet(N, v, R, P, opts = {}) {
  const out = [];
  const d = opts.delta || 0;
  for (let i = 0; i < N; i++) {
    const pair = i % 25;
    const sa = opts.styleA || STYLES[Math.floor(pair / 5)], sb = opts.styleB || STYLES[pair % 5];
    const A = { stats: opts.statsA ? opts.statsA(i) : flat(v + d / 2), style: sa, tactic: opts.tacticA ? opts.tacticA(i, sa, sb) : 'N', pace: opts.paceA || 'even' };
    const B = { stats: opts.statsB ? opts.statsB(i) : flat(v - d / 2), style: sb, tactic: opts.tacticB ? opts.tacticB(i, sa, sb) : 'N', pace: opts.paceB || 'even' };
    const res = simulateFight({ R, seed: (opts.seedBase ?? 1000) + 7919 * i, A, B, choiceA: opts.choiceA !== false, record: opts.record !== false, force: opts.force }, P);
    res.styles = [sa, sb]; res.tactics = [A.tactic, B.tactic];
    out.push(res);
  }
  return out;
}

function pct(arr, q) { if (!arr.length) return NaN; const s = Float64Array.from(arr).sort(); const i = Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1)))); return s[i]; }
export const median = (a) => pct(a, 0.5);
export const p90 = (a) => pct(a, 0.9);
export const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export function leadChanges(G, n) {
  let last = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const g = G[i];
    if (g >= 15) { if (last === -1) c++; last = 1; }
    else if (g <= -15) { if (last === 1) c++; last = -1; }
  }
  return c;
}
function flips(G, n, thr) {
  let last = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const g = G[i];
    if (g > thr) { if (last === -1) c++; last = 1; }
    else if (g < -thr) { if (last === 1) c++; last = -1; }
  }
  return c;
}

export function summarize(rs) {
  const n = rs.length;
  const m = {};
  const cnt = (f) => rs.filter(f).length;
  m.n = n;
  m.ko = cnt((r) => r.method === 'KO') / n;
  m.tko = cnt((r) => r.method === 'TKO') / n;
  m.kotko = m.ko + m.tko;
  m.dec = cnt((r) => r.method === 'DEC') / n;
  m.draw = cnt((r) => r.method === 'DRAW') / n;
  m.winA = cnt((r) => r.winner === 'A') / n;
  m.winA_nodraw = cnt((r) => r.winner === 'A') / Math.max(1, cnt((r) => r.winner !== 'D'));
  const lc = [], comeback = [], flip5 = [], maxAbs = [], edgeShare = [], run80 = [], sdG = [];
  let thirds = [[], [], []];
  let early70 = 0, earlyKO = 0;
  let pred13 = [0, 0], pred23 = [0, 0], lateRev = [0, 0];
  let edgeTicks = 0, allTicks = 0;
  for (const r of rs) {
    const T = r.R * 30, e = r.endTick, G = r.G;
    const nonFinal = r.method === 'KO' || r.method === 'TKO' ? e - 1 : e;
    lc.push(leadChanges(G, e));
    flip5.push(flips(G, e, 5));
    if (r.winner === 'A' || r.winner === 'B') {
      let mn = 0;
      for (let i = 0; i < nonFinal; i++) { const g = r.winner === 'A' ? G[i] : -G[i]; if (g < mn) mn = g; }
      comeback.push(mn <= -40 ? 1 : 0);
    }
    let mx = 0, run = 0, best = 0, sum = 0, sum2 = 0;
    for (let i = 0; i < nonFinal; i++) {
      const a = Math.abs(G[i]);
      if (a > mx) mx = a;
      if (a >= 90) edgeTicks++;
      allTicks++;
      if (a >= 80) { run++; if (run > best) best = run; } else run = 0;
      sum += G[i]; sum2 += G[i] * G[i];
      const th = Math.min(2, Math.floor(3 * i / T));
      thirds[th].push(a);
      if (i < 0.4 * T && a >= 70) { /* flag below */ }
    }
    maxAbs.push(mx); run80.push(best);
    const nn = Math.max(1, nonFinal); sdG.push(Math.sqrt(Math.max(0, sum2 / nn - (sum / nn) ** 2)));
    let e70 = false;
    for (let i = 0; i < Math.min(nonFinal, Math.floor(0.4 * T)); i++) if (Math.abs(G[i]) >= 70) { e70 = true; break; }
    if (e70) early70++;
    if ((r.method === 'KO' || r.method === 'TKO') && e <= T / 3) earlyKO++;
    const w = r.winner === 'A' ? 1 : r.winner === 'B' ? -1 : 0;
    const i13 = Math.floor(T / 3) - 1, i23 = Math.floor(2 * T / 3) - 1;
    if (w !== 0 && nonFinal > i13 && Math.abs(G[i13]) >= 10) { pred13[1]++; if (Math.sign(G[i13]) === w) pred13[0]++; }
    if (w !== 0 && nonFinal > i23 && Math.abs(G[i23]) >= 10) { pred23[1]++; if (Math.sign(G[i23]) === w) pred23[0]++; }
    if (w !== 0 && nonFinal > i23 && Math.abs(G[i23]) >= 20) { lateRev[1]++; if (Math.sign(G[i23]) !== w) lateRev[0]++; }
  }
  m.leadChanges = mean(lc);
  m.flips5 = mean(flip5);
  m.comebackWin = mean(comeback);
  m.downs = mean(rs.map((r) => r.downs[0] + r.downs[1]));
  m.choices = mean(rs.map((r) => r.nChoices));
  m.choice0 = cnt((r) => r.nChoices === 0) / n;
  const decs = rs.filter((r) => r.method === 'DEC');
  const big = decs.filter((r) => Math.abs(r.finalG) >= 10);
  const mis = (r) => (r.finalG > 0 ? 'A' : r.finalG < 0 ? 'B' : 'X') !== r.winner;
  m.mismatchBig = big.filter(mis).length / Math.max(1, big.length);
  m.mismatchAll = decs.filter(mis).length / Math.max(1, decs.length);
  m.endRatio = mean(rs.map((r) => r.endTick / (r.R * 30)));
  const minS = []; for (const r of rs) { minS.push(r.minS[0], r.minS[1]); }
  m.minSmed = median(minS);
  m.minSlt03 = minS.filter((x) => x < 0.3).length / minS.length;
  const secs = rs.map(fightSeconds);
  m.secMed = median(secs); m.secP90 = p90(secs); m.secMax = Math.max(...secs); m.secMin = Math.min(...secs);
  m.secOver120 = secs.filter((s) => s > 120).length / n;
  m.secUnder60 = secs.filter((s) => s < 60).length / n;
  m.meanAbsThirds = thirds.map((a) => mean(a));
  m.maxAbsMed = median(maxAbs);
  m.sdGmean = mean(sdG);
  m.edge90Share = edgeTicks / Math.max(1, allTicks);
  m.run80P90 = p90(run80);
  m.early70 = early70 / n;
  m.earlyKO = earlyKO / n;
  m.pred13 = pred13[0] / Math.max(1, pred13[1]);
  m.pred23 = pred23[0] / Math.max(1, pred23[1]);
  m.lateRev = lateRev[0] / Math.max(1, lateRev[1]);
  const fin = rs.filter((r) => r.route);
  const pre = fin.filter((r) => r.endTick >= 2).map((r) => (r.winner === 'A' ? 1 : -1) * r.G[r.endTick - 2]);
  m.preKOGmed = median(pre); m.preKOGp90 = p90(pre);
  m.loserH0med = median(fin.map((r) => r.loserH0));
  m.routes = {}; for (const r of fin) m.routes[r.route] = (m.routes[r.route] || 0) + 1;
  m.spirit = mean(rs.map((r) => (r.spiritFired[0] ? 1 : 0) + (r.spiritFired[1] ? 1 : 0)));
  // 選択肢の内訳
  const kinds = {}, picks = {};
  for (const r of rs) for (const c of r.choices) { kinds[c.kind] = (kinds[c.kind] || 0) + 1; const k = c.kind + ':' + c.id; picks[k] = (picks[k] || 0) + 1; }
  m.choiceKinds = Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, +(v / n).toFixed(3)]));
  m.choicePicks = picks;
  return m;
}

export function fmtPct(x, d = 1) { return (100 * x).toFixed(d) + '%'; }

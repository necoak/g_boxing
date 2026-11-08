// 試合レベルの全検証。node run_all.js <paramsName> → results/<name>.json
'use strict';
import fs from 'node:fs';
import { simulateFight, mulberry32, STYLES, TACTICS, TACTIC_BEATS, tacticR, styleS } from './engine.js';
import { runSet, summarize, flat, KEYS, mean } from './sets.js';
import { getParams } from './params.js';
import './fixes.js';
import { genNPC, pickTendency, predictWin, scoutCenter, ovr } from './npc.js';

const name = process.argv[2] || 'spec';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const P = getParams(name);
const out = { name, params: P };
const want = (k) => !only || only.includes(k);
const t0 = Date.now();
const log = (...a) => console.error(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);
const strip = (m) => { const { choicePicks, ...rest } = m; return { ...rest, choicePicks }; };

// 1. 標準対戦セット(2000, 50, R) — B-01〜B-07, B-13, 時間, グラフ指標, I1
if (want('std')) {
  out.std = {};
  let i1 = 0;
  for (const R of [4, 6, 8, 10, 12]) {
    const rs = runSet(2000, 50, R, P);
    for (const r of rs) {
      const fin = r.method === 'KO' || r.method === 'TKO';
      for (let i = 0; i < r.endTick; i++) if (Math.abs(r.G[i]) >= 100 && !(fin && i === r.endTick - 1)) i1++;
      if (fin && Math.abs(r.G[r.endTick - 1]) !== 100) i1++;
    }
    const m = summarize(rs);
    // KO直前のG（勝者視点）と、KOの直前20tickでの最大|G|
    const pre = [];
    for (const r of rs) if (r.method === 'KO' || r.method === 'TKO') { const w = r.winner === 'A' ? 1 : -1; if (r.endTick >= 2) pre.push(w * r.G[r.endTick - 2]); }
    pre.sort((a, b) => a - b);
    m.preKOGmed = pre[Math.floor(pre.length / 2)];
    m.preKOGp10 = pre[Math.floor(pre.length * 0.1)];
    m.preKOGp90 = pre[Math.floor(pre.length * 0.9)];
    // 時間分布
    out.std[R] = strip(m);
    log('std', R, (m.kotko * 100).toFixed(1));
  }
  out.i1viol = i1;
}

// 2. 能力差の効き（B-08）と勝率曲線
if (want('delta')) {
  out.delta = {};
  for (const R of [4, 10, 12]) {
    out.delta[R] = {};
    for (const d of [0, 2, 4, 5, 6, 8, 10, 15, 20]) {
      const rs = runSet(2000, 55, R, P, { delta: d });
      const m = summarize(rs);
      out.delta[R][d] = { winA: m.winA, draw: m.draw, kotko: m.kotko, koByStronger: rs.filter((r) => r.winner === 'A' && r.method !== 'DEC').length / rs.length, koByWeaker: rs.filter((r) => r.winner === 'B' && r.method !== 'DEC').length / rs.length, comeback: m.comebackWin, leadChanges: m.leadChanges, choices: m.choices };
    }
    log('delta', R);
  }
  // 選択肢なし（A も選択しない）での Δ0 / Δ5 / Δ10（10R）
  out.deltaNoChoice = {};
  for (const d of [0, 5, 10]) { const m = summarize(runSet(4000, 55, 10, P, { delta: d, choiceA: false })); out.deltaNoChoice[d] = { winA: m.winA, draw: m.draw }; }
  const m0 = summarize(runSet(4000, 55, 10, P, { delta: 0, choiceA: true })); out.deltaNoChoice.on0 = { winA: m0.winA };
  log('deltaNoChoice');
}

// 3. スタイルの釣り合い（B-09）: 25組×1,200、v=55、10R
if (want('style')) {
  const mat = {};
  for (const a of STYLES) for (const b of STYLES) {
    const rs = runSet(1200, 55, 10, P, { styleA: a, styleB: b, seedBase: 50000 + 100000 * (STYLES.indexOf(a) * 5 + STYLES.indexOf(b)) });
    mat[a + '-' + b] = rs.filter((r) => r.winner === 'A').length / rs.length + 0.5 * rs.filter((r) => r.winner === 'D').length / rs.length;
  }
  const per = {};
  for (const s of STYLES) {
    const v = [];
    for (const o of STYLES) { if (o === s) continue; v.push(mat[s + '-' + o], 1 - mat[o + '-' + s]); }
    per[s] = mean(v);
  }
  // s=+1 の組（有利側視点、両方の役割の平均）、s=0 の組
  const plus = [], zero = [];
  for (const a of STYLES) for (const b of STYLES) {
    if (a === b) continue;
    const s = styleS(a, b);
    const wa = (mat[a + '-' + b] + 1 - mat[b + '-' + a]) / 2; // a の視点
    if (s === 1) plus.push(wa); else if (s === 0) zero.push(wa);
  }
  out.style = { mat, per, plus, plusRange: [Math.min(...plus), Math.max(...plus)], zeroRange: [Math.min(...zero), Math.max(...zero)] };
  log('style');
}

// 4. 作戦（B-10a/b/c）・情報（B-11）
if (want('tactic')) {
  const rnd = mulberry32(777);
  const rStyle = () => STYLES[Math.floor(rnd() * 5)];
  const fight = (seed, sa, ta, sb, tb, R = 10) => simulateFight({ R, seed, A: { stats: flat(55), style: sa, tactic: ta }, B: { stats: flat(55), style: sb, tactic: tb }, choiceA: !P.noChoiceTactic }, P);
  const wr = (rs) => rs.reduce((x, r) => x + (r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0), 0) / rs.length;
  out.b10a = {};
  for (const t of [...TACTICS, 'N']) {
    const rs = []; for (let i = 0; i < 3000; i++) rs.push(fight(200000 + 7919 * i, rStyle(), t, rStyle(), 'N'));
    out.b10a[t] = wr(rs);
  }
  log('b10a');
  out.b10c = {};
  for (const target of [1, 0, -1]) {
    const rs = [];
    for (let i = 0; i < 5000; i++) {
      let ta, tb;
      do { ta = TACTICS[Math.floor(rnd() * 5)]; tb = TACTICS[Math.floor(rnd() * 5)]; } while (tacticR(ta, tb) !== target);
      rs.push(fight(300000 + 7919 * i, rStyle(), ta, rStyle(), tb));
    }
    out.b10c[target] = wr(rs);
  }
  log('b10c');
  // B-10b: 125文脈 × 5作戦 × 160試合
  const spreads = []; let bestCount = {};
  for (const sa of STYLES) for (const sb of STYLES) for (const tb of TACTICS) {
    const w = [];
    for (const ta of TACTICS) { const rs = []; for (let i = 0; i < 160; i++) rs.push(fight(400000 + 7919 * i, sa, ta, sb, tb)); w.push(wr(rs)); }
    spreads.push(Math.max(...w) - Math.min(...w));
    const bi = TACTICS[w.indexOf(Math.max(...w))]; bestCount[bi] = (bestCount[bi] || 0) + 1;
  }
  out.b10b = { meanSpread: mean(spreads), bestCount };
  log('b10b');
  // B-11: 相手は傾向どおり、読まれ度0。Lv0=作戦無作為、Lv1=主作戦に勝つ作戦
  const b11 = { lv0: [], lv1: [] };
  for (let i = 0; i < 6000; i++) {
    const npc = genNPC(55, mulberry32(900000 + i));
    const tb = pickTendency(npc.tend, rnd);
    const sa = rStyle();
    const t0_ = TACTICS[Math.floor(rnd() * 5)];
    const cs = TACTICS.filter((x) => TACTIC_BEATS[x].includes(npc.tend[0]));
    const t1 = cs[Math.floor(rnd() * 2)];
    const B = { stats: flat(55), style: npc.style, tactic: tb };
    b11.lv0.push(simulateFight({ R: 10, seed: 500000 + 7919 * i, A: { stats: flat(55), style: sa, tactic: t0_ }, B, choiceA: !P.noChoiceTactic }, P));
    b11.lv1.push(simulateFight({ R: 10, seed: 500000 + 7919 * i, A: { stats: flat(55), style: sa, tactic: t1 }, B, choiceA: !P.noChoiceTactic }, P));
  }
  out.b11 = { lv0: wr(b11.lv0), lv1: wr(b11.lv1) };
  log('b11');
}

// 5. 予想勝率の較正（B-12）
if (want('calib')) {
  out.calib = {};
  for (const R of [4, 6, 8, 10, 12]) {
    const pts = [];
    for (let i = 0; i < 10000; i++) {
      const r = mulberry32(1234567 + i);
      const a = genNPC(45 + 20 * r(), r);
      const b = genNPC(ovr(a.stats) + (r() * 2 - 1) * 10, r);
      const est = scoutCenter(b.stats, 2, r);
      const ph = predictWin(a.stats, a.style, est, b.style);
      const res = simulateFight({ R, seed: 700000 + 7919 * i, A: { stats: a.stats, style: a.style, tactic: 'N' }, B: { stats: b.stats, style: b.style, tactic: 'N', traits: b.traits }, choiceA: true }, P);
      pts.push({ ph, w: res.winner === 'A' ? 1 : res.winner === 'D' ? 0.5 : 0, d: ovr(a.stats) - ovr(est), s: styleS(a.style, b.style) });
    }
    pts.sort((x, y) => x.ph - y.ph);
    const dec = [];
    for (let k = 0; k < 10; k++) {
      const seg = pts.slice(k * 1000, (k + 1) * 1000);
      dec.push({ ph: mean(seg.map((p) => p.ph)), act: mean(seg.map((p) => p.w)) });
    }
    // σ と スタイル係数の最尤推定（格子探索）
    let best = null;
    for (let sg = 2; sg <= 10; sg += 0.25) for (let sc = 0; sc <= 6; sc += 0.5) {
      let ll = 0;
      for (const p of pts) { const q = 1 / (1 + Math.exp(-(p.d + sc * p.s) / sg)); ll += p.w * Math.log(q) + (1 - p.w) * Math.log(1 - q); }
      if (!best || ll > best.ll) best = { sg, sc, ll };
    }
    out.calib[R] = { deciles: dec, maxDev: Math.max(...dec.map((d) => Math.abs(d.ph - d.act))), fitSigma: best.sg, fitStyle: best.sc };
    log('calib', R);
  }
}

// 6. スタミナの効き（B-14）
if (want('sta')) {
  const sa = flat(50); sa.STA = 70; const sb = flat(50); sb.STA = 30;
  const m = summarize(runSet(2000, 50, 10, P, { statsA: () => sa, statsB: () => sb }));
  out.b14 = m.winA + 0.5 * m.draw;
  log('b14');
}

// 7. 選択肢の価値（10R・同格。最初の選択の種類ごとに、強制した選択肢での勝率を比べる）
if (want('choice')) {
  const variants = {
    pinch: ['clinch', 'footwork', 'breathe', 'hitback'],
    chance: ['rush', 'body', 'jabpoint', 'bait'],
    clutch: ['spurt', 'save', 'second'],
  };
  out.choice = {};
  const N = 6000;
  const base = runSet(N, 55, 10, P, { seedBase: 800000 });
  const off = runSet(N, 55, 10, P, { seedBase: 800000, choiceA: false });
  out.choice.omakaseAll = base.filter((r) => r.winner === 'A').length / N;
  out.choice.noneAll = off.filter((r) => r.winner === 'A').length / N;
  for (const [kind, ids] of Object.entries(variants)) {
    out.choice[kind] = {};
    const idx = []; base.forEach((r, i) => { if (r.choices.length && r.choices[0].kind === kind) idx.push(i); });
    const w = (rs) => idx.reduce((x, i) => x + (rs[i].winner === 'A' ? 1 : rs[i].winner === 'D' ? 0.5 : 0), 0) / Math.max(1, idx.length);
    out.choice[kind].n = idx.length;
    out.choice[kind].omakase = w(base);
    out.choice[kind].none = w(off);
    const picked = {}; for (const i of idx) { const c = base[i].choices[0]; picked[c.id] = (picked[c.id] || 0) + 1; }
    out.choice[kind].omakasePicks = picked;
    for (const id of ids) {
      const rs = runSet(N, 55, 10, P, { seedBase: 800000, force: { [kind]: id } });
      out.choice[kind][id] = w(rs);
    }
    log('choice', kind);
  }
}

fs.mkdirSync('results', { recursive: true });
fs.writeFileSync(`results/${name}${only ? '_' + only.join('-') : ''}.json`, JSON.stringify(out, (k, x) => (typeof x === 'number' ? +x.toFixed(4) : x), 1));
log('done');

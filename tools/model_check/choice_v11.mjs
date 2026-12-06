// GDD v1.1 の選択肢（choiceSet:'v11'）の効き目を測る（D-047・S-002 の B-25・B-26・B-27）。
// node choice_v11.mjs <params名> <R> <N> [B27の場面数/種類] [B27の続きの本数]
//  B-25: 標準対戦（v=55、A だけが選ぶ。自動選択は §4.5 のおまかせ）で、最初の選択の場面ごとに、
//        提示された選択肢をそれぞれ強制した続き（同じシード＝対の比較）の A の勝率を比べる。
//  B-26: おまかせで選ばれた選択肢の分布（報告だけ）。
//  B-27: 種類ごとに場面を取り出し、各選択肢の続きを K 本ずつ、3 つで種を共有して（共通乱数）回し、
//        平均の勝率が最も高い選択肢を「最良」とする。最良になった場面の割合（どれも 60% 以下が目標）。
import { simulateFight, STYLES } from './engine.js';
import { flat } from './sets.js';
import { getParams } from './params.js';
import './fixes.js';
const [name = 'ld11', Rs = '10', Ns = '6000', S27s = '0', K27s = '100'] = process.argv.slice(2);
const P0 = getParams(name); const OV = process.env.OVR ? JSON.parse(process.env.OVR) : {};
// 環境変数 OVR（JSON）で係数を上書きして試せる（例: OVR='{"choiceDurMul":2,"v11":{"guardHit":0.85}}'）
const P = { ...P0, ...OV, v11: { ...(P0.v11 || {}), ...(OV.v11 || {}) } };
const R = +Rs, N = +Ns, S27 = +S27s, K27 = +K27s;
if (P.choiceSet !== 'v11') console.error('注意: choiceSet が v11 ではない');
const cfgOf = (i, extra) => {
  const pair = i % 25;
  return { R, seed: 1000 + 7919 * i, A: { stats: flat(55), style: STYLES[Math.floor(pair / 5)], tactic: 'N', pace: 'even' }, B: { stats: flat(55), style: STYLES[pair % 5], tactic: 'N', pace: 'even' }, choiceA: true, record: false, ...extra };
};
const pct = (x) => (100 * x).toFixed(1);
const sc = (r) => (r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0);
const kinds = ['pinch', 'chance', 'clutch'];
const agg = {}; for (const k of kinds) agg[k] = { n: 0, auto: 0, none: 0, picks: {}, opt: {}, grp: {} };
let nCh = 0, n0 = 0;
const koL = (r) => (r.winner === 'B' && (r.method === 'KO' || r.method === 'TKO') ? 1 : 0), koW = (r) => (r.winner === 'A' && (r.method === 'KO' || r.method === 'TKO') ? 1 : 0);
const scenes = { pinch: [], chance: [], clutch: [] };
for (let i = 0; i < N; i++) {
  const base = simulateFight(cfgOf(i), P);
  nCh += base.choices.length; if (!base.choices.length) n0++;
  if (!base.choices.length) continue;
  const c0 = base.choices[0]; const a = agg[c0.kind];
  a.n++; a.auto += sc(base); a.picks[c0.id] = (a.picks[c0.id] || 0) + 1;
  const gk = [...c0.presented].sort().join('+'); const g = (a.grp[gk] ||= { n: 0, opt: {} }); g.n++;
  for (const id of c0.presented) {
    const r = id === c0.id ? base : simulateFight(cfgOf(i, { forceFirst: id }), P);
    const o = (a.opt[id] ||= { n: 0, w: 0, kl: 0, kw: 0 }); o.n++; o.w += sc(r); o.kl += koL(r); o.kw += koW(r);
    const go = (g.opt[id] ||= { w: 0, kl: 0, kw: 0 }); go.w += sc(r); go.kl += koL(r); go.kw += koW(r);
  }
  if (scenes[c0.kind].length < S27) scenes[c0.kind].push({ i, presented: c0.presented });
}
console.log(`== ${name} R=${R} N=${N}` + (process.env.OVR ? ' OVR=' + process.env.OVR : '') + ` | 選択 ${(nCh / N).toFixed(2)}回/試合、0回 ${pct(n0 / N)}%`);
for (const k of kinds) {
  const a = agg[k]; if (!a.n) { console.log(k, 'n0'); continue; }
  const rates = Object.entries(a.opt).filter(([, o]) => o.n >= 30).map(([id, o]) => [id, o.w / o.n, o.n]);
  const best = Math.max(...rates.map((x) => x[1])), worst = Math.min(...rates.map((x) => x[1]));
  console.log(`B-25 ${k}: 場面${a.n} おまかせ${pct(a.auto / a.n)} | ` + rates.map(([id, r, n]) => `${id} ${pct(r)}(${n})`).join(' ') + ` | 最良−最悪 ${pct(best - worst)}pt`);
  const ko = Object.entries(a.opt).filter(([, o]) => o.n >= 30).map(([id, o]) => [id, o.kl / o.n, o.kw / o.n]);
  const kl = ko.map((x) => x[1]), kw = ko.map((x) => x[2]);
  console.log(`   代わりの物差し ${k}: KO負け率 ` + ko.map(([id, l]) => `${id} ${pct(l)}`).join(' ') + ` 差${pct(Math.max(...kl) - Math.min(...kl))}pt | KO勝ち率 ` + ko.map(([id, , w]) => `${id} ${pct(w)}`).join(' ') + ` 差${pct(Math.max(...kw) - Math.min(...kw))}pt`);
  // BAL-11: 組ごとに最良−最悪（勝率・KO負け率・KO勝ち率）を出し、場面数で重み付けて平均
  let wW = 0, wL = 0, wK = 0, tot = 0; const parts = [];
  for (const [gk, g] of Object.entries(a.grp)) { if (g.n < 30) continue; const vals = Object.values(g.opt); const mw = vals.map((o) => o.w / g.n), ml = vals.map((o) => o.kl / g.n), mk = vals.map((o) => o.kw / g.n);
    const dW = Math.max(...mw) - Math.min(...mw), dL = Math.max(...ml) - Math.min(...ml), dK = Math.max(...mk) - Math.min(...mk); wW += dW * g.n; wL += dL * g.n; wK += dK * g.n; tot += g.n; parts.push(`${gk}(${g.n}) ${pct(dW)}`); }
  console.log(`   B-25（組ごと・BAL-11）${k}: 勝率 ${pct(wW / tot)}pt ｜ KO負け率 ${pct(wL / tot)}pt ｜ KO勝ち率 ${pct(wK / tot)}pt ｜ ` + parts.join(' / '));
  console.log(`B-26 ${k}: ` + Object.entries(a.picks).map(([id, c]) => `${id} ${pct(c / a.n)}%`).join(' '));
}
if (S27 > 0) {
  const k27 = process.env.KINDS ? process.env.KINDS.split(',') : kinds;
  for (const k of k27) {
    const bestCount = {}; let m = 0;
    for (const sc0 of scenes[k]) {
      const means = sc0.presented.map((id) => { let w = 0; for (let j = 0; j < K27; j++) w += sc(simulateFight(cfgOf(sc0.i, { forceFirst: id, reseedAfterFirst: (sc0.i * 1009 + j * 7919 + 12345) >>> 0 }), P)); return [id, w / K27]; });
      const top = Math.max(...means.map((x) => x[1])); const tops = means.filter((x) => x[1] === top);
      for (const [id] of tops) bestCount[id] = (bestCount[id] || 0) + 1 / tops.length;
      m++;
    }
    console.log(`B-27 ${k}: 場面${m}×${K27}本 最良の割合 ` + Object.entries(bestCount).map(([id, c]) => `${id} ${pct(c / m)}%`).join(' '));
  }
}

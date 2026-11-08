// リードQA の独立の再現（D-058(5)）: 試合中の選択肢の効き目 B-25・B-26・B-27 を、D-058(4) の QA の定義で測る。
// 試合のエンジンだけを tools/model_check から借り、測り方（組ごとの比べ方・分母・物差し）はここで独自に実装する。
//
// 使い方（リポジトリのルートで）:
//   node docs/qa/tools/repro_choice.mjs --params ld15 --R 10 --part b25 [--target 5000] [--maxN 200000] [--out f.json]
//   node docs/qa/tools/repro_choice.mjs --params ld15 --R 10 --part b27 --kinds pinch [--scenes 1000] [--K 200] [--shard s/n] [--out f.json]
//   node docs/qa/tools/repro_choice.mjs --part b27merge --in a.json,b.json,... [--out f.json]   （--shard で分けた結果を足し合わせる）
//  --shard s/n: 最初の --scenes 場面のうち、番号 % n === s の場面だけを回す（前景の時間に収めるため。足し合わせれば分けない場合と同じ値）
//   環境変数 OVR（JSON）で係数を上書きできる（model_check と同じ）。
//
// 定義（D-058(4) の QA 案。06 §15.2 REQ-004 ④）:
//  - 選択の効きセット: 全能力 55、スタイルは 25 組を i%25 で回す、作戦おまかせ、ペース均等、A だけが選ぶ（§4.5 のおまかせ）。
//    i 番目の試合のシード＝1000＋7919·i（GDD §12.1）。
//  - B-25: 最初の選択の場面を「種類×提示された 3 つの組」に分ける。組ごとに、同じ場面で選択肢だけを変えた対の比較で
//    各選択肢の平均を出し、組の中の最良−最悪を求める。場面が --minGroup（既定 1,000）以上の組だけを、場面数で重み付けて
//    平均した値を、その種類の B-25 とする。95% 区間は、組ごとに「最良の選択肢 − 最悪の選択肢」の場面ごとの差の標準誤差
//    から出し、重みで合成する。物差しは win（勝ち 1・引き分け 0.5）、koAvoid（KO・TKO 負けでない割合）、koWin（KO・TKO 勝ちの割合）。
//  - B-26: おまかせが選んだ選択肢の分布（報告だけ）。
//  - B-27: 種類ごとに最初の --scenes 場面を取り、提示された各選択肢の続きを --K 本ずつ、選択肢の間で種を共有して
//    （共通乱数）回し、平均が最も高い選択肢を「最良」とする（同点は等分）。割合の分母は「その選択肢が提示された場面の数」。
//    提示された場面が --minPresented（既定 200）未満の選択肢は報告だけ。
import fs from 'node:fs';
import { simulateFight, STYLES } from '../../../tools/model_check/engine.js';
import { flat } from '../../../tools/model_check/sets.js';
import { getParams } from '../../../tools/model_check/params.js';
import '../../../tools/model_check/fixes.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
  return acc;
}, []));
const name = args.params || 'ld15';
const R = +(args.R || 10);
const part = args.part || 'b25';
const target = +(args.target || 5000);
const maxN = +(args.maxN || 200000);
const minGroup = +(args.minGroup || 1000);
const S27 = +(args.scenes || 1000);
const K27 = +(args.K || 200);
const minPresented = +(args.minPresented || 200);
const kinds = (args.kinds || 'pinch,chance,clutch').split(',');
const OV = process.env.OVR ? JSON.parse(process.env.OVR) : {};
const P0 = getParams(name);
const P = { ...P0, ...OV, v11: { ...(P0.v11 || {}), ...(OV.v11 || {}) } };

const cfgOf = (i, extra) => {
  const pair = i % 25;
  return { R, seed: 1000 + 7919 * i, A: { stats: flat(55), style: STYLES[Math.floor(pair / 5)], tactic: 'N', pace: 'even' }, B: { stats: flat(55), style: STYLES[pair % 5], tactic: 'N', pace: 'even' }, choiceA: true, record: false, ...extra };
};
const metricsOf = (r) => ({
  win: r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0,
  koAvoid: r.winner === 'B' && (r.method === 'KO' || r.method === 'TKO') ? 0 : 1,
  koWin: r.winner === 'A' && (r.method === 'KO' || r.method === 'TKO') ? 1 : 0,
});
const METRICS = ['win', 'koAvoid', 'koWin'];
const pct = (x) => (100 * x).toFixed(1);

const out = { meta: { tool: 'docs/qa/tools/repro_choice.mjs', params: name, R, part, ovr: OV, date: new Date().toISOString() } };

if (part === 'b25') {
  const groups = {}; // key -> {kind, ids, scenes:[{id:metrics}]}
  const picks = {}; const count = {}; for (const k of kinds) { picks[k] = {}; count[k] = 0; }
  let i = 0, nChoices = 0, n0 = 0;
  for (; i < maxN; i++) {
    if (kinds.every((k) => count[k] >= target)) break;
    const base = simulateFight(cfgOf(i), P);
    nChoices += base.choices.length; if (!base.choices.length) { n0++; continue; }
    const c0 = base.choices[0];
    if (!kinds.includes(c0.kind)) continue;
    count[c0.kind]++;
    picks[c0.kind][c0.id] = (picks[c0.kind][c0.id] || 0) + 1;
    const ids = [...c0.presented].sort();
    const key = c0.kind + ':' + ids.join('+');
    const g = (groups[key] ||= { kind: c0.kind, ids, scenes: [] });
    const row = {};
    for (const id of ids) row[id] = metricsOf(id === c0.id ? base : simulateFight(cfgOf(i, { forceFirst: id }), P));
    g.scenes.push(row);
  }
  out.meta.baseFights = i; out.meta.choicesPerFight = nChoices / i; out.meta.zeroChoiceRate = n0 / i;
  out.b25 = {}; out.b26 = {};
  for (const k of kinds) {
    out.b26[k] = Object.fromEntries(Object.entries(picks[k]).map(([id, c]) => [id, c / count[k]]));
    const res = { scenes: count[k], groups: [] };
    for (const m of METRICS) {
      let wsum = 0, dsum = 0, varsum = 0; const wsAll = []; let allW = 0, allD = 0;
      for (const g of Object.values(groups).filter((x) => x.kind === k)) {
        const n = g.scenes.length;
        const means = g.ids.map((id) => [id, g.scenes.reduce((s, r) => s + r[id][m], 0) / n]);
        means.sort((a, b) => b[1] - a[1]);
        const best = means[0][0], worst = means[means.length - 1][0];
        const diffs = g.scenes.map((r) => r[best][m] - r[worst][m]);
        const mean = diffs.reduce((s, d) => s + d, 0) / n;
        const sd = Math.sqrt(diffs.reduce((s, d) => s + (d - mean) ** 2, 0) / Math.max(1, n - 1));
        const se = sd / Math.sqrt(n);
        if (m === 'win') res.groups.push({ ids: g.ids, n, means: Object.fromEntries(means) });
        allW += n; allD += n * mean;
        if (n >= minGroup) { wsAll.push([n, mean, se]); wsum += n; dsum += n * mean; }
      }
      for (const [n, , se] of wsAll) varsum += (n / wsum) ** 2 * se ** 2;
      const v = wsum ? dsum / wsum : null; const se = Math.sqrt(varsum);
      res[m] = { value: v, ci95: v === null ? null : [v - 1.96 * se, v + 1.96 * se], groupsUsed: wsAll.length, scenesUsed: wsum, allGroupsWeighted: allW ? allD / allW : null };
    }
    out.b25[k] = res;
  }
  console.log(`== B-25 ${name} R=${R} 試合 ${i}（選択 ${out.meta.choicesPerFight.toFixed(2)} 回/試合、0 回 ${pct(out.meta.zeroChoiceRate)}%）`);
  for (const k of kinds) {
    const r = out.b25[k];
    const fmt = (m) => r[m].value === null ? '-' : `${pct(r[m].value)}pt [${pct(r[m].ci95[0])}, ${pct(r[m].ci95[1])}]（組 ${r[m].groupsUsed}・場面 ${r[m].scenesUsed}／全組の重み付き ${pct(r[m].allGroupsWeighted)}）`;
    console.log(`${k}: 場面 ${r.scenes} | 勝率 ${fmt('win')} | KO負けの回避 ${fmt('koAvoid')} | KO勝ち ${fmt('koWin')}`);
    for (const g of r.groups) console.log(`   組 ${g.ids.join('+')} 場面 ${g.n}: ` + Object.entries(g.means).map(([id, x]) => `${id} ${pct(x)}`).join(' '));
    console.log(`   B-26: ` + Object.entries(out.b26[k]).map(([id, x]) => `${id} ${pct(x)}%`).join(' '));
  }
} else if (part === 'b27') {
  const scenes = {}; for (const k of kinds) scenes[k] = [];
  let i = 0;
  for (; i < maxN && kinds.some((k) => scenes[k].length < S27); i++) {
    const base = simulateFight(cfgOf(i), P);
    if (!base.choices.length) continue;
    const c0 = base.choices[0];
    if (kinds.includes(c0.kind) && scenes[c0.kind].length < S27) scenes[c0.kind].push({ i, presented: [...c0.presented].sort() });
  }
  out.meta.baseFightsScanned = i; out.meta.K = K27; out.b27 = {};
  for (const k of kinds) {
    const best = {}; const presented = {};
    for (const m of METRICS) best[m] = {};
    const shard = args.shard ? args.shard.split('/').map(Number) : null;
    for (const [idx, sc] of scenes[k].entries()) {
      if (shard && idx % shard[1] !== shard[0]) continue;
      const sums = {}; for (const id of sc.presented) { sums[id] = { win: 0, koAvoid: 0, koWin: 0 }; presented[id] = (presented[id] || 0) + 1; }
      for (let j = 0; j < K27; j++) {
        const reseed = (sc.i * 1009 + j * 7919 + 12345) >>> 0;
        for (const id of sc.presented) {
          const x = metricsOf(simulateFight(cfgOf(sc.i, { forceFirst: id, reseedAfterFirst: reseed }), P));
          for (const m of METRICS) sums[id][m] += x[m];
        }
      }
      for (const m of METRICS) {
        const top = Math.max(...sc.presented.map((id) => sums[id][m]));
        const tops = sc.presented.filter((id) => sums[id][m] === top);
        for (const id of tops) best[m][id] = (best[m][id] || 0) + 1 / tops.length;
      }
    }
    const res = { scenes: shard ? scenes[k].filter((_, idx) => idx % shard[1] === shard[0]).length : scenes[k].length, presented, shard: args.shard || null, raw: { best, presented } };
    for (const m of METRICS) {
      res[m] = Object.fromEntries(Object.keys(presented).map((id) => [id, { best: best[m][id] || 0, share: (best[m][id] || 0) / presented[id], judged: presented[id] >= minPresented }]));
      const judged = Object.values(res[m]).filter((x) => x.judged).map((x) => x.share);
      res[m].maxJudgedShare = judged.length ? Math.max(...judged) : null;
    }
    out.b27[k] = res;
    console.log(`== B-27 ${name} R=${R} ${k}: 場面 ${res.scenes}、K=${K27}`);
    for (const m of METRICS) console.log(`   ${m}: ` + Object.entries(res[m]).filter(([id]) => id !== 'maxJudgedShare').map(([id, x]) => `${id} ${pct(x.share)}%（提示 ${presented[id]}${x.judged ? '' : '・報告だけ'}）`).join(' ') + ` | 最大 ${res[m].maxJudgedShare === null ? '-' : pct(res[m].maxJudgedShare)}%`);
  }
} else if (part === 'b27merge') {
  const files = (args.in || '').split(',').filter(Boolean).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  out.meta.mergedFrom = (args.in || '').split(',');
  out.meta.K = files[0]?.meta?.K; out.meta.params = files[0]?.meta?.params; out.meta.R = files[0]?.meta?.R; out.b27 = {};
  const ks = [...new Set(files.flatMap((f) => Object.keys(f.b27 || {})))];
  for (const k of ks) {
    const best = {}; const presented = {}; let nsc = 0; const shards = [];
    for (const m of METRICS) best[m] = {};
    for (const f of files) {
      const r = f.b27[k]; if (!r) continue; nsc += r.scenes; shards.push(r.shard);
      for (const [id, n] of Object.entries(r.raw.presented)) presented[id] = (presented[id] || 0) + n;
      for (const m of METRICS) for (const [id, n] of Object.entries(r.raw.best[m])) best[m][id] = (best[m][id] || 0) + n;
    }
    const res = { scenes: nsc, presented, shards };
    for (const m of METRICS) {
      res[m] = Object.fromEntries(Object.keys(presented).map((id) => [id, { best: best[m][id] || 0, share: (best[m][id] || 0) / presented[id], judged: presented[id] >= minPresented }]));
      const judged = Object.values(res[m]).filter((x) => x.judged).map((x) => x.share);
      res[m].maxJudgedShare = judged.length ? Math.max(...judged) : null;
    }
    out.b27[k] = res;
    console.log(`== B-27 ${out.meta.params} R=${out.meta.R} ${k}: 場面 ${res.scenes}、K=${out.meta.K}（${shards.length} 分割を合算）`);
    for (const m of METRICS) console.log(`   ${m}: ` + Object.entries(res[m]).filter(([id]) => id !== 'maxJudgedShare').map(([id, x]) => `${id} ${pct(x.share)}%（提示 ${presented[id]}${x.judged ? '' : '・報告だけ'}）`).join(' ') + ` | 最大 ${res[m].maxJudgedShare === null ? '-' : pct(res[m].maxJudgedShare)}%`);
  }
}
if (args.out) fs.writeFileSync(args.out, JSON.stringify(out, null, 1));

// リードQA の独立の再現（D-058(5)）: 試合中の選択肢の効き目 B-25・B-26・B-27 を、D-058(4) の QA の定義で測る。
// 試合のエンジンだけを tools/model_check から借り、測り方（組ごとの比べ方・分母・物差し）はここで独自に実装する。
//
// 使い方（リポジトリのルートで）:
//   node docs/qa/tools/repro_choice.mjs --params ld15 --R 10 --part b25 [--target 5000] [--maxN 200000] [--b27b] [--out f.json]
//   node docs/qa/tools/repro_choice.mjs --params ld15 --R 10 --part b27 --kinds pinch [--scenes 1000] [--K 200] [--shard s/n] [--out f.json]
//   node docs/qa/tools/repro_choice.mjs --part b27merge --in a.json,b.json,... [--out f.json]   （--shard で分けた結果を足し合わせる）
//   node docs/qa/tools/repro_choice.mjs --params ld20 --R 10 --part qs09 [--kinds pinch,chance,clutch] [--scenes 1000] [--K1 100] [--K2 100] [--shard s/n] [--out f.json]
//   node docs/qa/tools/repro_choice.mjs --part qs09merge --in a.json,b.json,... [--out f.json]   （QS-09 のオートの質。2026-12-05 に足した）
//  --shard s/n: 最初の --scenes 場面のうち、番号 % n === s の場面だけを回す（前景の時間に収めるため。足し合わせれば分けない場合と同じ値）
//  --tacticA X: A の作戦（P・K・O・C・B・N。既定 N＝おまかせ。合否は N だけ。ほかは報告用。D-070 の「作戦 B のときの QS-09」。2026-12-05 に足した）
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
//  - B-27b ②（罠の不在。2026-12-05 に足した。b25 に --b27b を付けたときだけ。D-070 の条件で勝負どころのラストスパートだけが合否、ほかは報告）:
//    b25 と同じ場面で「その場面で選択なし」を同じ種で回し、提示された選択肢ごとに「強制したときの勝率 − 選択なしの勝率」の平均と
//    対の差の 95% 区間を出す。分母はその選択肢が提示された場面の数。強制した続きで 2 回目以降の選択があった割合（後の選択あり）も出す。
//    選択なしの作り方: 3 つの強制と並ぶ 4 本目の枝。場面は出て数に入る（選択肢の組を作り、選択の回数と最後の tick は進む）が、効果だけを
//    掛けない（engine.js の cfg.noneFirst。qa_repro_2026-12-05.md §4.1）。基準の試合の最初の選択が 'none' で、種類と tick が元の場面と
//    同じでなければ止まる（終了コード 2。枝の無い engine で黙っておまかせが選ばれるのを防ぐ）。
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
const TACTIC_A = String(args.tacticA || 'N');
if (!['P', 'K', 'O', 'C', 'B', 'N'].includes(TACTIC_A)) { console.error('--tacticA は P・K・O・C・B・N のどれか'); process.exit(1); }
const B27B = args.b27b === 'true';
const P0 = getParams(name);
const P = { ...P0, ...OV, v11: { ...(P0.v11 || {}), ...(OV.v11 || {}) } };

const cfgOf = (i, extra) => {
  const pair = i % 25;
  return { R, seed: 1000 + 7919 * i, A: { stats: flat(55), style: STYLES[Math.floor(pair / 5)], tactic: TACTIC_A, pace: 'even' }, B: { stats: flat(55), style: STYLES[pair % 5], tactic: 'N', pace: 'even' }, choiceA: true, record: false, ...extra };
};
const metricsOf = (r) => ({
  win: r.winner === 'A' ? 1 : r.winner === 'D' ? 0.5 : 0,
  koAvoid: r.winner === 'B' && (r.method === 'KO' || r.method === 'TKO') ? 0 : 1,
  koWin: r.winner === 'A' && (r.method === 'KO' || r.method === 'TKO') ? 1 : 0,
});
const METRICS = ['win', 'koAvoid', 'koWin'];
const pct = (x) => (100 * x).toFixed(1);

const out = { meta: { tool: 'docs/qa/tools/repro_choice.mjs', params: name, R, part, ovr: OV, ...(TACTIC_A !== 'N' ? { tacticA: TACTIC_A } : {}), date: new Date().toISOString() } };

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
    for (const id of ids) { const r = id === c0.id ? base : simulateFight(cfgOf(i, { forceFirst: id }), P); row[id] = { ...metricsOf(r), later: r.choices.length >= 2 ? 1 : 0 }; }
    if (B27B) { // B-27b の基準「その場面で選択なし」（定義は冒頭の説明）
      const rn = simulateFight(cfgOf(i, { noneFirst: true }), P);
      const n0c = rn.choices[0];
      if (!n0c || n0c.id !== 'none' || n0c.kind !== c0.kind || n0c.tick !== c0.tick) { console.error(`B-27b: 選択なしの枝が働いていない（試合 ${i}。engine.js が cfg.noneFirst に対応していないか、場面がずれた）`); process.exit(2); }
      row.__none = { ...metricsOf(rn), later: rn.choices.length >= 2 ? 1 : 0 };
    }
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
  if (B27B) {
    // B-27b ②（罠の不在。GDD §13）: 選択肢ごとに、提示された場面での「強制したときの勝率 − 選択なしの勝率」の平均（対の差）と 95% 区間
    out.b27b = {};
    for (const k of kinds) {
      const rows = Object.values(groups).filter((x) => x.kind === k).flatMap((g) => g.scenes);
      const opts = {};
      const ids = [...new Set(rows.flatMap((r) => Object.keys(r).filter((x) => x !== '__none')))].sort();
      for (const id of ids) {
        const rs = rows.filter((r) => r[id]);
        const d = rs.map((r) => r[id].win - r.__none.win);
        const n = d.length; const mean = d.reduce((s, x) => s + x, 0) / n;
        const se = Math.sqrt(d.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, n - 1)) / Math.sqrt(n);
        opts[id] = { n, win: rs.reduce((s, r) => s + r[id].win, 0) / n, noneWin: rs.reduce((s, r) => s + r.__none.win, 0) / n, diff: mean, ci95: [mean - 1.96 * se, mean + 1.96 * se], laterChoiceRate: rs.reduce((s, r) => s + r[id].later, 0) / n };
      }
      const nl = rows.length ? rows.reduce((s, r) => s + r.__none.later, 0) / rows.length : null;
      out.b27b[k] = { scenes: rows.length, noneDef: k === 'clutch' ? 'clutchBand=-1（その場面だけ出さない）' : 'choiceA=false（A の選択を切る）', noneWin: rows.length ? rows.reduce((s, r) => s + r.__none.win, 0) / rows.length : null, noneLaterRate: nl, options: opts };
      console.log(`B-27b ${k}: 選択なし ${out.b27b[k].noneWin === null ? '-' : pct(out.b27b[k].noneWin)}（場面 ${rows.length}、${out.b27b[k].noneDef}、後の選択あり ${nl === null ? '-' : pct(nl)}%）| ` + Object.entries(opts).map(([id, o]) => `${id} ${pct(o.win)}−${pct(o.noneWin)}＝${pct(o.diff)}pt [${pct(o.ci95[0])}, ${pct(o.ci95[1])}]（場面 ${o.n}、後の選択あり ${pct(o.laterChoiceRate)}%）`).join(' | '));
    }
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
} else if (part === 'qs09') {
  // QS-09（オートの質）の QA の再現（2026-12-05、D-068 のため）。06 §13 の QS-09 は試合全体の比べ方だが、model_check のエンジンは
  // 「n 番目の選択だけを決める」ことができないので、B-25・B-27 と同じ「最初の選択の場面」に絞って比べる（2 つ目以降の選択はどれもオート）。
  // 場面の取り方は B-27 と同じ（種類ごとに最初の --scenes 場面）。各選択肢の続きを K1＋K2 本、選択肢の間で種を共有して回す
  // （種は B-27 と同じ式で j＝0〜K1＋K2−1。K1＝K2＝100 なら B-27 の K＝200 と同じ本数）。最初の K1 本（S1）で最良を選び、
  // 残りの K2 本（S2）で評価する（選ぶのと測るのに同じ種を使うと、当たりくじで最良が高く出るため）。
  //  ①オート＝基の試合でおまかせが選んだ選択肢の S2 の平均 ②最良を選ぶ bot＝S1 で平均が最も高い選択肢の S2 の平均（同点は等分）
  //  ③一様無作為＝提示された選択肢の S2 の平均の平均（期待値）。②−① と ③−① を場面ごとの対の差で出す。
  //  全体の値は、走査した試合のうち最初の選択がその種類だった割合で重み付ける（選択の無い試合は 3 つとも同じなので差 0）。
  const K1 = +(args.K1 || 100), K2 = +(args.K2 || 100);
  const scenes = {}; const firstCount = {}; for (const k of kinds) { scenes[k] = []; firstCount[k] = 0; }
  let i = 0;
  for (; i < maxN && kinds.some((k) => scenes[k].length < S27); i++) {
    const base = simulateFight(cfgOf(i), P);
    if (!base.choices.length) continue;
    const c0 = base.choices[0];
    if (kinds.includes(c0.kind)) { firstCount[c0.kind]++; if (scenes[c0.kind].length < S27) scenes[c0.kind].push({ i, presented: [...c0.presented].sort(), auto: c0.id }); }
  }
  // 重みは「どの種類も S27 場面そろうまで走査した試合」での割合（先にそろった種類も数え続ける）
  out.meta.scan = { fights: i, firstCount }; out.meta.K1 = K1; out.meta.K2 = K2; out.qs09 = {};
  const shard = args.shard ? args.shard.split('/').map(Number) : null;
  for (const k of kinds) {
    const acc = { n: 0, sA: 0, sB: 0, sR: 0, s21: 0, q21: 0, s31: 0, q31: 0, agree: 0, bestPick: {}, autoPick: {} };
    for (const [idx, sc] of scenes[k].entries()) {
      if (shard && idx % shard[1] !== shard[0]) continue;
      const sel = {}, ev = {}; for (const id of sc.presented) { sel[id] = 0; ev[id] = 0; }
      for (let j = 0; j < K1 + K2; j++) {
        const reseed = (sc.i * 1009 + j * 7919 + 12345) >>> 0;
        for (const id of sc.presented) {
          const w = metricsOf(simulateFight(cfgOf(sc.i, { forceFirst: id, reseedAfterFirst: reseed }), P)).win;
          if (j < K1) sel[id] += w; else ev[id] += w;
        }
      }
      for (const id of sc.presented) ev[id] /= K2;
      const top = Math.max(...sc.presented.map((id) => sel[id]));
      const tops = sc.presented.filter((id) => sel[id] === top);
      const a = ev[sc.auto], b = tops.reduce((s, id) => s + ev[id], 0) / tops.length, r = sc.presented.reduce((s, id) => s + ev[id], 0) / sc.presented.length;
      acc.n++; acc.sA += a; acc.sB += b; acc.sR += r;
      acc.s21 += b - a; acc.q21 += (b - a) ** 2; acc.s31 += r - a; acc.q31 += (r - a) ** 2;
      if (tops.includes(sc.auto)) acc.agree += 1 / tops.length;
      for (const id of tops) acc.bestPick[id] = (acc.bestPick[id] || 0) + 1 / tops.length;
      acc.autoPick[sc.auto] = (acc.autoPick[sc.auto] || 0) + 1;
    }
    out.qs09[k] = { shard: args.shard || null, raw: acc };
  }
  qs09Print(out);
} else if (part === 'qs09merge') {
  const files = (args.in || '').split(',').filter(Boolean).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  out.meta.mergedFrom = (args.in || '').split(',').map((f) => f.split(/[\\/]/).pop());
  Object.assign(out.meta, { params: files[0]?.meta?.params, R: files[0]?.meta?.R, K1: files[0]?.meta?.K1, K2: files[0]?.meta?.K2, scan: files[0]?.meta?.scan, ...(files[0]?.meta?.tacticA ? { tacticA: files[0].meta.tacticA } : {}) });
  // 組・R・K・作戦が違う分割を混ぜない
  const sig = (m) => [m?.params, m?.R, m?.K1, m?.K2, m?.tacticA || 'N', JSON.stringify(m?.ovr || {})].join('|');
  if (files.some((f) => sig(f.meta) !== sig(files[0].meta))) { console.error('qs09merge: 組・R・K1・K2・作戦・OVR が違う分割が混ざっている'); process.exit(1); }
  out.qs09 = {};
  for (const k of [...new Set(files.flatMap((f) => Object.keys(f.qs09 || {})))]) {
    const acc = { n: 0, sA: 0, sB: 0, sR: 0, s21: 0, q21: 0, s31: 0, q31: 0, agree: 0, bestPick: {}, autoPick: {} };
    for (const f of files) {
      const x = f.qs09[k]?.raw; if (!x) continue;
      for (const key of ['n', 'sA', 'sB', 'sR', 's21', 'q21', 's31', 'q31', 'agree']) acc[key] += x[key];
      for (const key of ['bestPick', 'autoPick']) for (const [id, c] of Object.entries(x[key])) acc[key][id] = (acc[key][id] || 0) + c;
    }
    out.qs09[k] = { shards: files.length, raw: acc };
  }
  qs09Print(out);
} else if (part === 'b27merge') {
  const files = (args.in || '').split(',').filter(Boolean).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  out.meta.mergedFrom = (args.in || '').split(',').map((f) => f.split(/[\\/]/).pop()); // ファイル名だけ（スクラッチの絶対パスを記録に残さない。12/05 から）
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
// QS-09 の集計と表示（qs09・qs09merge で共通）。値は勝率の pt。区間は場面ごとの対の差の標準誤差から 1.96·SE。
function qs09Print(o) {
  const stat = (s, q, n) => { const m = s / n; const v = n > 1 ? (q - n * m * m) / (n - 1) : 0; const se = Math.sqrt(Math.max(0, v) / n); return { value: m, se, ci95: [m - 1.96 * se, m + 1.96 * se] }; };
  const scan = o.meta.scan || { fights: 0, firstCount: {} };
  let w21 = 0, v21 = 0, w31 = 0, v31 = 0;
  console.log(`== QS-09（最初の選択の場面）${o.meta.params} R=${o.meta.R} K1=${o.meta.K1} K2=${o.meta.K2}${o.meta.tacticA ? ` 作戦 ${o.meta.tacticA}（報告用）` : ''}（走査 ${scan.fights} 試合）`);
  for (const [k, e] of Object.entries(o.qs09)) {
    const a = e.raw; if (!a.n) continue;
    const d21 = stat(a.s21, a.q21, a.n), d31 = stat(a.s31, a.q31, a.n);
    const w = scan.fights ? (scan.firstCount[k] || 0) / scan.fights : 0;
    e.summary = { n: a.n, auto: a.sA / a.n, best: a.sB / a.n, rand: a.sR / a.n, d21, d31, agree: a.agree / a.n, weight: w };
    w21 += w * d21.value; v21 += w * w * d21.se ** 2; w31 += w * d31.value; v31 += w * w * d31.se ** 2;
    const f = (d) => `${pct(d.value)}pt [${pct(d.ci95[0])}, ${pct(d.ci95[1])}]`;
    console.log(`${k}: 場面 ${a.n}（重み ${pct(w)}%）| ①オート ${pct(a.sA / a.n)} ②最良 ${pct(a.sB / a.n)} ③無作為 ${pct(a.sR / a.n)} | ②−① ${f(d21)} | ③−① ${f(d31)} | オートが最良と同じ ${pct(a.agree / a.n)}%`);
    console.log(`   最良の選び: ` + Object.entries(a.bestPick).map(([id, c]) => `${id} ${pct(c / a.n)}%`).join(' ') + ` | オートの選び: ` + Object.entries(a.autoPick).map(([id, c]) => `${id} ${pct(c / a.n)}%`).join(' '));
  }
  const s21 = Math.sqrt(v21), s31 = Math.sqrt(v31);
  o.qs09_all = { d21: { value: w21, ci95: [w21 - 1.96 * s21, w21 + 1.96 * s21] }, d31: { value: w31, ci95: [w31 - 1.96 * s31, w31 + 1.96 * s31] } };
  console.log(`全体（試合あたり、種類の重み付き）: ②−① ${pct(w21)}pt [${pct(w21 - 1.96 * s21)}, ${pct(w21 + 1.96 * s21)}] | ③−① ${pct(w31)}pt [${pct(w31 - 1.96 * s31)}, ${pct(w31 + 1.96 * s31)}]`);
}
if (args.out) fs.writeFileSync(args.out, JSON.stringify(out, null, 1));

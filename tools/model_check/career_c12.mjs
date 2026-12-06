// キャリアの規則のスイッチ（c12tune・c12tend・c12pred）の効きを測る（企画オーナー、2026-12-04。docs/test_reports/career_c12_2026-12-04.md）
// 置き方はキャリアのハーネス（T2_spec AC-T2d-10）と同じ: シード 10007+31·i、i=0..N-1。B-30 は 5 スタイルとも同じシード、B-28 などはスタイル STYLES[i%5]
// 係数: <params> に cdBase 2.5・timeV12 を重ね、休む閾値 restAt、予想勝率の σ(R)=3.75+10/R（c12pred のときは career.js の中で同じ式）
//   node career_c12.mjs run <出力フォルダ> <params> <bot> <N> <段 off|t|tt|ttp> <スタイル|mod5> <restAt> <名前>
//   node career_c12.mjs report <出力フォルダ>   （run の出力 off_*・t_*・tt_*・ttp_*〔5 スタイル〕と r55_off・r55_ttp・rnd_off・rnd_ttp〔mod5〕を集計）
//   出力は results/ に書かない（既定の結果のファイルを上書きしないため）
import fs from 'node:fs';
const [mode, D, ...rest] = process.argv.slice(2);
if (mode === 'calib') {
  // 選んだオファーの予想勝率と実際の勝率を、R × オファーの組（調整・互角・挑戦）で並べる（③ の較正の確かめ）
  //   node career_c12.mjs calib - <params> <N> <段>   （スタイルは STYLES[i%5]、良い戦略 bot、休む F>40）
  const [name, Ns, stg] = rest;
  const { simulateCareer } = await import('./career.js');
  const { STYLES } = await import('./engine.js');
  const { getParams } = await import('./params.js');
  await import('./fixes.js');
  const P = { ...getParams(name), cdBase: 2.5, timeV12: true, ...({ off: {}, t: { c12tune: true }, tt: { c12tune: true, c12tend: true }, ttp: { c12tune: true, c12tend: true, c12pred: true } })[stg] };
  const agg = {};
  for (let i = 0; i < +Ns; i++) {
    // 環境変数 CALIB_NOREAD=1 で、良い戦略 bot に作戦を読ませない（いつもおまかせ N）。読みの分を除いた較正を見る（2026-12-05）
    const l = simulateCareer(10007 + 31 * i, { P, phase: 1, bot: 'good', sigma: (R) => 3.75 + 10 / R, restAt: 40, style: STYLES[i % 5], noRead: !!process.env.CALIB_NOREAD });
    // 環境変数 CALIB_TAC=1 で、作戦を読んだ試合（スカウティング Lv1 以上で主作戦に勝つ作戦）と、おまかせ（N）の試合に分けて出す（2026-12-05。予想勝率は作戦の読みを含まないので、ずれの根を見る）
    for (const x of l.fx) { const key = x.R + 'R ' + x.k + (process.env.CALIB_TAC ? (x.tac === 'N' ? ' N' : ' 読み') : ''); const a = (agg[key] ||= { n: 0, ph: 0, w: 0 }); a.n++; a.ph += x.ph; a.w += x.win ? 1 : 0; }
  }
  for (const [k, a] of Object.entries(agg).sort()) { const p = a.w / a.n, h = 1.96 * Math.sqrt(p * (1 - p) / a.n); console.log(`${stg} ${k}: 試合 ${a.n} 予想 ${(100 * a.ph / a.n).toFixed(1)} 実際 ${(100 * p).toFixed(1)} [${(100 * (p - h)).toFixed(1)}, ${(100 * (p + h)).toFixed(1)}]`); }
  process.exit(0);
}
if (mode === 'run') {
  const [name, bot, Ns, stg, sty, rs, tag] = rest;
  const { simulateCareer } = await import('./career.js');
  const { STYLES } = await import('./engine.js');
  const { getParams } = await import('./params.js');
  await import('./fixes.js');
  const P = { ...getParams(name), cdBase: 2.5, timeV12: true, ...({ off: {}, t: { c12tune: true }, tt: { c12tune: true, c12tend: true }, ttp: { c12tune: true, c12tend: true, c12pred: true } })[stg] };
  const rows = [];
  for (let i = 0; i < +Ns; i++) {
    const style = sty === 'mod5' ? STYLES[i % 5] : sty;
    const l = simulateCareer(10007 + 31 * i, { P, phase: 1, bot, sigma: (R) => 3.75 + 10 / R, restAt: +rs, style });
    rows.push({ i, style, g: l.growth, f: l.fights, w: l.wins, ew: l.eliteWins, re: l.reachedElite ? 1 : 0, t1: l.timeUsed, tn: l.timeNew, t2: l.timeX2, t2n: l.timeX2New, ta2: l.timeX2Auto, c: l.choices, inj: l.injuries, Fd: l.Fday });
  }
  fs.mkdirSync(D, { recursive: true });
  fs.writeFileSync(`${D}/${tag}.json`, JSON.stringify(rows));
  process.exit(0);
}
const ST = ['IN', 'OUT', 'SLG', 'CTR', 'BF'];
const rd = (f) => JSON.parse(fs.readFileSync(D + '/' + f + '.json', 'utf8'));
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const pct = (k, n) => { const p = k / n, h = 1.96 * Math.sqrt(p * (1 - p) / n); return `${f1(100 * p)} [${f1(100 * (p - h))}, ${f1(100 * (p + h))}]`; };
const ci = (a, s = 1) => { const m = mean(a), h = 1.96 * sd(a) / Math.sqrt(a.length); return `${f1(s * m)} [${f1(s * (m - h))}, ${f1(s * (m + h))}]`; };
// 中央値の 95% 区間（順位による。n=1000 なら 469〜531 番目）
const medCI = (a, s = 1) => { const x = [...a].sort((u, v) => u - v), n = x.length, k = Math.round(1.96 * Math.sqrt(n) / 2); return `${f1(s * x[Math.floor((n - 1) / 2)])} [${f1(s * x[Math.floor(n / 2) - k])}, ${f1(s * x[Math.ceil(n / 2) + k - 1])}]`; };
const set1000 = (stg) => { const by = Object.fromEntries(ST.map((s) => [s, rd(`${stg}_${s}`)])); return Array.from({ length: 1000 }, (_, i) => by[ST[i % 5]][i]); };
const rep = (L, label) => {
  const n = L.length, fights = L.map((r) => r.f), wr = L.map((r) => r.w / r.f);
  const tc = L.reduce((s, r) => s + r.c, 0) / L.reduce((s, r) => s + r.f, 0), cpc = L.map((r) => r.c / r.f);
  return [`### ${label}（N=${n}）`,
    `- B-28: 到達 ${pct(L.filter((r) => r.re).length, n)}・3勝 ${pct(L.filter((r) => r.ew >= 3).length, n)}・5勝 ${pct(L.filter((r) => r.ew >= 5).length, n)}・10勝 ${pct(L.filter((r) => r.ew >= 10).length, n)}`,
    `- B-17: P10 ${q(fights, .1)}・中央値 ${q(fights, .5)}・P90 ${q(fights, .9)}・最大 ${Math.max(...fights)}（平均 ${ci(fights)}）`,
    `- B-21: 通算勝率の中央値 ${medCI(wr, 100)}%（平均 ${ci(wr, 100)}）`,
    `- B-15・B-16: 当日 F の中央値 ${f1(q(L.flatMap((r) => r.Fd), .5))}・ケガ平均 ${f1(mean(L.map((r) => r.inj)) * 10) / 10}`,
    `- 時間（分）: ×1 慣れ 中央値 ${medCI(L.map((r) => r.t1 / 60))}・P90 ${f1(q(L.map((r) => r.t1 / 60), .9))}／×1 初見 中央値 ${medCI(L.map((r) => r.tn / 60))}／×2 慣れ 中央値 ${medCI(L.map((r) => r.t2 / 60))}・P10 ${f1(q(L.map((r) => r.t2 / 60), .1))}／×2・オート・慣れ 中央値 ${medCI(L.map((r) => r.ta2 / 60))}・P10 ${f1(q(L.map((r) => r.ta2 / 60), .1))}`,
    `- REQ-08: 提示の総数÷試合の総数 ${tc.toFixed(3)}・キャリアごとの中央値 ${q(cpc, .5).toFixed(2)}・P90 ${q(cpc, .9).toFixed(2)}`].join('\n');
};
const b30 = (stg) => {
  const by = Object.fromEntries(ST.map((s) => [s, rd(`${stg}_${s}`)]));
  const e5 = Object.fromEntries(ST.map((s) => [s, by[s].map((r) => +(r.ew >= 5))])), wr = Object.fromEntries(ST.map((s) => [s, by[s].map((r) => r.w / r.f)]));
  const line = (M, sc, nm) => {
    const m = Object.fromEntries(ST.map((s) => [s, mean(M[s])])); const hi = ST.reduce((a, b) => (m[b] > m[a] ? b : a)), lo = ST.reduce((a, b) => (m[b] < m[a] ? b : a));
    const d = M[hi].map((x, i) => x - M[lo][i]);
    return `- B-30 ${nm}: ${ST.map((s) => `${s} ${f1(sc * m[s])}`).join('・')} → 最大−最小（${hi}−${lo}、同じシードの対）${ci(d, sc)}`;
  };
  return [line(e5, 100, 'エリート級5勝（%）'), line(wr, 100, '通算勝率の平均（%）')].join('\n');
};
const pairDelta = (A, B, f, sc, nm) => { const d = A.map((r, i) => f(B[i]) - f(r)); return `${nm} ${ci(d, sc)}`; };
const stages = [['off', 'オフ'], ['t', '①（調整試合の勝ちを数えない）'], ['tt', '①②（＋NPC の作戦の傾向）'], ['ttp', '①②③（＋予想勝率）']];
const out = [];
let prev = null;
for (const [k, lab] of stages) {
  const L = set1000(k); out.push(rep(L, `${lab}・良い戦略 bot（休む F>40）`)); out.push(b30(k));
  if (prev) out.push(`- 前の段との差（同じシードの対、pt）: ${[pairDelta(prev, L, (r) => +(r.ew >= 3), 100, '3勝'), pairDelta(prev, L, (r) => +(r.ew >= 5), 100, '5勝'), pairDelta(prev, L, (r) => +(r.ew >= 10), 100, '10勝'), pairDelta(prev, L, (r) => r.f, 1, '試合数'), pairDelta(prev, L, (r) => r.w / r.f, 100, '通算勝率')].join('・')}`);
  prev = L;
}
out.push(rep(rd('r55_off'), '参考: オフ・休む F>55')); out.push(rep(rd('r55_ttp'), '参考: ①②③・休む F>55'));
for (const k of ['rnd_off', 'rnd_ttp']) { const L = rd(k); out.push(`### 無作為 bot ${k === 'rnd_off' ? 'オフ' : '①②③'}（N=1000）\n- B-28: エリート級到達 ${pct(L.filter((r) => r.re).length, 1000)}・5勝 ${pct(L.filter((r) => r.ew >= 5).length, 1000)}\n- REQ-08: ${(L.reduce((s, r) => s + r.c, 0) / L.reduce((s, r) => s + r.f, 0)).toFixed(3)}・B-17 中央値 ${q(L.map((r) => r.f), .5)}`); }
console.log(out.join('\n'));

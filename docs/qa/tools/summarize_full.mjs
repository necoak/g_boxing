// リードQA: repro_full.sh の出力ディレクトリから、06 §6.2 の判定（pass／warn／fail）付きの表を Markdown で出す。
// 使い方: node docs/qa/tools/summarize_full.mjs <full_ディレクトリ> <組> <選択なしの組>
//   例: node docs/qa/tools/summarize_full.mjs C:/.../full_ld20_ebaf8dc_201751 ld20 ld18n
//   B27B=1 で回した出力なら、B-27b の表も出す（D-070 の合否はラストスパートとチャンスのボディ）。
// 判定（06 §6.2）: pass ＝ 値と 95% 区間が目標の中、warn ＝ 値は中だが区間が境界をまたぐ、fail ＝ 値が目標の外。
// 割合の区間は 1.96·√(p(1−p)/N)。B-25 の区間はツール（repro_choice.mjs）が出した対の比較の区間をそのまま使う。
import fs from 'node:fs';
import path from 'node:path';

const [dir, P, PN] = process.argv.slice(2);
if (!dir || !P || !PN) { console.error('使い方: node summarize_full.mjs <full_ディレクトリ> <組> <選択なしの組>'); process.exit(1); }
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const pct = (x) => (x * 100).toFixed(1);
const ci = (p, n) => { const h = 1.96 * Math.sqrt(p * (1 - p) / n); return [p - h, p + h]; };
const range = (v, [lo, hi], a, b) => (v < a || v > b) ? 'fail' : (lo < a || hi > b) ? 'warn' : 'pass';

const B01_TARGET = { 4: [0.15, 0.30], 6: [0.22, 0.38], 8: [0.30, 0.45], 10: [0.35, 0.50], 12: [0.38, 0.55] };
const Rs = [4, 6, 8, 10, 12];
const out = [];

// B-01（N=2,000 が合否）と B-01 の 20,000（参考）
const b01 = read(`${P}_b01_N2000.json`);
const b07 = read(`${P}_b07_N20000.json`);
out.push('| R | B-01（N=2,000）値 [95% 区間] | 目標 | 判定 | B-01（20,000、参考） | B-07（20,000）値 [95% 区間] | 判定（≤6%） |');
out.push('|---|---|---|---|---|---|---|');
for (const R of Rs) {
  const r1 = b01.R[R]; const p = r1.koRate; const c = ci(p, r1.fights); const [a, b] = B01_TARGET[R];
  const r7 = b07.R[R]; const q = r7.b07big.value; const c7 = r7.b07big.ci95;
  out.push(`| ${R} | ${pct(p)}% [${pct(c[0])}, ${pct(c[1])}] | ${Math.round(a * 100)}〜${Math.round(b * 100)}% | ${range(p, c, a, b)} | ${pct(r7.koRate)}% | ${pct(q)}% [${pct(c7[0])}, ${pct(c7[1])}] | ${range(q, c7, 0, 0.06)} |`);
}
out.push('');

// B-25（勝率の差、≥6pt。15pt 超は warn）
out.push('| B-25（勝率の差） | 10R 値 [95% 区間] | 判定 | 6R 値 [95% 区間] | 判定 |');
out.push('|---|---|---|---|---|');
const b25 = { 10: read(`${P}_b25_R10.json`).b25, 6: read(`${P}_b25_R6.json`).b25 };
const j25 = (w) => (w.value < 0.06) ? 'fail' : (w.ci95[0] < 0.06 || w.value > 0.15) ? 'warn' : 'pass';
for (const k of ['pinch', 'chance', 'clutch']) {
  const cells = [10, 6].map((R) => { const w = b25[R][k].win; return `${pct(w.value)}pt [${pct(w.ci95[0])}, ${pct(w.ci95[1])}] | ${j25(w)}`; });
  out.push(`| ${k} | ${cells.join(' | ')} |`);
}
out.push('');

// B-27b（--b27b で回したときだけ。選択肢を強制した勝率 − その場面で選択なし〔noneFirst〕の勝率。線 −3pt）
// 合否は D-070 の 2 つ（勝負どころのラストスパート、チャンスのボディ。qa_repro_2026-12-05 §4.1・§4.4）、ほかは報告。
// 報告の選択肢で、場面が 200 以上かつ値が −3.0pt 以下のものに印を付ける（新しく出たものはメイン PM へ。11:23 ①。足を使えは QR-051）。
const B27B_JUDGED = { clutch: ['spurt'], chance: ['body'] };
const j27b = (o) => (o.diff <= -0.03) ? 'fail' : (o.ci95[0] <= -0.03) ? 'warn' : 'pass';
const pct2 = (x) => (x * 100).toFixed(2); // B-27b は線の近くに来るので小数 2 けたで出す（1 けたでは −2.99 が −3.0 に見える）
const b27b10 = read(`${P}_b25_R10.json`).b27b;
if (b27b10) {
  const b27b = { 10: b27b10, 6: read(`${P}_b25_R6.json`).b27b };
  out.push('| B-27b（強制 − 選択なし） | 選択肢 | 10R 値 [95% 区間]（場面） | 判定 | 6R 値 [95% 区間]（場面） | 判定 |');
  out.push('|---|---|---|---|---|---|');
  for (const k of ['pinch', 'chance', 'clutch']) {
    for (const id of Object.keys(b27b[10][k].options)) {
      const judged = (B27B_JUDGED[k] || []).includes(id);
      const cells = [10, 6].map((R) => {
        const o = b27b[R][k].options[id];
        if (!o) return '— | —';
        const mark = judged ? j27b(o) : (o.n >= 200 && o.diff <= -0.03 ? '報告（−3.0 以下）' : '報告');
        return `${pct2(o.diff)}pt [${pct2(o.ci95[0])}, ${pct2(o.ci95[1])}]（${o.n}） | ${mark}`;
      });
      out.push(`| ${k} | ${id} | ${cells.join(' | ')} |`);
    }
  }
  out.push('');
  // チャンスの組の条件（D-070 の 14:26・16:49。06 §10.2 の G1 の行 ⑥）: チャンスの B-25 ≥6pt かつボディの B-27b ② ＞ −3pt。
  // 状態は pass／warn／fail だけ。どちらかが fail なら fail（組の条件が未達）、どちらかが warn なら warn。
  const worst = (a, b) => (a === 'fail' || b === 'fail') ? 'fail' : (a === 'warn' || b === 'warn') ? 'warn' : 'pass';
  const setCells = [10, 6].map((R) => {
    const body = b27b[R].chance.options.body;
    const j = worst(j25(b25[R].chance.win), body ? j27b(body) : 'fail');
    return `${R}R ${j === 'fail' ? 'fail（組の条件が未達）' : j}`;
  });
  out.push(`- チャンスの組の条件（B-25 ≥6pt かつボディの B-27b ② ＞ −3pt）: ${setCells.join('／')}`);
  out.push('');
}

// B-27（いちばん勝てる選択肢の割合の最大、≤60%。分母はその選択肢が提示された場面の数）
out.push('| B-27（勝率の最良の割合の最大） | 10R 選択肢 値 [95% 区間]（提示） | 判定 | 6R 選択肢 値 [95% 区間]（提示） | 判定 |');
out.push('|---|---|---|---|---|');
const b27 = { 10: read(`${P}_b27_R10.json`).b27, 6: read(`${P}_b27_R6.json`).b27 };
for (const k of ['pinch', 'chance', 'clutch']) {
  const cells = [10, 6].map((R) => {
    const x = b27[R][k]; let best = null;
    for (const [id, o] of Object.entries(x.win)) { if (id === 'maxJudgedShare' || !o.judged) continue; if (!best || o.share > best.share) best = { id, share: o.share }; }
    const n = x.presented[best.id]; const c = ci(best.share, n);
    return `${best.id} ${pct(best.share)}% [${pct(c[0])}, ${pct(c[1])}]（${n}） | ${range(best.share, c, 0, 0.60)}`;
  });
  out.push(`| ${k} | ${cells.join(' | ')} |`);
}
out.push('');

// B-10c（選択なし、r=−1 ≥28%）
const f10 = path.join(dir, 'b10c', 'results', `${PN}_tactic.json`);
if (fs.existsSync(f10)) {
  const t = JSON.parse(fs.readFileSync(f10, 'utf8'));
  const v = t.b10c['-1'];
  out.push(`- B-10c（選択なし、${PN}）: r=−1 ${pct(v)}%（下限 28%。${v < 0.28 ? 'fail' : 'pass（区間は run_all.js が N を出さないので値だけで判定）'}）。r=0 ${pct(t.b10c['0'])}%、r=+1 ${pct(t.b10c['1'])}%`);
  // B-10a（作戦ごとに 3,000 試合。run_all.js の固定値。GDD §13: 5 作戦すべて 45〜55%）
  if (t.b10a) {
    const cells = Object.entries(t.b10a).map(([k, p]) => { const c = ci(p, 3000); return `${k} ${pct(p)}% [${pct(c[0])}, ${pct(c[1])}] ${range(p, c, 0.45, 0.55)}`; });
    out.push(`- B-10a（選択なし、${PN}、作戦ごとに 3,000 試合、目標 45〜55%）: ${cells.join('／')}`);
  }
  if (t.b10b) out.push(`- B-10b（作戦選択の重み、平均 ≥30pt）: ${pct(t.b10b.meanSpread)}pt（${t.b10b.meanSpread < 0.30 ? 'fail' : 'pass'}。区間なし）`);
  if (t.b11) out.push(`- B-11（参考。run_all.js の旧定義〔Lv0＝無作為、作戦の傾向 50／30／20〕で、GDD v1.2 の定義ではないので合否に使わない）: Lv0 ${pct(t.b11.lv0)}% → Lv1 ${pct(t.b11.lv1)}%（差 ${pct(t.b11.lv1 - t.b11.lv0)}pt）`);
}
console.log(out.join('\n'));

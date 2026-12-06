// リードQA: tools/model_check/engine.js に「既定では通らない枝」を足したとき、既定のままの結果が変わらないことの確かめ（2026-12-05。最初は cfg.noneFirst〔B-27b の選択なし〕）。
// 使い方: node docs/qa/tools/engine_same.mjs <旧のルート> <新のルート> [組=ld23] [N=3000]
//   ルートは git archive の写しなど、tools/model_check を含むディレクトリ（例: 旧＝変更前のコミットの写し、新＝作業ツリー）。
//   旧・新それぞれの tools/model_check を読み込み、同じ入力の simulateFight の結果（JSON 全体）を比べる。
//   入力: 10R・6R × 25 組 × { 既定（A が選ぶ）, choiceA:false, reseedAfterFirst, forceFirst 7 種 }。
//   さらに新のほうで noneFirst:true の試合の最初の選択が 'none' で、種類と tick が既定の試合と同じことを数える（旧の engine では全部ずれる）。
//   終了コード: 違い 0 かつずれ 0 なら 0、それ以外は 1。
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const [oldRoot, newRoot, name = 'ld23', Ns = '3000'] = process.argv.slice(2);
const N = +Ns;
async function load(root) {
  const u = (f) => pathToFileURL(path.join(root, 'tools/model_check', f)).href;
  const eng = await import(u('engine.js'));
  const sets = await import(u('sets.js'));
  const params = await import(u('params.js'));
  await import(u('fixes.js'));
  return { sim: eng.simulateFight, STYLES: eng.STYLES, flat: sets.flat, P: params.getParams(name) };
}
const O = await load(oldRoot), W = await load(newRoot);
const cfgOf = (L, i, R, extra) => ({ R, seed: 1000 + 7919 * i, A: { stats: L.flat(55), style: L.STYLES[Math.floor((i % 25) / 5)], tactic: 'N', pace: 'even' }, B: { stats: L.flat(55), style: L.STYLES[i % 5], tactic: 'N', pace: 'even' }, choiceA: true, record: false, ...extra });
const variants = [{}, { choiceA: false }, { reseedAfterFirst: 4242 }, ...['clinch', 'hitback', 'footwork', 'rush', 'body', 'spurt', 'allin'].map((id) => ({ forceFirst: id }))];
let cmp = 0, diff = 0, noneOk = 0, noneBad = 0, noneScenes = 0;
for (const R of [10, 6]) for (let i = 0; i < N; i++) {
  for (const v of variants) {
    const a = JSON.stringify(O.sim(cfgOf(O, i, R, v), O.P)), b = JSON.stringify(W.sim(cfgOf(W, i, R, v), W.P));
    cmp++; if (a !== b) { diff++; if (diff <= 3) console.log(`違い R=${R} i=${i} ${JSON.stringify(v)}`); }
  }
  const base = W.sim(cfgOf(W, i, R, {}), W.P);
  if (base.choices.length) {
    noneScenes++;
    const n = W.sim(cfgOf(W, i, R, { noneFirst: true }), W.P);
    const c = n.choices[0];
    if (c && c.id === 'none' && c.kind === base.choices[0].kind && c.tick === base.choices[0].tick) noneOk++; else { noneBad++; if (noneBad <= 3) console.log(`noneFirst がずれた R=${R} i=${i}`, JSON.stringify(c)); }
  }
}
console.log(`組 ${name}、N=${N}×2R: 比べた試合 ${cmp}、違い ${diff} ／ noneFirst: 場面のある試合 ${noneScenes}、正しく 'none' ${noneOk}、ずれ ${noneBad}`);
process.exit(diff === 0 && noneBad === 0 ? 0 : 1);

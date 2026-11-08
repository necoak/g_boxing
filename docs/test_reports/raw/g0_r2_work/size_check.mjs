// G0 第2回 DATA: 容量の見積り（03 §2.6 HallData・§7.8・§9.1・§9.6、guidelines §1.6）
// 実行: node size_check.mjs
// 1) 殿堂（HallData）の 1 キャリアあたりの大きさと、警告 200K・拒否 500K に届くキャリア数
// 2) {sum, body} で保存したときのエスケープによる膨らみ（読み込みの拒否は raw の長さで判定）
// 3) 読み込み（2 相）の localStorage の山（一時のキーを含む）
// 4) 読み込みの画像の枚数の山と、容量の検査の式（2 通りの読み方）

let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 2 ** 32; };

function gThumb() { // G を 64 点に間引いた整数列（−100〜100）。ランダムウォーク
  const a = []; let g = 0;
  for (let i = 0; i < 64; i++) { g = Math.max(-100, Math.min(100, Math.round(g + (rnd() - 0.5) * 30))); a.push(g); }
  return a;
}
function portrait() {
  const parts = {}; for (const k of ['face','skin','hair','hairColor','brow','eye','nose','mouth','ear','beard','mark','build','age','acc','cloth','clothColor','bg']) parts[k] = Math.floor(rnd() * 14);
  return { v: 1, mode: 'user', parts, imageId: 'img_c123_pc1', ring: { skin: 3, hair: 2, hairShape: 4, trunks: 5 } };
}
function careerEntry(no, fights) {
  return { id: 'c' + no, name: '山田太郎右衛門拳之介', gen: 1, w: 18, l: 5, d: 2, ko: 12, title: '東洋太平洋王者',
    portrait: portrait(), endedAt: '2026-11-09T12:34:56.000Z', thumbs: Array.from({ length: fights }, gThumb) };
}
function hall(n, fights) {
  const careers = []; for (let i = 1; i <= n; i++) careers.push(careerEntry(i, fights));
  const records = {}; for (const k of ['mostWins','bestKoRate','fastestKo','biggestComeback','longestDefense','closestDecision']) records[k] = { value: 123, careerId: 'c1', at: '2026-11-09T12:34:56.000Z' };
  return { format: 'ringline-hall', schema: 1, seq: { careerNo: n }, careers, records, archive: [], achievements: [] };
}
const checksum32 = (s) => 'deadbeef';
const stored = (obj) => { const body = JSON.stringify(obj); return { body, raw: JSON.stringify({ sum: checksum32(body), body }) }; };

console.log('== 1) 殿堂の大きさ（Phase1。thumbs = 試合ごとの gThumb 64 点）');
for (const fights of [15, 20, 25]) {
  const one = stored(hall(1, fights)), ten = stored(hall(10, fights));
  const per = (ten.body.length - one.body.length) / 9, perRaw = (ten.raw.length - one.raw.length) / 9;
  const base = one.body.length - per, baseRaw = one.raw.length - perRaw;
  const nWarn = Math.ceil((200000 - base) / per), nRejBody = Math.ceil((500000 - base) / per), nRejRaw = Math.ceil((500000 - baseRaw) / perRaw);
  console.log(`  ${fights} 試合/キャリア: 1 キャリア body ≈ ${per.toFixed(0)} 文字（raw ≈ ${perRaw.toFixed(0)}）→ 警告 200K は ${nWarn} キャリア目、拒否 500K は body で ${nRejBody}・raw で ${nRejRaw} キャリア目`);
}
{ // 時間の換算（1 キャリア 20〜40 分。00 の要件）
  const n = Math.ceil((500000 - 0) / 7000);
  console.log(`  参考: 70 キャリア前後 × 20〜40 分 = ${(70*20/60).toFixed(0)}〜${(70*40/60).toFixed(0)} 時間`);
}

console.log('\n== 2) {sum, body} のエスケープによる膨らみ（セーブに似た JSON）');
{
  const npcs = {}; for (let i = 1; i <= 60; i++) npcs['c1_npc' + i] = { id: 'c1_npc' + i, name: '対戦相手' + i, nickname: '異名', style: 'IN', stats: { POW: 50.5, SPD: 51.25, TEC: 49.75, DEF: 48, STA: 52, TGH: 53, HRT: 47 }, caps: { POW: 70, SPD: 71, TEC: 69, DEF: 68, STA: 72, TGH: 73, HRT: 67 }, growth: 'normal', age: 24.5, cd: 10, fatigue: 0, injury: null, record: { w: 5, l: 2, d: 0, ko: 3 }, tacticTendency: { P: 20, O: 20, C: 20, B: 20, K: 20 }, traits: ['t1', 't2'], portrait: portrait(), ovrTarget: 55 };
  const s = stored({ format: 'ringline-save', schema: 1, npcs });
  console.log(`  body ${s.body.length} 文字 → raw ${s.raw.length} 文字（×${(s.raw.length / s.body.length).toFixed(3)}）。body 400K の上限は raw で約 ${(400000 * s.raw.length / s.body.length / 1000).toFixed(0)}K`);
}

console.log('\n== 3) 読み込み（2 相）の localStorage の山（上限の値で。単位は文字）');
{
  const rows = [
    ['save', 400000], ['save.prev', 400000], ['hall', 200000], ['settings+meta', 8000],
    ['一時 save（c）', 400000], ['一時 hall（c）', 200000], ['一時 settings（c）', 4000], ['import.v1 の記録', 2000],
  ];
  const sumKeys = rows.reduce((a, r) => a + r[1], 0);
  console.log('  キーだけ（idb のとき）:', sumKeys, '文字 / 予算 2,500,000 /', 'WebKit で日本語を含むときの実測上限 2,621,439 文字');
  const ls = sumKeys + 1000000 + 1000000; // ls 縮退: 今の画像 1M ＋ 一時の画像（b）1M
  console.log('  ls 縮退（今の画像 1M ＋ 一時の画像 1M）:', ls, '文字');
  console.log('  ＋ .broken（最大 1M）:', ls + 1000000, '文字');
}

console.log('\n== 4) 読み込みの画像の枚数の山（上限 100 枚。put の前に usage() で検査＝一時の id も数える）');
for (const [cur, imp] of [[0, 60], [0, 100], [60, 60], [80, 30], [30, 80], [100, 100]]) {
  const peak = cur + imp;                // b の終わり（今の画像は f まで消えない）
  const finalN = imp;                    // f の後
  const fA = cur - cur + imp + imp;      // 読み方 A: 一時の置き場に b の画像を含める
  const fB = cur - cur + imp;            // 読み方 B: 一時の置き場は c・d（キー）だけ
  const failAt = peak > 100 ? `b の ${100 - cur + 1} 枚目の put で上限` : 'b は通る';
  console.log(`  今 ${cur} 枚・読み込み ${imp} 枚: 山 ${peak}（${failAt}）、最終 ${finalN}、検査 A=${fA}（${fA > 100 ? '不足→画像を除いて' : '通る'}）、検査 B=${fB}（${fB > 100 ? '不足→画像を除いて' : '通る'}）`);
}

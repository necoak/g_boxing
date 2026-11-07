// レポート用の Markdown 表を results/*.json から作る: node make_tables.js > tables.md
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(`results/${f}.json`, 'utf8'));
const p = (x, d = 1) => (x === undefined || x === null || Number.isNaN(x) ? '—' : (100 * x).toFixed(d));
const n = (x, d = 2) => (x === undefined || x === null || Number.isNaN(x) ? '—' : (+x).toFixed(d));
const Rs = [4, 6, 8, 10, 12];
const S = J('spec'), F = J('fix1');
const out = []; let secNo = 0;
const T = (title, head, rows) => { out.push(`\n#### A.${++secNo} ${title}\n`); const esc = (c) => String(c).split('|').join('\\|'); out.push('| ' + head.map(esc).join(' | ') + ' |'); out.push('|' + head.map(() => '---').join('|') + '|'); for (const r of rows) out.push('| ' + r.map(esc).join(' | ') + ' |'); };

// 標準対戦セット
const stdRows = (o) => Rs.map((R) => { const r = o.std[R]; return [R + 'R', p(r.kotko), p(r.tko), p(r.dec), p(r.draw), n(r.leadChanges), p(r.comebackWin), n(r.downs), n(r.choices), p(r.choice0), p(r.mismatchBig), p(r.mismatchAll), n(r.minSmed), p(r.minSlt03), n(r.endRatio, 3), p(r.winA)]; });
const stdHead = ['R', 'KO/TKO%', 'うちTKO%', '判定%', '引分%', 'リード交代', '逆転勝ち%', 'ダウン/試合', '選択/試合', '選択0回%', 'ずれ(|G|≥10)%', 'ずれ(全判定)%', '最低ST比 中央値', '最低ST比<0.3 %', '終了tick比', 'A勝率%'];
T('仕様どおり（spec）: 標準対戦セット(2000, 50, R)', stdHead, stdRows(S));
T('修正版（fix1）: 標準対戦セット(2000, 50, R)', stdHead, stdRows(F));
// 時間
const timeRows = (o) => Rs.map((R) => { const r = o.std[R]; return [R + 'R', n(r.secMin, 0), n(r.secMed, 0), n(r.secP90, 0), n(r.secMax, 0), p(r.secUnder60), p(r.secOver120), n((45 + 3.75 * R) + 0, 1)]; });
T('1試合の等速表示時間（秒。§12.1時間モデル: tick×τ(R)＋R間1秒＋選択5.3秒＋ダウン2.5秒）spec', ['R', '最短', '中央値', 'P90', '最長', '60秒未満%', '120秒超%', 'T(R) 判定時の基準'], timeRows(S));
T('同 fix1', ['R', '最短', '中央値', 'P90', '最長', '60秒未満%', '120秒超%', 'T(R)'], timeRows(F));
// グラフ
const gRows = (o) => Rs.map((R) => { const r = o.std[R]; return [R + 'R', r.meanAbsThirds.map((x) => x.toFixed(1)).join(' / '), n(r.maxAbsMed, 0), n(r.sdGmean, 1), n(r.flips5, 1), n(r.leadChanges), p(r.lateRev), p(r.pred13), p(r.pred23), p(r.early70), p(r.earlyKO), p(r.edge90Share), n(r.run80P90, 0), n(r.preKOGmed, 0), n(r.loserH0med)]; });
const gHead = ['R', '平均|G| 序盤/中盤/終盤', '最大|G| 中央値', 'Gの標準偏差', '符号反転(±5)', 'リード交代(±15)', '終盤逆転%', '1/3時点の優勢側が勝つ%', '2/3時点の優勢側が勝つ%', '40%経過前に|G|≥70 %', '序盤1/3でKO %', '|G|≥90 のtick比率%', '|G|≥80連続tick P90', 'KO直前のG(勝者視点)中央値', 'KO時の敗者HP比 中央値'];
T('グラフ値の推移 spec', gHead, gRows(S));
T('グラフ値の推移 fix1', gHead, gRows(F));
// 能力差
const ds = [0, 2, 4, 5, 6, 8, 10, 15, 20];
const dRows = (o) => [4, 10, 12].map((R) => [R + 'R', ...ds.map((d) => p(o.delta[R][d].winA))]);
T('能力差の勝率曲線（v=55±Δ/2、A視点、各2,000試合）spec', ['R', ...ds.map((d) => 'Δ' + d)], dRows(S));
T('同 fix1', ['R', ...ds.map((d) => 'Δ' + d)], dRows(F));
const upRows = (o) => [4, 10, 12].map((R) => [R + 'R', ...[5, 10, 20].map((d) => `${p(1 - o.delta[R][d].winA - o.delta[R][d].draw)}（KO ${p(o.delta[R][d].koByWeaker)}）`)]);
T('番狂わせ率（弱い側の勝率、括弧内は弱い側のKO/TKO勝ち）spec', ['R', 'Δ5', 'Δ10', 'Δ20'], upRows(S));
T('同 fix1', ['R', 'Δ5', 'Δ10', 'Δ20'], upRows(F));
// スタイル
const ST = ['IN', 'OUT', 'SLG', 'CTR', 'BF'];
const mRows = (o) => ST.map((a) => [a, ...ST.map((b) => p(o.style.mat[a + '-' + b])), p(o.style.per[a])]);
T('スタイル行列（行=A、列=B、A勝率%。v=55・10R・各1,200試合）spec', ['A＼B', ...ST, '対他平均'], mRows(S));
T('同 fix1', ['A＼B', ...ST, '対他平均'], mRows(F));
// B指標まとめ
const b = (o, R) => o.std[R];
const rowsB = [
  ['B-01 KO/TKO率', '4R 15〜30／6R 22〜38／8R 30〜45／10R 35〜50／12R 38〜55', Rs.map((R) => p(b(S, R).kotko, 0)).join('／'), Rs.map((R) => p(b(F, R).kotko, 0)).join('／')],
  ['B-02 引き分け率', '≤3%', Rs.map((R) => p(b(S, R).draw)).join('／'), Rs.map((R) => p(b(F, R).draw)).join('／')],
  ['B-03 リード交代', '4R≥0.8、10R以上≥1.2', Rs.map((R) => n(b(S, R).leadChanges)).join('／'), Rs.map((R) => n(b(F, R).leadChanges)).join('／')],
  ['B-04 逆転勝ち率', '8〜18%', Rs.map((R) => p(b(S, R).comebackWin, 0)).join('／'), Rs.map((R) => p(b(F, R).comebackWin, 0)).join('／')],
  ['B-05 ダウン/試合', '1.0〜2.2', Rs.map((R) => n(b(S, R).downs)).join('／'), Rs.map((R) => n(b(F, R).downs)).join('／')],
  ['B-06 選択/試合', '4R 0.9〜1.6／6R以上 1.3〜2.0', Rs.map((R) => n(b(S, R).choices)).join('／'), Rs.map((R) => n(b(F, R).choices)).join('／')],
  ['B-06 選択0回', '4R≤20%／6R以上≤10%', Rs.map((R) => p(b(S, R).choice0, 0)).join('／'), Rs.map((R) => p(b(F, R).choice0, 0)).join('／')],
  ['B-07 ずれ |G|≥10', '≤6%', Rs.map((R) => p(b(S, R).mismatchBig)).join('／'), Rs.map((R) => p(b(F, R).mismatchBig)).join('／')],
  ['B-07 ずれ 判定全体', '≤15%', Rs.map((R) => p(b(S, R).mismatchAll, 0)).join('／'), Rs.map((R) => p(b(F, R).mismatchAll, 0)).join('／')],
  ['B-08 能力差（10R）', 'Δ0 48〜52／Δ5 70〜82／Δ10 85〜95', [0, 5, 10].map((d) => p(S.delta[10][d].winA)).join('／'), [0, 5, 10].map((d) => p(F.delta[10][d].winA)).join('／')],
  ['B-09 各スタイル対他平均', '46〜54%', ST.map((s) => s + p(S.style.per[s], 0)).join(' '), ST.map((s) => s + p(F.style.per[s], 0)).join(' ')],
  ['B-09 s=+1 の組（有利側）', '54〜68%', 'IN>OUT ' + p(S.style.plus[0], 0) + '／OUT>SLG ' + p(S.style.plus[1], 0) + '／SLG>CTR ' + p(S.style.plus[2], 0) + '／CTR>IN ' + p(S.style.plus[3], 0), 'IN>OUT ' + p(F.style.plus[0], 0) + '／OUT>SLG ' + p(F.style.plus[1], 0) + '／SLG>CTR ' + p(F.style.plus[2], 0) + '／CTR>IN ' + p(F.style.plus[3], 0)],
  ['B-09 s=0 の組', '42〜58%', p(S.style.zeroRange[0], 0) + '〜' + p(S.style.zeroRange[1], 0), p(F.style.zeroRange[0], 0) + '〜' + p(F.style.zeroRange[1], 0)],
  ['B-10a 作戦 vs おまかせ', '各45〜55%', ['P', 'O', 'C', 'B', 'K'].map((t) => t + p(S.b10a[t], 0)).join(' '), ['P', 'O', 'C', 'B', 'K'].map((t) => t + p(F.b10a[t], 0)).join(' ')],
  ['B-10b 文脈ごとの最高−最低', '平均≥30pt', p(S.b10b.meanSpread) + 'pt', p(F.b10b.meanSpread) + 'pt'],
  ['B-10c 読み合い r=+1／−1', '60〜72／28〜40', p(S.b10c[1]) + '／' + p(S.b10c[-1]), p(F.b10c[1]) + '／' + p(F.b10c[-1])],
  ['B-11 情報の価値 Lv1−Lv0', '≥+8pt', p(S.b11.lv1 - S.b11.lv0) + 'pt', p(F.b11.lv1 - F.b11.lv0) + 'pt'],
  ['B-12 較正 最大ずれ（σ=4固定）', '≤5pt', Rs.map((R) => p(S.calib[R].maxDev)).join('／'), Rs.map((R) => p(F.calib[R].maxDev)).join('／')],
  ['B-13 最低ST比（10R）', '中央値0.35〜0.60、<0.3が15〜40%', n(S.std[10].minSmed) + '、' + p(S.std[10].minSlt03, 0) + '%', n(F.std[10].minSmed) + '、' + p(F.std[10].minSlt03, 0) + '%'],
  ['B-14 STA70 vs STA30', '65〜80%', p(S.b14), p(F.b14)],
];
T('§13 試合レベル指標のまとめ（spec → fix1。複数値は 4R／6R／8R／10R／12R）', ['ID', '目標', 'spec', 'fix1'], rowsB);
// 選択肢の価値
const chRows = (o) => ['pinch', 'chance', 'clutch'].map((k) => { const c = o.choice[k]; const ids = Object.keys(c).filter((x) => !['n', 'omakase', 'none', 'omakasePicks'].includes(x)); return [k, c.n, p(c.none), p(c.omakase), ids.map((i) => `${i} ${p(c[i])}`).join('、'), Object.entries(c.omakasePicks).map(([a, v]) => `${a} ${v}`).join('、')]; });
T('選択肢の価値（10R・同格v=55・6,000試合。最初の選択がその種類だった試合でのA勝率%）spec', ['種類', '該当試合', '選択なし', 'おまかせ', '選択肢を強制した場合', 'おまかせが選んだもの（回）'], chRows(S));
T('同 fix1', ['種類', '該当試合', '選択なし', 'おまかせ', '選択肢を強制した場合', 'おまかせが選んだもの（回）'], chRows(F));
// キャリア
const C = (f) => { try { return J(f); } catch { return null; } };
const cRow = (label, o) => o ? [label, `${o.fights.p10}／${o.fights.med}／${o.fights.p90}／${o.fights.max}`, n(o.timeUsedMin.med, 1) + '／' + n(o.timeUsedMin.p90, 1) + '（最長' + n(o.timeUsedMin.max, 0) + '）', n(o.timeNewMin.med, 1), p(o.winRateMed, 0), n(o.FdayMed, 0), n(o.injuriesMean), n(o.dCDmean), Object.entries(o.retire).map(([k, v]) => `${k} ${v}`).join(' '), n(o.peakOvrMed, 1), o.phase === 1 ? `エリート到達${p(o.reachedElite, 0)}・5勝${p(o.elite5, 0)}・10勝${p(o.elite10, 1)}` : `日輪${p(o.nichirin, 0)}・世界挑戦${p(o.worldChallenge, 0)}・世界王座${p(o.world, 1)}・初タイトル戦${n(o.firstTitleFightMean, 1)}戦目`] : [label, '未実行'];
const cHead = ['条件', '試合数 P10／中央値／P90／最大', '時間・慣れ 中央値／P90（分）', '時間・初見 中央値', '通算勝率 中央値%', '当日F 中央値', 'ケガ/キャリア', 'ΔCD/試合', '引退理由（件）', 'ピークOVR 中央値', 'タイトル等'];
T('キャリア簡易シミュ（各1,000キャリア）', cHead, [
  cRow('P1 spec・良いbot（§12.1どおり: F>55で休養）', C('career_spec_p1_good')),
  cRow('P1 spec・良いbot（F>40で休養）', C('career_spec_p1_good_r40')),
  cRow('P1 fix1・良いbot（F>40）', C('career_fix1_p1_good_r40')),
  cRow('P1 fix1＋CD基礎2.0', C('career_fix1_cd20_p1_good_r40')),
  cRow('P1 fix1＋CD基礎3.0', C('career_fix1_cd30_p1_good_r40')),
  cRow('P1 fix2（CD基礎2.5）・良いbot（F>40）', C('career_fix2_p1_good_r40')),
  cRow('P1 fix2・良いbot（§12.1どおり: F>55）', C('career_fix2_p1_good')),
  cRow('P1 fix2・良いbot（F>40）＋σ(R)', C('career_fix2_p1_good_sR_r40')),
  cRow('P1 fix2・無作為bot', C('career_fix2_p1_random')),
  cRow('P2 spec・良いbot（§12.1どおり）', C('career_spec_p2_good')),
  cRow('P2 spec・無作為bot', C('career_spec_p2_random')),
  cRow('P2 fix2・良いbot（F>40）', C('career_fix2_p2_good_r40')),
  cRow('P2 fix2・良いbot（F>40）＋σ(R)', C('career_fix2_p2_good_sR_r40')),
  cRow('P2 fix2 の相手OVR −3/−5/−6', C('career_fix2_p2a_p2_good_r40')),
  cRow('P2 fix2 の相手OVR −5/−5/−6', C('career_fix2_p2c_p2_good_r40')),
  cRow('P2 fix2・無作為bot', C('career_fix2_p2_random')),
]);
const pr = (o, label) => o ? [label, ...Rs.map((R) => { const x = o.perR[R]; return x && x.n ? `${p(x.win, 0)}%・被ダメ${n(x.dmgPct, 0)}%・ΔCD${n(x.dCD, 1)}・KO負け${p(x.koLoss, 0)}%（予想${p(x.ph, 0)}%）` : '—'; })] : [label, '—'];
T('キャリア内の試合（R別: 勝率・被ダメ%・ΔCD・KO負け率・予想勝率の平均）', ['条件', ...Rs.map((R) => R + 'R')], [pr(C('career_spec_p1_good'), 'P1 spec'), pr(C('career_fix2_p1_good_r40'), 'P1 fix2（F>40）')]);
console.log(out.join('\n'));
// 追補: 能力差・スタイル相性別の決着分布
{
  const out2 = [];
  const T2 = (title, head, rows) => { const esc = (c) => String(c).split('|').join('\|'); out2.push(`\n#### A.${++secNo} ${title}\n`); out2.push('| ' + head.map(esc).join(' | ') + ' |'); out2.push('|' + head.map(() => '---').join('|') + '|'); for (const r of rows) out2.push('| ' + r.map(esc).join(' | ') + ' |'); };
  const dd = (o) => { const rows = []; for (const R of [4, 10, 12]) for (const d of [0, 5, 10, 20]) { const x = o.delta[R][d]; rows.push([R + 'R', 'Δ' + d, p(x.kotko), p(1 - x.kotko - x.draw), p(x.draw), p(x.koByStronger), p(x.koByWeaker), p(x.winA)]); } return rows; };
  const ddHead = ['R', '能力差', 'KO/TKO%', '判定%', '引分%', '強い側のKO/TKO勝ち%', '弱い側のKO/TKO勝ち%', '強い側の勝率%'];
  T2('能力差別の決着分布（v=55±Δ/2、各2,000試合）spec', ddHead, dd(S));
  T2('同 fix1', ddHead, dd(F));
  const SK = { spec: J('style_ko_spec'), fix1: J('style_ko_fix1') };
  const gRow = (o, k, label) => { const g = o.groups[k]; return [label, g.n, p(g.ko), p(g.dec), p(g.draw), p(g.koByAdv), p(g.koByDis), p(g.winAdv)]; };
  for (const nm of ['spec', 'fix1']) {
    T2(`スタイル相性別の決着分布（v=55・10R・25組×600試合）${nm}`, ['組', '試合数', 'KO/TKO%', '判定%', '引分%', '有利側のKO/TKO勝ち%', '不利側のKO/TKO勝ち%', '有利側の勝率%'], [gRow(SK[nm], 'adv', 's=±1（有利側の視点）'), gRow(SK[nm], 'even', 's=0（異スタイル）'), gRow(SK[nm], 'mirror', '同スタイル（A視点）')]);
    T2(`スタイル別の決着分布（そのスタイルが出た試合）${nm}`, ['スタイル', '試合数', 'KO/TKO%', 'うちKO/TKO勝ち%', 'うちKO/TKO負け%', '判定%', '引分%'], ['IN', 'OUT', 'SLG', 'CTR', 'BF'].map((s) => { const x = SK[nm].perStyle[s]; return [s, x.n, p(x.ko), p(x.koWin), p(x.koLoss), p(x.dec), p(x.draw)]; }));
  }
  console.log(out2.join('\n'));
}

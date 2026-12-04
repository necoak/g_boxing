// キャリアの簡易シミュ（§2.2〜2.6, §5, §6, §7.1, §7.3, §7.6, §7.7, §12.1 の良い戦略bot/無作為bot/時間モデル）
// 試合は engine.js の本物の試合エンジンで1試合ずつ計算する（付録Bのロジスティック近似ではない）。
// GDD v1.2 のキャリアの規則のスイッチ（2026-12-04、企画オーナー。既定は切ったままで、前の出力と同じ）:
//   P.c12tune … 調整試合の勝ちを昇格・称号の勝数（エリート級の相手の基準 OVR の伸びを含む）に数えない（§7.1、BAL-04）
//   P.c12tend … NPC の作戦の傾向を NPC ごとに重みで抽選し、使う割合を 65／25／10 に（§7.4。npc.js）
//   P.c12pred … 予想勝率を σ(R)=3.75+10/R・スタイルの係数 2.5・自分は当日の実効値（想定の疲労・前回の計量・ケガ・CD）で計算（§5.2）
//   入れていない規則: デビュー戦（§5.1）、選手プール・リベンジ・同期（§7.1）
'use strict';
import { simulateFight, mulberry32, hash32, STYLES, TACTICS, TACTIC_BEATS, tau } from './engine.js';
import { KEYS } from './sets.js';
import { genNPC, aiTactic, predictWin, scoutCenter, ovr } from './npc.js';

const TEMPLATE = { IN: [40, 36, 34, 34, 44, 42, 36], OUT: [32, 44, 40, 42, 38, 34, 36], SLG: [46, 34, 34, 34, 36, 44, 38], CTR: [38, 40, 44, 40, 34, 34, 36], BF: [38, 38, 38, 38, 38, 38, 38] };
const PEAK = { early: 25, normal: 28, late: 31 };
const AGE_C = { POW: 0.4, SPD: 1.0, TEC: 0.3, DEF: 0.6, STA: 1.0, TGH: 0.6, HRT: 0 };
const MENU = { // 基本上昇, 疲労, ケガ係数
  road: { g: { STA: 3 }, f: 4, inj: 1.0 }, shadow: { g: { SPD: 3 }, f: 4, inj: 1.0 }, mitt: { g: { TEC: 2, SPD: 1 }, f: 5, inj: 1.0 },
  bag: { g: { POW: 3 }, f: 6, inj: 1.0 }, def: { g: { DEF: 3 }, f: 4, inj: 1.0 }, weights: { g: { TGH: 2, POW: 1, SPD: -0.3 }, f: 7, inj: 1.5 },
  spar: { g: null, f: 10, inj: 2.0 }, study: { g: {}, f: 1, inj: 0 }, cut: { g: {}, f: 4, inj: 0.5 }, rest: { g: {}, f: -15, inj: 0 },
};
const STAT_MENU = { POW: 'bag', SPD: 'shadow', TEC: 'mitt', DEF: 'def', STA: 'road', TGH: 'weights' };
const CLASSES = [
  { name: 'C', R: 4, base: () => 38, need: 2, pay: 10 },
  { name: 'B', R: 6, base: () => 44, need: 2, pay: 20 },
  { name: 'A', R: 8, base: () => 50, need: 2, pay: 40 },
  { name: 'MAIN', R: 10, base: () => 56, need: 3, pay: 80 },
  { name: 'ELITE', R: 12, base: (w) => Math.min(74, 62 + 1.5 * w), need: Infinity, pay: 120 },
];
const OFFER = [{ k: 'tune', d: -5, mult: 0.7 }, { k: 'even', d: 0, mult: 1.0 }, { k: 'up', d: 5, mult: 1.5 }];
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function genCaps(rng) {
  const raw = KEYS.map(() => { let z = -3; for (let i = 0; i < 6; i++) z += rng(); return clamp(80 + 15.5 * z, 60, 95); });
  const s = raw.reduce((a, b) => a + b, 0);
  const caps = {}; KEYS.forEach((k, i) => { caps[k] = clamp(raw[i] * 560 / s, 55, 97); });
  return caps;
}

function newBoxer(seed, opt) {
  const rng = mulberry32(hash32(seed, 'create'));
  const style = opt.style || STYLES[Math.floor(rng() * 5)];
  const growth = opt.growth || ['early', 'normal', 'late'][Math.floor(rng() * 3)];
  const stats = {}; KEYS.forEach((k, i) => { stats[k] = TEMPLATE[style][i]; });
  // 【補】自由配分10pt: botは POW/SPD/TEC/DEF/STA に +2 ずつ
  for (const k of ['POW', 'SPD', 'TEC', 'DEF', 'STA']) stats[k] += 2;
  return { style, growth, stats, caps: genCaps(rng), age: 21, F: 0, cd: 0, injury: null, money: opt.money0 ?? 30, record: { w: 0, l: 0, d: 0, ko: 0 }, recentT: [], results: [] };
}

function ageFactor(age, peak) { return age <= peak - 3 ? 1.2 : age <= peak ? 1.0 : age <= peak + 2 ? 0.6 : 0.3; }

function train(b, menu, rng, campRng) {
  const M = MENU[menu];
  const peak = PEAK[b.growth];
  if (menu === 'rest') { b.F = Math.max(0, b.F - 15); if (b.injury) b.injury = null; return; }
  let gains = M.g;
  if (menu === 'spar') { // TEC/DEF/POW/SPD のうち2つに+1.5、HRT+1
    const pool = ['TEC', 'DEF', 'POW', 'SPD']; const a = pool.splice(Math.floor(campRng() * 4), 1)[0]; const c = pool[Math.floor(campRng() * 3)];
    gains = { [a]: 1.5, [c]: 1.5, HRT: 1 };
  }
  for (const [k, base] of Object.entries(gains || {})) {
    if (base < 0) { b.stats[k] = Math.max(1, b.stats[k] + base); continue; }
    const room = clamp((b.caps[k] - b.stats[k]) / 20, 0.1, 1);
    const d = base * ageFactor(b.age, peak) * room * (1 - b.F / 200);
    b.stats[k] = Math.min(b.caps[k], b.stats[k] + d);
  }
  b.F = clamp(b.F + M.f, 0, 100);
  const pInj = 0.25 * (Math.max(0, b.F - 60) / 40) ** 2 * M.inj * (1 + 0.05 * Math.max(0, b.age - 30));
  if (pInj > 0 && rng() < pInj) { b.injury = { stat: ['POW', 'TGH', 'SPD', 'DEF'][Math.floor(rng() * 4)] }; b.injuries++; }
}

function ageCycle(b, months) {
  b.age += months / 12;
  const y = b.age - PEAK[b.growth] - 1;
  if (y <= 0) return;
  const d = 1.2 + 0.7 * y;
  for (const k of KEYS) {
    if (k === 'HRT') continue;
    let dec = d * AGE_C[k] * months / 12;
    if (k === 'TEC') { if (y <= 3) { b.stats.TEC = Math.min(b.caps.TEC + 0, b.stats.TEC + 0.3 * months / 12); continue; } dec = d * 0.3 * months / 12; }
    if (b.stats[k] > 20) b.stats[k] = Math.max(20, b.stats[k] - dec);
  }
}

function effStats(b, weigh, failed) {
  const e = { ...b.stats };
  const fat = b.F > 40 ? 1 - 0.004 * (b.F - 40) : 1;
  for (const k of KEYS) e[k] *= fat;
  if (weigh === 'std') { e.POW *= 1.03; e.TGH *= 1.03; e.STA *= b.cutTP > 0 ? 0.985 : 0.97; }
  else if (weigh === 'hard') { e.POW *= 1.07; e.TGH *= 1.07; e.STA *= b.cutTP > 0 ? 0.95 : 0.90; }
  if (failed) e.STA *= 0.9;
  if (b.injury) e[b.injury.stat] -= 8;
  return e;
}

// GDD §5.2（v1.1〜）の予想勝率の自分側: 当日の実効値（想定の疲労・前回の計量・今のケガ・CD の TGH_eff）。P.c12pred のときだけ使う
//   オファーの予想勝率 ＝ predictWin(predictedSelf(b, restAt), b.style, 相手の表示の中心値, 相手のスタイル, 3.75 + 10 / R, 2.5)（npc.js の predictWin）
//   T2d で本番の予想勝率の関数と値を突き合わせるため export する（AC-T2d-09 ④）
export function predictedSelf(b, restAt) {
  let F = b.F * 0.36;
  const menus = b.lastMenus || Array(6).fill(null);
  for (const m of menus) {
    if (m === null) { F = F > restAt ? Math.max(0, F - 15) : F + 5; continue; } // 1 サイクル目（前回の配分が無い）は良い戦略 bot の規則で 1TP 5 と見なす
    F = clamp(m === 'rest' ? F - 15 : F + MENU[m].f, 0, 100);
  }
  const w = b.lastWeigh || 'std';
  F = clamp(F + (w === 'std' ? 5 : w === 'hard' ? 12 : 0), 0, 100);
  const e = effStats({ ...b, F, cutTP: 0 }, w, false);
  e.TGH *= 1 - b.cd / 250;
  return e;
}

function pickTacticGood(b, oppMain) {
  if (!oppMain) return 'N';
  const cs = TACTICS.filter((x) => TACTIC_BEATS[x].includes(oppMain)); // 表の順（P,O,C,B,K）
  const used = (t) => b.recentT.filter((x) => x === t).length;
  return used(cs[0]) <= used(cs[1]) ? cs[0] : cs[1];
}

/**
 * opt: {bot:'good'|'random', phase:1|2, P, seed}
 */
export function simulateCareer(seed, opt) {
  const P = opt.P;
  const rng = mulberry32(hash32(seed, 'career'));
  const b = newBoxer(seed, opt);
  b.injuries = 0;
  const log = { fights: 0, timeUsed: 0, timeNew: 0, timeX2: 0, timeX2New: 0, timeAuto: 0, timeX2Auto: 0, timeMini: 0, Fday: [], wins: 0, eliteWins: 0, retire: null, titleFights: [], belts: {}, worldChallenge: false, firstTitleFight: null, weighFails: 0, choices: 0, cdHist: [] };
  let cls = 0, clsWins = 0, shioCount = 0;
  // Phase2 の状態
  let org = null, rank = null, outWins = 0, champ = null, defenses = 0;
  const sh = P.p2shift || [0, 0, 0];
  const ORGS = { nichirin: { rk: (r) => 52 - sh[0] + (12 - r) * 0.7, ch: 61 - sh[0], R: 10, tR: 10, pay: 80, tpay: 250, next: ['soukai', 6] }, soukai: { rk: (r) => 60 - sh[1] + (12 - r) * 0.6, ch: 68 - sh[1], R: 12, tR: 12, pay: 120, tpay: 500, next: ['world', 4] }, world: { rk: (r) => 66 - sh[2] + (12 - r) * 0.6, ch: 74 - sh[2], R: 12, tR: 12, pay: 200, tpay: 2000, next: null } };
  let cycle = 0;
  while (true) {
    cycle++;
    // ---- ① オファー ----
    const offers = [];
    if (opt.phase === 2 && org) {
      const o = ORGS[org];
      if (champ) {
        const r1 = 2 + Math.floor(rng() * 5);
        const mand = (defenses + 1) % 3 === 0;
        const r = mand ? 1 : r1;
        offers.push({ k: 'defense', ovr: o.rk(r), mult: 1.0, R: o.tR, pay: o.tpay, oppRank: r, title: true, defense: true });
      } else if (rank === null) { // 圏外
        offers.push({ k: 'tune', ovr: o.rk(12) - 5 + (Math.floor(rng() * 5) - 2), mult: 0.7, R: o.R, pay: o.pay, oppRank: 13 });
        offers.push({ k: 'even', ovr: o.rk(12) + (Math.floor(rng() * 5) - 2), mult: 1.0, R: o.R, pay: o.pay, oppRank: 12 });
      } else {
        const lo = Math.min(12, rank + 2 + Math.floor(rng() * 3));
        offers.push({ k: 'tune', ovr: rank + 2 > 12 ? o.rk(12) - 5 : o.rk(lo), mult: 0.7, R: o.R, pay: o.pay, oppRank: rank + 2 > 12 ? 13 : lo });
        const ev = Math.max(1, rank - 1 - Math.floor(rng() * 2));
        if (ev !== rank) offers.push({ k: 'even', ovr: o.rk(ev), mult: 1.0, R: o.R, pay: o.pay, oppRank: ev });
        const titleOK = (org === 'world' ? rank <= 5 : rank <= 3);
        if (titleOK) offers.push({ k: 'title', ovr: o.ch + (rng() * 4 - 2), mult: 1.0, R: o.tR, pay: o.tpay, oppRank: 0, title: true });
        else { const up = Math.max(1, rank - 3 - Math.floor(rng() * 3)); if (up !== rank) offers.push({ k: 'up', ovr: o.rk(up), mult: 1.5, R: o.R, pay: o.pay, oppRank: up }); }
      }
    } else {
      const c = CLASSES[cls];
      for (const of of OFFER) offers.push({ k: of.k, ovr: c.base(clsWins) + of.d + (Math.floor(rng() * 5) - 2), mult: of.mult, R: c.R, pay: c.pay });
    }
    for (const of of offers) {
      of.npc = genNPC(of.ovr, mulberry32(hash32(seed, 'npc', cycle, of.k)), undefined, { tend12: P.c12tend });
      of.est0 = scoutCenter(of.npc.stats, 0, rng);
      of.ph = P.c12pred
        ? predictWin(predictedSelf(b, opt.restAt ?? 55), b.style, of.est0, of.npc.style, 3.75 + 10 / of.R, 2.5) // GDD §5.2: σ(R)=3.75+10/R、スタイルの係数 2.5、自分は当日の実効値
        : predictWin(b.stats, b.style, of.est0, of.npc.style, opt.sigma ? opt.sigma(of.R) : 4.0);
    }
    let off;
    if (opt.bot === 'good') {
      const t = offers.find((x) => x.title);
      if (t && (t.ph >= 0.35 || t.defense)) off = t;
      else {
        const ok = offers.filter((x) => !x.title && x.ph >= 0.55);
        off = ok.length ? ok[ok.length - 1] : offers.filter((x) => !x.title)[0] || offers[0];
      }
    } else if (opt.bot === 'casual') { const t = offers.find((x) => x.title); if (t && (t.ph >= 0.35 || t.defense)) off = t; else off = offers.find((x) => x.k === 'even') || offers.filter((x) => !x.title)[0] || offers[0]; } else off = offers[Math.floor(rng() * offers.length)];
    const reward = off.pay * off.mult; // 試合報酬（基本報酬×オファー倍率）
    // ---- ② キャンプ（標準6か月） ----
    const campRng = mulberry32(hash32(seed, 'camp', cycle));
    b.F = b.F * 0.36;
    ageCycle(b, 6);
    let tp = 6; b.cutTP = 0; let scoutLv = 0;
    const menusUsed = [];
    if (b.injury) { // 【補】治療費が払えれば治療、払えなければ休養1TP
      if (b.money >= reward * 0.3) { b.money -= reward * 0.3; b.injury = null; }
      else { train(b, 'rest', rng, campRng); tp--; menusUsed.push('rest'); }
    }
    if (opt.bot === 'good' || opt.bot === 'casual') {
      const pred = { ...b.stats };
      for (let i = 0; i < tp; i++) {
        if (b.F > (opt.restAt ?? 55)) { train(b, 'rest', rng, campRng); menusUsed.push('rest'); continue; }
        let best = null, bv = -1e9;
        for (const k of ['POW', 'SPD', 'TEC', 'DEF', 'STA', 'TGH']) { const v = b.caps[k] - b.stats[k]; if (v > bv) { bv = v; best = k; } }
        train(b, STAT_MENU[best], rng, campRng); menusUsed.push(STAT_MENU[best]);
      }
    } else {
      const menus = Object.keys(MENU);
      for (let i = 0; i < tp; i++) { const m = menus[Math.floor(rng() * menus.length)]; if (m === 'study') scoutLv = Math.min(2, scoutLv + 1); if (m === 'cut') b.cutTP++; train(b, m, rng, campRng); menusUsed.push(m); }
    }
    // ---- スカウティング・作戦・計量 ----
    if (opt.bot === 'good') {
      if (b.money >= reward * 0.8) { b.money -= reward * 0.8; scoutLv = 2; }
      else if (b.money >= reward * 0.3) { b.money -= reward * 0.3; scoutLv = 1; }
    }
    const tactic = opt.bot === 'good' ? (scoutLv >= 1 && !opt.noRead ? pickTacticGood(b, off.npc.tend[0]) : 'N') : opt.bot === 'casual' ? 'N' : [...TACTICS, 'N'][Math.floor(rng() * 6)];
    const pace = opt.bot !== 'random' ? 'even' : ['early', 'even', 'late'][Math.floor(rng() * 3)];
    const weigh = opt.bot !== 'random' ? 'std' : ['easy', 'std', 'hard'][Math.floor(rng() * 3)];
    const wf = weigh === 'easy' ? 0 : Math.max(0, (weigh === 'std' ? 0.01 : 0.06) + Math.max(0, Math.floor(b.age) - 28) * 0.01 - 0.02 * b.cutTP);
    b.F = clamp(b.F + (weigh === 'std' ? 5 : weigh === 'hard' ? 12 : 0), 0, 100);
    const failed = rng() < wf;
    b.lastMenus = menusUsed; b.lastWeigh = weigh;
    if (failed) log.weighFails++;
    log.Fday.push(b.F);
    // ---- ⑥ 試合 ----
    const oppT = aiTactic(off.npc, b.recentT, mulberry32(hash32(seed, 'ai', cycle)));
    const res = simulateFight({ R: off.R, seed: hash32(seed, 'fight', log.fights), A: { stats: effStats(b, weigh, failed), style: b.style, tactic, pace, cd: b.cd, F: b.F }, B: { stats: off.npc.stats, style: off.npc.style, tactic: oppT, traits: off.npc.traits }, choiceA: true, record: true, policyRandom: opt.bot === 'random' ? mulberry32(hash32(seed, 'pol', cycle)) : null }, P);
    log.fights++;
    if (tactic !== 'N') { b.recentT.push(tactic); if (b.recentT.length > 3) b.recentT.shift(); }
    else { b.recentT.push('N'); if (b.recentT.length > 3) b.recentT.shift(); }
    // 時間モデル
    let fs;
    if (P.timeV12) {
      // v1.2: 選択の停止は1回目5.6・2回目以降5.4秒（×2 では決定の演出が0.15秒短い）、ダウンは両者合わせて1回目2.5・2回目1.6・3回目以降1.25秒（×2 で半分）、判定の発表2.4秒（縮めない）
      const nd = res.downs[0] + res.downs[1], nc = res.nChoices;
      const downSec = nd <= 0 ? 0 : 2.5 + (nd >= 2 ? 1.6 : 0) + Math.max(0, nd - 2) * 1.25;
      const chSec = nc <= 0 ? 0 : 5.6 + (nc - 1) * 5.4;
      const dec = res.method === 'DEC' || res.winner === 'D' ? 2.4 : 0;
      const play = res.endTick * tau(res.R) + (res.roundsReached - 1) * 1.0;
      fs = play + chSec + downSec + dec;
      const fs2 = play / 2 + (chSec - 0.15 * nc) + downSec / 2 + dec;
      log.timeX2 += fs2 + 35; log.timeX2New += fs2 + (log.fights <= 5 ? 75 : 45); // 初見の 75 秒は最初の 5 試合（GDD §1.3・§12.1。2026-12-04 に直した。前は 4 試合になっていた）
      log.timeMini += 20; // 任意のミニゲーム（1キャンプ1回・20秒以内）を毎回遊ぶ人の上乗せ
      // オート（GDD §4.5(2)・§12.1: 選択の停止は 0 秒）。慣れのモデル。REQ-07 の見積り用（2026-12-04 に足した。既定の出力には出ない）
      log.timeAuto += play + downSec + dec + 35; log.timeX2Auto += play / 2 + downSec / 2 + dec + 35;
    } else fs = res.endTick * tau(res.R) + (res.roundsReached - 1) * 1.0 + 5.3 * res.nChoices + 2.5 * (res.downs[0] + res.downs[1]);
    log.timeUsed += fs + 35; log.timeNew += fs + (log.fights <= 5 ? 75 : 45);
    log.choices += res.nChoices;
    // ---- ⑦ 結果 ----
    const win = res.winner === 'A', lose = res.winner === 'B';
    const koLoss = lose && res.method !== 'DEC';
    const dmgPct = 100 * res.dmgTaken[0] / res.HPmax[0];
    b.F = clamp(b.F + (P.postF ?? 10) + 0.1 * dmgPct, 0, 100);
    if (rng() < 0.03 + dmgPct / 2000 + (koLoss ? 0.10 : 0)) { b.injury = { stat: ['POW', 'TGH', 'SPD', 'DEF'][Math.floor(rng() * 4)] }; b.injuries++; }
    const dCD = (P.cdBase ?? 3.5) + (P.cdDmg ?? 0.02) * dmgPct + (P.cdDown ?? 1.5) * res.downs[0] + (koLoss ? (P.cdKO ?? 5) : 0);
    b.cd += dCD;
    (log.fx ||= []).push({ R: res.R, dmgPct, dCD, downs: res.downs[0], koLoss, win, ph: off.ph, Fday: log.Fday[log.Fday.length - 1], ovr: ovr(b.stats), oppOvr: ovr(off.npc.stats), cd: b.cd, k: off.k, org, tac: tactic });
    log.cdHist.push(b.cd);
    let mn = 0; for (let i = 0; i < res.endTick - (res.method === 'DEC' || res.method === 'DRAW' ? 0 : 1); i++) mn = Math.min(mn, res.G[i]);
    b.stats.HRT = Math.min(b.caps.HRT, b.stats.HRT + 0.5 + (win && mn <= -40 ? 1.0 : 0));
    b.money += reward * (win && res.method !== 'DEC' ? 1.2 : 1) * (failed ? 0.8 : 1);
    if (win) { b.record.w++; log.wins++; if (res.method !== 'DEC') b.record.ko++; } else if (lose) b.record.l++; else b.record.d++;
    b.results.push(win ? 'W' : lose ? 'L' : 'D');
    // 昇格・順位
    if (opt.phase === 2 && org) {
      const o = ORGS[org];
      if (off.title) {
        if (log.firstTitleFight === null) log.firstTitleFight = log.fights;
        log.titleFights.push(org);
        if (org === 'world') log.worldChallenge = true;
        if (win && !failed) {
          if (champ) defenses++;
          else { champ = org; defenses = 0; log.belts[org] = true; }
          if (org !== 'world') { const [no, nr] = o.next; org = no; rank = nr; champ = null; } // 【補】botは即座に上の舞台へ
        } else if (!win && champ) { champ = null; rank = 3; }
        else if (!win) { rank = Math.min(12, rank + 1); }
      } else if (rank === null) {
        if (win && !failed) { outWins++; if (outWins >= 2) { rank = 12; outWins = 0; } }
      } else {
        const oppR = off.oppRank;
        if (win && !failed) { if (oppR < rank) rank = oppR; else rank = Math.max(1, rank - 1); }
        else if (lose) { rank = oppR < rank ? rank + 1 : rank + 3; if (rank > 12) { rank = null; outWins = 0; } }
      }
    } else {
      if (win && !failed && !(P.c12tune && off.k === 'tune')) { clsWins++; if (cls === 4) log.eliteWins++; }
      if (cls < 4 && clsWins >= CLASSES[cls].need) {
        if (opt.phase === 2 && cls === 2) { org = 'nichirin'; rank = 10; }
        else { cls++; clsWins = 0; }
      }
    }
    // ---- 引退 ----
    if (b.cd >= 100) { log.retire = 'CD'; break; }
    if (b.age >= 38) { log.retire = 'age38'; break; }
    if (log.fights >= 60) { log.retire = 'cap60'; break; }
    const last3 = b.results.slice(-3); const l3 = last3.filter((x) => x === 'L').length;
    if (log.fights >= 15 && (l3 >= 2 || b.age >= 33)) {
      shioCount++;
      if (shioCount >= 3) { log.retire = 'shio3'; break; }
      const retire = opt.bot !== 'random' ? l3 >= 2 : rng() < 0.5;
      if (retire) { log.retire = 'shio'; break; }
    }
  }
  log.timeUsed += 180; log.timeNew += 180; log.timeX2 += 180; log.timeX2New += 180; log.timeAuto += 180; log.timeX2Auto += 180;
  log.age = b.age; log.cd = b.cd; log.record = b.record; log.injuries = b.injuries; log.ovr = ovr(b.stats); log.style = b.style; log.growth = b.growth; log.money = b.money;
  log.reachedElite = cls === 4; log.clsFinal = cls;
  return log;
}

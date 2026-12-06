// 試合エンジン（GDD v1.0 §3〜§4 を仕様書どおりにスクラッチ実装した検証用モデル。リポジトリには置かない）
// 仕様の欠落を補った箇所は params の GAP_* と、コメント「【補】」で示す。
'use strict';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 【補】hash32 の詳細は 03 で決める（§3.10）。ここでは FNV-1a を2回かけたもの。
export function hash32(...parts) {
  const s = parts.join('|');
  let h = 0x811c9dc5;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  }
  return h >>> 0;
}

export const STYLES = ['IN', 'OUT', 'SLG', 'CTR', 'BF'];
export const TACTICS = ['P', 'O', 'C', 'B', 'K'];
const STYLE_W = { IN: [15, 35, 20, 5, 25], OUT: [40, 25, 5, 10, 20], SLG: [15, 25, 35, 5, 20], CTR: [20, 15, 15, 35, 15], BF: [25, 25, 20, 10, 20] };
const STYLE_BEATS = { IN: 'OUT', OUT: 'SLG', SLG: 'CTR', CTR: 'IN' };
export const TACTIC_BEATS = { P: ['O', 'B'], O: ['K', 'C'], C: ['P', 'K'], B: ['O', 'C'], K: ['B', 'P'] };
const ACT = ['JAB', 'COMBO', 'POWER', 'COUNTER', 'GUARD'];
const isAtk = (a) => a === 'JAB' || a === 'COMBO' || a === 'POWER';

export function styleS(a, b) {
  if (STYLE_BEATS[a] === b) return 1;
  if (STYLE_BEATS[b] === a) return -1;
  return 0;
}
export function tacticR(a, b) {
  if (a === 'N' || b === 'N' || a === b) return 0;
  if (TACTIC_BEATS[a].includes(b)) return 1;
  if (TACTIC_BEATS[b].includes(a)) return -1;
  return 0;
}

// 仕様書どおりの係数（spec）。GAP_* は仕様に式がないため補った値。
export const SPEC_PARAMS = {
  name: 'spec',
  kappaNum: 12,           // κ(R)=√(kappaNum/R)
  dmgScale: 0.55,
  hitB: { JAB: 0.45, COMBO: 0.33, POWER: 0.30 },
  nPunch: { JAB: 2, COMBO: 3, POWER: 1 },
  db: { JAB: 0.8, COMBO: 1.0, POWER: 3.0, COUNTER: 3.2 },
  stCost: { JAB: 1.0, COMBO: 2.6, POWER: 3.2, COUNTER: 0.6, GUARD: 0 },
  stRegen: [0.35, 0.008],
  stHitK: 0.3,
  pc: [0.27, 0.004, 0.003],
  cleanBase: [0.03, 0.0006],
  cleanMul: { JAB: 2.0, COMBO: 2.0, POWER: 3.5, COUNTER: 3.5 },
  downB: 0.5, downX: 0.2, downBthr: [1, 0.02], downXthr: [3, 0.03], downCap: 0.8, vBase: 1.25,
  up: [0.40, 0.75, 0.004, 0.15],
  mDecay: 0.95, mGain: 10, mCap: 40, mDown: 15, flowK: 1.2,
  refH: 0.15, refDmg: 0.04, refP: 0.15,
  // 選択肢
  choiceThr: 45, rearm: 25, choiceGap: 20, clutchBand: 20,
  // 採点
  judgeSd: 5, judge108: 25, judge109: 1.5,
  // ---- 【補】仕様に式がない箇所 ----
  GAP_hpRec: [0.01, 0.0002],   // R間HP回復 = HPmax×(a+b·HRT)  （HRT50で2%。付録BのKO率に合わせて当てた）
  GAP_stRec: [0.20, 0.002],    // R間ST回復 = STmax×(a+b·STA)  （STA50で30%。付録Bの最低ST比に合わせて当てた）
  GAP_noRollP: 1.0,            // 「成否なし」選択肢（打ち返せ）をおまかせ方針で評価するときの成功率
  // ---- 修正案用のスイッチ（spec では無効） ----
  FIX_omakaseNoRollP: null,
};

function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }

function newMods() {
  return { wJAB: 1, wCOMBO: 1, wPOWER: 1, wCOUNTER: 1, wGUARD: 1, wAtk: 1, lockGuard: 0, acc: 0, eva: 0, hitTaken: 1, hitAdd: 0, dmg: 1, stCost: 1, stRegen: 1, stMax: 1, bodyMul: 1, clean: 1, counterRate: 0, counterDmg: 1, v: 1, pUp: 0, q: 0, extraPunch: 0, scoreAdj: 0 };
}

function mkFighter(def, P) {
  const st = { ...def.stats };
  const tghEff = st.TGH * (1 - (def.cd || 0) / 250);
  const HPmax = 80 + 1.2 * tghEff;
  const STmax0 = 60 + 0.8 * st.STA;
  return {
    st, tghEff, HPmax, HP: HPmax, STmax0, STmax: STmax0, ST: STmax0,
    style: def.style, tactic: def.tactic || 'N', pace: def.pace || 'even', F: def.F || 0,
    traits: new Set(def.traits || []),
    downs: 0, downsR: 0, afterDown: 0, spiritUsed: false, spiritT: 0,
    effs: [], warn: 0, minS: 1, dmgTaken: 0, dmgDealt: 0, punchesR: 0, cleanR: 0,
    landed: 0, cleanTotal: 0, rose: false, md: null,
  };
}

function effActive(e, rd) {
  if (e.left !== undefined) return e.left > 0;
  if (e.rFrom !== undefined) return rd >= e.rFrom && rd <= e.rTo;
  return true; // fight
}

function calcMods(f, rd) {
  const m = newMods();
  for (const e of f.effs) {
    if (!effActive(e, rd)) continue;
    if (e.op === 'mul') m[e.key] *= e.val; else m[e.key] += e.val;
  }
  return m;
}

// ---------------- 選択肢（§4.3） ----------------
function halfEff(e) {
  const h = { ...e };
  if (e.op === 'mul') h.val = 1 + (e.val - 1) / 2; else h.val = e.val / 2;
  return h;
}
function choiceP(f, p0, stat) {
  return clamp(p0 + 0.004 * (f.st[stat] - 50) + 0.003 * (f.st.HRT - 50) - 0.002 * Math.max(0, f.F - 40), 0.10, 0.95);
}
const SWING = { S: 1.0, M: 0.9, L: 0.75 };

function buildOptions(kind, self, ctx, P) {
  if (P.choiceSet === 'v11') return buildOptionsV11(kind, self, ctx, P);
  const s = self.ST / self.STmax;
  const opts = [];
  if (kind === 'pinch') {
    opts.push({ id: 'clinch', tag: '守り', sw: 'S', p0: 0.60, stat: 'TEC',
      ok: [{ t: 'self', key: 'wGUARD', op: 'mul', val: 4, left: 6 }, { t: 'self', key: 'hitTaken', op: 'mul', val: 0.5, left: 6 }, { t: 'opp', key: 'wAtk', op: 'mul', val: 0.5, left: 6 }],
      ngHalf: true, ngWarn: 1 });
    if (s >= 0.3) opts.push({ id: 'footwork', tag: '守り', sw: 'M', p0: 0.50, stat: 'SPD',
      ok: [{ t: 'self', key: 'eva', op: 'add', val: 12, left: 8 }, { t: 'self', key: 'wAtk', op: 'mul', val: 0.6, left: 8 }],
      ng: [{ t: 'self', key: 'eva', op: 'add', val: -8, left: 4 }] });
    else opts.push({ id: 'breathe', tag: '安全', sw: 'S', p0: 0.80, stat: 'STA',
      ok: [{ t: 'self', key: 'stNow', val: 0.20 }, { t: 'self', key: 'lockGuard', op: 'add', val: 1, left: 4 }],
      ng: [{ t: 'self', key: 'stNow', val: 0.10 }] });
    opts.push({ id: 'hitback', tag: '攻め', sw: 'L', p0: null, stat: null,
      ok: [{ t: 'self', key: 'wPOWER', op: 'mul', val: 3, left: 6 }, { t: 'self', key: 'clean', op: 'mul', val: 2, left: 6 }, { t: 'self', key: 'eva', op: 'add', val: -10, left: 6 }] });
  } else if (kind === 'chance') {
    const rushAtk = [{ t: 'self', key: 'wCOMBO', op: 'mul', val: 2.5, left: 6 }, { t: 'self', key: 'wPOWER', op: 'mul', val: 2, left: 6 }, { t: 'self', key: 'extraPunch', op: 'add', val: 1, left: 6 }, { t: 'self', key: 'stCost', op: 'mul', val: 1.5, left: 6 }];
    opts.push({ id: 'rush', tag: '攻め', sw: 'L', p0: 0.55, stat: 'POW',
      ok: [...rushAtk, { t: 'opp', key: 'v', op: 'mul', val: 1.3, left: 6 }],
      ng: [...rushAtk.map((e) => ({ ...e })), { t: 'opp', key: 'counterRate', op: 'add', val: 0.15, left: 6, rushFail: true }] });
    opts.push({ id: 'body', tag: '堅実', sw: 'M', p0: 0.70, stat: 'TEC',
      ok: [{ t: 'opp', key: 'bodyMul', op: 'mul', val: 3, left: 10 }, { t: 'opp', key: 'stMax', op: 'mul', val: 0.92 }],
      ngHalf: true });
    if (self.st.TEC >= 60 || self.style === 'CTR') opts.push({ id: 'bait', tag: '攻め', sw: 'M', p0: 0.50, stat: 'TEC',
      ok: [{ t: 'self', key: 'wCOUNTER', op: 'mul', val: 3, left: 8 }, { t: 'self', key: 'counterRate', op: 'add', val: 0.12, left: 8 }, { t: 'self', key: 'counterDmg', op: 'mul', val: 1.3, left: 8 }],
      ng: [{ t: 'self', key: 'eva', op: 'add', val: -6, left: 4 }] });
    else opts.push({ id: 'jabpoint', tag: '安全', sw: 'S', p0: 0.80, stat: 'TEC',
      ok: [{ t: 'self', key: 'wJAB', op: 'mul', val: 2.5, left: 10 }, { t: 'self', key: 'hitAdd', op: 'add', val: 0.05, left: 10 }, { t: 'self', key: 'eva', op: 'add', val: 5, left: 10 }],
      ng: [] });
  } else { // clutch
    const rd = ctx.rd, R = ctx.R;
    const spurt = { id: 'spurt', tag: '攻め', sw: 'M', p0: 0.70, stat: 'STA',
      ok: [{ t: 'self', key: 'wAtk', op: 'mul', val: 1.25, rFrom: rd, rTo: R }, { t: 'self', key: 'stCost', op: 'mul', val: P.spurtSt ?? 1.5, rFrom: rd, rTo: R }], ngHalf: true };
    opts.push(spurt);
    let save = null;
    if (R - rd + 1 === 2) {
      save = { id: 'save', tag: '堅実', sw: 'M', p0: 0.70, stat: 'HRT',
        ok: [{ t: 'self', key: 'wAtk', op: 'mul', val: 0.8, rFrom: rd, rTo: rd }, { t: 'self', key: 'stRegen', op: 'mul', val: 1.5, rFrom: rd, rTo: rd }, { t: 'self', key: 'wAtk', op: 'mul', val: 1.4, rFrom: R, rTo: R }], ngHalf: true };
      opts.push(save);
    }
    const pS = choiceP(self, spurt.p0, spurt.stat);
    const pV = save ? choiceP(self, save.p0, save.stat) : -1;
    const best = pV > pS ? save : spurt;
    opts.push({ id: 'second', tag: '安全', sw: 'S', p0: null, delegate: best, pFixed: Math.min(0.95, Math.max(pS, pV) + 0.10) });
  }
  return opts;
}

// GDD v1.1 §4.3（得と代償のある選択肢）。cost:true は「効果は半分」でも半分にしない。係数は P.v11 で上書きできる
function buildOptionsV11(kind, self, ctx, P) {
  const s = self.ST / self.STmax; const opts = []; const rd = ctx.rd, R = ctx.R;
  const T = (key, op, val, left, x) => ({ t: 'self', key, op, val, left, ...(x || {}) });
  const O = (key, op, val, left, x) => ({ t: 'opp', key, op, val, left, ...(x || {}) });
  const RD = (key, op, val, rFrom, rTo, x) => ({ t: 'self', key, op, val, rFrom, rTo, ...(x || {}) });
  const C = P.v11 || {};
  if (kind === 'pinch' && C.pinchV2) {
    // D-055 ②: 効果は次のRの終わりまで（最終Rなら最終Rの終わりまで）。採点（scoreAdj）と KO の起こりやすさ（v）の両方に効く
    const r2 = Math.min(R, rd + 1);
    const N2 = (key, op, val, x) => ({ t: 'self', key, op, val, rFrom: rd, rTo: r2, ...(x || {}) });
    const NO = (key, op, val, x) => ({ t: 'opp', key, op, val, rFrom: rd, rTo: r2, ...(x || {}) });
    const C1 = (key, op, val, x) => ({ t: 'self', key, op, val, rFrom: rd, rTo: C.p2ClinchThisRound ? rd : r2, ...(x || {}) });
    const C1O = (key, op, val, x) => ({ t: 'opp', key, op, val, rFrom: rd, rTo: C.p2ClinchThisRound ? rd : r2, ...(x || {}) });
    opts.push({ id: 'clinch', tag: '守り', sw: 'S', p0: 0.60, stat: 'TEC', ok: [C1('hitTaken', 'mul', C.p2ClinchHit ?? 0.6), C1O('wAtk', 'mul', C.p2ClinchOppAtk ?? 0.7), C1('wAtk', 'mul', C.p2ClinchAtk ?? 0.6, { cost: true }), C1('v', 'mul', C.p2ClinchV ?? 0.75), C1('scoreAdj', 'add', C.p2ClinchScore ?? -2, { cost: true })], ngHalf: true, ngWarn: 1 });
    if (s >= 0.3) opts.push({ id: 'footwork', tag: '守り', sw: 'M', p0: 0.50, stat: 'SPD', ok: [N2('eva', 'add', C.p2FootEva ?? 10), N2('wAtk', 'mul', 0.75), N2('stCost', 'mul', C.p2FootSt ?? 1.3, { cost: true })], ng: [T('eva', 'add', -8, 4)] });
    else opts.push({ id: 'breathe', tag: '安全', sw: 'S', p0: 0.80, stat: 'STA', ok: [{ t: 'self', key: 'stNow', val: 0.25 }, N2('stRegen', 'mul', 1.3), T('lockGuard', 'add', 1, 4, { cost: true })], ng: [{ t: 'self', key: 'stNow', val: 0.10 }, T('lockGuard', 'add', 1, 4)] });
    opts.push({ id: 'hitback', tag: '攻め', sw: 'L', p0: null, stat: null, ok: [N2('wPOWER', 'mul', C.p2HbPow ?? 2), N2('clean', 'mul', C.p2HbClean ?? 1.5), NO('v', 'mul', C.p2HbOppV ?? 1.4), N2('scoreAdj', 'add', C.p2HbScore ?? 1), N2('eva', 'add', -8, { cost: true }), N2('v', 'mul', C.p2HbSelfV ?? 1.25, { cost: true })] });
  } else if (kind === 'pinch') {
    opts.push({ id: 'clinch', tag: '守り', sw: 'S', p0: 0.60, stat: 'TEC', ok: [T('hitTaken', 'mul', C.clinchHit ?? 0.3, 6), O('wAtk', 'mul', 0.5, 6), T('wAtk', 'mul', 0.3, 6), RD('scoreAdj', 'add', C.clinchScore ?? -3, rd, rd, { cost: true })], ngHalf: true, ngWarn: 1 });
    if (s >= 0.3) opts.push({ id: 'footwork', tag: '守り', sw: 'M', p0: 0.50, stat: 'SPD', ok: [T('eva', 'add', C.footEva ?? 15, 8), T('wAtk', 'mul', 0.5, 8), T('stCost', 'mul', C.footSt ?? 1.4, 8, { cost: true })], ng: [T('eva', 'add', -8, 4)] });
    else opts.push({ id: 'breathe', tag: '安全', sw: 'S', p0: 0.80, stat: 'STA', ok: [{ t: 'self', key: 'stNow', val: 0.25 }, T('lockGuard', 'add', 1, 4, { cost: true })], ng: [{ t: 'self', key: 'stNow', val: 0.10 }, T('lockGuard', 'add', 1, 4)] });
    opts.push({ id: 'hitback', tag: '攻め', sw: 'L', p0: null, stat: null, ok: [T('wPOWER', 'mul', C.hbPow ?? 3, 6), T('clean', 'mul', 2, 6), T('eva', 'add', -10, 6), O('clean', 'mul', C.hbOppClean ?? 2, 6, { cost: true }), ...(C.hbOppV ? [O('v', 'mul', C.hbOppV, 6)] : []), ...(C.hbSelfV ? [T('v', 'mul', C.hbSelfV, 6, { cost: true })] : [])] });
  } else if (kind === 'chance') {
    const atk = () => [T('wCOMBO', 'mul', 2.5, 6), T('wPOWER', 'mul', 2, 6), T('extraPunch', 'add', 1, 6), T('stCost', 'mul', 1.5, 6, { cost: true })];
    opts.push({ id: 'rush', tag: '攻め', sw: 'L', p0: 0.55, stat: 'POW', ok: [...atk(), O('v', 'mul', C.rushV ?? 1.3, 6)], ng: [...atk(), O('counterRate', 'add', 0.15, 6, { rushFail: true }), T('v', 'mul', C.rushSelfV ?? 1.3, 6), { t: 'self', key: 'stNow', val: -0.15 }] });
    opts.push({ id: 'body', tag: '堅実', sw: 'M', p0: 0.70, stat: 'TEC', ok: [O('bodyMul', 'mul', 3, C.bodyTicks ?? 10), { t: 'opp', key: 'stMax', op: 'mul', val: C.bodyStMax ?? 0.92 }, T('dmg', 'mul', C.bodyDmg ?? 0.8, C.bodyTicks ?? 10, { cost: true })], ngHalf: true });
    if (self.st.TEC >= 60 || self.style === 'CTR') opts.push({ id: 'bait', tag: '攻め', sw: 'M', p0: 0.50, stat: 'TEC', ok: [T('wCOUNTER', 'mul', 3, 8), T('counterRate', 'add', 0.12, 8), T('counterDmg', 'mul', 1.3, 8), T('wJAB', 'mul', 0.5, 8, { cost: true }), T('wCOMBO', 'mul', 0.5, 8, { cost: true })], ng: [T('eva', 'add', -6, 4)] });
    else opts.push({ id: 'jabpoint', tag: '安全', sw: 'S', p0: 0.80, stat: 'TEC', ok: [T('wJAB', 'mul', 2.5, 10), T('hitAdd', 'add', 0.05, 10), T('eva', 'add', 5, 10), RD('scoreAdj', 'add', C.jabScore ?? 2, rd, rd), T('wPOWER', 'mul', 0.3, 10, { cost: true }), T('wCOMBO', 'mul', 0.5, 10, { cost: true })], ng: [] });
    // P1-A の試し（v11.chanceV2。既定は undefined で上の tick の長さのまま）: チャンスの効果の長さを、ピンチ（D-055）と同じくラウンドで数える。
    //   今のラウンドから chanceRounds ラウンド先の終わりまで（既定 1 ＝次のラウンドの終わりまで。最終Rなら最終Rの終わりまで）。tick の長さの効果だけを置き換える
    if (C.chanceV2) {
      const r2 = Math.min(R, rd + (C.chanceRounds ?? 1));
      const conv = (l) => (l || []).map((e) => (e.left !== undefined ? (({ left, ...x }) => ({ ...x, rFrom: rd, rTo: r2 }))(e) : e));
      // v11.chanceV2OkOnly: 成功の効果（と「効果は半分」）だけをラウンドで数え、失敗の反動（ng の表。ラッシュの被カウンター・自分の v、誘ってカウンターの EVA−6）は tick のまま（ピンチの D-055 と同じ形）
      for (const o of opts) { o.ok = conv(o.ok); if (o.ng && !C.chanceV2OkOnly) o.ng = conv(o.ng); }
    }
  } else {
    opts.push({ id: 'spurt', tag: '攻め', sw: 'M', p0: 0.70, stat: 'STA', ok: [RD('wAtk', 'mul', C.spurtAtk ?? 1.25, rd, R), RD('stCost', 'mul', P.spurtSt ?? 1.15, rd, R, { cost: true }), ...(C.spurtScore ? [RD('scoreAdj', 'add', C.spurtScore, rd, R)] : [])], ngHalf: true });
    opts.push({ id: 'guard', tag: '守り', sw: 'S', p0: 0.75, stat: 'DEF', ok: [RD('hitTaken', 'mul', C.guardHit ?? 0.7, rd, R), RD('wAtk', 'mul', C.guardAtk ?? 0.7, rd, R, { cost: true }), ...(C.guardScore ? [RD('scoreAdj', 'add', C.guardScore, rd, R, { cost: true })] : [])], ngHalf: true });
    if (R - rd + 1 === 2 && !C.clutchV2) opts.push({ id: 'save', tag: '堅実', sw: 'M', p0: 0.70, stat: 'HRT', ok: [RD('wAtk', 'mul', 0.8, rd, rd, { cost: true }), RD('stRegen', 'mul', 1.5, rd, rd), RD('wAtk', 'mul', C.saveFinal ?? 1.4, R, R)], ngHalf: true });
    else opts.push({ id: 'allin', tag: '攻め', sw: 'L', p0: null, stat: null, ok: [RD('wPOWER', 'mul', C.allinPow ?? 2, rd, R), RD('clean', 'mul', 1.5, rd, R), RD('eva', 'add', -10, rd, R, { cost: true })] });
  }
  return opts;
}
// GDD v1.1 §4.5 の自動選択（おまかせ方針、作戦に沿う）。見えている量だけを使う
function cardState(cards) { let a = 0, b = 0; for (const c of cards) { if (c.a > c.b) a++; else if (c.b > c.a) b++; } return a >= 2 ? 1 : b >= 2 ? -1 : 0; }
function pickAutoV11(self, opts, ctx) {
  const pick = (...ids) => { for (const id of ids) { const o = opts.find((x) => x.id === id); if (o) return o; } return opts[0]; };
  const s = self.ST / self.STmax, h = self.HP / self.HPmax, oh = ctx.opp.HP / ctx.opp.HPmax;
  const sc = cardState(ctx.cards), finalR = ctx.rd === ctx.R, tac = self.tactic;
  if (ctx.kind === 'pinch' && ctx.autoV2) {
    // v1.2（G0 後）: 採点で勝っていればクリンチで逃げ切り、互角か負けていれば打ち返す
    if (s < 0.3) return pick('breathe');
    // P1-A の試し（v11.autoPinch。既定は undefined で上の v1.2 の規則のまま）:
    //  'loseOnly' … 採点で負けているときだけ打ち返す（勝ち・互角はクリンチ）
    //  'loseOrLate' … 負けているか、互角で残り 2R 以内なら打ち返す（ほかはクリンチ）
    if (ctx.autoPinch === 'loseOnly') return sc < 0 ? pick('hitback') : pick('clinch');
    if (ctx.autoPinch === 'loseOrLate') return (sc < 0 || (sc === 0 && ctx.R - ctx.rd + 1 <= 2)) ? pick('hitback') : pick('clinch');
    //  'loseLate' … 負けていて残り 2R 以内のときだけ打ち返す（ほかはクリンチ）
    if (ctx.autoPinch === 'loseLate') return (sc < 0 && ctx.R - ctx.rd + 1 <= 2) ? pick('hitback') : pick('clinch');
    //  'loseHalf' … 負けていて残りが半分以下（残りR ≤ R/2）のときだけ打ち返す（ほかはクリンチ。前半は凌ぐ）
    if (ctx.autoPinch === 'loseHalf') return (sc < 0 && ctx.R - ctx.rd + 1 <= ctx.R / 2) ? pick('hitback') : pick('clinch');
    if (sc > 0) return pick('clinch');
    return pick('hitback');
  }
  if (ctx.kind === 'pinch') {
    if (s < 0.3) return pick('breathe');
    if (h < 0.35) return pick('clinch');
    if (finalR && sc < 0) return pick('hitback');
    if (tac === 'P' || tac === 'K') return pick('hitback');
    if (tac === 'O' || tac === 'C') return pick('footwork', 'clinch');
    return pick('clinch');
  }
  if (ctx.kind === 'chance') {
    // P1-A の試し（v11.autoChance。既定は undefined で v1.2 の規則のまま）: 'jabN' … 作戦おまかせ（N）のときの③を「ボディ」から「ジャブでポイント（無ければ誘ってカウンター）」に（リードを守る）
    if (ctx.autoChance === 'jabN' && tac === 'N' && oh >= 0.35 && s >= 0.4) return pick('jabpoint', 'bait', 'body'); // 無ければ誘ってカウンター
    //   'jabNB' … 'jabN' に加えて、作戦 B（ボディ攻め）のときも 3 つ目の枠に（ラウンドで数える長い効果では、ボディは平均で最悪の選択肢になるため。2026-12-05）
    if (ctx.autoChance === 'jabNB' && (tac === 'N' || tac === 'B') && oh >= 0.35 && s >= 0.4) return pick('jabpoint', 'bait', 'body');
    if (oh < 0.35) return pick('rush');
    if (s < 0.4) return pick('jabpoint', 'body');
    if (tac === 'P' || tac === 'K') return pick('rush');
    if (tac === 'O') return pick('jabpoint', 'body');
    if (tac === 'C') return pick('bait', 'jabpoint');
    return pick('body');
  }
  const left = ctx.R - ctx.rd + 1;
  if (ctx.clutchV2) {
    // v1.2（G0 後の勝負どころの組）: 採点で勝っていればガードで逃げ切り、負けていれば一発に懸け、互角ならスパート
    if (sc > 0) return pick('guard');
    if (sc < 0) return pick('allin');
    return pick('spurt');
  }
  if (left === 2 && s < 0.6) return pick('save', 'spurt');
  if (sc > 0) return pick('guard');
  if (sc < 0) return finalR ? pick('allin', 'spurt') : pick('spurt');
  return pick('spurt');
}

function optP(self, o, P) {
  if (o.pFixed !== undefined) return o.pFixed;
  if (o.p0 === null) return 1.0;
  return choiceP(self, o.p0, o.stat);
}
function pickOmakase(self, opts, P) {
  let best = null, bv = -1;
  for (const o of opts) {
    let p = optP(self, o, P);
    if (o.p0 === null && o.pFixed === undefined) p = P.FIX_omakaseNoRollP ?? P.GAP_noRollP;
    const v = p * SWING[o.sw];
    if (v > bv) { bv = v; best = o; }
  }
  return best;
}

function applyEffects(list, self, opp, P) {
  const dm = (P && P.choiceDurMul) || 1;
  for (const e of list) {
    const tgt = e.t === 'self' ? self : opp;
    if (e.key === 'stNow') { tgt.ST = Math.max(0, Math.min(tgt.STmax, tgt.ST + e.val * tgt.STmax)); continue; }
    const c = { key: e.key, op: e.op, val: e.val };
    if (e.left !== undefined) c.left = Math.round(e.left * dm);
    if (e.rFrom !== undefined) { c.rFrom = e.rFrom; c.rTo = e.rTo; }
    if (e.rushFail) c.rushFailOwner = self;
    tgt.effs.push(c);
  }
}

function executeChoice(o, self, opp, rng, P) {
  let def = o, p;
  if (o.delegate) { def = o.delegate; p = o.pFixed; } else p = optP(self, o, P);
  let ok = true;
  if (def.p0 !== null || o.delegate) ok = rng() < p;
  if (ok) applyEffects(def.ok, self, opp, P);
  else {
    if (def.ngHalf) applyEffects(def.ok.map((e) => (e.cost ? e : halfEff(e))), self, opp, P);
    else applyEffects(def.ng || [], self, opp, P);
    if (def.ngWarn) self.warn += def.ngWarn;
  }
  return { id: o.id, exec: def.id, ok, p };
}

// ---------------- 試合本体 ----------------
/**
 * cfg: {R, seed, A:{stats,style,tactic,pace,cd,F,traits}, B:{...}, choiceA:boolean, record:boolean}
 */
export function simulateFight(cfg, P = SPEC_PARAMS) {
  const R = cfg.R;
  let rng = mulberry32(cfg.seed);
  const kappa = Math.sqrt(P.kappaNum / R);
  const A = mkFighter(cfg.A, P), B = mkFighter(cfg.B, P);
  const Fs = [A, B];
  const sA = styleS(A.style, B.style), rA = tacticR(A.tactic, B.tactic);
  const mA = (P.mS ?? 0.5) * sA + (P.mR ?? 1) * rA;
  A.m = mA; B.m = -mA;
  const total = R * 30;
  const Gs = cfg.record ? new Float32Array(total) : null;
  let M = 0, G = 0;
  let done = false, winner = null, method = null, endTick = total;
  const cap = Math.min(3, 1 + Math.floor(R / 4));
  let nChoices = 0, lastChoiceTick = -999, armedP = true, armedC = true, pending = null, nextChoice = null;
  const choices = [];
  const cards = [{ a: 0, b: 0, sx: 0 }, { a: 0, b: 0, sx: 0 }, { a: 0, b: 0, sx: 0 }];
  const roundLog = [];
  const clutchRound = R >= 6 ? R - 1 : R;
  const thirdEarly = Math.ceil(R / 3), lateN = Math.floor(R / 3);
  let tick = 0;
  let spiritFired = [false, false];
  let roundStartG = 0;
  let tickDownTotal = 0;

  const gView = (f) => (f === A ? G : -G);
  const mView = (f) => (f === A ? M : -M);

  let route = null, loserH0 = null, winnerH0 = null;
  function finish(loser, how, rt) {
    done = true; route = rt || how; loserH0 = loser.h0; winnerH0 = (loser === A ? B : A).h0;
    loser.HP = 0;
    winner = loser === A ? 'B' : 'A';
    method = how;
    G = loser === A ? -100 : 100;
  }

  function present(kind, rd) {
    const opts = buildOptions(kind, A, { rd, R }, P);
    // B-27b（罠の不在）の基準「その場面で選択なし」（cfg.noneFirst。既定では通らない。D-070、2026-12-05。リードQA の案）:
    // 場面は出て数に入る（nChoices・lastChoiceTick を進める）が、効果は何も掛けない（executeChoice を飛ばす）。
    // h・s はその場面の自分の体力・スタミナの割合（B-27b ① の文脈の区分に使う。報告用）
    if (cfg.noneFirst && nChoices === 0) {
      nChoices++; lastChoiceTick = tick;
      choices.push({ tick, kind, id: 'none', exec: 'none', ok: null, G, presented: opts.map((x) => x.id), h: A.HP / A.HPmax, s: A.ST / A.STmax });
      if (cfg.reseedAfterFirst !== undefined) rng = mulberry32(cfg.reseedAfterFirst);
      return;
    }
    const fid = (cfg.forceFirst && nChoices === 0) ? cfg.forceFirst : (cfg.force && cfg.force[kind]);
    const o = (fid && opts.find((x) => x.id === fid)) || (cfg.policyRandom ? opts[Math.floor(cfg.policyRandom() * opts.length)] : (P.choiceSet === 'v11' ? pickAutoV11(A, opts, { rd, R, cards, opp: B, kind, autoV2: !!(P.v11 && P.v11.autoV2), clutchV2: !!(P.v11 && P.v11.clutchV2), autoPinch: P.v11 && P.v11.autoPinch, autoChance: P.v11 && P.v11.autoChance }) : pickOmakase(A, opts, P)));
    const res = executeChoice(o, A, B, rng, P);
    nChoices++; lastChoiceTick = tick;
    if (P.choiceSet === 'v11') choices.push({ tick, kind, ...res, G, presented: opts.map((x) => x.id) });
    else choices.push({ tick, kind, ...res, G });
    if (cfg.reseedAfterFirst !== undefined && nChoices === 1) rng = mulberry32(cfg.reseedAfterFirst);
  }

  for (let rd = 1; rd <= R && !done; rd++) {
    roundStartG = G;
    A.downsR = 0; B.downsR = 0;
    let roundPunches = [0, 0], roundClean = [0, 0];
    for (let t = 0; t < 30 && !done; t++, tick++) {
      // 1. ラウンド開始
      if (t === 0) {
        if (rd >= 2) {
          for (const f of Fs) {
            if (f.spiritUsed) continue;
            const h = f.HP / f.HPmax;
            if (h < 0.45 && gView(f) <= -30) {
              const pr = 0.004 * f.st.HRT * (f.traits.has('adversity') ? 2 : 1);
              if (rng() < pr) { f.spiritUsed = true; f.spiritT = 60; f.ST = Math.min(f.STmax, f.ST + 30); spiritFired[f === A ? 0 : 1] = true; }
            }
          }
        }
        if (lateN > 0 && rd === R - lateN + 1) for (const f of Fs) if (f.pace === 'late') f.ST = Math.min(f.STmax, f.ST + 0.1 * f.STmax);
        if (pending && cfg.choiceA) { const k = pending; pending = null; if (nChoices < cap) present(k, rd); }
        if (cfg.choiceA && rd === clutchRound && nChoices === 0 && Math.abs(G) < P.clutchBand) present('clutch', rd);
      }
      // 2. 選択肢（前tickの終わりで発火が決まったもの）
      if (nextChoice && cfg.choiceA) { const k = nextChoice; nextChoice = null; if (nChoices < cap) present(k, rd); }
      nextChoice = null;

      // 修正量
      for (const f of Fs) { f.h0 = f.HP / f.HPmax; f.md = calcMods(f, rd); f.STmax = f.STmax0 * f.md.stMax; if (f.ST > f.STmax) f.ST = f.STmax; }

      // 3. 行動の決定（A→B）
      const acts = [];
      for (const f of Fs) {
        const md = f.md;
        const w = ((P.styleW && P.styleW[f.style]) || STYLE_W[f.style]).slice();
        const s = f.ST / f.STmax, h = f.HP / f.HPmax, g = gView(f), m = mView(f);
        if (s < 0.3) { w[4] *= 2; w[2] *= 0.5; w[1] *= 0.6; }
        if (g >= 50) { w[1] *= 1.4; w[2] *= 1.4; }
        if (h < 0.35) { if (f.st.HRT >= 60) w[2] *= 1.5; else w[4] *= 1.6; }
        if (m >= 20) w[1] *= 1.3;
        switch (f.tactic) {
          case 'P': w[1] *= 1.3; w[4] *= 0.7; break;
          case 'O': w[0] *= 1.4; w[2] *= 0.6; break;
          case 'C': w[3] *= 1.8; break;
          case 'K': w[2] *= (P.kPow ?? 1.7); break;
        }
        let atkMul = 1;
        if (f.pace === 'early') { if (rd <= thirdEarly) atkMul *= 1.25; }
        else if (f.pace === 'late') { if (rd <= thirdEarly) { atkMul *= 0.85; w[4] *= 1.4; } else if (lateN > 0 && rd > R - lateN) atkMul *= 1.2; }
        if (f.traits.has('slow')) atkMul *= rd <= R / 2 ? 0.85 : 1.15;
        atkMul *= md.wAtk;
        w[0] *= atkMul * md.wJAB; w[1] *= atkMul * md.wCOMBO; w[2] *= atkMul * md.wPOWER; w[3] *= md.wCOUNTER; w[4] *= md.wGUARD;
        const sum = w[0] + w[1] + w[2] + w[3] + w[4];
        let u = rng() * sum, k = 0;
        while (k < 4 && u >= w[k]) { u -= w[k]; k++; }
        acts.push(md.lockGuard > 0 ? 'GUARD' : ACT[k]);
      }
      // 4. 先手
      const uA = rng(), uB = rng();
      const first = (A.st.SPD + 20 * uA) >= (B.st.SPD + 20 * uB) ? 0 : 1;
      const order = first === 0 ? [[A, B, acts[0], acts[1]], [B, A, acts[1], acts[0]]] : [[B, A, acts[1], acts[0]], [A, B, acts[0], acts[1]]];
      const tk = new Map([[A, { dmg: 0, max: 0, body: 0 }], [B, { dmg: 0, max: 0, body: 0 }]]);
      const qOf = (f) => Math.max(0.1, 0.6 + 0.4 * Math.min(1, (f.ST / f.STmax) / 0.5) + f.md.q);
      const D = (X, Y) => kappa * P.dmgScale * (0.75 + 0.4 * X.st.POW * (X.spiritT > 0 ? 1.15 : 1) / 100) * (1.125 - 0.2 * Y.tghEff / 100) * qOf(X);
      const tClean = (f) => (f.tactic === 'K' ? (P.kClean ?? 1.4) : 1);
      const hurt = (X, Y, dmg) => {
        Y.HP -= dmg; Y.dmgTaken += dmg; X.dmgDealt += dmg;
        const r = tk.get(Y); r.dmg += dmg; if (dmg > r.max) r.max = dmg;
        r.body += dmg * (X.tactic === 'B' ? (P.bBody ?? 2) : 1) * Y.md.bodyMul;
      };
      // 5-6. 攻撃の解決
      for (const [X, Y, aX, aY] of order) {
        if (done) break;
        if (!isAtk(aX)) continue;
        const xi = X === A ? 0 : 1;
        let cs = false;
        if (aY === 'COUNTER') {
          let pc = P.pc[0] + P.pc[1] * (Y.st.TEC - 50) - (P.pcTecX ?? (P.pcTecRel ? P.pc[1] : 0)) * (X.st.TEC - 50) + P.pc[2] * (Y.st.SPD - X.st.SPD) + (P.mKc ?? 0.015) * Y.m + Y.md.counterRate;
          if (aX === 'JAB') pc *= 0.5;
          else if (aX === 'POWER') pc *= (P.pcPow ?? 1);
          pc = clamp(pc, 0.02, 0.70);
          if (rng() < pc) {
            cs = true;
            let dmg = P.db.COUNTER * D(Y, X) * Y.md.counterDmg;
            const pcl = 2 * (P.cleanBase[0] + P.cleanBase[1] * Y.st.POW) * tClean(Y) * Y.md.clean;
            if (rng() < pcl) { dmg *= P.cleanMul.COUNTER; Y.cleanTotal++; roundClean[xi ^ 1]++; }
            Y.landed++;
            hurt(Y, X, dmg);
            if (X.HP <= 0) { finish(X, 'KO', 'hp0'); break; }
          }
        }
        const qX = qOf(X), qY = qOf(Y);
        const accX = (0.6 * X.st.TEC + 0.4 * X.st.SPD) * qX + (X.style === 'SLG' ? (P.slgAcc ?? -4) : 0) - (X.afterDown > 0 ? 10 : 0) + (X.spiritT > 0 ? 8 : 0) + X.md.acc;
        const evaY = (0.6 * Y.st.DEF + 0.4 * Y.st.SPD) * qY + (Y.style === 'OUT' ? (P.outEva ?? 6) : 0) + (Y.tactic === 'O' ? 4 : 0) - (Y.afterDown > 0 ? 15 : 0) + Y.md.eva;
        const n = P.nPunch[aX] + X.md.extraPunch;
        roundPunches[xi] += n;
        const hX = X.HP / X.HPmax;
        let pcl = (P.cleanBase[0] + P.cleanBase[1] * X.st.POW) * (aX === 'POWER' ? 2 : 1) * tClean(X) * (hX < 0.4 ? 1 + X.st.HRT / 100 : 1) * X.md.clean;
        const dX = D(X, Y);
        for (let i = 0; i < n; i++) {
          let p = P.hitB[aX] + 0.002 * (accX - evaY) + (P.mK ?? 0.015) * X.m + 0.002 * mView(X) + (X.tactic === 'K' ? -0.02 : 0) + X.md.hitAdd;
          if (aY === 'GUARD') p *= 0.6; else if (isAtk(aY)) p *= 1.1;
          if (cs) p *= 0.5;
          p *= Y.md.hitTaken;
          p = clamp(p, 0.05, 0.85);
          if (rng() < p) {
            let dmg = P.db[aX] * dX * X.md.dmg;
            if (rng() < pcl) { dmg *= P.cleanMul[aX]; X.cleanTotal++; roundClean[xi]++; }
            if (aY === 'GUARD') dmg *= 0.7;
            X.landed++;
            hurt(X, Y, dmg);
            if (Y.HP <= 0) { finish(Y, 'KO', 'hp0'); break; }
          }
        }
      }
      if (!done) {
        // 7. ST
        for (let i = 0; i < 2; i++) {
          const f = Fs[i];
          const g = gView(f);
          let cost = P.stCost[acts[i]] * (P.stCostRel ? (A.STmax0 + B.STmax0) / (P.stCostRef ?? 200) : 1) * (g >= 50 ? 1.25 : 1) * (f.style === 'IN' ? (P.inSt ?? 1.05) : 1) * (f.tactic === 'P' ? (P.pSt ?? 1) : 1) * f.md.stCost;
          let regen = (P.stRegen[0] + P.stRegen[1] * f.st.STA) * (f.pace === 'early' && rd > thirdEarly ? 0.9 : 1) * f.md.stRegen;
          f.ST = clamp(f.ST - cost + regen - P.stHitK * tk.get(f).body, 0, f.STmax);
        }
        // 8. 流れ M（A視点）
        const dealt = tk.get(B).dmg, taken = tk.get(A).dmg;
        const at = (dealt - taken) / (dealt + taken + 1.5);
        M = clamp(P.mDecay * M + P.mGain * at, -P.mCap, P.mCap);
        // 9. ダウン（先手の攻撃を受けた側 → 後手の攻撃を受けた側。1tick最大1回）
        A.rose = false; B.rose = false;
        const downOrder = first === 0 ? [B, A] : [A, B];
        for (const f of downOrder) {
          const r = tk.get(f);
          if (r.dmg <= 0) continue;
          const h = Math.max(0, f.HP / f.HPmax);
          const b = 100 * r.max / f.HPmax, x = 100 * r.dmg / f.HPmax;
          const v = Math.max(0, P.vBase - h) ** (P.vExp ?? 2) * f.md.v;
          const pd = clamp(P.downB * Math.max(0, b - (P.downBthr[0] + P.downBthr[1] * f.tghEff)) * v + P.downX * Math.max(0, x - (P.downXthr[0] + P.downXthr[1] * f.tghEff)) * v, 0, P.downCap);
          if (rng() < pd) {
            f.downs++; f.downsR++; tickDownTotal++;
            f.HP -= 0.03 * f.HPmax;
            M = clamp(M + (f === A ? -P.mDown : P.mDown), -P.mCap, P.mCap);
            if (f.HP <= 0) { finish(f, 'KO', 'downHp0'); break; }
            if (f.downsR >= 3) { finish(f, 'TKO', '3down'); break; }
            const hh = f.HP / f.HPmax;
            const pu = clamp(P.up[0] + P.up[1] * hh + P.up[2] * (f.st.HRT - 50) - P.up[3] * (f.downs - 1) + f.md.pUp + (f.traits.has('sturdy') ? 0.05 : 0), 0.03, 0.97);
            if (rng() < pu) {
              f.HP = Math.min(f.HPmax, f.HP + 0.04 * f.HPmax);
              f.ST = Math.min(f.STmax, f.ST + 0.1 * f.STmax);
              f.afterDown = 4; // 次の3tick有効（このtick末に1減る）
              f.rose = true;
            } else { finish(f, 'KO', 'count'); }
            break;
          }
        }
      }
      // 10. レフェリーストップ
      if (!done) {
        const ord = first === 0 ? [B, A] : [A, B];
        for (const f of ord) {
          const h = f.HP / f.HPmax;
          if (h < P.refH && tk.get(f).dmg > P.refDmg * f.HPmax) {
            if (rng() < P.refP) { finish(f, 'TKO', 'ref'); break; }
          }
        }
      }
      // 11. G
      if (!done) {
        const hA = A.HP / A.HPmax, hB = B.HP / B.HPmax;
        const ghp = 100 * (hA - hB) / Math.max(hA, hB);
        G = clamp(ghp + P.flowK * M * (1 - Math.abs(ghp) / 100), -100, 100);
      }
      if (Gs) Gs[tick] = G;
      for (const f of Fs) { const s = f.ST / f.STmax; if (s < f.minS) f.minS = s; }
      if (done) { endTick = tick + 1; break; }
      // tick 末: 効果の残りを減らす
      for (const f of Fs) {
        if (f.afterDown > 0) f.afterDown--;
        if (f.spiritT > 0) f.spiritT--;
        if (f.effs.length) {
          const keep = [];
          for (const e of f.effs) {
            if (e.left !== undefined) {
              e.left--;
              if (e.left <= 0) {
                if (e.rushFailOwner) { const o = e.rushFailOwner; if (o.ST / o.STmax < 0.2) o.effs.push({ key: 'q', op: 'add', val: -0.1, left: 6 }); }
                continue;
              }
            }
            keep.push(e);
          }
          f.effs = keep;
        }
      }
      // 選択肢の発火判定（tick の終わりの G）
      if (cfg.choiceA) {
        let kind = null;
        if ((armedP && G <= -(P.pinchThr ?? P.choiceThr)) || A.rose) kind = 'pinch';
        else if ((armedC && G >= P.choiceThr) || B.rose) kind = 'chance';
        if (kind && nChoices < cap && !pending && (tick + 1) - lastChoiceTick >= P.choiceGap) {
          if (29 - t <= 3) { if (rd < R) pending = kind; }
          else nextChoice = kind;
          if (kind === 'pinch') armedP = false; else armedC = false;
        }
        if (G > -(P.pinchRearm ?? P.rearm)) armedP = true;
        if (G < P.rearm) armedC = true;
      }
    }
    if (done) break;
    // ラウンド終了: 採点 → 回復 → M 半減
    const dG = G - roundStartG;
    const rlog = { dG, x: [], downs: [A.downsR, B.downsR], punches: roundPunches, clean: roundClean, endG: G };
    for (let j = 0; j < 3; j++) {
      const eps = (rng() + rng() + rng() + rng() - 2) * Math.sqrt(3) * P.judgeSd;
      const x = dG + eps + (P.choiceSet === 'v11' ? A.md.scoreAdj : 0);
      let a = 10, b = 10;
      if (x >= P.judge108) b = 8; else if (x >= P.judge109) b = 9; else if (x <= -P.judge108) a = 8; else if (x <= -P.judge109) a = 9;
      a = Math.max(7, a - A.downsR); b = Math.max(7, b - B.downsR);
      cards[j].a += a; cards[j].b += b; cards[j].sx += x; rlog.x.push(x);
    }
    roundLog.push(rlog);
    if (rd === R) break; // 最終Rの後は回復しない（最終G＝最終tickのG）
    for (const f of Fs) {
      f.HP = Math.min(f.HPmax, f.HP + f.HPmax * (P.GAP_hpRec[0] + P.GAP_hpRec[1] * f.st.HRT));
      f.ST = Math.min(f.STmax, f.ST + f.STmax * (P.GAP_stRec[0] + P.GAP_stRec[1] * f.st.STA));
      f.effs = f.effs.filter((e) => !(e.rTo !== undefined && e.rTo <= rd));
    }
    M *= 0.5;
    const hA = A.HP / A.HPmax, hB = B.HP / B.HPmax;
    const ghp = 100 * (hA - hB) / Math.max(hA, hB);
    G = clamp(ghp + P.flowK * M * (1 - Math.abs(ghp) / 100), -100, 100);
  }
  let finalG = G;
  if (!done) {
    // 判定
    let votesA = 0, votesB = 0;
    const warnPen = Math.floor(A.warn / 3);
    for (const c of cards) {
      const a = c.a - warnPen, b = c.b;
      if (a > b) votesA++; else if (b > a) votesB++;
      else if (c.sx >= 1.5) votesA++; else if (c.sx <= -1.5) votesB++;
    }
    if (votesA >= 2) { winner = 'A'; method = 'DEC'; }
    else if (votesB >= 2) { winner = 'B'; method = 'DEC'; }
    else { winner = 'D'; method = 'DRAW'; }
    endTick = total;
  }
  const roundsReached = Math.ceil(endTick / 30);
  return {
    R, winner, method, endTick, roundsReached, finalG,
    downs: [A.downs, B.downs], choices, nChoices,
    minS: [A.minS, B.minS], dmgTaken: [A.dmgTaken, B.dmgTaken], HPmax: [A.HPmax, B.HPmax],
    spiritFired, cards, roundLog, G: Gs, sA, rA, warnA: A.warn, route, loserH0, winnerH0,
  };
}

// §1.2 / §12.1 時間モデル
export function tau(R) { const T = 45 + 3.75 * R; return (T - (R - 1)) / (30 * R); }
export function fightSeconds(res) {
  const totalDowns = res.downs[0] + res.downs[1];
  return res.endTick * tau(res.R) + (res.roundsReached - 1) * 1.0 + 5.3 * res.nChoices + 2.5 * totalDowns;
}

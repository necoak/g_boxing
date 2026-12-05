// 修正案のパラメータセット
'use strict';
import { defineParams } from './params.js';
// fix1: 試合エンジンの推奨修正（B-06, B-07, B-09, B-10c/B-11、ラストスパートの罠）
export const FIX1 = {
  slgAcc: 0,          // SLG の固有補正 ACC−4 → 0
  outEva: 8,          // OUT の固有補正 EVA+6 → +8
  pcPow: 0.7,         // POWER に対するカウンター成功率 ×0.7（「ガードごと崩す」= SLG>CTR を成立させる）
  mS: 0.7, mR: 1.4,   // 相性指数 m = 0.7·s + 1.4·r（旧 0.5·s + r）
  choiceThr: 40, clutchBand: 25,         // ピンチ/チャンス ±45→±40、勝負どころ |G|<20→<25
  judge109: 4, judge108: 18, judgeSd: 4, // 10-10 帯 |x|<1.5→<4、10-8 は x≥25→≥18、ジャッジの揺らぎ σ5→4
  spurtSt: 1.15,      // ラストスパートの ST 消費 ×1.5→×1.15
};
defineParams('fix1', FIX1);
// fix2: fix1 ＋ キャリア側（CD 基礎消耗 3.5→2.5、Phase2 の相手OVRを 日輪−4/蒼海−5/世界−6）
export const FIX2 = { ...FIX1, cdBase: 2.5, p2shift: [4, 5, 6] };
defineParams('fix2', FIX2);
defineParams('fix2_p2a', { ...FIX1, cdBase: 2.5, p2shift: [3, 5, 6] });
defineParams('fix2_p2c', { ...FIX1, cdBase: 2.5, p2shift: [5, 5, 6] });
defineParams('fix1_cd20', { ...FIX1, cdBase: 2.0 });
defineParams('fix1_cd30', { ...FIX1, cdBase: 3.0 });
defineParams('fix2_p2d', { ...FIX1, cdBase: 2.5, p2shift: [7, 5, 6] });

// ---- 以下、企画オーナー（lead-designer）の試作 ld_tune から追加（2026-11-08。README の「ld_tune」）----
// ld1: 企画オーナーの I-031 候補（fix1 ＋ ST 消費の正規化〔v=55 で中立〕＋カウンターの TEC を一部相対化。stCostRef 208 は v=55 で中立）
export const LD1 = { ...FIX1, stCostRel: true, stCostRef: 208, pcTecX: 0.002 };
defineParams('ld1', LD1);
defineParams('ld2', { ...LD1, cdBase: 2.5, p2shift: [4, 5, 6] });
defineParams('ld1v1', { ...LD1, kPow: 1.5, kClean: 1.25 });
defineParams('ld1v2', { ...LD1, kPow: 1.5, kClean: 1.25, pSt: 0.85 });
defineParams('ld1v3', { ...LD1, kPow: 1.5, kClean: 1.25, pSt: 0.85, inSt: 1.0 });
defineParams('ld1v4', { ...LD1, kPow: 1.5, kClean: 1.25, pSt: 0.93 });
// ld3: 企画オーナーの最終候補（試合）= ld1 ＋ 一発狙い POWER×1.5・クリーン×1.25 ＋ プレッシャーの ST 消費×0.93
export const LD3 = { ...LD1, kPow: 1.5, kClean: 1.25, pSt: 0.93 };
defineParams('ld3', LD3);
// ld4: ld3 ＋ キャリア（fix2 と同じ: CD 基礎 2.5、Phase2 の相手 OVR −4/−5/−6）
defineParams('ld4', { ...LD3, cdBase: 2.5, p2shift: [4, 5, 6] });
// ld5: ld3 の ST 消費の基準を v=50（STmax 100＋100＝200）に合わせたもの（標準対戦セットで中立にする）
export const LD5 = { ...LD3, stCostRef: 200 };
defineParams('ld5', LD5);
defineParams('ld6', { ...LD5, cdBase: 2.5, p2shift: [4, 5, 6] });
// ld7: ld3 ＋ ダメージ係数 0.55→0.535（v=50 の KO 率と最低 ST 比を戻す）＋ プレッシャーの ST 消費 0.93→0.95 ＋ ボディ攻めの相手のボディ係数 2→1.85（B-10a）
export const LD7 = { ...LD3, dmgScale: 0.535, pSt: 0.95, bBody: 1.85 };
defineParams('ld7', LD7);
defineParams('ld8', { ...LD7, cdBase: 2.5, p2shift: [4, 5, 6] });
// ld9: ld7 ＋ 毎 tick の ST 回復 0.35→0.33（B-13 の最低 ST 比）＋ 読み合いの係数 mR 1.4→1.35（B-10c）
export const LD9 = { ...LD7, stRegen: [0.33, 0.008], mR: 1.35 };
defineParams('ld9', LD9);
defineParams('ld10', { ...LD9, cdBase: 2.5, p2shift: [4, 5, 6] });
// ld11: ld9 ＋ GDD v1.1 の選択肢（得と代償）と §4.5 の自動選択（choiceSet:'v11'）
export const LD11 = { ...LD9, choiceSet: 'v11' };
defineParams('ld11', LD11);
// ld12: ld11 ＋ D-055（ピンチの発火を G≤−30・再武装 −15 に早め、効果を次のRの終わりまで。採点と KO の起こりやすさに効かせる）
//       ＋ 勝負どころのガードの支配を崩す（ガードは採点 −0.5、スパートは採点 +1）＋ チャンスの効果を2倍の長さに（GDD v1.2 §4.3）
export const LD12 = { ...LD11, pinchThr: 30, pinchRearm: 15, choiceDurMul: 2, v11: { pinchV2: true, p2ClinchScore: -3, guardScore: -0.5, spurtScore: 1, guardHit: 0.8, guardAtk: 0.6, saveFinal: 1.6 } };
defineParams('ld12', LD12);
// ld13: ld12 の採点への直接の効果を小さくしたもの（B-07 の線と判定のずれを抑える）
export const LD13 = { ...LD12, v11: { ...LD12.v11, p2ClinchScore: -1.5, jabScore: 1, spurtScore: 0.5, guardScore: -0.5 } };
defineParams('ld13', LD13);
// ld14: 採点への直接の効果（scoreAdj）を使わず、代償を「自分の手数が減る」で表す（線と判定がずれない。B-07）
export const LD14 = { ...LD12, v11: { ...LD12.v11, p2ClinchScore: 0, p2HbScore: 0, jabScore: 0, spurtScore: 0, guardScore: 0, p2ClinchAtk: 0.45, guardAtk: 0.5, spurtAtk: 1.35 } };
defineParams('ld14', LD14);
// ld15: ld14 ＋ 勝負どころの支配を解消（ガード 被命中×0.8・攻撃×0.4、スパート攻撃×1.5、温存の最終R×1.7）＋ クリンチの v×0.8（GDD v1.2 の最終の初期値）
export const LD15 = { ...LD14, v11: { ...LD14.v11, p2ClinchV: 0.8, guardHit: 0.8, guardAtk: 0.4, spurtAtk: 1.5, saveFinal: 1.7 } };
defineParams('ld15', LD15);
// ld16: ld15 ＋ キャリア側（CD 基礎 2.5、Phase2 の相手 OVR −4/−5/−6）＋ v1.2 の時間モデル（BAL-09）
export const LD16 = { ...LD15, cdBase: 2.5, p2shift: [4, 5, 6], timeV12: true };
defineParams('ld16', LD16);
// ld17: G0 後のピンチの見直し（D-058）。ld15 ＋ クリンチはそのRだけ（被命中×0.5・v×0.7）、打ち返せは次のRの終わりまで（POWER×2.8・相手の v×2.1・自分の v×1.3）、
//       足を使えの代償（ST消費×1.8、EVA+8）、採点の 10-10 の幅 ±6・ジャッジのぶれ σ3（B-07）、ピンチの自動選択は採点で勝っていればクリンチ・それ以外は打ち返せ
export const LD17 = { ...LD15, judge109: 6, judgeSd: 3, v11: { ...LD15.v11, p2ClinchThisRound: true, p2ClinchHit: 0.5, p2ClinchV: 0.7, p2HbOppV: 2.1, p2HbPow: 2.8, p2HbSelfV: 1.3, p2FootSt: 1.8, p2FootEva: 8, autoV2: true } };
defineParams('ld17', LD17);
// ld18: ld17 ＋ 勝負どころのガードの被命中 ×0.8→×0.85（採点の係数を変えた後の B-27 を 60% 以下に）
export const LD18 = { ...LD17, v11: { ...LD17.v11, guardHit: 0.85 } };
defineParams('ld18', LD18);
// ld18n: B-10a〜c・B-11 を選択なしで測るための組（D-058 の 4、測り方の定義）
defineParams('ld18n', { ...LD18, noChoiceTactic: true });
// ld19: ld18 ＋ 勝負どころの組を「ガード・スパート・一発に懸けろ」に（温存を外す。採点の状況で正解が入れ替わる組。自動選択も採点の状態で）
export const LD19 = { ...LD18, v11: { ...LD18.v11, clutchV2: true } };
defineParams('ld19', LD19);
// ld20a（P1-A の「達成が危ない目標」の探索。企画オーナー、2026-12-04。採らない）。段階 1: B-01 と 6R のピンチの B-27
//   全体のダウン係数 ×0.85（GDD §3 の p_down の 0.5→0.425、0.2→0.17。B-01 が全 R で上限の際だったため）
//   ＋ 打ち返せの相手の v ×2.1→×1.8（6R のピンチの B-27。打ち返せが 62.5% で支配的だったため）。規則は変えない
//   企画オーナーの試算（07:00〜07:16。目安で、合否の正はリードQA の再現）: B-01（各R 20,000）26.3／35.3／41.6／45.9／49.4% は全 R で目標内、
//   6R のピンチの B-27 は打ち返せ 56.5%（1,000場面×200本）、ピンチの B-25 7.3／10.7pt。ただし選択なし（ld20an）で
//   B-10a の一発狙い 44.0%（下限 45%）・B-10c の r=−1 27.0%（下限 28%）に悪くなった。全体のダウン係数は KO 狙いの作戦・スタイルを弱めるので、この組は採らない
//   （結果のファイルは results/ld20a_std-delta-sta.json・ld20an_tactic-style.json。中の name は改名前の ld20・ld20n のまま）
export const LD20A = { ...LD19, downB: 0.425, downX: 0.17, v11: { ...LD19.v11, p2HbOppV: 1.8 } };
defineParams('ld20a', LD20A);
// ld20an: B-10a〜c・B-11 を選択なしで測るための組（ld18n と同じ測り方）
defineParams('ld20an', { ...LD20A, noChoiceTactic: true });
// ld20（P1-A の「達成が危ない目標」の段階 1 の候補。企画オーナー、2026-12-04。ピンチの組）:
//   ld19 ＋ ピンチのおまかせの規則を「採点で負けていて、残りが半分以下（残りR ≤ R/2）のときだけ打ち返す。ほかはクリンチ」に（v11.autoPinch 'loseHalf'。GDD §4.5 の規則の変更＝P-LD-05）
//   ＋ 打ち返せの相手の v ×2.1→×1.8（6R のピンチの B-27）。全体のダウン係数は変えない（ld20a の教訓: 選択なしの B-10a・B-10c が悪くなる）
export const LD20 = { ...LD19, v11: { ...LD19.v11, autoPinch: 'loseHalf', p2HbOppV: 1.8 } };
defineParams('ld20', LD20);
// ld21（P1-A の「達成が危ない目標」の段階 2 の候補。企画オーナー、2026-12-04。チャンスと勝負どころの B-25）: ld20 ＋
//   チャンス: 効果の長さをラウンドで数え、今のラウンドから 2 ラウンド先の終わりまで（v11.chanceV2・chanceRounds 2。GDD §4.3 の規則の変更）
//             ＋ 作戦おまかせのチャンスの自動選択を「ジャブでポイント（無ければ誘ってカウンター）」に（v11.autoChance 'jabN'。§4.5 の規則の変更）
//   勝負どころ: 一発に懸けろの POWER ×2→×2.6、ラストスパートの攻撃 ×1.5→×1.3（値）
//   企画オーナーの試算（2 本ずつ、--kinds で種類を絞った 5,000 場面）: チャンスの B-25 10R 8.3〔6.9, 9.8〕・6R 11.3（全組の重み付き）、勝負どころ 6.7〔5.2, 8.3〕・6.9〔5.3, 8.6〕、
//   B-01（チャンスの分だけ、各R 20,000）22.4／32.2／40.1／46.5／51.5、B-07 3.9〜4.6%、QS-09 の目安（10R）チャンス 最良−オート 0.4pt・勝負どころ 0.7pt
export const LD21 = { ...LD20, v11: { ...LD20.v11, chanceV2: true, chanceRounds: 2, autoChance: 'jabN', allinPow: 2.6, spurtAtk: 1.3 } };
defineParams('ld21', LD21);
// ld21g（段階 2 の勝負どころの別の候補。企画オーナー、2026-12-05。まだ測っていない。合間に B-25 → B-27 の順で測る）: ld21 の勝負どころを、
//   一発に懸けろの POWER ×2.4・スパートの攻撃 ×1.3・ガードの被弾 ×0.85→×0.9 に（一発に懸けろを強くする代わりに、6R で最悪のガードを弱めて差を作る。6R の一発に懸けろの B-27 の余裕のため）
export const LD21G = { ...LD21, v11: { ...LD21.v11, allinPow: 2.4, guardHit: 0.9 } };
defineParams('ld21g', LD21G);
// ld21s（段階 2 のチャンスの本命。企画オーナー、2026-12-05。まだ測っていない）: ld21 のチャンスの長さを、成功の効果（と「効果は半分」）だけラウンドで数え、
//   失敗の反動は今の tick のまま（v11.chanceV2OkOnly。ピンチの D-055 と同じ形。ld21 は失敗の反動も 2 ラウンド先まで延びていた）
export const LD21S = { ...LD21, v11: { ...LD21.v11, chanceV2OkOnly: true } };
defineParams('ld21s', LD21S);
// ld22（段階 2 の組の本命。企画オーナー、2026-12-05 05 時）: チャンスは ld21s（成功の効果を 2 ラウンド先の終わりまで、失敗の反動は tick のまま）、
//   チャンスのおまかせは作戦 N と B のとき 3 つ目の枠（autoChance 'jabNB'。ld21s の 'jabN' では作戦 B のときボディを選び、QS-09 の目安で最良−オート 5.9pt・無作為−オート +2.8pt だった）、
//   勝負どころは ld21g（一発に懸けろ ×2.4・スパート ×1.3・ガードの被弾 ×0.9）。相性指数の読み合いの係数 mR は 1.35 のまま（B-10c のための 1.20 は段階 3 で別に入れる）
export const LD22 = { ...LD21S, v11: { ...LD21S.v11, autoChance: 'jabNB', allinPow: 2.4, guardHit: 0.9 } };
defineParams('ld22', LD22);
// ld23（P1-A の「達成が危ない目標」の段階 2・3 の組。企画オーナー、2026-12-05 11 時に固めた。S-015 ②。リードQA の確かめの対象）: ld22 ＋
//   勝負どころ CL5: ラストスパートの ST 消費 ×1.15→×1.5（スパートを平均で最悪に）、一発に懸けろの POWER ×2.4→×2.2、ガードの被弾 ×0.9→×0.8（リードを守る場面でガードが一発に懸けろから場面を取る。
//                  採点に直接足す効果〔scoreAdj〕は使わない。GDD §4.3）。スパートの攻撃 ×1.3 は ld21 から
//   ピンチ P3: 打ち返せの相手の v ×1.8→×1.7、クリンチの被弾 ×0.5→×0.45（6R のピンチの B-27 を戻す。D-068 で動かしてよい値）
//   段階 3: 相性指数の読み合いの係数 mR 1.35→1.20（B-10c の r=−1）
//   企画オーナーの試算（12/05 10:43〜10:55、QA の道具、ld22 ＋ 同じ上書き）: B-25 ピンチ 7.2〔6.3, 8.0〕／10.2、チャンス 7.3〔6.4, 8.3〕／11.3、勝負どころ 11.0〔9.4, 12.5〕／11.3（10R／6R）、
//   B-27 ピンチ 6R 打ち返せ 57.0%、勝負どころ 6R 一発に懸けろ 48.1%・10R ガード 55.4%、B-01（N=2,000）21.4／30.3／39.7／46.2／50.2%、B-07（各R 20,000）3.9〜4.4%
export const LD23 = { ...LD22, spurtSt: 1.5, mR: 1.2, v11: { ...LD22.v11, allinPow: 2.2, guardHit: 0.8, p2HbOppV: 1.7, p2ClinchHit: 0.45 } };
defineParams('ld23', LD23);
// ld23n: ld23 の選択なしの組（ld20 にとっての ld18n にあたる。B-08〜B-11 用。選択の外の係数は ld23 と同じ）
defineParams('ld23n', { ...LD23, noChoiceTactic: true });
// ld24（D-070 の確かめの組。企画オーナー、2026-12-05 11:5x。ld23 の B-27b の見積もりでスパートが罠だったので直した）: ld23 ＋ ラストスパートの ST 消費 ×1.5→×1.25
//   理由: ld23 の ×1.5 は GDD §4.3 に「v1.0 の罠」と書いてある値で、D-070 の合否に B-27b（スパートが選択なしより 3pt 以上低くない）が加わった。
//   ld23 の見積もり（リードQA の道具 repro_choice --b27b、勝負どころ 5,000 場面）: 選択なし 59.8／60.4%、スパート −5.5〔−7.0, −4.1〕／−5.9pt（10R／6R）で fail。
//   ST 消費の振り（同じ道具。10R／6R。スパートの平均、B-27b のスパート、勝負どころの B-25）:
//     ×1.15: 58.8／61.2%、−1.0／+0.8pt、6.5〔4.9, 8.0〕／4.6pt（6R の B-25 が fail）
//     ×1.23: 57.9／59.3%、−1.9〔−3.3, −0.4〕／−1.2〔−2.7, 0.4〕pt、7.3〔5.8, 8.9〕／6.5〔4.9, 8.1〕pt
//     ×1.25: 57.9／59.0%、−1.9〔−3.4, −0.5〕／−1.4〔−3.0, 0.1〕pt、7.4〔5.8, 8.9〕／6.8〔5.2, 8.4〕pt ← 採用（線からの最小の余裕が大きい）
//     ×1.3 : 56.3／58.3%、−3.4／−2.1pt、8.9／7.5pt（10R の B-27b が fail）
//   構造の限界: 両立の幅（最良−選択なし−3）は 2.5／2.4pt で区間（±1.5pt）より狭く、ST 消費だけではどの値でも全部 pass にはならない（B-25 は両 R で warn）。
//   ST 消費はスパートを選んだ試合にしか効かないので、ピンチ・チャンスの B-25／B-27、選択なしの組の指標は ld23 と同じ。
export const LD24 = { ...LD23, spurtSt: 1.25 };
defineParams('ld24', LD24);
// ld24n: ld24 の選択なしの組（ld23n と同じ測り方。選択の外の係数は ld24 と同じ＝ld23 と同じ）
defineParams('ld24n', { ...LD24, noChoiceTactic: true });

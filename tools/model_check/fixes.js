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

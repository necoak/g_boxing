// 境界の実例: body ≤ 1,000,000（書く）なのに raw > 1,000,000（読み込みで broken）
const unit = JSON.stringify({ id:'c1_npc1', name:'対戦相手', style:'IN', stats:{POW:50,SPD:51} });
const n = Math.floor(950000 / (unit.length + 1));
const body = '[' + Array(n).fill(unit).join(',') + ']';
const raw = JSON.stringify({ sum:'deadbeef', body });
console.log(`body ${body.length}（≤1,000,000 → 03 §9.2 では書く） raw ${raw.length}（>1,000,000 → 03 §9.3 手順 0 で broken）: ${body.length <= 1e6 && raw.length > 1e6}`);

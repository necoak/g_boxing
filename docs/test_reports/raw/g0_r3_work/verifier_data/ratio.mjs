// DATA-07 の再現: body と raw（JSON.stringify({sum, body})）の長さの比
const portrait = () => ({ v: 1, mode: 'user', parts: {face:1,skin:2,hair:3,hairColor:4,brow:5,eye:6,nose:7,mouth:8,ear:9,beard:0,mark:1,build:2,age:3,acc:4,cloth:5,clothColor:6,bg:7}, imageId: 'img_c123_pc1', ring: { skin: 3, hair: 2, hairShape: 4, trunks: 5 } });
const npcs = {}; for (let i = 1; i <= 60; i++) npcs['c1_npc' + i] = { id: 'c1_npc' + i, name: '対戦相手' + i, nickname: '異名', style: 'IN', stats: { POW: 50.5, SPD: 51.25, TEC: 49.75, DEF: 48, STA: 52, TGH: 53, HRT: 47 }, record: { w: 5, l: 2, d: 0, ko: 3 }, traits: ['t1','t2'], portrait: portrait() };
const fights = []; for (let i=0;i<25;i++) fights.push({ no:i+1, oppId:'c1_npc'+(i+1), result:'W', method:'KO', R:6, endR:4, thumb: Array.from({length:64},(_,k)=>((k*37+i*11)%201)-100), log:[{t:12.5,c:'P'},{t:40.1,c:'B'}] });
const variants = { npcOnly: { format:'ringline-save', schema:1, npcs }, withFights: { format:'ringline-save', schema:1, npcs, career:{ fights } }, fightsOnly: { career:{ fights } } };
for (const [k, o] of Object.entries(variants)) {
  const body = JSON.stringify(o); const raw = JSON.stringify({ sum: 'deadbeef', body });
  const r = raw.length / body.length;
  console.log(`${k}: body ${body.length} raw ${raw.length} ratio ${r.toFixed(3)} -> body が ${Math.floor(1e6 / r)} を超えると書けるのに読めない`);
}
// 境界の実例: 1,000,000 文字ちょうどの body
const big = { format:'ringline-save', schema:1, pad: Array.from({length: 1}, ()=> 'x') };
let body = JSON.stringify({ npcs, filler: '' });
const need = 999000 - body.length;
// 引用符を含む配列で水増し
const arr = []; let s = JSON.stringify({ npcs, a: arr });
while (s.length < 999000) { arr.push('ab'); s = JSON.stringify({ npcs, a: arr }); if (arr.length % 5000 === 0) s = JSON.stringify({ npcs, a: arr }); }
const raw = JSON.stringify({ sum:'deadbeef', body: s });
console.log(`body ${s.length} (<= 1,000,000 なので書く) / raw ${raw.length} (> 1,000,000 なら読み込みで broken): ${raw.length > 1e6}`);

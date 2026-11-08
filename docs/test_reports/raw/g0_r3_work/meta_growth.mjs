// G0 第3回 DATA: meta（BackupMeta）の promptedReasons をセーブ（saveId）ごとにしたときの大きさ
// 03 §2.6 BackupMeta、§7.8、guidelines §1.6（設定・meta 4,000 未満／拒否 16,000 超、書き込みの上限＝読み込みの拒否の上限）
const hex16 = (n) => n.toString(16).padStart(16, '0');
function meta(nSaves, reasonsPerSave) {
  const reasonsAll = ['firstFights', 'careerEnd', 'hallOfFame', 'days', 'neverExported'];
  const promptedReasons = {};
  for (let i = 0; i < nSaves; i++) promptedReasons['s_' + hex16(0x1234abcd5678ef00 + i * 7919)] = reasonsAll.slice(0, reasonsPerSave);
  return { v: 1, exportFor: 's_' + hex16(1), lastExportAt: '2026-11-09T12:34:56.789Z', lastExportFightNo: 25,
    persistAsked: true, persistResult: 'granted', installHintDismissedAt: null,
    dismissedAt: { days: '2026-11-09T12:34:56.789Z', firstFights: '2026-11-09T12:34:56.789Z', neverExported: '2026-11-09T12:34:56.789Z' },
    promptedReasons, transferExportAt: null, standaloneIntroAt: null, bootFail: 0, playFail: 0 };
}
for (const r of [2, 3, 4]) {
  const base = JSON.stringify(meta(0, r)).length;
  const per = (JSON.stringify(meta(100, r)).length - base) / 100;
  const warn = Math.ceil((4000 - base) / per), rej = Math.ceil((16000 - base) / per);
  console.log(`理由 ${r} 個/セーブ: 基本 ${base} 文字、1 セーブ ${per.toFixed(1)} 文字 → 4,000 は ${warn} キャリア目、16,000（書き込み停止）は ${rej} キャリア目（1 キャリア 20〜40 分で ${(rej*20/60).toFixed(0)}〜${(rej*40/60).toFixed(0)} 時間）`);
}

// G0 第2回 DATA の反証役（Verifier）の再現スクリプト。現行版（e546032 後）の 03 の文言どおりにモデル化する。
// 実行: node verify.mjs

// ---------- DATA-06: playFail（03 §5.1 手順 11・条件 2、現行版） ----------
// 手順 11: playFail>=2 ならタイトルで案内。そうでなく phase==='fight' なら +1 して保存してから再開。
// 「つづきから」も前に +1。最初のコマンドが受理されて保存に成功したら 0。
function bootLoop(name, { preCommands, throwsAt, maxBoots = 6, viaContinue = false, closeWithoutCommand = false }) {
  let playFail = 0; const log = [];
  for (let boot = 1; boot <= maxBoots; boot++) {
    if (!viaContinue && playFail >= 2) { log.push(`起動${boot}: playFail=${playFail} → タイトルでセーフモード案内`); return { name, log }; }
    if (viaContinue && playFail >= 2) { log.push(`起動${boot}: playFail=${playFail} → タイトルでセーフモード案内（誤検知かどうかは中身次第）`); return { name, log }; }
    playFail += 1; // 再開・つづきからの前に +1 して保存
    let msg = `起動${boot}: +1 → ${playFail}`;
    if (closeWithoutCommand) { log.push(msg + ' → コマンドなしで閉じる'); continue; }
    for (const c of preCommands) { playFail = 0; msg += ` → ${c} 受理・保存 → 0`; }
    if (throwsAt) msg += ` → ${throwsAt} で例外（保存しない）`;
    log.push(msg);
  }
  log.push(`… ${maxBoots} 回起動しても案内なし`);
  return { name, log };
}
console.log('== DATA-06（現行版の手順 11・条件 2）');
for (const r of [
  bootLoop('(a) 再開の直後（コマンド前）に例外', { preCommands: [], throwsAt: 'replay' }),
  bootLoop('(b) 再開後に選択あり（recordChoice）→ commitFight で例外', { preCommands: ['recordChoice'], throwsAt: 'commitFight' }),
  bootLoop('(c) recordPlaytime を commitFight の前に別コマンドで渡す → commitFight で例外', { preCommands: ['recordPlaytime'], throwsAt: 'commitFight' }),
  bootLoop('(d) 正常なセーブで「つづきから」→ コマンドなしで閉じる', { preCommands: [], viaContinue: true, closeWithoutCommand: true }),
]) { console.log(' ', r.name); for (const l of r.log) console.log('     ', l); }

// ---------- DATA-05: backupAdvice の days 条件と unsavedFights ----------
console.log('\n== DATA-05（lastExportFightNo は端末の meta、試合数はセーブの通し番号）');
function advice(meta, saveFightNo, daysSince) {
  const after = meta.lastExportFightNo == null ? saveFightNo : saveFightNo - meta.lastExportFightNo;
  const days = meta.lastExportAt != null && daysSince >= 7 && after >= 3;
  const never = meta.lastExportAt == null && saveFightNo >= 3;
  return { unsavedFights: after, daysPrompt: days, neverExported: never };
}
{
  const meta = { lastExportAt: '2026-11-01', lastExportFightNo: 24 };
  const rows = [];
  for (const f of [1, 5, 10, 15, 20, 25, 26, 27]) { const a = advice(meta, f, 10); rows.push(`${f}試合目: 未保存=${a.unsavedFights}, 7日の促し=${a.daysPrompt}, neverExported=${a.neverExported}`); }
  console.log('  削除（meta は残る）→ 新しいセーブ（10 日後）:'); rows.forEach(r => console.log('    ', r));
  const b = advice({ lastExportAt: '2026-11-01', lastExportFightNo: 30 }, 10, 10);
  console.log('  30 試合目で書き出し → 10 試合目のファイルを読み込み:', JSON.stringify(b));
  const c = advice({ lastExportAt: null, lastExportFightNo: null }, 18, 0);
  console.log('  ホーム画面のアプリに 18 試合のデータを移した直後（meta は空）:', JSON.stringify(c));
}

// ---------- DATA-03: 読み込みの画像の山と検査の式 ----------
console.log('\n== DATA-03（今の画像は f まで残る。上限 100 枚）');
for (const [cur, imp] of [[0, 60], [0, 100], [60, 60], [80, 30], [100, 100]]) {
  const peak = cur + imp, vanish = cur;              // f で今の画像は全部置き換わるか消える
  const checkB = cur - vanish + imp;                 // 一時の置き場＝c・d（キー）だけ（文字どおりの読み方）
  const checkA = cur - vanish + imp + imp;           // 一時の置き場に b の画像も含める
  const fail = peak > 100 ? `b の ${100 - cur + 1} 枚目で上限` : 'b は通る';
  console.log(`  今${cur}・読込${imp}: 山 ${peak}（${fail}）／検査B=${checkB} ${checkB > 100 ? '不足' : '通る'}／検査A=${checkA} ${checkA > 100 ? '不足' : '通る'}`);
}
// ls 縮退（合計 100 万文字）: 1 枚 35KB の JPEG の base64 は約 46,700 文字
{
  const perImg = Math.ceil(35000 / 3) * 4 + 300;
  const n = Math.floor(1_000_000 / perImg);
  console.log(`  ls 縮退: 1 枚 ≈ ${perImg} 文字 → 上限 100 万文字は約 ${n} 枚。今 12・読込 12 → 山 ${24 * perImg} 文字（検査B は ${12 * perImg}）`);
}

// 裏の計算の終わりを、前景で確かめながら待つ道具（S-014。持ち主: サブPM）
//
// 背景: 裏の計算（run_in_background・Monitor・& で切り離した計算）の「終わりの通知」が届かず、
//       待っていた人が起きないことが 2026-12-05 に 2 回あった（04:52 と 05:20〜05:31）。
//       そこで、通知を頼りにせず、出力の印（ALL DONE など）が出るまで前景のコマンドで確かめる。
//
// 使い方（Bash でも PowerShell でも同じ。ツールの timeout は 600000 にする）:
//   node tools/pmo/wait_mark.mjs --mark "ALL DONE" <出力ファイル> [<出力ファイル> ...]
//     すべてのファイルに印が出たら、終了コード 0 で終わる。
//     1 回の呼び出しは最大 --max 秒（既定 540、上限 570）。出なければ 3 で終わるので、もう一度呼ぶ。
//   node tools/pmo/wait_mark.mjs --max 0 --mark "ALL DONE" <出力ファイル>
//     待たずに 1 回だけ確かめる（サブPM の見回り）。
//   node tools/pmo/wait_mark.mjs --until 05:40
//     ファイルを渡さないと、その時刻まで待つだけの時計になる（日をまたぐ時刻は翌日とみなす）。
//     時刻に届けば 0、1 回の上限で切れたら 3（もう一度呼ぶ）。
//
// そのほかの引数:
//   --interval <秒>  確かめる間隔（既定 15）
//   --stall <秒>     この秒数のあいだ、どのファイルも大きさと更新時刻が変わらず、印も無いなら 4 で終わる（既定 0 = 見ない）
//   --tail <行>      各ファイルの最後の何行を出すか（既定 2）
//
// 終了コード: 0 = 印がそろった（時計なら時刻に届いた） / 3 = まだ（もう一度呼ぶ） / 4 = 進んでいない・ファイルが無い / 2 = 引数の誤り
// 依存なし。リポジトリの外のファイルを読むだけで、書かない。

import fs from 'node:fs';

function parseArgs(argv) {
  const opt = { mark: 'ALL DONE', max: 540, interval: 15, stall: 0, tail: 2, until: null, files: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`${a} の値がありません`);
      return argv[++i];
    };
    if (a === '--mark') opt.mark = next();
    else if (a === '--max') opt.max = Number(next());
    else if (a === '--interval') opt.interval = Number(next());
    else if (a === '--stall') opt.stall = Number(next());
    else if (a === '--tail') opt.tail = Number(next());
    else if (a === '--until') opt.until = next();
    else if (a.startsWith('--')) throw new Error(`知らない引数: ${a}`);
    else opt.files.push(a);
  }
  for (const k of ['max', 'interval', 'stall', 'tail']) {
    if (!Number.isFinite(opt[k]) || opt[k] < 0) throw new Error(`--${k} は 0 以上の数にしてください`);
  }
  opt.max = Math.min(opt.max, 570);
  if (opt.interval < 1) opt.interval = 1;
  if (opt.until !== null && !/^\d{1,2}:\d{2}$/.test(opt.until)) throw new Error('--until は HH:MM で書いてください');
  if (opt.files.length === 0 && opt.until === null) throw new Error('出力ファイルか --until のどちらかを渡してください');
  return opt;
}

/** HH:MM を、いまより後の最初のその時刻（ミリ秒）にする。 */
function untilToMs(hhmm, now) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  if (d.getTime() <= now - 12 * 3600 * 1000) d.setDate(d.getDate() + 1);
  return d.getTime();
}

function hhmmss(ms) {
  const d = new Date(ms);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
}

/** 1 つのファイルの様子を読む（大きいファイルでも最後の 64KB だけ読む）。 */
function inspect(file, mark, tailLines) {
  let st;
  try {
    st = fs.statSync(file);
  } catch {
    return { file, exists: false, found: false, size: 0, mtimeMs: 0, tail: [] };
  }
  const len = Math.min(st.size, 64 * 1024);
  let text = '';
  if (len > 0) {
    const fd = fs.openSync(file, 'r');
    try {
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, st.size - len);
      text = buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  }
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  return {
    file,
    exists: true,
    found: text.includes(mark),
    size: st.size,
    mtimeMs: st.mtimeMs,
    tail: lines.slice(-tailLines).map((l) => (l.length > 200 ? `${l.slice(0, 200)}…` : l)),
  };
}

function report(states, now) {
  for (const s of states) {
    if (!s.exists) {
      console.log(`- ${s.file}: ファイルが無い`);
      continue;
    }
    const ageMin = ((now - s.mtimeMs) / 60000).toFixed(1);
    console.log(`- ${s.file}: ${s.found ? '印あり' : '印なし'}／${s.size} バイト／最後の更新は ${ageMin} 分前（${hhmmss(s.mtimeMs)}）`);
    for (const l of s.tail) console.log(`    | ${l}`);
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  let opt;
  try {
    opt = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`引数の誤り: ${e.message}`);
    process.exit(2);
  }
  const start = Date.now();
  const callEnd = start + opt.max * 1000;
  const untilMs = opt.until !== null ? untilToMs(opt.until, start) : null;

  // 時計だけ（ファイルなし）
  if (opt.files.length === 0) {
    const end = Math.min(callEnd, untilMs);
    if (end > Date.now()) await sleep(end - Date.now());
    const now = Date.now();
    if (now >= untilMs) {
      console.log(`時刻 ${opt.until} に届いた（いま ${hhmmss(now)}）。`);
      process.exit(0);
    }
    console.log(`まだ ${opt.until} ではない（いま ${hhmmss(now)}）。もう一度呼んでください。`);
    process.exit(3);
  }

  let lastChange = start;
  let prevSig = '';
  for (;;) {
    const now = Date.now();
    const states = opt.files.map((f) => inspect(f, opt.mark, opt.tail));
    const sig = states.map((s) => `${s.exists}:${s.size}:${s.mtimeMs}`).join('|');
    if (sig !== prevSig) {
      prevSig = sig;
      lastChange = now;
    }
    if (states.every((s) => s.found)) {
      console.log(`印「${opt.mark}」がそろった（いま ${hhmmss(now)}、待った時間 ${((now - start) / 60000).toFixed(1)} 分）。`);
      report(states, now);
      process.exit(0);
    }
    const stalled = opt.stall > 0 && now - Math.max(lastChange, ...states.map((s) => s.mtimeMs)) >= opt.stall * 1000;
    const missing = states.some((s) => !s.exists) && now - start >= 60 * 1000;
    if (stalled || (missing && opt.max > 0)) {
      console.log(stalled ? `注意: ${opt.stall} 秒のあいだ出力が進んでいない（いま ${hhmmss(now)}）。計算が動いているか確かめてください。` : `注意: 出力ファイルが無い（いま ${hhmmss(now)}）。パスを確かめてください。`);
      report(states, now);
      process.exit(4);
    }
    const timeUp = now + opt.interval * 1000 > callEnd || (untilMs !== null && now >= untilMs);
    if (timeUp) {
      console.log(`まだ印「${opt.mark}」がそろわない（いま ${hhmmss(now)}）。もう一度呼んでください。`);
      report(states, now);
      process.exit(3);
    }
    await sleep(opt.interval * 1000);
  }
}

main();

// @ts-check
// 自己診断 ?selftest=1（guidelines §1.7、03 §11.5、T1_spec §3.4・AC-T1c-02・14・15・19、06 §7.3 DR-0）。DOM だけの 1 画面に
// 版・環境・画面・保存・保存領域の印・決定性・音・性能・ライフサイクル（&spike=1 のときはスパイクも）と書き出しを出す
// （実機の結果をスクリーンショットで報告するため。QR-008）。行は data-item と data-state（ok・ng・info・na〔未対応〕・
// todo〔未実装〕・pending）を持つ。自動の項目が全部決まったら performance.mark('selftest:done')。
// 測る処理は platform・audio に置き、ここは並べて表示するだけにする。DOM は textContent だけで組む（guidelines §4.3 D1）。
// persist() は「persist() を試す」を押したときだけ呼ぶ（guidelines §4.7 T2）。保存領域の印は押したときだけ書く（AC-T1c-14）。
// 失敗の Result は reason（列挙）で分けて文を出す（guidelines §5.3）。ボタンの処理の想定外の誤りは、注記に出し、
// ctx.reportCaught で __game.errors() と console.error にも出す（guidelines §5.6）。書き出しは送ってもらうものなので、
// ファイルの名前と、ほかのページの保存のキーの名前を入れない（SEC-04）。
// fps の測り・スパイク・S-5 の画像の縮めと、共有の小さな部品（失敗の文・行とボタンと文脈の型）は selftestSpikes.js（SPEC-10）。

import { STORAGE } from '../config/storage.js';
import { createAudioProbe } from '../audio/probe.js';
import { SELFTEST_GOLDEN } from '../data/selftestGolden.js';
import { ENV_FLAG_NAMES, browserShortName, markWhere } from '../platform/env.calc.js';
import { deleteDb, readIdbMark, writeIdbMark } from '../platform/images/store.js';
import { estimateStorage, requestStoragePersist, storagePersisted } from '../platform/kv.js';
import { subscribeLifecycle } from '../platform/lifecycle.js';
import { computeDeterminism, versionInfo } from './debug.js';
import { failText, measureFps, reasonOf, renderSpikes } from './selftestSpikes.js';

/** ライフサイクルの記録の件数（T1_spec §3.4）。 */
const LIFECYCLE_LOG_SIZE = 20;

// 行・ボタン・文脈の型は selftestSpikes.js に置く（スパイクと共有するので。循環の import を作らない）
/** @typedef {import('./selftestSpikes.js').RowState} RowState */
/** @typedef {import('./selftestSpikes.js').Row} Row */
/** @typedef {import('./selftestSpikes.js').Button} Button */
/** @typedef {import('./selftestSpikes.js').SelftestContext} SelftestContext */

/**
 * 要素を作る。
 * @template {keyof HTMLElementTagNameMap} K
 * @param {Document} doc
 * @param {K} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElementTagNameMap[K]}
 */
function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * コード単位の配列を 16 進で並べる（孤立したサロゲートを崩さずに見せる）。
 * @param {readonly number[]} units
 * @returns {string}
 */
const unitsHex = (units) => units.map((u) => u.toString(16).toUpperCase().padStart(4, '0')).join(' ');

/**
 * StorageManager などの失敗を行に出す（無い〔unavailable〕は「未対応」、ほかは ng）。
 * @param {Row} r
 * @param {{reason: string, detail: string}} failed
 */
const setFailure = (r, failed) =>
  failed.reason === 'unavailable' ? r.set('na', `未対応（${failed.detail}）`) : r.set('ng', failText(failed));

/**
 * storage の出来事のキー（ringline. の外のキーは名前を出さない。file:// ではほかの HTML と共通。SEC-04）。
 * @param {string | null | undefined} key
 * @returns {string | null | undefined}
 */
const safeStorageKey = (key) => (typeof key !== 'string' || key.startsWith('ringline.') ? key : '（ほかのキー）');

/**
 * 自己診断の画面を出す。自動の項目が全部決まったら解決する Promise を返す。
 * @param {SelftestContext} ctx
 * @returns {Promise<void>}
 */
export function renderSelftest(ctx) {
  const { doc, win } = ctx;
  /** @type {Record<string, {state: RowState, text: string}>} */
  const results = {};
  const screen = el(doc, 'main', 'selftest scroll');
  screen.append(
    el(doc, 'h1', 'st-title', '自己診断'),
    el(doc, 'p', 'st-note', 'この画面のスクリーンショット（下の「書き出し」の文字でも可）を送ってください。'),
  );
  ctx.root.replaceChildren(screen);
  // ボタンの結果・誤りを出す注記（画面の最後に置く）
  const note = el(doc, 'p', 'st-note');

  /** @param {string} title @returns {HTMLElement} */
  const section = (title) => {
    const s = el(doc, 'section', 'st-section');
    s.append(el(doc, 'h2', 'st-heading', title));
    screen.append(s);
    return s;
  };
  /** @param {HTMLElement} parent @param {string} item @param {string} label @returns {Row} */
  const row = (parent, item, label) => {
    const r = el(doc, 'div', 'st-row');
    r.dataset.item = item;
    r.dataset.state = 'pending';
    const value = el(doc, 'span', 'st-value', '…');
    r.append(el(doc, 'span', 'st-label', label), value);
    parent.append(r);
    results[item] = { state: 'pending', text: '…' };
    return {
      set(state, text) {
        r.dataset.state = state;
        value.textContent = text;
        results[item] = { state, text };
      },
    };
  };
  /** @type {Button} */
  const button = (parent, action, label, onTap) => {
    const b = el(doc, 'button', 'st-button', label);
    b.type = 'button';
    b.dataset.action = action;
    b.addEventListener('click', () => {
      Promise.resolve()
        .then(onTap)
        .catch((/** @type {unknown} */ e) => {
          // ボタンの処理の想定外の誤り: 画面の注記に出し、__game.errors()（kind caught）と console.error にも出す
          note.textContent = `誤り: ${reasonOf(e)}`;
          ctx.reportCaught(`自己診断のボタン ${action}`, e);
        });
    });
    parent.append(b);
    return b;
  };

  /** @type {Promise<unknown>[]} */
  const automatic = [];

  // 版
  const versionSection = section('版');
  for (const [key, value] of Object.entries(versionInfo())) {
    row(versionSection, `version.${key}`, key).set('info', String(value));
  }

  // 環境
  const envSection = section('環境');
  const env = ctx.env();
  for (const name of ENV_FLAG_NAMES) row(envSection, `env.${name}`, name).set('info', String(env.flags[name]));
  row(envSection, 'env.userAgent', 'UA').set('info', env.userAgent || '（空）');
  row(envSection, 'env.has', '機能').set(
    'info',
    Object.entries(env.has)
      .map(([k, v]) => `${k}:${v ? '有' : '無'}`)
      .join(' '),
  );

  // 画面
  const screenSection = section('画面');
  const screenRows = {
    inner: row(screenSection, 'screen.inner', 'innerWidth×innerHeight'),
    visual: row(screenSection, 'screen.visualViewport', 'visualViewport'),
    appH: row(screenSection, 'screen.appH', '--app-h'),
    safe: row(screenSection, 'screen.safeArea', '安全領域（上 右 下 左）'),
    dpr: row(screenSection, 'screen.dpr', 'DPR'),
  };
  /** @param {import('../platform/viewport.js').ViewportSnapshot} s */
  const showViewport = (s) => {
    screenRows.inner.set('info', `${s.innerWidth}×${s.innerHeight}`);
    if (s.visualViewport) {
      const v = s.visualViewport;
      screenRows.visual.set('info', `${v.width}×${v.height}（scale ${v.scale}・offsetTop ${v.offsetTop}）`);
    } else screenRows.visual.set('na', '未対応');
    screenRows.appH.set('info', `${s.appH}px`);
    screenRows.safe.set('info', `${s.safeArea.top} ${s.safeArea.right} ${s.safeArea.bottom} ${s.safeArea.left}`);
    screenRows.dpr.set('info', String(s.dpr));
  };
  showViewport(ctx.viewport.snapshot());
  ctx.viewport.subscribe(showViewport);

  // 保存
  const storageSection = section('保存');
  const kv = ctx.kv;
  row(storageSection, 'storage.kv', 'kv（localStorage）').set(
    kv.mode === 'ls' ? 'ok' : 'ng',
    kv.mode === 'ls' ? 'ls（プローブ成功）' : `mem（メモリに縮退: ${kv.probe.ok ? '' : kv.probe.detail}）`,
  );
  const imagesRow = row(storageSection, 'storage.images', 'ImageStore');
  automatic.push(
    ctx.imageProbe.then((r) =>
      imagesRow.set(
        r.kind === 'idb' ? 'ok' : 'ng',
        `${r.kind}（${Math.round(r.durationMs)}ms・open ${r.attempts} 回）${r.reason ? ` ${failText(r)}` : ''}`,
      ),
    ),
  );
  const persistedRow = row(storageSection, 'storage.persisted', 'persisted()');
  automatic.push(
    storagePersisted(win).then((r) => (r.ok ? persistedRow.set('info', String(r.value)) : setFailure(persistedRow, r))),
  );
  const estimateRow = row(storageSection, 'storage.estimate', 'estimate()');
  automatic.push(
    estimateStorage(win).then((r) =>
      r.ok
        ? estimateRow.set('info', `使用 ${r.value.usage ?? '?'} バイト／上限 ${r.value.quota ?? '?'} バイト`)
        : setFailure(estimateRow, r),
    ),
  );
  const persistRow = row(storageSection, 'storage.persist', 'persist()');
  persistRow.set('info', '未実行（ボタンを押したときだけ試す）');
  button(storageSection, 'persist', 'persist() を試す', async () => {
    const r = await requestStoragePersist(win);
    if (r.ok) persistRow.set('info', `結果 ${r.value}`);
    else setFailure(persistRow, r);
  });

  // 保存領域の印（AC-T1c-14）
  const markSection = section('保存領域の印');
  const markKvRow = row(markSection, 'mark.kv', 'kv の印');
  const markIdbRow = row(markSection, 'mark.idb', 'IndexedDB の印');
  /** @param {unknown} m */
  const describeMark = (m) => {
    const r = /** @type {{at?: unknown, where?: unknown, browser?: unknown}} */ (m);
    return `あり: ${String(r.at)}・${String(r.where)}・${String(r.browser)}`;
  };
  const readMarks = async () => {
    const got = kv.get(STORAGE.kvKeys.mark);
    const memNote = kv.mode === 'mem' ? '（kv はメモリ: 閉じると消える）' : '';
    if (!got.ok) markKvRow.set('ng', `読めない: ${got.detail}`);
    else if (got.value === null) markKvRow.set('info', `なし${memNote}`);
    else {
      try {
        markKvRow.set('info', `${describeMark(JSON.parse(got.value))}${memNote}`);
      } catch {
        // 意図的に無視: 壊れた印は「壊れている」と出すだけ（直さない）
        markKvRow.set('ng', '壊れている（JSON でない）');
      }
    }
    // open は 2 秒で打ち切る（返らない環境でも「…」のまま残さない。QR-011）
    const idb = await readIdbMark(win);
    if (!idb.ok) setFailure(markIdbRow, idb);
    else markIdbRow.set('info', idb.value ? describeMark(idb.value) : 'なし');
  };
  automatic.push(readMarks());
  /** @param {{ok: true} | {ok: false, reason: string, detail: string}} r */
  const outcome = (r) => (r.ok ? '成功' : failText(r));
  button(markSection, 'mark-write', '印を書く', async () => {
    const current = ctx.env();
    const mark = {
      at: new Date().toISOString(),
      where: markWhere(current.flags, current.protocol),
      browser: browserShortName(current.userAgent),
    };
    const written = kv.set(STORAGE.kvKeys.mark, JSON.stringify(mark));
    const idb = await writeIdbMark(win, mark);
    // 結果は IndexedDB の結果が出た時点で出す（読み直しを待たない）
    note.textContent = `印を書いた（kv ${outcome(written)}・IndexedDB ${outcome(idb)}）`;
    await readMarks();
  });
  button(markSection, 'mark-read', '印を読む', readMarks);
  button(markSection, 'mark-delete', '印を消す', async () => {
    const removed = kv.remove(STORAGE.kvKeys.mark);
    const deleted = await deleteDb(win, STORAGE.markDb.name);
    note.textContent = `印を消した（kv ${outcome(removed)}・IndexedDB ${outcome(deleted)}）`;
    await readMarks();
  });

  // 決定性（AC-T1c-07・19。代表の点）
  const detSection = section('決定性');
  const detRows = {
    rng: SELFTEST_GOLDEN.rngFirst5.map((g) => row(detSection, `det.rng.${g.seed}`, `rng 種 ${g.seed} の最初の 5 つ`)),
    digest: SELFTEST_GOLDEN.digest.map((g, i) => row(detSection, `det.digest.${i}`, `digest ${g.fn}（${g.input}）`)),
    hash32: SELFTEST_GOLDEN.hash32.map((g, i) => row(detSection, `det.hash32.${i}`, `hash32(${g.args.join(', ')})`)),
    checksum: SELFTEST_GOLDEN.checksum32.map((g, i) =>
      row(detSection, `det.checksum32.${i}`, `checksum32「${g.input}」`),
    ),
    fixed: SELFTEST_GOLDEN.names.fixed.map((g) =>
      row(detSection, `det.names.${g.id}`, `${g.fn}（${unitsHex(g.input)}）`),
    ),
    points: SELFTEST_GOLDEN.names.points.map((g) =>
      row(detSection, `det.names.sweep.${g.unit.toString(16)}`, `normalizeName（0061 D800 ${unitsHex([g.unit])} 0062）`),
    ),
  };
  row(detSection, 'det.fights', '試合のハッシュ').set('todo', '未実装（T2a）');
  /** @param {Row} r @param {string} got @param {string} expected */
  const compare = (r, got, expected) =>
    got === expected ? r.set('ok', `OK ${got}`) : r.set('ng', `NG 計算 ${got}／期待 ${expected}`);
  automatic.push(
    new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
      const det = computeDeterminism({ seeds: SELFTEST_GOLDEN.rngFirst5.map((g) => g.seed), isFullSweep: false });
      SELFTEST_GOLDEN.rngFirst5.forEach((g, i) =>
        compare(detRows.rng[i], det.rng[i].values.join(' '), g.values.join(' ')),
      );
      SELFTEST_GOLDEN.digest.forEach((g, i) => compare(detRows.digest[i], det.digest[i].hex, g.hex));
      SELFTEST_GOLDEN.hash32.forEach((g, i) => compare(detRows.hash32[i], det.hash32[i].hex, g.hex));
      SELFTEST_GOLDEN.checksum32.forEach((g, i) => compare(detRows.checksum[i], det.checksum32[i].hex, g.hex));
      SELFTEST_GOLDEN.names.fixed.forEach((g, i) => {
        const out = det.names.fixed[i].output;
        /** @param {readonly number[] | boolean} v */
        const show = (v) => (typeof v === 'boolean' ? String(v) : unitsHex(v));
        compare(detRows.fixed[i], show(out), show(g.expected));
      });
      SELFTEST_GOLDEN.names.points.forEach((g, i) =>
        compare(detRows.points[i], unitsHex(det.names.sweep[i].output), unitsHex(g.expected)),
      );
    }),
  );

  // 音（AC-T1c-15）
  const audioSection = section('音');
  const audio = createAudioProbe(win, ctx.now, env.has);
  const audioRows = {
    state: row(audioSection, 'audio.state', 'AudioContext の state'),
    session: row(audioSection, 'audio.session', 'audioSession.type'),
    log: row(audioSection, 'audio.log', 'statechange（最新 20 件）'),
    result: row(audioSection, 'audio.result', '最後に鳴らした結果'),
  };
  const showAudio = () => {
    if (audio.isSupported) audioRows.state.set('info', audio.state());
    else audioRows.state.set('na', '未対応');
    audioRows.session.set(audio.hasAudioSession ? 'info' : 'na', audio.sessionType());
    const log = audio.stateLog();
    audioRows.log.set('info', log.length === 0 ? '（まだ無い）' : log.map((e) => `${e.t.toFixed(3)}s ${e.state}`).join('、'));
  };
  showAudio();
  audioRows.result.set('info', '未実行');
  /** @param {import('../audio/probe.js').ToneResult} r */
  const afterTone = (r) => {
    showAudio();
    if (r.ok) audioRows.result.set('ok', `鳴らした（state ${r.value}）`);
    else {
      setFailure(audioRows.result, r);
      note.textContent = `音: ${failText(r)}`;
    }
    // statechange は遅れて来ることがあるが、来たときに onStateChange で出し直す
  };
  button(audioSection, 'audio-play', '鳴らす', () => audio.playTone().then(afterTone));
  button(audioSection, 'audio-playback', 'playback にしてから鳴らす', () => audio.playWithPlayback().then(afterTone));
  audioSection.append(
    el(doc, 'p', 'st-note', '一度 playback にすると、このページでは戻りません。既定と比べるときはページを読み直してから。'),
  );

  // 性能（S-7）
  const perfSection = section('性能');
  const bootRow = row(perfSection, 'perf.boot', '起動（boot:start→app:ready）');
  // app:ready の印は、この画面を出した後に boot が付けるので、次のタスクで読む
  automatic.push(
    new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
      const perf = ctx.perf();
      if (perf.bootMs === null || perf.readyMarkMs === null) bootRow.set('ng', 'app:ready の印が無い');
      else bootRow.set('info', `${perf.bootMs.toFixed(1)}ms（読み込みの始まりから ${perf.readyMarkMs.toFixed(1)}ms）`);
    }),
  );
  const fpsDprRow = row(perfSection, 'perf.fpsDpr', 'Canvas の fps（DPR の倍率）');
  const fps1Row = row(perfSection, 'perf.fps1', 'Canvas の fps（倍率 1）');
  row(perfSection, 'perf.forecast', '予報 200 本の時間').set('todo', '未実装（T2c）');
  const canvas = el(doc, 'canvas', 'st-canvas');
  perfSection.append(canvas);
  const dpr = typeof win.devicePixelRatio === 'number' ? win.devicePixelRatio : 1;
  automatic.push(
    measureFps(win, canvas, dpr, ctx.now)
      .then((r) => fpsDprRow.set('info', `${r.fps} fps（倍率 ${dpr}・実寸 ${r.width}×${r.height}）`))
      .then(() => measureFps(win, canvas, 1, ctx.now))
      .then((r) => fps1Row.set('info', `${r.fps} fps（倍率 1・実寸 ${r.width}×${r.height}）`)),
  );

  // ライフサイクル（S-8・QR-013）
  const lifeSection = section('ライフサイクル');
  const lifeRow = row(lifeSection, 'life.log', '最新 20 件');
  const persistedCountRow = row(lifeSection, 'life.persistedCount', 'pageshow の persisted が true の回数');
  /** @type {import('../platform/lifecycle.js').LifecycleEvent[]} */
  const lifeLog = [];
  let persistedCount = 0;
  const showLife = () => {
    lifeRow.set(
      'info',
      lifeLog.length === 0
        ? '（まだ無い）'
        : lifeLog
            .map((e) => {
              const persisted = e.persisted === undefined ? '' : `(persisted ${e.persisted})`;
              return `${(e.at / 1000).toFixed(1)}s ${e.type}${persisted}`;
            })
            .join('、'),
    );
    persistedCountRow.set('info', String(persistedCount));
  };
  showLife();
  subscribeLifecycle(
    win,
    doc,
    (e) => {
      lifeLog.push(e.type === 'storage' ? { ...e, key: safeStorageKey(e.key) } : e);
      if (lifeLog.length > LIFECYCLE_LOG_SIZE) lifeLog.splice(0, lifeLog.length - LIFECYCLE_LOG_SIZE);
      if (e.type === 'pageshow' && e.persisted) persistedCount++;
      showLife();
    },
    ctx.now,
  );

  if (ctx.isSpike) renderSpikes(ctx, section, row, button);

  // 書き出し
  const exportSection = section('書き出し');
  const exportText = el(doc, 'textarea', 'st-export');
  exportText.readOnly = true;
  exportText.dataset.item = 'export';
  exportText.rows = 8;
  const refreshExport = () => {
    exportText.value = JSON.stringify({
      selftest: 1,
      at: new Date().toISOString(),
      version: versionInfo(),
      items: results,
      audio: { state: audio.state(), sessionType: audio.sessionType(), stateLog: audio.stateLog() },
      lifecycle: { log: lifeLog, persistedCount },
    });
  };
  button(exportSection, 'export', '書き出しを作り直す', refreshExport);
  exportSection.append(exportText);
  screen.append(note);
  refreshExport();
  // statechange（着信の後など）は、ボタンを押さなくても行と書き出しに出す（AC-T1c-15 ③）
  audio.onStateChange(() => {
    showAudio();
    refreshExport();
  });

  return Promise.allSettled(automatic).then((settled) => {
    for (const r of settled) if (r.status === 'rejected') ctx.reportCaught('自己診断の自動の項目', r.reason);
    refreshExport();
    performance.mark('selftest:done');
  });
}

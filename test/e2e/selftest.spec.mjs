// @ts-check
// 自己診断 ?selftest=1 の操作の E2E（T1_spec AC-T1c-14・15、§3.4 のスパイク S-1・S-2 の後片付けと S-4・S-5・S-8 の値。T1c-1）。
// 表示の全項目（AC-T1c-02）は smoke.spec.mjs。保存領域の印と音の値は Chromium で見て、WebKit では例外 0 だけを見る
// （AC-T1c-15。Windows の WebKit は iOS の Safari ではない）。例外 0 は共通フィクスチャの網が見る。
// このファイルは npm run check の E2E の段に入っていないので、node tools/build.mjs の後に 4 つの --project で回す。
// T1c-1 のレビューの直し: IndexedDB が返らないときも自己診断が終わる（AC-01・BREAK-02・SPEC-02）、試験音の結果と
// OscillatorNode の呼び出し（AC-03）、statechange の表示の更新（AC-04）、スパイクが IndexedDB の印を消さない（BREAK-03）、
// 読むだけでは DB を作らない（WebKit も。AC-07・SEC-05）、ボタンの誤りを errors() と console.error に出す
// （SEC-03・SPEC-03）、書き出しにファイルの名前とほかのページのキーの名前を入れない（SEC-04）。

import { expect, test, waitForMark } from './fixtures.mjs';

/**
 * 自己診断の行の値。
 * @param {import('@playwright/test').Page} page
 * @param {string} item
 * @returns {Promise<string>}
 */
const rowText = (page, item) =>
  page.evaluate(`document.querySelector('.st-row[data-item="${item}"] .st-value').textContent`);

/**
 * 自己診断の行の状態（data-state）。
 * @param {import('@playwright/test').Page} page
 * @param {string} item
 * @returns {Promise<string>}
 */
const rowState = (page, item) => page.evaluate(`document.querySelector('.st-row[data-item="${item}"]').dataset.state`);

/** ボタンの結果・誤りを出す注記（画面の最後の p.st-note）。 */
const NOTE_TEXT = `(() => { const n = document.querySelectorAll('main.selftest > p.st-note'); return n[n.length - 1].textContent; })()`;

/** 書き出しの JSON（textarea の値）。 */
const EXPORTED = `JSON.parse(document.querySelector('textarea[data-item="export"]').value)`;

/** DB の名前の一覧（indexedDB.databases()。Chromium・WebKit にある）。 */
const DB_NAMES = 'indexedDB.databases().then((d) => d.map((x) => x.name).sort())';

/**
 * 自己診断を開いて、自動の項目が決まるまで待つ。
 * @param {import('@playwright/test').Page} page
 * @param {string} url
 */
async function openSelftest(page, url) {
  await page.goto(url);
  await waitForMark(page, 'selftest:done');
}

/** 障害の注入（addInitScript。文書ごとに最初に動く）。 */
const FAULTS = Object.freeze({
  /** IndexedDB の open が返らない（iOS の初回の open の形。QR-011）。 */
  idbHang: 'IDBFactory.prototype.open = function () { return {}; };',
  /** indexedDB.databases() が無い（一覧で有無を見られない環境。open の道を通る）。 */
  noDatabases: 'delete IDBFactory.prototype.databases;',
  /** indexedDB.databases() が返らない。 */
  databasesHang: 'IDBFactory.prototype.databases = function () { return new Promise(() => {}); };',
  /** deleteDatabase が返らない。 */
  deleteHang: 'IDBFactory.prototype.deleteDatabase = function () { return {}; };',
});

/**
 * 自己診断の行のうち、まだ決まっていない（pending）ものの item。
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<string[]>}
 */
const pendingItems = (page) =>
  page.evaluate(`Array.from(document.querySelectorAll('.st-row[data-state="pending"]')).map((r) => r.dataset.item)`);

test('保存領域の印: 書く → 読み直した後に表示される → 消す → 無いと表示される（AC-T1c-14。Chromium）', async ({
  page,
  appUrl,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', '印の値は Chromium で見る（AC-T1c-14）');
  const where = appUrl.startsWith('file:') ? 'file' : 'tab';
  // UA の短い名（file-edge は Edge の channel。browserShortName は Edg/ を Edge と読む）
  const shortName = test.info().project.use.channel === 'msedge' ? 'Edge' : 'Chrome';
  await openSelftest(page, `${appUrl}?selftest=1`);
  expect(await rowText(page, 'mark.kv')).toBe('なし');
  expect(await rowText(page, 'mark.idb')).toBe('なし');
  // 読むだけでは DB を作らない
  expect(await page.evaluate("indexedDB.databases().then((d) => d.map((x) => x.name).includes('ringline-mark'))")).toBe(false);

  await page.locator('button[data-action="mark-write"]').click();
  await expect.poll(() => rowText(page, 'mark.idb')).toMatch(/^あり: /);
  await openSelftest(page, `${appUrl}?selftest=1`);
  const pattern = new RegExp(`^あり: \\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z・${where}・${shortName}$`);
  expect(await rowText(page, 'mark.kv')).toMatch(pattern);
  expect(await rowText(page, 'mark.idb')).toMatch(pattern);
  expect(await page.evaluate("localStorage.getItem('ringline.mark') !== null")).toBe(true);

  await page.locator('button[data-action="mark-delete"]').click();
  await expect.poll(() => rowText(page, 'mark.idb')).toBe('なし');
  expect(await rowText(page, 'mark.kv')).toBe('なし');
  expect(await page.evaluate("indexedDB.databases().then((d) => d.map((x) => x.name).includes('ringline-mark'))")).toBe(false);
});

test('保存領域の印: 自己診断を開いて読むだけ・「印を読む」を押すだけでは、DB ringline-mark を作らない（AC-T1c-14。WebKit も）', async ({
  page,
  appUrl,
}) => {
  await openSelftest(page, `${appUrl}?selftest=1`);
  expect(await rowText(page, 'mark.idb')).toBe('なし');
  expect(await page.evaluate(DB_NAMES)).not.toContain('ringline-mark');
  await page.locator('button[data-action="mark-read"]').click();
  await expect.poll(() => rowText(page, 'mark.idb')).toBe('なし');
  expect(await page.evaluate(DB_NAMES)).not.toContain('ringline-mark');
  // 別の文書で開き直しても残っていない
  await openSelftest(page, `${appUrl}?selftest=1`);
  expect(await page.evaluate(DB_NAMES)).not.toContain('ringline-mark');
});

/**
 * OscillatorNode・GainNode の呼び出しを記録する（addInitScript。AC-T1c-15 ① の試験音の中身を見る。AC-03）。
 * 記録は window.__e2eTone、作った AudioContext は window.__e2eAudio。
 */
const RECORD_TONE = `(() => {
  const C = window.AudioContext;
  if (!C) return;
  const tone = { oscillators: [], gains: [] };
  Object.defineProperty(window, '__e2eTone', { value: tone });
  const createOscillator = C.prototype.createOscillator;
  C.prototype.createOscillator = function () {
    window.__e2eAudio = this;
    const osc = createOscillator.call(this);
    const rec = { starts: [], stops: [] };
    tone.oscillators.push(rec);
    const start = osc.start;
    const stop = osc.stop;
    osc.start = function (when) { rec.type = osc.type; rec.frequency = osc.frequency.value; rec.starts.push(when); return start.call(this, when); };
    osc.stop = function (when) { rec.stops.push(when); return stop.call(this, when); };
    return osc;
  };
  const createGain = C.prototype.createGain;
  C.prototype.createGain = function () {
    const g = createGain.call(this);
    const calls = [];
    tone.gains.push(calls);
    for (const name of ['setValueAtTime', 'linearRampToValueAtTime']) {
      const f = g.gain[name];
      g.gain[name] = function (v, t) { calls.push([name, v, t]); return f.call(this, v, t); };
    }
    return g;
  };
})();`;

test('音: 「鳴らす」で例外 0。Chromium では state が running、statechange の記録が 1 件以上、audioSession は未対応、試験音は 440Hz・0.3 秒（AC-T1c-15）', async ({
  page,
  appUrl,
  browserName,
}) => {
  await page.addInitScript(RECORD_TONE);
  await openSelftest(page, `${appUrl}?selftest=1`);
  expect(await rowText(page, 'audio.result')).toBe('未実行');
  await page.locator('button[data-action="audio-play"]').click();
  // 鳴らす処理が途中で投げると、結果の行が ng になり、注記に「音:」「誤り:」が出る（AC-03）
  await expect.poll(() => rowState(page, 'audio.result')).not.toBe('info');
  if (browserName !== 'chromium') {
    // WebKit のエミュレーション（Windows の Playwright は AudioContext が無い）は、例外 0（網）と、結果が ok か
    // 「未対応」で、鳴らす処理の誤り（ng・注記の「誤り:」）が無いことを見る
    expect(await rowText(page, 'audio.state')).not.toBe('未作成');
    expect(['ok', 'na']).toContain(await rowState(page, 'audio.result'));
    expect(await page.evaluate(NOTE_TEXT)).not.toMatch(/^誤り:/);
    return;
  }
  expect(await rowState(page, 'audio.result')).toBe('ok');
  expect(await page.evaluate(NOTE_TEXT)).not.toMatch(/^(?:音:|誤り:)/);
  await expect.poll(() => rowText(page, 'audio.state')).toBe('running');
  await expect.poll(() => rowText(page, 'audio.log')).toMatch(/^\d+\.\d{3}s running/);
  /** @type {{oscillators: {type: string, frequency: number, starts: number[], stops: number[]}[], gains: [string, number, number][][]}} */
  const tone = await page.evaluate('window.__e2eTone');
  expect(tone.oscillators).toHaveLength(1);
  const osc = tone.oscillators[0];
  expect([osc.type, osc.frequency, osc.starts.length, osc.stops.length]).toEqual(['sine', 440, 1, 1]);
  expect(osc.stops[0] - osc.starts[0]).toBeCloseTo(0.3, 6);
  // GainNode: 0 → 0.01 秒で 0.2 → 終わりの 0.01 秒前まで 0.2 → 0（フェードイン・アウト）
  const t0 = osc.starts[0];
  const gains = tone.gains[0].map(([name, v, t]) => [name, v, Math.round((t - t0) * 1000) / 1000]);
  expect(gains).toEqual([
    ['setValueAtTime', 0, 0],
    ['linearRampToValueAtTime', 0.2, 0.01],
    ['setValueAtTime', 0.2, 0.29],
    ['linearRampToValueAtTime', 0, 0.3],
  ]);
  expect(await rowText(page, 'audio.session')).toBe('未対応');
  await page.locator('button[data-action="audio-playback"]').click();
  expect(await rowText(page, 'audio.session')).toBe('未対応');
  await page.locator('button[data-action="export"]').click();
  /** @type {{audio: {state: string, stateLog: {t: number, state: string}[]}}} */
  const exported = await page.evaluate(EXPORTED);
  expect(exported.audio.state).toBe('running');
  expect(exported.audio.stateLog.length).toBeGreaterThanOrEqual(1);
});

test('音: statechange が来たら、ボタンを押さなくても行と書き出しを更新する（suspend の後に suspended。AC-T1c-15 ③。Chromium）', async ({
  page,
  appUrl,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'AudioContext の実体を包みで取るのは Chromium');
  await page.addInitScript(RECORD_TONE);
  await openSelftest(page, `${appUrl}?selftest=1`);
  await page.locator('button[data-action="audio-play"]').click();
  await expect.poll(() => rowText(page, 'audio.state')).toBe('running');
  await page.evaluate('window.__e2eAudio.suspend()');
  await expect.poll(() => rowText(page, 'audio.state')).toBe('suspended');
  await expect.poll(() => rowText(page, 'audio.log')).toMatch(/s running、\d+\.\d{3}s suspended$/);
  // 書き出しも作り直している（「書き出しを作り直す」は押さない）
  /** @type {{audio: {state: string}, items: Record<string, {text: string}>}} */
  const exported = await page.evaluate(EXPORTED);
  expect(exported.audio.state).toBe('suspended');
  expect(exported.items['audio.state'].text).toBe('suspended');
  expect(exported.items['audio.log'].text).toMatch(/suspended$/);
});

test('スパイク S-2・S-1: 測った後に ringline.spike.* と DB ringline-spike が残らず、印と製品の DB に触れない（§3.4。Chromium）', async ({
  page,
  appUrl,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'indexedDB.databases() で DB の有無を見る（Chromium）');
  test.setTimeout(60_000);
  await openSelftest(page, `${appUrl}?selftest=1&spike=1`);
  // 先に印を両方（kv と IndexedDB）に書き、S-2・S-1 の後も残ることを見る（BREAK-03）
  await page.locator('button[data-action="mark-write"]').click();
  await expect.poll(() => rowText(page, 'mark.idb')).toMatch(/^あり: /);
  const markKv = await rowText(page, 'mark.kv');
  const markIdb = await rowText(page, 'mark.idb');
  expect(markKv).toMatch(/^あり: /);
  await page.locator('button[data-action="spike-s2"]').click();
  await expect.poll(() => rowText(page, 'spike.s2'), { timeout: 30_000 }).toMatch(/文字（.*後片付け true）$/);
  expect(await page.evaluate("Object.keys(localStorage).filter((k) => k.startsWith('ringline.'))")).toEqual(['ringline.mark']);
  await page.locator('button[data-action="spike-s1"]').click();
  await expect.poll(() => rowText(page, 'spike.s1'), { timeout: 30_000 }).toMatch(/^書いた 100 枚・読めた 100 枚・5000000 バイト/);
  expect(await rowState(page, 'spike.s1')).toBe('ok');
  /** @type {string[]} */
  const dbs = await page.evaluate(DB_NAMES);
  expect(dbs).not.toContain('ringline-spike');
  expect(dbs).toContain('ringline-mark');
  // 読み直しても印は両方とも同じ値のまま
  await page.locator('button[data-action="mark-read"]').click();
  await expect.poll(() => rowText(page, 'mark.idb')).toBe(markIdb);
  expect(await rowText(page, 'mark.kv')).toBe(markKv);
});

/** 300×200 の PNG を data: URL で作る式（画像のファイルを置かない。LINT-04）。 */
const MAKE_PNG = `(() => {
  const c = document.createElement('canvas');
  c.width = 300;
  c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#c33';
  g.fillRect(0, 0, 300, 200);
  return c.toDataURL('image/png');
})()`;

test('スパイク S-4・S-5・S-8: &spike=1 で行が出て、ファイルの選択・ダウンロード・画像の縮小・入力欄のフォーカスが値を出す（§3.4。値は Chromium）', async ({
  page,
  appUrl,
  browserName,
}) => {
  await openSelftest(page, `${appUrl}?selftest=1&spike=1`);
  for (const item of ['spike.s1', 'spike.s2', 'spike.s4', 'spike.s5', 'spike.s8']) {
    expect((await rowText(page, item)).trim(), item).not.toBe('');
  }
  expect(await rowText(page, 'spike.s8')).toMatch(/^--app-h \d+px・innerHeight \d+・フォーカス false$/);
  if (browserName !== 'chromium') return; // WebKit のエミュレーションでは表示と例外 0 だけを見る

  const json = '{"ringline":"e2e"}';
  await page.locator('input[data-action="spike-s4-file"]').setInputFiles({
    name: 'e2e.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json, 'utf8'),
  });
  // ファイルの名前は出さない（書き出しを送ってもらうので、利用者の名前などを入れない。SEC-04）
  await expect.poll(() => rowText(page, 'spike.s4')).toBe('選んだ: 18 バイト・18 文字');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('button[data-action="spike-s4-download"]').click(),
  ]);
  expect(download.suggestedFilename()).toBe('ringline-selftest.json');
  expect(await rowText(page, 'spike.s4')).toBe('download: クリックした');

  /** @type {string} */
  const png = await page.evaluate(MAKE_PNG);
  await page.locator('input[data-action="spike-s5-file"]').setInputFiles({
    name: 'e2e.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'),
  });
  await expect
    .poll(() => rowText(page, 'spike.s5'))
    .toMatch(/^デコード \d+ms・300×200（横長。EXIF の向きを当てた後）・JPEG \d+ バイト・image\/jpeg・元 \d+ バイト$/);

  await page.locator('input[data-action="spike-s8-input"]').focus();
  await expect.poll(() => rowText(page, 'spike.s8')).toMatch(/・フォーカス true$/);
});

test.describe('IndexedDB が返らない・一覧が無い環境でも自己診断が終わる（AC-T1c-02・14、QR-011、guidelines §4.6 S3）', () => {
  test('open が返らない: 印の行も決まり、selftest:done が付く。ImageStore は open 2 回・2 秒×2 で ls（AC-01・BREAK-05）', async ({
    page,
    appUrl,
  }) => {
    await page.addInitScript(FAULTS.idbHang);
    await openSelftest(page, `${appUrl}?selftest=1&debug=1`);
    expect(await pendingItems(page)).toEqual([]);
    expect(await rowText(page, 'mark.idb')).not.toBe('…');
    expect(await rowState(page, 'storage.images')).toBe('ng');
    const images = await rowText(page, 'storage.images');
    expect(images).toMatch(/^ls（\d+ms・open 2 回） 時間切れ: open が 2000ms で返らない$/);
    // プローブの始めからの時間（行の ms）: 2,000ms の打ち切り × 2 回（再試行 1 回）。3 回なら 6,000ms を超える。
    // app:ready からの差は、起動（自己診断の描画）の分だけ 4,000ms より短くなるので使わない（file-edge で 3,848ms）
    const durationMs = Number(/^ls（(\d+)ms/.exec(images)?.[1]);
    expect(durationMs).toBeGreaterThanOrEqual(3990);
    expect(durationMs).toBeLessThan(5900);
    // 書き出しにも pending が残らない
    /** @type {{items: Record<string, {state: string}>}} */
    const exported = await page.evaluate(EXPORTED);
    expect(Object.entries(exported.items).filter(([, v]) => v.state === 'pending')).toEqual([]);
  });

  test('open が返らない: 「印を書く」の結果（IndexedDB は時間切れ）を注記に出し、行は pending のまま残らない（AC-01）', async ({
    page,
    appUrl,
  }) => {
    test.setTimeout(45_000);
    await page.addInitScript(FAULTS.idbHang);
    await openSelftest(page, `${appUrl}?selftest=1`);
    await page.locator('button[data-action="mark-write"]').click();
    await expect.poll(() => page.evaluate(NOTE_TEXT), { timeout: 15_000 }).toMatch(
      /^印を書いた（kv 成功・IndexedDB 時間切れ: open が 2000ms で返らない）$/,
    );
    await expect.poll(() => pendingItems(page), { timeout: 15_000 }).toEqual([]);
    expect(await rowText(page, 'mark.kv')).toMatch(/^あり: /);
  });

  test('databases() が無く open が返らない: 印の行は時間切れ（ng）で決まる（AC-01・SPEC-02）', async ({ page, appUrl }) => {
    await page.addInitScript(FAULTS.idbHang);
    await page.addInitScript(FAULTS.noDatabases);
    await openSelftest(page, `${appUrl}?selftest=1`);
    expect(await pendingItems(page)).toEqual([]);
    expect(await rowState(page, 'mark.idb')).toBe('ng');
    expect(await rowText(page, 'mark.idb')).toBe('時間切れ: open が 2000ms で返らない');
  });

  test('databases() も open も返らない: 印の行は時間切れ（ng）で決まる（BREAK-02）', async ({ page, appUrl }) => {
    await page.addInitScript(FAULTS.idbHang);
    await page.addInitScript(FAULTS.databasesHang);
    await openSelftest(page, `${appUrl}?selftest=1`);
    expect(await pendingItems(page)).toEqual([]);
    expect(await rowState(page, 'mark.idb')).toBe('ng');
    expect(await rowText(page, 'mark.idb')).toBe('時間切れ: open が 2000ms で返らない');
  });

  test('deleteDatabase が返らない: 「印を消す」の結果（IndexedDB は時間切れ）を注記に出す', async ({ page, appUrl }) => {
    await page.addInitScript(FAULTS.deleteHang);
    await openSelftest(page, `${appUrl}?selftest=1`);
    await page.locator('button[data-action="mark-delete"]').click();
    await expect.poll(() => page.evaluate(NOTE_TEXT), { timeout: 10_000 }).toMatch(
      /^印を消した（kv 成功・IndexedDB 時間切れ: deleteDatabase が 2000ms で返らない）$/,
    );
    expect(await pendingItems(page)).toEqual([]);
  });
});

test('ボタンの処理の想定外の誤りは、注記に出し、__game.errors() に kind caught で残し、console.error にも出す（guidelines §5.6。SEC-03・SPEC-03）', async ({
  page,
  appUrl,
  guard,
}) => {
  guard.expectCaught('console', /注入した誤り/);
  await openSelftest(page, `${appUrl}?selftest=1`);
  await page.evaluate("Date.prototype.toISOString = function () { throw new TypeError('注入した誤り'); }");
  await page.locator('button[data-action="mark-write"]').click();
  await expect.poll(() => page.evaluate(NOTE_TEXT)).toBe('誤り: TypeError: 注入した誤り');
  /** @type {{kind: string, message: string}[]} */
  const errors = await page.evaluate('window.__game.errors()');
  expect(errors.map((e) => [e.kind, e.message])).toEqual([['caught', '自己診断のボタン mark-write: TypeError: 注入した誤り']]);
});

test('書き出しの storage の出来事は、ringline. の外のキーの名前を出さない（file:// ではほかの HTML と共通。SEC-04。Chromium）', async ({
  page,
  appUrl,
  browserName,
  context,
}) => {
  test.skip(browserName !== 'chromium' || appUrl.startsWith('file:'), '2 つのページの storage の出来事を http の Chromium で見る');
  await openSelftest(page, `${appUrl}?selftest=1`);
  const other = await context.newPage();
  await other.goto(appUrl);
  await other.evaluate("localStorage.setItem('otherapp.private-key-name', 'x'); localStorage.setItem('ringline.e2e', 'y')");
  await other.evaluate("localStorage.removeItem('otherapp.private-key-name'); localStorage.removeItem('ringline.e2e')");
  await other.close();
  await expect
    .poll(async () => {
      await page.locator('button[data-action="export"]').click();
      /** @type {{lifecycle: {log: {type: string, key?: string | null}[]}}} */
      const exported = await page.evaluate(EXPORTED);
      // 2 つ目のページの起動の kv の確かめ（ringline.probe の書きと消し）は数えない
      const keys = exported.lifecycle.log.filter((e) => e.type === 'storage').map((e) => e.key);
      return keys.filter((k) => k !== 'ringline.probe' && k !== 'ringline.img.__probe__');
    })
    .toEqual(['（ほかのキー）', 'ringline.e2e', '（ほかのキー）', 'ringline.e2e']);
});

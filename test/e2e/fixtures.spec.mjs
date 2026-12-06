// @ts-check
// 共通フィクスチャの壊し試験（T1_spec AC-T1a-09、QR-038: 網そのものを確かめる）。
// - test.fail(): わざと外部への要求・WebSocket・CSP 違反・pageerror・console の error を起こすと、網がテストを落とす。
// - 「確かめ」: 同じことを起こし、guard.expectCaught で「この網が捕まえた」ことを確かめる（落ちる理由が別の網で
//   ないことを見る。副作用のコンソールの誤りなどは guard.tolerate で許す）。
// 本物の dist は CSP で外部への要求も WebSocket も止まり route まで届かないので、要求・WebSocket の網の試験は bypassCSP で
// CSP を外して行う（CSP の網は CSP を付けたままの試験で確かめる）。
// 「止める」の確かめ（AC-03）: 名前を引けない example.invalid は route が無くても失敗するので、止めたかどうかを
// 見分けられない。そこで、届く宛先（E2E のサーバーの build-report.json。網が通すのは文書だけなので外部として数える）を
// fetch し、route が止めて reject になることを見る（route を外すと resolved になり、この試験が落ちる）。
// resource の網（AC-04）: Chromium は止めた画像も resource のエントリに残すので expectCaught で確かめる。WebKit は
// 止めた要求をエントリに残さないので tolerate にする。
// WebRTC の網（AC-T1c-17）: ページの中で new RTCPeerConnection() を呼ぶと、網の差し替えた関数が記録して投げる。投げた例外は
// ページの中で捕まえる（試験が落ちる理由を網の記録だけにするため）。CSP の connect-src は WebRTC を止めない。

import { expect, test, waitForMark } from './fixtures.mjs';

/**
 * 届く宛先を no-cors で fetch して、届いたか（resolved）止められたか（rejected）を返す式。
 * @param {string} url
 * @returns {string}
 */
const fetchOutcome = (url) =>
  `fetch(${JSON.stringify(url)}, { mode: 'no-cors', cache: 'no-store' }).then(() => 'resolved', () => 'rejected')`;

/** 外部の画像を読ませ、読み込みの成否が決まるまで待つ（止められれば error になる）。 */
const LOAD_EXTERNAL_IMAGE = `new Promise((resolve) => {
  const img = document.createElement('img');
  img.onload = () => resolve('load');
  img.onerror = () => resolve('error');
  img.src = 'https://example.invalid/ringline-e2e.png';
  document.body.append(img);
})`;

/** インラインのイベント属性を付けて押す（CSP の script-src で止まるはず）。 */
const RUN_INLINE_HANDLER = `(() => {
  const b = document.createElement('button');
  b.setAttribute('onclick', 'window.__e2eInline = 1');
  document.body.append(b);
  b.click();
  return window.__e2eInline === 1;
})()`;

/** 捕まえない例外を起こす。 */
const THROW_UNCAUGHT = `new Promise((resolve) => {
  setTimeout(() => { throw new Error('壊し試験の例外'); }, 0);
  setTimeout(() => resolve(true), 0);
})`;

/** WebSocket を開こうとする（網が横取りして閉じるので、close か error で終わる）。 */
const OPEN_WEBSOCKET = `new Promise((resolve) => {
  const ws = new WebSocket('wss://example.invalid/ringline-e2e');
  ws.onerror = () => resolve('error');
  ws.onclose = () => resolve('close');
  ws.onopen = () => resolve('open');
})`;

/** WebRTC の入口を呼ぶ（網が差し替えていれば投げるので、捕まえて結果だけを返す）。 */
const CALL_WEBRTC = `(() => {
  const out = [];
  for (const make of [() => new RTCPeerConnection(), () => new webkitRTCPeerConnection(), () => new RTCDataChannel()]) {
    try {
      make();
      out.push('created');
    } catch (e) {
      out.push(String(e && e.message));
    }
  }
  return out;
})()`;

/**
 * アプリを開いて起動を待つ。
 * @param {import('@playwright/test').Page} page
 * @param {string} appUrl
 */
async function openApp(page, appUrl) {
  await page.goto(appUrl);
  await waitForMark(page, 'app:ready');
}

test.describe('網: 外部への要求と WebSocket（CSP を外して route まで届かせる）', () => {
  test.use({ bypassCSP: true });

  test('確かめ: 外部への要求を記録し、resource の網も捕まえる（WebKit は resource にエントリが残らない）', async ({
    page,
    appUrl,
    guard,
    browserName,
  }) => {
    guard.expectCaught('external', /example\.invalid/);
    guard.tolerate('console', /example\.invalid|Failed to load resource/);
    if (browserName === 'webkit') guard.tolerate('resource', /example\.invalid/);
    else guard.expectCaught('resource', /example\.invalid/);
    await openApp(page, appUrl);
    expect(await page.evaluate(LOAD_EXTERNAL_IMAGE)).toBe('error');
  });

  test('確かめ: 届く宛先（文書の外の build-report.json）への要求を止めて記録する（route が無ければ届く。AC-03・05）', async ({
    page,
    appUrl,
    baseURL,
    guard,
  }) => {
    const target = new URL('/build-report.json', baseURL).href;
    guard.expectCaught('external', /\/build-report\.json$/);
    guard.tolerate('console', /build-report\.json|Failed to load resource/);
    guard.tolerate('resource', /\/build-report\.json$/); // resource の網は上の試験で確かめる
    await openApp(page, appUrl);
    expect(await page.evaluate(fetchOutcome(target))).toBe('rejected');
  });

  test('壊し試験: 外部への要求があるとテストが落ちる', async ({ page, appUrl }) => {
    test.fail();
    await openApp(page, appUrl);
    await page.evaluate(LOAD_EXTERNAL_IMAGE);
  });

  test('確かめ: WebSocket を横取りして記録し、つながない', async ({ page, appUrl, guard }) => {
    guard.expectCaught('websocket', /example.invalid/);
    await openApp(page, appUrl);
    expect(await page.evaluate(OPEN_WEBSOCKET)).not.toBe('open');
  });

  test('壊し試験: WebSocket があるとテストが落ちる', async ({ page, appUrl }) => {
    test.fail();
    await openApp(page, appUrl);
    await page.evaluate(OPEN_WEBSOCKET);
  });
});

test.describe('網: CSP 違反・pageerror・console の error（本物の dist のまま）', () => {
  test('待ち: 遅れて付く印も waitForMark で待てる（本番の CSP の下のポーリングで EvalError にならない。AC-02）', async ({
    page,
    appUrl,
  }) => {
    await openApp(page, appUrl);
    await page.evaluate("setTimeout(() => performance.mark('e2e:later'), 300)");
    await waitForMark(page, 'e2e:later');
    expect(await page.evaluate("performance.getEntriesByName('e2e:later').length")).toBe(1);
  });

  test('確かめ: インラインのイベント属性は CSP で止まり、違反を記録する', async ({ page, appUrl, guard }) => {
    guard.expectCaught('csp', /^script-src/);
    guard.tolerate('console', /Content.Security.Policy/i);
    await openApp(page, appUrl);
    expect(await page.evaluate(RUN_INLINE_HANDLER)).toBe(false);
  });

  test('壊し試験: CSP 違反があるとテストが落ちる', async ({ page, appUrl }) => {
    test.fail();
    await openApp(page, appUrl);
    await page.evaluate(RUN_INLINE_HANDLER);
  });

  test('確かめ: 捕まえない例外を pageerror として記録する', async ({ page, appUrl, guard }) => {
    guard.expectCaught('pageerror', /壊し試験の例外/);
    guard.tolerate('console', /壊し試験の例外/);
    await openApp(page, appUrl);
    await page.evaluate(THROW_UNCAUGHT);
  });

  test('壊し試験: pageerror があるとテストが落ちる', async ({ page, appUrl }) => {
    test.fail();
    await openApp(page, appUrl);
    await page.evaluate(THROW_UNCAUGHT);
  });

  test('確かめ: console.error を記録する', async ({ page, appUrl, guard }) => {
    guard.expectCaught('console', /壊し試験の console\.error/);
    await openApp(page, appUrl);
    await page.evaluate("console.error('壊し試験の console.error')");
  });

  test('壊し試験: console.error があるとテストが落ちる', async ({ page, appUrl }) => {
    test.fail();
    await openApp(page, appUrl);
    await page.evaluate("console.error('壊し試験の console.error')");
  });
});

test.describe('網: WebRTC（AC-T1c-17。本物の dist のまま）', () => {
  test('確かめ: RTCPeerConnection・webkitRTCPeerConnection・RTCDataChannel の呼び出しを記録し、作らせない', async ({
    page,
    appUrl,
    guard,
  }) => {
    guard.expectCaught('webrtc', /^RTCPeerConnection$/);
    guard.expectCaught('webrtc', /^webkitRTCPeerConnection$/);
    guard.expectCaught('webrtc', /^RTCDataChannel$/);
    await openApp(page, appUrl);
    expect(await page.evaluate(CALL_WEBRTC)).toEqual([
      'E2E の網: RTCPeerConnection は使わない',
      'E2E の網: webkitRTCPeerConnection は使わない',
      'E2E の網: RTCDataChannel は使わない',
    ]);
  });

  test('壊し試験: ページの中で new RTCPeerConnection() を呼ぶとテストが落ちる', async ({ page, appUrl }) => {
    test.fail();
    await openApp(page, appUrl);
    await page.evaluate("(() => { try { new RTCPeerConnection(); } catch { /* 網が投げる。落とすのは網の記録 */ } })()");
  });

  // 記録は呼ばれたときに Node の側へ送る（文書ごとの記録だけだと、読み直しと子の文書の分が網に届かない。SEC-01）
  test('壊し試験: 捕まえた後にページを読み直しても、テストが落ちる', async ({ page, appUrl }) => {
    test.fail();
    await openApp(page, appUrl);
    await page.evaluate("(() => { try { new RTCPeerConnection(); } catch { /* 網が投げる */ } })()");
    await page.reload();
    await waitForMark(page, 'app:ready');
  });

  test('壊し試験: about:blank の iframe の中で呼んで捕まえても、テストが落ちる', async ({ page, appUrl }) => {
    test.fail();
    await openApp(page, appUrl);
    await page.evaluate(`(() => {
      const f = document.body.appendChild(document.createElement('iframe'));
      try { new f.contentWindow.RTCPeerConnection(); } catch { /* 網が投げる */ }
    })()`);
  });

  test('確かめ: 読み直しの前の呼び出しと iframe の中の呼び出しを、両方とも記録する', async ({ page, appUrl, guard }) => {
    guard.expectCaught('webrtc', /^RTCPeerConnection$/);
    guard.expectCaught('webrtc', /^RTCDataChannel$/);
    await openApp(page, appUrl);
    await page.evaluate("(() => { try { new RTCPeerConnection(); } catch { /* 網が投げる */ } })()");
    await page.reload();
    await waitForMark(page, 'app:ready');
    await page.evaluate(`(() => {
      const f = document.body.appendChild(document.createElement('iframe'));
      try { new f.contentWindow.RTCDataChannel(); } catch { /* 網が投げる */ }
    })()`);
  });
});

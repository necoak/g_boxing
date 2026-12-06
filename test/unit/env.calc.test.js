// @ts-check
// platform/env.calc.js（03 §5.1 手順 1、guidelines §2.3・§2.5・§4.7・§6.2、T1_spec AC-T1c-03・04）。
// UA の表は、実在のブラウザが出す形を手で写したもの（版の数は代表の値）。期待は手で書く（判定の関数で作らない）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENV_FLAG_NAMES,
  applyEnvOverride,
  browserShortName,
  detectEnv,
  envDataset,
  hasQueryFlag,
  markWhere,
  parseUserAgent,
} from '../../src/platform/env.calc.js';

const UA = Object.freeze({
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1',
  ipadClassic:
    'Mozilla/5.0 (iPad; CPU OS 16_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.4 Mobile/15E148 Safari/604.1',
  // iPadOS の Safari と macOS の Safari は同じ UA（違いはタッチ点の数だけ）
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  macFirefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:128.0) Gecko/20100101 Firefox/128.0',
  macEdge:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  windowsChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  windowsEdge:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
  windowsFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0',
  lineIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.9.0',
  lineAndroid:
    'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.71 Mobile Safari/537.36 Line/14.9.0/IAB',
  instagramIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 334.0.4.32.98 (iPhone14,5; iOS 17_5; ja_JP; ja; scale=3.00; 1170x2532; 606458115)',
  instagramAndroid:
    'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.71 Mobile Safari/537.36 Instagram 334.0.0.42.95 Android (33/13; 420dpi; 1080x2400; Google; Pixel 7; panther; panther; ja_JP; 606458115)',
  facebookIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.40.97;FBBV/602446316;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.5;FBSS/3;FBID/phone;FBLC/ja_JP;FBOP/5]',
  wechatAndroid:
    'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36 XWEB/1160065 MMWEBSDK/20231202 MicroMessenger/8.0.47.2560(0x28002F30) WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64',
  // 以下は、アプリ内ブラウザの印を 1 つずつ確かめるための iOS の行（Android の行は '; wv)' も持つので、印を外しても
  // inApp が変わらない。BREAK-09）と、アプリの印の無い Android の WebView
  twitterIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Twitter for iPhone/10.48',
  // TikTok の古い iOS の形（musical_ly_<版>。BytedanceWebview の印が無い）
  tiktokIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_21.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/ja Region/JP ByteFullLocale/ja isDarkMode/0 WKWebView/1',
  kakaoIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.7.5',
  wechatIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.47(0x18002f2c) NetType/WIFI Language/zh_CN',
  androidWebView:
    'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.71 Mobile Safari/537.36',
  edgeAndroid:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0.0.0',
  edgeIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/126.2592.56 Mobile/15E148 Safari/605.1.15',
  // Macintosh で Version/・Safari/ を持つが、Chromium の印もある形（WebView の書き方。NOT_SAFARI の条件が効く行）
  macChromiumWithVersion:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Safari/537.36',
  // Macintosh で Safari/ はあるが Version/ が無い形（Safari と名乗らない埋め込み。Version/ の条件が効く行）
  macSafariTokenOnly:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Safari/605.1.15',
});

/** @param {boolean} ios @param {boolean} webkitItp @param {boolean} android @param {boolean} inApp */
const want = (ios, webkitItp, android, inApp) => ({ ios, webkitItp, android, inApp });

describe('env.calc: parseUserAgent の UA の表（AC-T1c-04。G0 r2 DATA-09）', () => {
  /** @type {[string, string, number, ReturnType<typeof want>][]} 名前・UA・タッチ点・期待 */
  const table = [
    ['iPhone の Safari', UA.iphoneSafari, 5, want(true, true, false, false)],
    ['iPhone の Chrome（CriOS も WebKit）', UA.iphoneChrome, 5, want(true, true, false, false)],
    ['iPad の古い UA（iPad を名乗る）', UA.ipadClassic, 5, want(true, true, false, false)],
    ['iPadOS の Safari（Macintosh かつタッチ点 5）', UA.macSafari, 5, want(true, true, false, false)],
    ['iPadOS の判定の下限: タッチ点 2 は iPad', UA.macSafari, 2, want(true, true, false, false)],
    ['macOS の Safari（タッチ点 0）', UA.macSafari, 0, want(false, true, false, false)],
    ['macOS の Safari（タッチ点 1 は iPad にしない）', UA.macSafari, 1, want(false, true, false, false)],
    ['macOS の Chrome', UA.macChrome, 0, want(false, false, false, false)],
    ['macOS の Firefox', UA.macFirefox, 0, want(false, false, false, false)],
    ['macOS の Edge', UA.macEdge, 0, want(false, false, false, false)],
    ['Android の Chrome', UA.androidChrome, 5, want(false, false, true, false)],
    ['Windows の Chrome', UA.windowsChrome, 0, want(false, false, false, false)],
    ['Windows の Edge', UA.windowsEdge, 0, want(false, false, false, false)],
    ['Windows の Edge（タッチの PC でも iPad にしない）', UA.windowsEdge, 10, want(false, false, false, false)],
    ['Windows の Firefox', UA.windowsFirefox, 0, want(false, false, false, false)],
    ['iPhone の LINE', UA.lineIos, 5, want(true, true, false, true)],
    ['Android の LINE（WebView）', UA.lineAndroid, 5, want(false, false, true, true)],
    ['iPhone の Instagram', UA.instagramIos, 5, want(true, true, false, true)],
    ['Android の Instagram', UA.instagramAndroid, 5, want(false, false, true, true)],
    ['iPhone の Facebook', UA.facebookIos, 5, want(true, true, false, true)],
    ['Android の WeChat', UA.wechatAndroid, 5, want(false, false, true, true)],
    ['iPhone の X（Twitter）', UA.twitterIos, 5, want(true, true, false, true)],
    ['iPhone の TikTok（musical_ly_<版> の形）', UA.tiktokIos, 5, want(true, true, false, true)],
    ['iPhone の KakaoTalk', UA.kakaoIos, 5, want(true, true, false, true)],
    ['iPhone の WeChat', UA.wechatIos, 5, want(true, true, false, true)],
    ["アプリの印の無い Android の WebView（'; wv)' だけ）", UA.androidWebView, 5, want(false, false, true, true)],
    ['Android の Edge（EdgA）', UA.edgeAndroid, 5, want(false, false, true, false)],
    ['iPhone の Edge（EdgiOS も WebKit）', UA.edgeIos, 5, want(true, true, false, false)],
    ['Macintosh で Version/ と Chrome/ を持つ形は Safari にしない', UA.macChromiumWithVersion, 0, want(false, false, false, false)],
    ['Macintosh で Version/ の無い Safari/ だけの形は Safari にしない', UA.macSafariTokenOnly, 0, want(false, false, false, false)],
    ['空の UA', '', 0, want(false, false, false, false)],
  ];
  for (const [name, ua, touchPoints, expected] of table) {
    test(`${name} → ios ${expected.ios}・webkitItp ${expected.webkitItp}・android ${expected.android}・inApp ${expected.inApp}`, () => {
      assert.deepEqual(parseUserAgent(ua, touchPoints), expected);
    });
  }

  test('文字列でない UA は空の UA と同じ（例外にしない）', () => {
    assert.deepEqual(parseUserAgent(/** @type {any} 異常系 */ (undefined), 0), want(false, false, false, false));
  });
});

/**
 * 判定の材料（既定はふつうの PC の http）。
 * @param {Partial<import('../../src/platform/env.calc.js').EnvInput>} over
 * @returns {import('../../src/platform/env.calc.js').EnvInput}
 */
const input = (over) => ({
  userAgent: UA.windowsChrome,
  maxTouchPoints: 0,
  isStandaloneDisplay: false,
  isNavigatorStandalone: false,
  isCoarsePointer: false,
  protocol: 'http:',
  isSecureContext: false,
  ...over,
});

describe('env.calc: detectEnv（03 §5.1 手順 1）', () => {
  test('PC の http: どれも false', () => {
    assert.deepEqual(detectEnv(input({})), {
      ios: false,
      webkitItp: false,
      android: false,
      standalone: false,
      inApp: false,
      touch: false,
      file: false,
      secureContext: false,
    });
  });

  test('ホーム画面の iPhone（navigator.standalone）の https: ios・webkitItp・standalone・touch・secureContext が true', () => {
    const env = detectEnv(
      input({ userAgent: UA.iphoneSafari, maxTouchPoints: 5, isNavigatorStandalone: true, protocol: 'https:', isSecureContext: true }),
    );
    assert.deepEqual(env, {
      ios: true,
      webkitItp: true,
      android: false,
      standalone: true,
      inApp: false,
      touch: true,
      file: false,
      secureContext: true,
    });
  });

  test('display-mode: standalone だけでも standalone、指のポインタだけでも touch', () => {
    const env = detectEnv(input({ isStandaloneDisplay: true, isCoarsePointer: true }));
    assert.equal(env.standalone, true);
    assert.equal(env.touch, true);
  });

  test('touch の下限: タッチ点 1 だけ（指のポインタでない）でも touch、タッチ点 0 なら false（BREAK-09）', () => {
    assert.equal(detectEnv(input({ maxTouchPoints: 1 })).touch, true);
    assert.equal(detectEnv(input({ maxTouchPoints: 0 })).touch, false);
  });

  test('file: で開くと file が true（https: や空の protocol では false）', () => {
    assert.equal(detectEnv(input({ protocol: 'file:' })).file, true);
    assert.equal(detectEnv(input({ protocol: 'https:' })).file, false);
    assert.equal(detectEnv(input({ protocol: '' })).file, false);
  });
});

describe('env.calc: applyEnvOverride（?debug=1 の __GAME_ENV__・debug.env。AC-T1c-03）', () => {
  const base = detectEnv(input({}));

  test('真偽値の項目だけを重ね、元のオブジェクトは変えない', () => {
    const out = applyEnvOverride(base, { ios: true, standalone: true });
    assert.equal(out.ios, true);
    assert.equal(out.standalone, true);
    assert.equal(out.android, false);
    assert.equal(base.ios, false);
    assert.notEqual(out, base);
  });

  test('知らない名前・真偽値でない値・継いだ名前は捨てる', () => {
    const inherited = Object.create({ ios: true });
    inherited.inApp = 'yes';
    const out = applyEnvOverride(base, inherited);
    assert.deepEqual(out, base);
    const out2 = applyEnvOverride(base, { lastExportAt: '2026-12-06', touch: 1, file: null, __proto__: { android: true } });
    assert.deepEqual(out2, base);
  });

  test('オブジェクトでない上書き（null・配列・文字列・undefined）は、同じ値の新しいオブジェクトを返す', () => {
    for (const bad of [null, [true], 'ios', undefined, 1]) {
      const out = applyEnvOverride(base, bad);
      assert.deepEqual(out, base, String(bad));
      assert.notEqual(out, base);
    }
  });

  test('false で上書きもできる（本物の true を偽装で false にする）', () => {
    const iphone = detectEnv(input({ userAgent: UA.iphoneSafari, maxTouchPoints: 5 }));
    assert.equal(applyEnvOverride(iphone, { ios: false }).ios, false);
  });
});

describe('env.calc: envDataset と ENV_FLAG_NAMES', () => {
  test('項目の名前は 8 つで、この順', () => {
    assert.deepEqual(ENV_FLAG_NAMES, ['ios', 'webkitItp', 'android', 'standalone', 'inApp', 'touch', 'file', 'secureContext']);
  });

  test("data-* の値は 'true'／'false' の文字列（dataset のキーの順は ENV_FLAG_NAMES と同じ）", () => {
    const env = applyEnvOverride(detectEnv(input({})), { ios: true, inApp: true });
    assert.deepEqual(envDataset(env), [
      ['ios', 'true'],
      ['webkitItp', 'false'],
      ['android', 'false'],
      ['standalone', 'false'],
      ['inApp', 'true'],
      ['touch', 'false'],
      ['file', 'false'],
      ['secureContext', 'false'],
    ]);
  });
});

describe('env.calc: hasQueryFlag（?debug=1・?selftest=1・&spike=1）', () => {
  test('name=1 があれば true（先頭の ? は有っても無くてもよい、ほかの項目と並んでもよい）', () => {
    assert.equal(hasQueryFlag('?debug=1', 'debug'), true);
    assert.equal(hasQueryFlag('debug=1', 'debug'), true);
    assert.equal(hasQueryFlag('?selftest=1&spike=1', 'spike'), true);
    assert.equal(hasQueryFlag('?a=2&debug=1&b', 'debug'), true);
  });

  test('値が 1 でない・値が無い・名前が違う・空は false', () => {
    assert.equal(hasQueryFlag('', 'debug'), false);
    assert.equal(hasQueryFlag('?', 'debug'), false);
    assert.equal(hasQueryFlag('?debug', 'debug'), false);
    assert.equal(hasQueryFlag('?debug=', 'debug'), false);
    assert.equal(hasQueryFlag('?debug=0', 'debug'), false);
    assert.equal(hasQueryFlag('?debug=true', 'debug'), false);
    assert.equal(hasQueryFlag('?debug=11', 'debug'), false);
    assert.equal(hasQueryFlag('?debugx=1', 'debug'), false);
    assert.equal(hasQueryFlag('?xdebug=1', 'debug'), false);
  });

  test('%xx は戻してから比べ、壊れた %xx は一致しないだけ（例外にしない）', () => {
    assert.equal(hasQueryFlag('?%64ebug=%31', 'debug'), true);
    assert.equal(hasQueryFlag('?debug=%E0%A4%A', 'debug'), false);
    assert.equal(hasQueryFlag('?de%ZZbug=1', 'debug'), false);
    assert.equal(hasQueryFlag('?a+b=1', 'a b'), true);
  });

  test('文字列でない問い合わせは false', () => {
    assert.equal(hasQueryFlag(/** @type {any} 異常系 */ (null), 'debug'), false);
  });
});

describe('env.calc: markWhere（保存領域の印の書いた場所。AC-T1c-14）', () => {
  const env = detectEnv(input({}));
  test("file: は 'file'（standalone より先）、ホーム画面は 'standalone'、http・https のタブは 'tab'、ほかは 'other'", () => {
    assert.equal(markWhere({ ...env, file: true, standalone: true }, 'file:'), 'file');
    assert.equal(markWhere({ ...env, standalone: true }, 'https:'), 'standalone');
    assert.equal(markWhere(env, 'https:'), 'tab');
    assert.equal(markWhere(env, 'http:'), 'tab');
    assert.equal(markWhere(env, 'blob:'), 'other');
  });
});

describe('env.calc: browserShortName（保存領域の印の browser。AC-T1c-14）', () => {
  /** @type {[string, string][]} */
  const table = [
    [UA.iphoneSafari, 'Safari'],
    [UA.macSafari, 'Safari'],
    [UA.iphoneChrome, 'Chrome（iOS）'],
    [UA.windowsChrome, 'Chrome'],
    [UA.androidChrome, 'Chrome'],
    [UA.windowsEdge, 'Edge'],
    [UA.macEdge, 'Edge'],
    [UA.edgeAndroid, 'Edge'],
    [UA.edgeIos, 'Edge'],
    [UA.androidWebView, 'Android WebView'],
    [UA.windowsFirefox, 'Firefox'],
    [UA.lineIos, 'LINE'],
    [UA.lineAndroid, 'LINE'],
    [UA.instagramIos, 'Instagram'],
    [UA.facebookIos, 'Facebook'],
    [UA.wechatAndroid, 'Android WebView'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/128.0 Mobile/15E148 Safari/605.1.15', 'Firefox（iOS）'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 OPR/111.0.0.0', 'Opera'],
    ['', 'other'],
  ];
  for (const [ua, name] of table) {
    test(`${name} ← ${ua.slice(0, 60) || '（空）'}`, () => {
      assert.equal(browserShortName(ua), name);
    });
  }

  test('文字列でない UA は other', () => {
    assert.equal(browserShortName(/** @type {any} 異常系 */ (42)), 'other');
  });
});

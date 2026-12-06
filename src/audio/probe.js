// @ts-check
// 音の確かめ（自己診断の「音」。T1_spec §3.1・§3.4・AC-T1c-15、03 §8.2、QR-010・S-6）。音の本体は T7。
// AudioContext は最初のタップ（ボタンの処理の中）で作って resume し、0.3 秒の試験音（正弦波 440Hz、0.01 秒のフェード
// イン・アウト、音量 0.2）を鳴らす。navigator.audioSession があれば type を 'playback' にしてからも鳴らせる（一度
// playback にすると、そのページでは戻らない）。statechange を時刻（performance.now() の秒）と state つきで最新 20 件記録し、
// 購読者に知らせる（着信の後などに、画面と書き出しをその場で更新するため）。音声ファイルは使わない（LINT-04）。
// 鳴らし終えたノードは切り離す。機能の有無は env.has（platform/env.js の機能検出。guidelines §2.3）で受け取る。

/** 試験音（AC-T1c-15 ①）。 */
export const TEST_TONE = Object.freeze({ frequencyHz: 440, durationSec: 0.3, fadeSec: 0.01, volume: 0.2 });
/** statechange の記録の件数（AC-T1c-15 ③）。 */
export const AUDIO_STATE_LOG_SIZE = 20;

/**
 * statechange の 1 件。
 * @typedef {{t: number, state: string}} AudioStateEntry  t は performance.now() の秒（小数 3 桁）
 */

/**
 * 音の確かめの結果（guidelines §5.3 の Result。reason は小文字の英単語の列挙、文は detail）。
 * @typedef {{ok: true, value: string} | {ok: false, reason: 'unavailable' | 'unknown', detail: string}} ToneResult
 *   value は鳴らした後の AudioContext の state
 */

/**
 * @typedef {object} AudioProbe
 * @property {boolean} isSupported          AudioContext がある
 * @property {boolean} hasAudioSession      navigator.audioSession がある
 * @property {() => Promise<ToneResult>} playTone          ① 鳴らす（タップの処理の中で呼ぶ）
 * @property {() => Promise<ToneResult>} playWithPlayback  ② playback にしてから鳴らす
 * @property {() => string} sessionType     audioSession.type の今の値（無ければ '未対応'）
 * @property {() => string} state           AudioContext の state（まだ作っていなければ '未作成'）
 * @property {() => AudioStateEntry[]} stateLog  statechange の記録の複製
 * @property {(listener: () => void) => () => void} onStateChange  statechange を知らせる（返す関数で外す）
 */

/**
 * 例外を短い説明にする。
 * @param {unknown} e
 * @returns {string}
 */
const describe = (e) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));

/**
 * 音の確かめを作る（AudioContext はまだ作らない）。
 * @param {Window} win
 * @param {() => number} now  performance.now()
 * @param {{audioContext: boolean, audioSession: boolean}} has  機能検出の結果（env.has）
 * @returns {AudioProbe}
 */
export function createAudioProbe(win, now, has) {
  const ctors = /** @type {{AudioContext?: typeof AudioContext, webkitAudioContext?: typeof AudioContext}} */ (
    /** @type {unknown} */ (win)
  );
  // 検出は env.has に任せ、ここは使う実体を取り出すだけ
  const Ctor = has.audioContext ? (ctors.AudioContext ?? ctors.webkitAudioContext) : undefined;
  const nav = /** @type {{audioSession?: {type: string}}} */ (/** @type {unknown} */ (win.navigator));
  /** @type {{type: string} | undefined} */
  const session = has.audioSession ? nav.audioSession : undefined;
  /** @type {AudioContext | null} */
  let ctx = null;
  /** @type {AudioStateEntry[]} */
  const log = [];
  /** @type {Set<() => void>} */
  const listeners = new Set();

  /** @returns {AudioContext} */
  const contextOf = () => {
    if (ctx) return ctx;
    if (!Ctor) throw new Error('AudioContext が無い');
    const created = new Ctor();
    created.addEventListener('statechange', () => {
      log.push({ t: Math.round(now()) / 1000, state: created.state });
      if (log.length > AUDIO_STATE_LOG_SIZE) log.splice(0, log.length - AUDIO_STATE_LOG_SIZE);
      for (const listener of listeners) listener();
    });
    ctx = created;
    return created;
  };

  /** @returns {Promise<ToneResult>} */
  const playTone = async () => {
    if (!Ctor) return { ok: false, reason: 'unavailable', detail: 'AudioContext が無い' };
    try {
      const audio = contextOf();
      // resume はタップの処理の中で呼ぶ（iOS の解除の条件）。待つのは呼んだ後
      const resumed = audio.resume();
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.value = TEST_TONE.frequencyHz;
      const t0 = audio.currentTime;
      const end = t0 + TEST_TONE.durationSec;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(TEST_TONE.volume, t0 + TEST_TONE.fadeSec);
      gain.gain.setValueAtTime(TEST_TONE.volume, end - TEST_TONE.fadeSec);
      gain.gain.linearRampToValueAtTime(0, end);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(t0);
      osc.stop(end);
      await resumed;
      return { ok: true, value: audio.state };
    } catch (e) {
      return { ok: false, reason: 'unknown', detail: describe(e) };
    }
  };

  return {
    isSupported: Boolean(Ctor),
    hasAudioSession: session !== undefined,
    playTone,
    async playWithPlayback() {
      if (!session) return { ok: false, reason: 'unavailable', detail: 'navigator.audioSession が無い' };
      try {
        session.type = 'playback';
      } catch (e) {
        return { ok: false, reason: 'unknown', detail: describe(e) };
      }
      return playTone();
    },
    sessionType: () => (session ? String(session.type) : '未対応'),
    state: () => (ctx ? ctx.state : '未作成'),
    stateLog: () => log.map((e) => ({ ...e })),
    onStateChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

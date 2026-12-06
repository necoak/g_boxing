// @ts-check
// ビルドの情報（T1_spec AC-T1c-16、03 §10.2）。tools/build.mjs の esbuild の define（__DEV__・__APP_VERSION__・
// __BUILD_TIME__）を読むのは、このファイルの 1 か所だけにする。型の宣言は src/types/globals.d.ts（declare const の 3 行）。
// 値は typeof で確かめてから使う: Node のユニットでは置き換わらない（識別子が無い）ので、下の決まった値になる。
// 値はそのまま出す（buildTime を作り直したり整えたりしない。整えるのは tools/build.mjs）。

/** Node のユニットなど、置き換わらないときの buildTime（tools/build.mjs が決められないときの値と同じ 0 秒）。 */
const UNBUILT_TIME = '1970-01-01T00:00:00.000Z';
/** 置き換わらないときの版（ビルドしていない印）。 */
const UNBUILT_VERSION = '0.0.0-unbuilt';

/** ビルドの情報。 */
export const BUILD_INFO = Object.freeze({
  /** 開発のビルドか（tools/build.mjs --dev）。 */
  isDev: typeof __DEV__ === 'boolean' ? __DEV__ : false,
  /** package.json の版（tools/build.mjs が src/config/version.js の APP_VERSION と食い違わないことを確かめる）。 */
  appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : UNBUILT_VERSION,
  /** ビルドの時刻（ISO 8601。SOURCE_DATE_EPOCH か、根の下を変えた最後のコミットの時刻か、0。今の時刻は使わない）。 */
  buildTime: typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__ : UNBUILT_TIME,
});

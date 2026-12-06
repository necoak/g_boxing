// @ts-check
// 保存の値（キーの名前・容量の上限・タイムアウト。値は guidelines §1.6。03 §1.3・§7.7・§9.1）。
// 持ち主は T4（guidelines §5.5）。
// 雛形は T1b（03 §1.3 のファイル分け。凍結点 F1）。値は持ち主のタスクが入れ、GDD・04 の節番号をコメントに書く
// （03 §13 規約 6、guidelines §5.5）。実行時に書き換えない（テストで差し替えるときは関数の引数で渡す）。
// T1c-1 が、プローブ・保存領域の印・スパイクのキーと DB の名前、IndexedDB の open の待ち時間を足した（T1_spec §3.1・
// AC-T1c-05・06・14、§3.4）。キーは必ず "ringline." で始める（file:// では保存領域がほかの HTML と共通。guidelines §2.4）。
// このファイルは純粋な層（LINT-08）なので、キーの名前に localStorage・indexedDB などの語を使わない（kv・idb と書く）。

/** 保存の値。 */
export const STORAGE = Object.freeze({
  /** kv（localStorage）のキー。 */
  kvKeys: Object.freeze({
    /** kv のプローブの試験用（プローブの後に必ず消す。AC-T1c-05）。 */
    probe: 'ringline.probe',
    /** 保存領域の印（自己診断のボタンを押したときだけ書く。S-2 の後片付けに巻き込まれないよう spike の外。AC-T1c-14）。 */
    mark: 'ringline.mark',
    /** ImageStore の ls の書き込みテスト（03 §7.7 の ls の置き場 ringline.img.<id> に、id __probe__。プローブの後に消す）。 */
    imageProbe: 'ringline.img.__probe__',
    /** スパイク S-2 の接頭辞（消すのは自分が書いたキーだけ。T1_spec §3.4）。 */
    spikePrefix: 'ringline.spike.',
  }),
  /** 製品の画像の DB（03 §7.7）。T1c-1 はプローブだけ（読み書きの本体は T6）。 */
  imageDb: Object.freeze({ name: 'ringline', version: 1, store: 'images', keyPath: 'id', probeId: '__probe__' }),
  /** 保存領域の印の DB（製品の ringline DB に書かない。AC-T1c-14）。 */
  markDb: Object.freeze({ name: 'ringline-mark', version: 1, store: 'mark', keyPath: 'id', recordId: 'mark' }),
  /** スパイク S-1 の DB（製品の DB と印の DB には触れない。T1_spec §3.4）。 */
  spikeDb: Object.freeze({ name: 'ringline-spike', version: 1, store: 'images', keyPath: 'id' }),
  /** IndexedDB の open を打ち切るまでの時間（iOS で初回の open が返らないことがある。03 §7.7、guidelines §4.6 S3）。 */
  idbOpenTimeoutMs: 2000,
  /** open に失敗・時間切れのときの再試行の回数（03 §7.7。1 回だけ）。 */
  idbOpenRetries: 1,
});

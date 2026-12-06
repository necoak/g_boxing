// @ts-check
// テストの入力を作る関数の置き場（guidelines §7.4: 既定値に上書きする形で作り、巨大な固定ファイルに頼らない。03 §1.3）。
// T1b は骨格だけ。T2a が makeBoxer()・makeMatchInput() を足す（T1_spec §2.6）。形の約束:
// - 引数は上書きする項目だけ（例 makeBoxer({style: 'OUT'})）。既定値は 03 §2 の型（src/core/types.js）に合う最小の値。
// - 乱数は使わない（決定的な既定値）。乱数が要る入力は、テストが createRng(固定のシード) を渡す。
// - 返すのは毎回新しいオブジェクト（テストの間で状態を共有しない。guidelines §7.4）。
// test/unit から import してよい（guidelines §5.2 の test/unit の行）。

export {};

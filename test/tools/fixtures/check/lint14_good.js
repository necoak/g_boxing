// @ts-check
// 説明: @ts-ignore は使わない（行の途中の言及は指示にならない）
const s = '// @ts-ignore';
// @ts-expect-error 理由: 型の定義が古い
const y = x.z;

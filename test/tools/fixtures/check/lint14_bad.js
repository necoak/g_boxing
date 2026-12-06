const x = 1; // 先頭に @ts-check が無い
// @ts-ignore
const y = x.z;
/* @ts-ignore */
const z = y;
/**
 * @ts-ignore
 */
const w = z;
/// @ts-ignore

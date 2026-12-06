// @ts-check
// export default はコメントの中なので当たらない
export function f() {
  return 'export default';
}
export { default as named } from './z.js';
const s = 'export { x as default }';

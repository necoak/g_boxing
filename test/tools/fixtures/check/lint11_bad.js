// @ts-check
export default function f() {}
const g = 1;
export { g as default };
console.log(g);
console['log'](g);
window.console.log(g);
globalThis.console.error(g);
console?.log(g);
export { default } from './y.js';
export * as default from './y.js';
export { g as 'default' };
export { default as named, g as other } from './z.js';

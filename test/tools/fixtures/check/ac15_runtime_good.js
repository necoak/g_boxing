// @ts-check
const r = new RegExp('\\d+');
const p = '\\p{L}';
const w = 'C:\\temp';
const q = '/\evil.example';
const s = '\\x5c\\x5cevil.example';
const t = tag`\x5c\x5cevil.example`;
const u = `\\d+${x}\\w`;

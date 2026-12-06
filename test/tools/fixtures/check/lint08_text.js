// @ts-check
const seg = new Intl.Segmenter('ja', { granularity: 'grapheme' });
const nfc = s.normalize('NFC');
const fmt = new Intl.DateTimeFormat('ja');

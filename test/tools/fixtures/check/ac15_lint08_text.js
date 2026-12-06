// @ts-check
const seg = new Intl.Segmenter(SEGMENTER_LOCALE, { granularity: 'grapheme' });
const nfc = s.normalize('NFC');
const col = new Intl.Collator('ja');
const r = Math.random();

// @ts-check
const a = h('input', { type: 'text', spellcheck: false, autocomplete: 'off', autocapitalize: 'off', maxLength: 16 });
const b = h('input', { spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', onInput: (e) => { set(e); } });
const c = h('input', { type: 'checkbox' });

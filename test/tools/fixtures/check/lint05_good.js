// @ts-check
// dblclick はコメントの中なので当たらない
el.addEventListener('contextmenu', (e) => e.preventDefault());
on(el, 'contextmenu', function (ev) { ev.preventDefault(); });
el.oncontextmenu = (e) => { e.preventDefault(); };
el.addEventListener('contextmenu', e => e.preventDefault());

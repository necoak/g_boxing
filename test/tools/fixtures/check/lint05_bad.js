// @ts-check
el.addEventListener('dblclick', onDouble);
el.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  openMenu();
});
el.oncontextmenu = showMenu;
el.ondblclick = f;
el.addEventListener('contextmenu', (e) => e.preventDefault() || openMenu());

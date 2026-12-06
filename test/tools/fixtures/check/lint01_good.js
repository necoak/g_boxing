// @ts-check
// LINT-01 に当たらないもの: コメントの中の https://example.com と fetch('x')、名前空間の URL、素の 'https:'、
// ほかのオブジェクトの open と open の宣言、reload、わり算、正規表現の "\/\/"。
/* fetch('https://example.com') */
const NS = 'http://www.w3.org/2000/svg';
const isSecure = location.protocol === 'https:';
const req = indexedDB.open('ringline', 1);
function open() { return 1; }
if (isSecure) location.reload();
const half = total / 2; // 半分
const slashes = /\/\//g;
// open という名前のメソッドの定義は、画面の遷移の open( ではない
const dialog = { open() { return 1; } };
class Panel {
  async open(id) {
    return id;
  }
}
// 名前空間の 3 つの URL、ほかのオブジェクトの open・location、location.hash は当たらない
const XL = 'http://www.w3.org/1999/xlink';
const XH = 'http://www.w3.org/1999/xhtml';
details.open = true;
const isOpen = dialog.open;
const w = window.opener;
state.location = here;
location.hash = '#top';
const re = /\d+\/\w+/;

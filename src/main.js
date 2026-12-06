// @ts-check
// エントリ。app/boot.js を呼ぶだけ（03 §1.3、guidelines §5.2 の依存方向）。

import { boot } from './app/boot.js';

boot(document, window);

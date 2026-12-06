# ADR-0006 外部通信ゼロと CSP（スクリプトはハッシュで許可）

- 状態: **承認**（2026-11-07）
- 決定者: テックリード
- 関連: 00「外部依存・外部通信なし」「外部送信はしない」、03 §5.6・§10.2、06 §9、guidelines §4.1・§4.2、QR-038

## 背景
- 00 は外部への送信をしないこと（特にユーザー画像）を求めている。テストで確かめるだけでなく、仕組みで止めたい。
- 単一 HTML なので、スクリプトとスタイルはインラインになる。
- 03 §5.6 の CSP は `script-src 'unsafe-inline'`。これだと、万一 HTML が注入された場合にインラインのイベント属性（`onerror=` など）が動く。

## 選択肢
| 案 | 評価 |
|---|---|
| A. CSP なし、検査だけ | 仕組みで止められない |
| B. 03 の CSP（`script-src 'unsafe-inline'`） | 外部通信は止まるが、注入されたインラインのハンドラは動く |
| C. `script-src 'sha256-…'`（ビルドで計算）＋`connect-src 'none'` など | **採用**。インラインの `<script>` 1 本だけが動く |

## 決定
- 本番の CSP（`<head>` の `<meta charset>` の次、どの script・style よりも前）:
```
default-src 'none'; script-src 'sha256-<ビルドで計算>'; style-src 'unsafe-inline'; img-src data: blob:;
font-src 'none'; connect-src 'none'; media-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none';
manifest-src data:; base-uri 'none'; form-action 'none'
```
- `tools/build.mjs` は、エスケープ後の最終的なスクリプトの本文から SHA-256 を計算して書く。`lint` は dist の CSP が本番の文字列と一致し、ハッシュが本文と合うことを検査する。
- `style-src` は `'unsafe-inline'` のままにする（部品が `style` 属性を使う。外部通信が塞がれているので CSS の注入の害は小さい）。
- 音は WebAudio の合成だけなので `media-src 'none'`。Worker は使わないので `worker-src 'none'`（使うときは本 ADR を改訂）。
- dev ビルドだけ、ライブリロード（SSE）のために `connect-src 'self'` とライブリロード用スクリプトのハッシュを足す。本番の dist にライブリロードが入っていないことを `lint` で検査する。
- 外部通信ゼロの確認は多層で行う: CSP（仕組み）、src と dist の静的検査、E2E の監視（`route` で中止して記録、`request`・`websocket`、`securitypolicyviolation`、リソースタイミング）、オフライン完走、実機の機内モード、コードレビュー（guidelines §4.1）。
- `<a href>` による外部へのページ移動は CSP では止まらないので、外部 URL の文字列と `window.open`・`location` への代入を静的検査で禁止する。
- メタの CSP では `frame-ancestors` を指定できない。守るべき操作が無いので受容する。

## 結果
- 良い点: 外部への通信と注入されたスクリプトの実行を、ブラウザ自体が止める。file:// でも効く。
- 悪い点: スクリプトを 1 文字でも変えるとハッシュが変わる → ビルドで自動計算するので手作業は無い。`eval`・`new Function` が使えない（使わない方針と一致）。
- 03 との関係: 03 §5.6 の CSP を置き換える（`script-src`・`media-src`・`worker-src` と dev 用の CSP。03 は改訂待ち）。

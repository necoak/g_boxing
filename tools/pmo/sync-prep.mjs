// PM 用: status.json をダッシュボードへ同期する際の dataset 更新ドキュメントを生成する
// 使い方: node tools/pmo/sync-prep.mjs <blobUrl> <outDir>
import fs from 'node:fs';
import path from 'node:path';
const [rawUrl, outDir] = process.argv.slice(2);
// Git Bash（MSYS）は '/_blob/..' を 'C:/Program Files/Git/_blob/..' に書き換えることがあるため、'/_blob/' 以降だけを使う
const blobUrl = rawUrl && rawUrl.includes('/_blob/') ? rawUrl.slice(rawUrl.indexOf('/_blob/')) : rawUrl;
if (!blobUrl || !outDir) { console.error('usage: sync-prep.mjs <blobUrl> <outDir>'); process.exit(1); }
if (!/^\/_blob\/[0-9a-f]{32}$/.test(blobUrl)) { console.error('invalid blob url: ' + rawUrl); process.exit(1); }
const status = JSON.parse(fs.readFileSync('docs/pmo/status.json', 'utf8'));
const now = new Date().toISOString();
fs.mkdirSync(outDir, { recursive: true });
for (const id of ['meta', 'steps', 'issues', 'gates', 'activity']) {
  const doc = {
    source: { kind: 'file', url: blobUrl, name: 'status.json', format: 'json' },
    updated: { at: status.meta.updatedAt, by: status.meta.updatedBy || 'PMO' },
    edit: { via: 'claude', at: now },
  };
  fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(doc));
}
console.log('prepared', status.meta.updatedAt, 'steps', status.steps.length, 'issues', status.issues.length);

// 打包與網頁部署要用的東西都還在：刪檔或換素材後，流程不會到雲端才失敗。
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const read = path => readFileSync(path, 'utf8');
const missing = paths => [...new Set(paths)].filter(path => !existsSync(path));

test('原始碼打包腳本列的必要檔案都存在（換手繪場景時，舊模型清單漏改，網頁部署會停在這一步）', () => {
  const script = read('scripts/package-source.ps1');
  const list = /\$required = @\(([^)]*)\)/.exec(script)[1].match(/'([^']+)'/g).map(item => item.slice(1, -1));
  assert.ok(list.length > 10);
  assert.deepEqual(missing(list.filter(path => !path.startsWith('dist/'))), []);
});

test('npm 指令和雲端流程呼叫的腳本都存在', () => {
  const texts = [read('package.json'), ...readdirSync('.github/workflows').map(name => read(`.github/workflows/${name}`))];
  assert.deepEqual(missing(texts.flatMap(text => [...text.matchAll(/scripts\/[\w-]+\.(?:mjs|cjs|js|py|sh|ps1|rb)/g)].map(match => match[0]))), []);
});

test('網頁版離線快取每一版各用各的名字，不會跟上一版混在一起', () => {
  const worker = read('public/sw.js'), build = read('scripts/write-precache.mjs');
  assert.equal(worker.split('v3-dev`').length, 2);
  assert.match(build, /replace\('v3-dev`'/);
  // 手機用的壓縮貼圖玩過一次就留著，離線時不用退回比較吃記憶體的那一份。
  assert.match(worker, /webp\|sbt\|/);
});

// R54 守門測試：畫面、語音和無障礙標籤不可以出現家長小孩看不懂的內部用語。
// 看的是「最後顯示的字」：程式裡的中文句子如果列在 i18n/zh-plain.js，就看換過的說法。
// 隱私權政策和支援頁是給家長查的正式說明，不在這支測試的範圍。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import * as i18n from '../../src/shared/i18n.js';
import { chineseFragments, htmlFragments } from '../helpers/i18n-scan.js';

const plain = i18n.plainChinese ?? (text => text); // 舊版沒有這一層，就照原句檢查
const read = path => readFileSync(path, 'utf8');
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name).replaceAll('\\', '/')]);
const text = piece => typeof piece === 'string' ? piece : piece.text ?? piece.value ?? '';

const INSIDER = /主線|獨立海岸|參照|傾角|本機|JSON|WebGL|HTTPS|瀏覽器|感測|參數|開源|授權|MIT\b|Blender|3D|三維|匯入|匯出|素材|模型|載入(?:失敗|未完成|遇到問題|\s*3D)|真實路線圖|重新整理|原創設定|教學模擬|裝置權限|方向存取|除錯|渲染|模組/;
const INSIDER_EN = /WebGL|HTTPS|JSON|open[- ]source|\bMIT\b|Blender|\b3D\b|sensor|browser|\breload\b|main (?:line|trip)|tilt data|device keyboard/i;
// 說明資料來源時的專有名詞，不是給小朋友讀的操作文字。
const SOURCE_NOTES = /^src\/games\/math\/(?:data\/|train-images|legacy-trains|rail-album)/;

const screens = [...files('src').filter(name => name.endsWith('.js') && !name.includes('/i18n/') && !SOURCE_NOTES.test(name)), 'index.html', 'car/index.html', 'train/index.html', 'flight/index.html'];

test('R54 no insider words reach a family: pages, buttons, messages, speech and labels', () => {
  const found = [];
  for (const file of screens) {
    const source = read(file), pieces = file.endsWith('.html') ? htmlFragments(source) : chineseFragments(source);
    for (const piece of pieces) { const shown = plain(text(piece).trim()); if (INSIDER.test(shown)) found.push(`${file}: ${shown}`); }
  }
  assert.deepEqual([...new Set(found)], []);
});

test('R54 the English screens avoid the same insider words', () => {
  const found = [];
  for (const file of files('src/shared/i18n').filter(name => /\/en-[a-z]+\.js$/.test(name))) {
    for (const match of read(file).matchAll(/^\s*(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"):\s*(.+?),?\s*$/gm)) if (INSIDER_EN.test(match[1])) found.push(`${file}: ${match[1]}`);
  }
  assert.deepEqual(found, []);
});

test('R54 every plain-words entry still matches a sentence in the code and has an English line', { skip: !existsSync('src/shared/i18n/zh-plain.js') }, async () => {
  const { default: list } = await import('../../src/shared/i18n/zh-plain.js');
  const code = files('src/games').filter(name => name.endsWith('.js')).map(read).join('\n') + read('car/index.html') + read('train/index.html') + read('flight/index.html');
  for (const [source, shown] of Object.entries(list)) {
    assert.ok(code.includes(source), `沒有地方用到這一句：${source}`);
    assert.doesNotMatch(shown, INSIDER, shown);
    assert.equal(i18n.t(source), shown);
  }
});

// 火車圖鑑：找照片時的查證紀錄曾經直接放進畫面（「來源明記…號牌可辨識，沒有誤用…」），小朋友看不懂。
test('圖鑑給小朋友看的話沒有照片查證用語，查證紀錄留在文件', () => {
  const { trains } = JSON.parse(readFileSync(new URL('../../src/games/math/data/trains.json', import.meta.url), 'utf8'));
  const inner = /來源|檔案|標題|說明明確|可辨識|可讀|可見|主體|圖檔|誤用|替代|借用|冒充|充當|分類一致|不作|示意|服務名稱，非|原圖|圖說|官方(?!公告)|實車編組|https?:|同型別名|觀光列車名稱|編組名稱/;
  const bad = trains.flatMap(t => [t.title || t.displayCardLabel || t.cardLabel, t.displayNote].filter(text => inner.test(text || '')).map(text => `${t.id}: ${text}`));
  assert.deepEqual(bad, []);
  for (const t of trains) for (const key of ['thumbnailUrl', 'modelEvidence', 'sha256', 'reason']) assert.equal(t.referencePhoto?.[key], undefined, `${t.id} 不用帶 ${key}`);
  const album = readFileSync(new URL('../../src/games/math/rail-album.js', import.meta.url), 'utf8');
  assert.doesNotMatch(album, /rail-caption/);
});

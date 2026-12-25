import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

const root = new URL('../../', import.meta.url);
const file = name => new URL(name, root);
const res = 'android/app/src/main/res';
const master = 'ios/App/App/Assets.xcassets/TransportIconV2.appiconset/TransportIconV2-1024.png';
const densities = [['ldpi', .75], ['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]];

async function rgba(path, size) {
  return sharp(readFileSync(file(path))).ensureAlpha().resize(size, size).raw().toBuffer();
}
function meanDiff(a, b) {
  let sum = 0, n = 0;
  for (let i = 0; i < a.length; i += 4) { if (a[i + 3] < 250 || b[i + 3] < 250) continue; sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); n += 3; }
  return sum / n;
}

test('R47 manifest still uses the shipped ic_transport_v2 icon (no launcher selector change)', () => {
  const manifest = readFileSync(file('android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android:icon="@mipmap\/ic_transport_v2"/);
  assert.match(manifest, /android:roundIcon="@mipmap\/ic_transport_v2"/);
});

test('每種螢幕密度的 ic_transport_v2 都是石虎圖示，畫布大小正確', async () => {
  for (const [density, scale] of densities) {
    const size = Math.round(48 * scale), canvas = Math.round(108 * scale), folder = `${res}/mipmap-${density}`;
    const icon = await sharp(readFileSync(file(`${folder}/ic_transport_v2.png`))).metadata();
    const front = await sharp(readFileSync(file(`${folder}/ic_transport_v2_foreground.png`))).metadata();
    assert.deepEqual([icon.width, icon.height, front.width, front.height], [size, size, canvas, canvas], density);
    assert.ok(meanDiff(await rgba(`${folder}/ic_transport_v2.png`, size), await rgba(master, size)) < 12, density);
  }
});

test('安裝包沒有多餘的東西：推播外掛、檔案分享入口、舊圖示、範本測試都不在', () => {
  const manifest = readFileSync(file('android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.doesNotMatch(manifest, /<provider|<uses-permission|<service|<receiver/);
  for (const path of ['android/build.gradle', 'android/app/build.gradle']) assert.doesNotMatch(readFileSync(file(path), 'utf8'), /com\.google\.gms|firebase|play-services|admob|analytics/i, path);
  assert.equal(existsSync(file(`${res}/mipmap-hdpi/ic_launcher.png`)), false);
  assert.equal(existsSync(file('ios/App/App/Assets.xcassets/AppIcon.appiconset')), false);
});

test('Android 用外距避開狀態列和鏡頭孔：WebView 設內距不會縮小網頁', () => {
  const activity = readFileSync(file('android/app/src/main/java/tw/mars/islandtransport/MainActivity.java'), 'utf8');
  assert.match(activity, /box\.setMargins\(safe\.left, safe\.top, safe\.right, safe\.bottom\)/);
  assert.doesNotMatch(activity, /view\.setPadding/);
});

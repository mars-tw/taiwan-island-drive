// 連點不能闖進下一個畫面；要快點的遊戲不能變慢。
import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldIgnore, controlKey, installTapGuard, stillTapping } from '../../src/shared/tap-guard.js';
const at = (time, x = 100, y = 100) => ({ x, y, time });

test('畫面換了，同一個位置接著點都不收，直到手停下來', () => {
  for (const gap of [120, 220, 320, 440, 600]) {
    let last = at(0);
    for (let n = 1; n < 8; n++) { const tap = at(n * gap); assert.equal(shouldIgnore(last, tap, { changed: true }), true, `${gap} 毫秒第 ${n + 1} 下`); last = tap; }
    assert.equal(shouldIgnore(last, at(last.time + 700), { changed: true }), false, '停一下再點就收');
  }
});
test('東西沒換、或點的是別的位置，再快都收', () => {
  assert.equal(shouldIgnore(at(0), at(80), { changed: false }), false);
  assert.equal(shouldIgnore(at(0), at(80, 160), { changed: true }), false);
  assert.equal(shouldIgnore(null, at(80), { changed: true }), false);
});
test('換到新的一頁：載入再久，剛出來那一下還是不收；隔很久才點、點別的位置都收', () => {
  const page = sincePage => ({ changed: true, otherPage: true, sincePage });
  assert.equal(shouldIgnore(at(0), at(3000), page(300)), true);
  assert.equal(shouldIgnore(at(0), at(3000), page(1500)), false);
  assert.equal(shouldIgnore(at(0), at(3000, 300), page(300)), false);
  assert.equal(shouldIgnore(at(0), at(60000), page(300)), false);
});
test('整個重畫的按鈕還認得；分車課每一步的「好了」算不同顆', () => {
  const button = (dataset, textContent = '', id = '') => ({ id, dataset, textContent, className: 'x' });
  assert.equal(controlKey(button({ load: '1' }, '1')), controlKey(button({ load: '1' }, '2')));
  assert.notEqual(controlKey(button({ dispatch: 'check' }, '去分車')), controlKey(button({ dispatch: 'check' }, '車廂分開')));
  assert.notEqual(controlKey(button({}, '下一關')), controlKey(button({}, '出發')));
  assert.equal(controlKey(null), '');
});

/** 假的畫面：點 a 會換成 b，換的時候手機忙 busy 毫秒，再隔 paint 毫秒才真的畫出來。連點 4 下，回傳哪些按鈕真的收到。 */
function play({ busy, paint, gap, swaps = true }) {
  const box = name => ({ id: name, dataset: {}, className: '', textContent: name, closest() { return this; } });
  const a = box('a'), b = box('b'), got = [], hear = {}, frames = [];
  let shown = a, now = 1000;
  const names = ['addEventListener', 'document', 'sessionStorage', 'requestAnimationFrame', 'performance'];
  const old = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('addEventListener', (type, fn) => { hear[type] = fn; });
  set('document', { elementFromPoint: () => shown });
  set('sessionStorage', { getItem: () => null, setItem() {} });
  set('requestAnimationFrame', fn => frames.push(fn));
  set('performance', { timeOrigin: 0, now: () => now });
  try {
    installTapGuard();
    const send = type => { let stopped = false; const target = shown; hear[type]({ type, target, clientX: 50, clientY: 50, timeStamp: now, isPrimary: true, button: 0, isTrusted: true, detail: 1, preventDefault() {}, stopImmediatePropagation() { stopped = true; } }); return stopped ? null : target; };
    let ready = Infinity;
    const draw = () => { while (frames.length) frames.shift()(); ready = Infinity; };
    for (let n = 0; n < 4; n++) {
      if (now >= ready) { const at = now; now = ready; draw(); now = at; }
      send('pointerdown'); now += 10;
      const hit = send('click');
      if (hit) { got.push(hit.id); if (hit === a && swaps) { shown = b; now += busy; ready = now + paint; } }
      now += gap;
    }
    // 看到新畫面、手也停了，再過 0.7 秒才點
    if (ready < Infinity) { now = Math.max(now, ready); const at = now; now = ready; draw(); now = at; }
    now += 700;
    send('pointerdown'); now += 10; const last = send('click'); if (last) got.push(`停手後 ${last.id}`);
  } finally { names.forEach((name, i) => old[i] ? Object.defineProperty(globalThis, name, old[i]) : delete globalThis[name]); }
  return got;
}
test('手機忙的時候，第二下落在新畫面還沒畫出來的空檔，也不能闖進去', () => {
  for (const busy of [0, 300, 900, 2000]) for (const paint of [16, 200, 700]) for (const gap of [90, 120, 220, 440])
    assert.deepEqual(play({ busy, paint, gap }), ['a', '停手後 b'], `忙 ${busy}、慢 ${paint}、間隔 ${gap}`);
});
test('畫面沒換的按鈕（裝箱、按數字），手機忙也一下都不少', () => {
  for (const gap of [60, 90, 220]) assert.deepEqual(play({ busy: 0, paint: 700, gap, swaps: false }), ['a', 'a', 'a', 'a', '停手後 a']);
});

test('返航、火車暫停：慢慢連點也只算第一下，手停了再按才算反悔', () => {
  for (const gap of [120, 440, 800, 1300]) { const again = stillTapping(); assert.equal(again(0), false); for (let n = 1; n < 8; n++) assert.equal(again(n * gap), true, `${gap} 毫秒第 ${n + 1} 下`); assert.equal(again(7 * gap + 1600), false); }
});

// 切到背景再回來、手機返回鍵、備份接回：每一條都對應一個玩家會遇到的錯。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNativeRuntime } from '../../src/shared/native.js';
import { STUDENT_KEY, readStudent, restoreStudentIfNewer, saveStudent, subscribeStudent, updateStudentSection } from '../../src/shared/student-save.js';

class FakeDialog extends EventTarget {
  constructor(name) { super(); this.name = name; this.open = true; this.closed = 0; }
  close() { this.open = false; this.closed++; }
  closest() { return this; }
}
function phone(dialogs = [], { game, top } = {}) {
  return {
    Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' }, innerWidth: 390, innerHeight: 844,
    document: { body: { dataset: game ? { game } : {} }, querySelectorAll: () => dialogs.filter(d => d.open), elementFromPoint: () => top || null, addEventListener() {} },
    location: { assign() {} }, speechSynthesis: { cancel() {} },
  };
}

test('切到背景只暫停，打開的畫面都留著（舊版會全部關掉，火車結算關掉後就卡住）', () => {
  const result = new FakeDialog('result'), lesson = new FakeDialog('lesson');
  let paused = false;
  const runtime = createNativeRuntime({ host: phone([result, lesson], { game: 'train' }), resolveGames: () => [] });
  runtime.registerGameLifecycle({ getState: () => ({ paused, completed: false }), pause: () => { paused = true; } });
  runtime.background(); runtime.foreground();
  assert.equal(paused, true);
  assert.deepEqual([result.closed, lesson.closed], [0, 0]);
});

test('返回鍵關最上面那一層，不會把底下的課關掉', async () => {
  const lesson = new FakeDialog('lesson'), passport = new FakeDialog('passport');
  // 護照先放進頁面、課程後放，但護照是後來才打開、疊在上面。
  const runtime = createNativeRuntime({ host: phone([passport, lesson], { top: passport }), resolveGames: () => [] });
  assert.equal(await runtime.handleBack(), 'dialog');
  assert.deepEqual([passport.open, lesson.open], [false, true]);
});

test('返回鍵交給畫面自己的 cancel 處理，畫面說不關就不關', async () => {
  const room = new FakeDialog('room'); let steps = 0;
  room.addEventListener('cancel', event => { event.preventDefault(); steps++; });
  const runtime = createNativeRuntime({ host: phone([room]), resolveGames: () => [] });
  assert.equal(await runtime.handleBack(), 'dialog');
  assert.deepEqual([steps, room.closed], [1, 0]);
});

test('首頁按返回鍵會離開遊戲，不會一直重新載入首頁', async () => {
  let home = 0, minimized = 0;
  const runtime = createNativeRuntime({ host: phone(), resolveGames: () => [], navigateHome: () => home++, loadPlugin: async () => ({ minimizeApp: async () => minimized++ }) });
  // 首頁上的數學課、安全課、海岸課都會登記自己能暫停。
  runtime.registerGameLifecycle({ getState: () => ({ paused: true }), pause() {} });
  assert.equal(await runtime.handleBack(), 'minimized');
  assert.deepEqual([home, minimized], [0, 1]);
});

test('火車結算一定有路可以離開', () => {
  const page = readFileSync(new URL('../../train/index.html', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../../src/games/train/main.js', import.meta.url), 'utf8');
  assert.match(page.slice(page.indexOf('id="result-dialog"'), page.indexOf('id="help-dialog"')), /id="result-home"/);
  assert.match(main, /result-dialog'\)\.addEventListener\('cancel'/);
});

test('手機備份比網頁存檔新就接回來；一樣新或比較舊就不動', () => {
  const map = new Map(); let full = false;
  globalThis.localStorage = { getItem: key => map.get(key) ?? null, setItem(key, value) { if (full) throw new Error('quota'); map.set(key, value); }, removeItem: key => map.delete(key) };
  let backup; const stop = subscribeStudent(value => { backup = value; });
  updateStudentSection('rewards', { car: 1 });
  full = true; updateStudentSection('rewards', { car: 9 }); // 存檔空間滿了，只有手機備份寫得進去
  assert.equal(backup.sections.rewards.car, 9);
  full = false;
  globalThis.localStorage = { ...globalThis.localStorage }; // 換頁：網頁存檔還停在舊的
  assert.equal(readStudent().sections.rewards.car, 1);
  assert.equal(restoreStudentIfNewer(backup), true);
  assert.equal(readStudent().sections.rewards.car, 9);
  // 網頁存檔整個不見、開頁時又先寫了一筆小紀錄，也要接得回來。
  const old = structuredClone(backup); map.clear(); globalThis.localStorage = { ...globalThis.localStorage };
  updateStudentSection('carPreferences', { map: 'coast' });
  assert.equal(restoreStudentIfNewer(old), true);
  assert.equal(readStudent().sections.rewards.car, 9);
  // 接回之後繼續玩，舊備份不能再蓋掉新進度。
  updateStudentSection('rewards', { car: 10 });
  assert.equal(restoreStudentIfNewer(old), false);
  assert.equal(readStudent().sections.rewards.car, 10);
  assert.equal(saveStudent(null), false);
  assert.ok(JSON.parse(map.get(STUDENT_KEY)).revision > old.revision);
  stop(); delete globalThis.localStorage;
});

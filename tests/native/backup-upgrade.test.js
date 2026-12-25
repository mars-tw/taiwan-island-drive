// 手機裡的備份第一次真的接上，最怕的是把孩子原本的進度蓋掉。每一種手機各走一次，用真的橋接程式和真的存檔程式。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { becomePhone } from '../helpers/phone-shell.js';

const KEY = 'island-transport:student:v2', LANGUAGE = 'island-transport:language:v1', OLD_SETTINGS = 'island-transport:settings:v1';
const phone = becomePhone({ platform: 'ios' });
class Shelf { // 網頁存檔；full 的時候跟空間滿了一樣寫不進去
  constructor(items = {}) { this.items = new Map(Object.entries(items)); this.full = false; }
  getItem(key) { return this.items.get(key) ?? null; }
  setItem(key, value) { if (this.full) throw new Error('quota'); this.items.set(key, String(value)); }
  removeItem(key) { this.items.delete(key); }
}
globalThis.localStorage = new Shelf();
const { createNativeRuntime } = await import('../../src/shared/native.js');
const { connectBackup } = await import('../../src/shared/backup.js');
const save = await import('../../src/shared/student-save.js');
const { setLanguage, getLanguage } = await import('../../src/shared/i18n.js');
const settle = (ms = 40) => new Promise(resolve => setTimeout(resolve, ms));

// 每打開一次 App 都是全新的一頁；這裡同一個行程開很多次，所以先把上一頁的訂閱收掉。
let stops = [];
async function connect(runtime) {
  for (const stop of stops.splice(0)) stop();
  return connectBackup(async options => { stops.push(await runtime.syncPreferences(options)); });
}
/** 打開 App：web 是網頁存檔，backup 是手機備份（字串原樣放進去）。 */
async function open({ web, backup, language, settings } = {}) {
  globalThis.localStorage = new Shelf({ ...(web ? { [KEY]: JSON.stringify(web) } : {}), ...(language ? { [LANGUAGE]: language } : {}) });
  for (const key of Object.keys(phone.store)) delete phone.store[key];
  if (backup !== undefined) phone.store[KEY] = typeof backup === 'string' ? backup : JSON.stringify(backup);
  if (settings) phone.store[OLD_SETTINGS] = JSON.stringify(settings);
  phone.failGet = phone.failSet = 0;
  const runtime = createNativeRuntime({ resolveGames: () => [], navigateHome() {} });
  const reload = await connect(runtime); await settle();
  return { reload, runtime, now: save.readStudent(), saved: phone.store[KEY] ? JSON.parse(phone.store[KEY]) : null };
}
const record = (revision, car, extra = {}) => ({ schemaVersion: 2, revision, sections: { rewards: { car, train: 0, flight: 0, best: {} }, ...extra } });
const cars = state => state?.sections.rewards?.car;

test('從 2.54.0 升上來，手機裡沒有備份：進度一筆不動，備份馬上補上，不用等下一顆星星', async () => {
  const web = record(120, 31, { safety: { completed: 2 }, railAlbum: { seen: ['700t'], stars: ['e5'] }, mathRoom: { ageBand: 'medium', stamps: { count: 4 } } });
  const { reload, now, saved } = await open({ web });
  assert.deepEqual(now, web); assert.deepEqual(saved, web); assert.equal(reload, false);
});

test('備份是空的，或只有空殼但編號很大：都不能蓋掉現在的進度，而且會換成現在的進度', async () => {
  for (const backup of [{ schemaVersion: 2, revision: 0, sections: {} }, { schemaVersion: 2, revision: 99999, sections: {} }, { schemaVersion: 2, revision: 99999, sections: { rewards: {}, safety: {} } }, '', 'null', '{}', '[]']) {
    const { reload, now, saved } = await open({ web: record(5, 8), backup });
    assert.equal(cars(now), 8, JSON.stringify(backup)); assert.equal(cars(saved), 8, JSON.stringify(backup)); assert.equal(reload, false);
  }
});

test('備份壞掉（寫到一半斷電）：當作沒有，用現在的進度重寫，之後照常備份', async () => {
  const { now, saved } = await open({ web: record(5, 8), backup: '{"schemaVersion":2,"revision":4,"sec' });
  assert.equal(cars(now), 8); assert.equal(cars(saved), 8);
  save.updateStudentSection('rewards', { car: 9 }); await settle();
  assert.equal(cars(JSON.parse(phone.store[KEY])), 9);
});

test('備份比較舊、現在的進度比較新：留新的，備份跟著更新', async () => {
  const { reload, now, saved } = await open({ web: record(50, 20), backup: record(3, 2) });
  assert.equal(cars(now), 20); assert.equal(cars(saved), 20); assert.equal(reload, false);
});

test('備份跟現在一樣：什麼都不動，也不會多寫一次', async () => {
  phone.calls.length = 0;
  const { reload, now } = await open({ web: record(7, 6), backup: record(7, 6) });
  assert.equal(cars(now), 6); assert.equal(now.revision, 7); assert.equal(reload, false);
  assert.equal(phone.calls.filter(c => c === 'Preferences.set').length, 0);
});

test('網頁存檔不見了，只剩備份：整份接回來，這一頁會重開一次', async () => {
  const backup = record(90, 44, { safety: { completed: 3 }, mathRoom: { stamps: { count: 9 } } });
  const { reload, now } = await open({ backup });
  assert.equal(reload, true); assert.deepEqual(now.sections, backup.sections); assert.ok(now.revision > backup.revision);
});

test('網頁存檔不見了，開頁時又先寫了一筆小紀錄：一樣接得回來，小紀錄也留著', async () => {
  const { now } = await open({ web: { schemaVersion: 2, revision: 1, sections: { carPreferences: { map: 'coast' } } }, backup: record(90, 44) });
  assert.equal(cars(now), 44); assert.deepEqual(now.sections.carPreferences, { map: 'coast' });
});

test('上次手機空間滿了，只有備份寫得進去：下次打開接回比較新的那份', async () => {
  const { runtime } = await open({ web: record(5, 8) });
  localStorage.full = true; save.updateStudentSection('rewards', { car: 12 }); await settle();
  assert.equal(cars(JSON.parse(phone.store[KEY])), 12);
  const backup = phone.store[KEY]; await runtime.dispose();
  const next = await open({ web: record(5, 8), backup });
  assert.equal(cars(next.now), 12); assert.equal(next.reload, true);
});

test('接回來以後繼續玩，再打開很多次，進度只會往前', async () => {
  let { now } = await open({ backup: record(90, 44) });
  for (let car = 45; car < 50; car++) {
    save.updateStudentSection('rewards', { car }); await settle(10);
    const next = await open({ web: JSON.parse(localStorage.getItem(KEY)), backup: phone.store[KEY] });
    assert.equal(cars(next.now), car); assert.equal(next.reload, false); ({ now } = next);
  }
  assert.equal(cars(now), 49);
});

test('讀不到備份的時候什麼都不寫，免得用空的把備份蓋掉；第二次讀到就正常', async () => {
  globalThis.localStorage = new Shelf(); phone.store[KEY] = JSON.stringify(record(90, 44)); phone.failGet = 2;
  const runtime = createNativeRuntime({ resolveGames: () => [], navigateHome() {} });
  await connect(runtime); save.updateStudentSection('carPreferences', { map: 'coast' }); await settle();
  assert.equal(cars(JSON.parse(phone.store[KEY])), 44, '備份還是原來那一份');
  globalThis.localStorage = new Shelf(); phone.failGet = 1;
  assert.equal(await connect(runtime), true); assert.equal(cars(save.readStudent()), 44);
});

test('備份寫不進去：遊戲照常玩，下一次有進度再補寫', async () => {
  const { runtime } = await open({ web: record(5, 8) }); phone.failSet = 1;
  save.updateStudentSection('rewards', { car: 9 }); await settle();
  assert.equal(runtime.getStatus().backup, 'failed'); assert.equal(cars(save.readStudent()), 9);
  save.updateStudentSection('rewards', { car: 10 }); await settle();
  assert.equal(runtime.getStatus().backup, 'saved'); assert.equal(cars(JSON.parse(phone.store[KEY])), 10);
});

test('第一次玩、什麼都還沒有：不會先寫一份空的備份', async () => {
  const { now, saved, reload } = await open();
  assert.deepEqual(now.sections, {}); assert.equal(saved, null); assert.equal(reload, false);
});

test('更新版 App 留下的備份看不懂：不接回，也不去蓋它', async () => {
  const future = JSON.stringify({ schemaVersion: 3, revision: 500, sections: { rewards: { car: 99 } } });
  const { now } = await open({ web: record(5, 8), backup: future });
  assert.equal(cars(now), 8); save.updateStudentSection('rewards', { car: 9 }); await settle();
  assert.equal(phone.store[KEY], future);
});

test('2.54.0 以前分開存的舊紀錄（還沒併進學生證）也會一起備份', async () => {
  globalThis.localStorage = new Shelf({ 'island-transport:rewards:v1': '{"car":3,"train":2,"flight":1,"best":{}}', 'island-transport:lobby-music:v1': 'off' });
  for (const key of Object.keys(phone.store)) delete phone.store[key]; phone.failGet = phone.failSet = 0;
  const runtime = createNativeRuntime({ resolveGames: () => [], navigateHome() {} });
  await connect(runtime); await settle();
  const saved = JSON.parse(phone.store[KEY]);
  assert.equal(cars(saved), 3); assert.equal(saved.sections.music, 'off');
});

test('語言和很舊的設定：家裡選過的留著，不見了才接回', async () => {
  for (const stop of stops.splice(0)) stop();
  setLanguage('en', { persist: false });
  await open({ web: record(5, 8), language: 'en' }); assert.equal(phone.store[LANGUAGE], '{"language":"en"}');
  for (const stop of stops.splice(0)) stop();
  setLanguage('zh-Hant', { persist: false }); await open({ web: record(5, 8) }); assert.equal(phone.store[LANGUAGE], undefined, '沒選過就不要替家裡決定');
  const kept = await open({ web: record(5, 8, { settings: { childMode: true, muted: false, quality: 'high' } }), settings: { muted: true } });
  assert.equal(kept.now.sections.settings.muted, false);
  const back = await open({ web: record(5, 8), settings: { muted: true } }); assert.equal(back.now.sections.settings.muted, true);
  assert.equal(getLanguage(), 'zh-Hant');
});

test('真的在 2.54.0 玩出來的存檔：升級、補備份、只剩備份接回，每一區都一樣', async () => {
  const real = JSON.parse(readFileSync(new URL('./fixtures/save-2.54.0.json', import.meta.url), 'utf8'));
  assert.ok(Object.keys(real.sections).length >= 12);
  const upgraded = await open({ web: real });
  assert.deepEqual(upgraded.now, real); assert.deepEqual(upgraded.saved, real);
  const back = await open({ backup: upgraded.saved });
  assert.equal(back.reload, true); assert.deepEqual(back.now.sections, real.sections);
});

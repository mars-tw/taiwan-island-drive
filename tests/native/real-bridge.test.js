// 2.3.0 到 2.54.0 的手機版，返回鍵、切背景、語音唸題目、進度備份、方向盤全部沒接上：
// 外掛是「什麼名字都答應」的代理物件，被 JavaScript 當成 Promise，永遠等不到。
// 這裡用真的 Capacitor 橋接程式和真的 registerPlugin 跑，舊寫法會卡住，新寫法每一個外掛都要真的呼叫得到。
// 換一份原始碼來跑：ISLAND_SRC=<資料夾>/src node --test tests/native/real-bridge.test.js（拿舊版跑會不過）
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { becomePhone, nativeMethods, VOICES } from '../helpers/phone-shell.js';

const source = process.env.ISLAND_SRC ? pathToFileURL(process.env.ISLAND_SRC + '/') : new URL('../../src/', import.meta.url);
const phone = becomePhone({ platform: 'android' });
const { createNativeRuntime } = await import(new URL('shared/native.js', source).href);
const settle = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));
const within = (promise, ms = 6000) => Promise.race([promise, settle(ms).then(() => 'STUCK')]);
const options = { resolveGames: () => [], language: () => 'zh-Hant', navigateHome() {} };
const orphans = []; // 舊寫法會留下沒人接的錯誤，跟真手機的紀錄一樣："App.then()" is not implemented
before(() => { process.removeAllListeners('unhandledRejection'); process.on('unhandledRejection', error => orphans.push(error.message)); });

test('先確認假手機夠像：舊寫法在這裡真的會卡住', async () => {
  const { App } = await import('@capacitor/app');
  assert.equal(await within(Promise.resolve().then(() => ({ plugin: App })).then(box => typeof box.plugin.addListener)), 'function');
  assert.equal(await within(import('@capacitor/app').then(m => m.App), 400), 'STUCK');
  assert.match(orphans.join(), /App\.then\(\)/);
});

test('App 外掛接得上：切背景、回來、返回鍵都收得到，沒事做時按返回會離開', async () => {
  let paused = 0;
  const state = { mode: 'playing' };
  const runtime = createNativeRuntime({ ...options, resolveGames: () => [{ game: { getState: () => state, pause() { state.mode = 'paused'; paused++; } } }] });
  assert.equal((await within(runtime.init())).lifecycle, 'bound');
  await settle();
  for (const name of ['appStateChange', 'pause', 'resume', 'backButton']) assert.equal(phone.listening(name), 1, name);
  phone.background(); assert.equal(paused, 1); assert.equal(runtime.getStatus().lifecycle, 'background');
  phone.foreground(); assert.equal(runtime.getStatus().lifecycle, 'foreground-paused');
  state.mode = 'playing'; phone.back(); assert.equal(paused, 2);
  phone.back(); await settle();
  assert.equal(phone.minimized, 1);
  await runtime.dispose(); await settle();
  for (const name of ['appStateChange', 'pause', 'resume', 'backButton']) assert.equal(phone.listening(name), 0, `${name} 要收乾淨`);
});

test('語音外掛接得上：用台灣中文唸題目，也停得下來', async () => {
  const runtime = createNativeRuntime(options);
  assert.equal((await within(runtime.speak('月台有幾位乘客？'))).spoken, true);
  assert.deepEqual(phone.spoken.at(-1).voice, 'zh-TW-local');
  await within(runtime.stopSpeech());
  assert.ok(phone.calls.includes('TextToSpeech.stop'));
  const english = createNativeRuntime({ ...options, language: () => 'en' });
  assert.equal((await within(english.speak('How many friends?'))).spoken, true);
  assert.equal(phone.spoken.at(-1).voice, 'en-US-local');
});

test('備份外掛接得上：讀得到也寫得進去', async () => {
  phone.store.demo = '{"stars":3}';
  const runtime = createNativeRuntime(options); let restored, write;
  await within(runtime.syncPreferences({ key: 'demo', read: () => null, update: value => { restored = value; }, subscribe: fn => { write = fn; return () => {}; } }));
  assert.deepEqual(restored, { stars: 3 });
  write({ stars: 4 }); await settle();
  assert.equal(phone.store.demo, '{"stars":4}');
});

test('方向盤外掛接得上：按了同意之後收得到手機的角度，也收得掉', async () => {
  const sensors = new Map(), samples = [];
  globalThis.DeviceOrientationEvent = { requestPermission: async () => 'granted' };
  globalThis.addEventListener = (name, fn) => sensors.set(name, fn); globalThis.removeEventListener = name => sensors.delete(name);
  const runtime = createNativeRuntime(options);
  assert.equal((await within(runtime.requestMotion())).granted, true);
  const stop = await within(runtime.subscribeMotion(sample => samples.push(sample)));
  assert.equal(typeof stop, 'function');
  sensors.get('deviceorientation')({ beta: 10, gamma: 20 });
  assert.deepEqual(samples, [{ beta: 10, gamma: 20 }]);
  await stop(); assert.equal(sensors.has('deviceorientation'), false);
});

test('程式裡叫到的每一個方法，手機那一頭的外掛原始碼真的都有', () => {
  const wanted = { App: ['minimizeApp'], Preferences: ['get', 'set'], TextToSpeech: ['getSupportedVoices', 'isLanguageSupported', 'speak', 'stop'] };
  for (const platform of ['android', 'ios']) {
    const have = nativeMethods(platform);
    for (const [plugin, methods] of Object.entries(wanted)) for (const method of methods) {
      if (platform === 'ios' && method === 'minimizeApp') continue; // iPhone 沒有返回鍵，也不能自己縮小
      assert.ok(have[plugin].includes(method), `${platform} ${plugin}.${method}`);
    }
  }
});

test('整個專案沒有別的地方把外掛直接從 Promise 傳出去', () => {
  const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(new URL(e.name + '/', dir)) : e.name.endsWith('.js') ? [new URL(e.name, dir)] : []);
  for (const url of files(source)) {
    const code = readFileSync(url, 'utf8'), name = decodeURIComponent(url.pathname);
    if (name.endsWith('/shared/native.js')) {
      const loaders = [...code.matchAll(/import\('(@capacitor[^']+)'\)\.then\(m=>([^)]*)\)?/g)];
      assert.equal(loaders.length, 4);
      for (const [, pack, body] of loaders) assert.match(body, /^\(\{plugin:m\.\w+\}/, `${pack} 要包一層再回傳`);
    } else assert.doesNotMatch(code, /@capacitor/, `${name} 不可以自己拿外掛，要經過 native.js`);
  }
});

test('Android 語音引擎比較慢才接上：第一句會等它，不會就這樣沒聲音', async () => {
  becomeSlow(900);
  const runtime = createNativeRuntime(options), start = Date.now();
  assert.equal((await within(runtime.speak('第一句'), 4000)).spoken, true);
  assert.ok(Date.now() - start >= 800);
});
function becomeSlow(ms) { const ready = Date.now() + ms, real = phone.voices; Object.defineProperty(phone, 'voices', { configurable: true, get: () => Date.now() < ready ? [] : real, set(v) { Object.defineProperty(phone, 'voices', { value: v, writable: true, configurable: true }); } }); }

test('手機沒有中文語音：告訴畫面要示範，不會靜靜地什麼都沒有；裝好語音回來就會唸', async () => {
  phone.voices = [VOICES.english, VOICES.online];
  const missing = [], runtime = createNativeRuntime(options);
  runtime.onSpeech?.({ unavailable: info => missing.push(info) });
  const result = await within(runtime.speak('月台有幾位乘客？', { help: 'demo' }), 4000);
  assert.deepEqual([result.spoken, result.reason], [false, 'no-local-chinese-voice']);
  assert.deepEqual(missing.map(m => [m.text, m.help]), [['月台有幾位乘客？', 'demo']]);
  phone.voices = [VOICES.english, VOICES.taiwan]; runtime.background(); runtime.foreground();
  assert.equal((await within(runtime.speak('再一次'))).spoken, true);
  assert.equal(missing.length, 1);
});

test('手機列出的聲音其實還沒下載好：換下一個可以唸的', async () => {
  const phone2 = becomePhone({ platform: 'android', voices: [{ ...VOICES.taiwan, voiceURI: 'not-installed' }, { ...VOICES.taiwan, voiceURI: 'installed' }], speakFails: ['not-installed'] });
  // 橋接是新的，但外掛的代理物件還是同一個，它會照樣走新的橋接。
  const runtime = createNativeRuntime({ ...options, loadPlugin: async () => ({ plugin: bridged('TextToSpeech') }) });
  assert.equal((await within(runtime.speak('換一個聲音'), 4000)).spoken, true);
  assert.equal(phone2.spoken.at(-1).voice, 'installed');
});
const bridged = name => new Proxy({}, { get: (_, method) => value => Capacitor.nativePromise(name, method, value) });

test('被下一句蓋過、或切到背景，不算唸不出來，不會跳出小手', async () => {
  const missing = [], runtime = createNativeRuntime({ ...options, loadPlugin: async () => ({ plugin: bridged('TextToSpeech') }) });
  runtime.onSpeech?.({ unavailable: info => missing.push(info) });
  const first = runtime.speak('第一句'), second = runtime.speak('第二句');
  assert.equal((await within(first)).spoken, false); await within(second);
  const third = runtime.speak('第三句'); runtime.background(); assert.equal((await within(third)).spoken, false);
  assert.deepEqual(missing, []);
});

test('整份跑完，沒有任何一個外掛又被當成 Promise', () => {
  assert.deepEqual(orphans.filter(message => /\.then\(\)/.test(message)).slice(1), []);
});

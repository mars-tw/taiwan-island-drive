// iPhone 走的是另一條橋（webkit.messageHandlers），再確認一次每個外掛都接得上。
import test from 'node:test';
import assert from 'node:assert/strict';
import { becomePhone, VOICES } from '../helpers/phone-shell.js';

// iPhone 的聲音清單前面混著一堆搞怪聲音，照順序挑會挑到機器人。
const robot = { lang: 'zh-TW', localService: true, name: 'Eddy', voiceURI: 'com.apple.eloquence.zh-TW.Eddy' };
const phone = becomePhone({ platform: 'ios', voices: [robot, VOICES.taiwan, VOICES.english] });
const { createNativeRuntime } = await import('../../src/shared/native.js');
const settle = (ms = 60) => new Promise(resolve => setTimeout(resolve, ms));
const options = { resolveGames: () => [], language: () => 'zh-Hant', navigateHome() {} };

test('iPhone：切背景、來電、回來都收得到，換頁時收乾淨', async () => {
  let paused = 0; const state = { paused: false, completed: false };
  const runtime = createNativeRuntime({ ...options, resolveGames: () => [{ game: { getState: () => state, pause() { state.paused = true; paused++; } } }] });
  assert.equal((await runtime.init()).lifecycle, 'bound'); await settle();
  phone.fire('appStateChange', { isActive: false }); assert.equal(paused, 1, '來電橫幅只有 appStateChange，也要停');
  phone.fire('appStateChange', { isActive: true }); assert.equal(state.paused, true, '回來不會自己動');
  await runtime.dispose(); await settle();
  assert.deepEqual(['appStateChange', 'pause', 'resume'].map(phone.listening), [0, 0, 0]);
});

test('iPhone：唸題目用系統的預設聲音，不照清單順序挑到搞怪聲音', async () => {
  const runtime = createNativeRuntime(options);
  assert.equal((await runtime.speak('月台有幾位乘客？')).spoken, true);
  const call = phone.calls.filter(name => name === 'TextToSpeech.speak').length;
  assert.equal(call, 1); assert.equal(phone.spoken.at(-1).asked, -1);
  assert.equal(phone.spoken.at(-1).lang, 'zh-TW');
});

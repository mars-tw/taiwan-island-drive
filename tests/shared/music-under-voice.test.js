// iPhone 不讓網頁調媒體音量，背景音樂以前會用全音量播，把教練說話蓋掉。
import test from 'node:test';
import assert from 'node:assert/strict';

class Player {
  constructor(src) { this.src = src; this.paused = true; this.level = 1; Player.all.push(this); }
  get volume() { return this.level; }
  set volume(value) { if (Player.adjustable) this.level = value; }
  async play() { this.paused = false; }
  pause() { this.paused = true; }
}
async function listen(adjustable) {
  Player.all = []; Player.adjustable = adjustable;
  const { installCoach, coach, stopCoach } = await import(`../../src/shared/coach.js?adjustable=${adjustable}`);
  const targets = { document: new EventTarget(), window: new EventTarget() };
  Object.assign(globalThis, { Audio: Player, document: Object.assign(targets.document, { hidden: false }), addEventListener: targets.window.addEventListener.bind(targets.window) });
  installCoach('car'); await Promise.resolve();
  const music = Player.all[0];
  targets.window.dispatchEvent(new Event('pointerdown'));
  assert.equal(music.paused, false, '點一下就有音樂');
  coach('car', true);
  const during = { paused: music.paused, volume: music.volume };
  stopCoach();
  const after = { paused: music.paused, volume: music.volume };
  for (const name of ['Audio', 'document', 'addEventListener']) delete globalThis[name];
  return { during, after };
}

test('不能調音量的 iPhone：教練說話時音樂先停，說完再繼續', async () => {
  const { during, after } = await listen(false);
  assert.equal(during.paused, true);
  assert.equal(after.paused, false);
});

test('能調音量的裝置：教練說話時音樂變小聲，不會斷掉', async () => {
  const { during, after } = await listen(true);
  assert.equal(during.paused, false);
  assert.ok(during.volume <= after.volume * .5);
});

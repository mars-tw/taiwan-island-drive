import { readSettings, subscribeSettings } from '../../shared/settings.js';
import { graph, wake, decode, audioState, freezeAudio, playBuffer } from './mixer.js';
import { SOUNDS, LOOPS } from './cues.js';
import NAMES from './sfx-list.js';

export { NAMES };
const buffers = new Map(), previous = new Map();
let muted = false, frozen = false, ready, total = 0;

/** 先讀每個動作的第一種聲音，再補齊變化，避免同時向 WebView 要上百個檔案。 */
async function preload(list) {
  const files = [0, 1, 2].flatMap(i => list.map(name => SOUNDS[name]?.files[i]).filter(Boolean));
  total = files.length;
  let next = 0;
  async function worker() {
    while (next < total) {
      const file = files[next++], buffer = await decode('sfx/' + file);
      if (buffer) buffers.set(file, buffer);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
}

export const sfx = {
  init(list = NAMES) {
    if (ready) return ready;
    muted = readSettings().muted;
    subscribeSettings(s => { muted = s.muted; });
    graph();
    return ready = preload(list);
  },
  wake,
  play(name, { rate = 1, pan = 0, volume = 1 } = {}) {
    if (muted || frozen || !Object.hasOwn(SOUNDS, name)) return null;
    const mix = graph();
    if (!mix || mix.ctx.state !== 'running') return null;
    const time = mix.ctx.currentTime, last = previous.get(name), cue = SOUNDS[name];
    if (last && time - last.time < Math.max(.12, cue.gap)) return null;
    const files = cue.files.filter(f => buffers.has(f) && f !== last?.file);
    // 缺兩個變化時，仍可使用唯一成功解碼的版本。
    const file = files.length ? files[Math.floor(Math.random() * files.length)] : last?.file;
    if (!file) return null;
    const handle = playBuffer('effects', name, buffers.get(file), { rate, pan, volume, voices: cue.voices });
    if (handle) previous.set(name, { file, time });
    return handle;
  },
  freeze(on) { frozen = on; freezeAudio(on); },
  state: () => ({ ...audioState(), loaded: buffers.size, have: total, muted }),
};

/** 每個場景只保留一段環境聲或引擎。離場時若還沒解完，解完也不播放。 */
export function loopSound(name, volume = 0) {
  const loop = LOOPS[name];
  let sound, disposed = false, rate = 1;
  const ready = decode('sfx/' + name + '.m4a').then(buffer => {
    if (disposed || !buffer) return;
    sound = playBuffer('loops', name, buffer, { loop, rate, volume: 0 });
    sound?.gain(volume);
  });
  return {
    ready,
    set(speed, level) {
      if (speed !== rate) { rate = speed; sound?.rate(rate); }
      if (level !== volume) { volume = level; sound?.gain(level); }
    },
    stop() { disposed = true; sound?.stop(); sound = null; },
  };
}

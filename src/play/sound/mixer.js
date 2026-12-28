// 音效、環境聲、配樂和過關樂共用同一個 AudioContext，iPhone 上也能分開調音量。
import { appUrl } from '../../shared/paths.js';
import { readSettings, subscribeSettings } from '../../shared/settings.js';

let mixer, frozen = false;
const active = new Set();
export const unit = n => Math.min(1, Math.max(0, n));
export const db = n => 10 ** (n / 20);
export function adjust(param, value, decay = .025) {
  param.setTargetAtTime(value, mixer.ctx.currentTime, decay);
}
export function graph() {
  if (mixer) return mixer;
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Audio) return null;
  try {
    const ctx = new Audio({ latencyHint: 'interactive' });
    const gain = out => { const node = ctx.createGain(); node.connect(out); return node; };
    const master = gain(ctx.destination);
    master.gain.value = readSettings().muted ? 0 : 1;
    const score = gain(master), reward = gain(master);
    score.gain.value = reward.gain.value = .25;
    mixer = { ctx, master, score, reward, effects: gain(master), loops: gain(master) };
    subscribeSettings(({ muted }) => {
      adjust(master.gain, muted ? 0 : 1, .008);
      if (muted) stopEffects();
    });
    return mixer;
  } catch { return null; }
}

export function wake() {
  const mix = graph();
  if (mix && !frozen && mix.ctx.state !== 'running') void mix.ctx.resume().catch(() => {});
}
export function freezeAudio(on) {
  frozen = on;
  if (!mixer) return;
  if (on) { stopEffects(); void mixer.ctx.suspend().catch(() => {}); }
  else wake();
}
function stopEffects() {
  for (const item of active) if (item.channel === 'effects' || item.channel === 'reward') item.stop();
}
export function audioState() {
  return { state: mixer?.ctx.state || 'none', frozen, playing: [...active].map(x => x.name) };
}

/** 只讀 App 內的檔案。缺件、解碼失敗或拿到 HTML 時保持安靜。 */
export async function decode(path) {
  const mix = graph();
  if (!mix) return null;
  try {
    const response = await fetch(appUrl('audio/' + path));
    if (!response.ok || !/audio|octet-stream/i.test(response.headers.get('content-type') || 'audio')) return null;
    return await mix.ctx.decodeAudioData(await response.arrayBuffer());
  } catch { return null; }
}

/** 配樂在淡接時也計入四聲上限。舊短音可以讓位，常駐循環不被按鈕聲中斷。 */
export function playBuffer(channel, name, buffer, { loop, rate = 1, pan = 0, volume = 1, voices = 4, ended } = {}) {
  const mix = graph();
  if (!buffer || !mix || mix.ctx.state === 'closed') return null;
  const { ctx } = mix;
  if (channel === 'effects') {
    const same = [...active].filter(x => x.name === name);
    if (same.length >= voices) same[0].stop();
  }
  if (active.size >= 4) {
    const list = [...active];
    const old = list.find(x => x.name === 'tap') || list.find(x => x.channel === 'effects')
      || list.find(x => x.fading) || (channel !== 'effects' && list.find(x => x.channel === 'reward'));
    if (!old) return null;
    old.stop();
  }
  const source = ctx.createBufferSource(), level = ctx.createGain();
  const stereo = pan && ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  source.buffer = buffer;
  source.playbackRate.value = rate;
  level.gain.value = unit(volume);
  source.connect(level);
  if (stereo) {
    stereo.pan.value = Math.max(-1, Math.min(1, pan));
    level.connect(stereo); stereo.connect(mix[channel]);
  } else level.connect(mix[channel]);
  if (loop) {
    source.loop = true;
    source.loopStart = loop.pad;
    source.loopEnd = loop.pad + loop.seconds;
  }
  function release() {
    if (!active.delete(item)) return;
    source.onended = null;
    source.disconnect(); level.disconnect(); stereo?.disconnect();
    ended?.();
  }
  const item = {
    channel, name,
    rate(v) { adjust(source.playbackRate, v, .12); },
    gain(v) { adjust(level.gain, unit(v), .055); },
    fade(target, seconds) {
      const now = ctx.currentTime, param = level.gain;
      const here = param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(here, now);
      param.linearRampToValueAtTime(unit(target), now + seconds);
      if (!target) { item.fading = true; source.stop(now + seconds); }
    },
    stop() { if (active.has(item)) { source.stop(); release(); } },
  };
  source.onended = release;
  active.add(item);
  source.start(ctx.currentTime, loop?.pad || 0);
  return item;
}

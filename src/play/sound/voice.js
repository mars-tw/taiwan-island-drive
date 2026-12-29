// 阿路說話。先找錄好的檔，沒有就用手機自己的聲音念；都沒有就讓小手示範。
import { appUrl } from '../../shared/paths.js';
import { getLanguage, localized, onLanguageChange } from '../../shared/i18n.js';
import { readSettings, subscribeSettings } from '../../shared/settings.js';
import { speakNative, stopNativeSpeech, onNativeSpeech } from '../../shared/native.js';
import { bus } from '../bus.js';
import AUDIO from './audio-list.js';

const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** 12 → 十二、2 接量詞 → 兩。 */
export function zhNumber(n, unit = false) {
  n = Math.round(Number(n) || 0); if (n === 2 && unit) return '兩'; if (n < 0 || n > 999) return String(n);
  if (n < 10) return DIGITS[n]; if (n < 20) return `十${n % 10 ? DIGITS[n % 10] : ''}`;
  if (n < 100) return `${DIGITS[Math.floor(n / 10)]}十${n % 10 ? DIGITS[n % 10] : ''}`;
  const r = n % 100; return `${n >= 200 && n < 300 && unit ? '兩' : DIGITS[Math.floor(n / 100)]}百${r ? (r < 10 ? `零${DIGITS[r]}` : r < 20 ? `一${zhNumber(r)}` : zhNumber(r)) : ''}`;
}
/** 台詞裡的 {n:箱}、{n:crate|crates}、{n}。 */
export function fill(text, params = {}, lang = 'zh') {
  return text.replace(/\{(\w+)(?::([^}]*))?\}/g, (whole, name, unit) => {
    const v = params[name]; if (v === undefined || v === null) return ''; if (typeof v !== 'number') return String(v);
    if (lang === 'en') { if (!unit) return String(v); const [one, many = one] = unit.split('|'); return `${v} ${v === 1 ? one : many}`; }
    if (lang === 'ja' || lang === 'ko') return String(v) + (unit || '');
    return zhNumber(v, !!unit) + (unit || '');
  });
}
const lines = new Map();
export function addLines(table) { for (const [key, line] of Object.entries(table)) lines.set(key, line); }
export const hasLine = key => lines.has(key);
const speechKey = () => getLanguage().replace(/^zh-Hant$/, 'zh');
export const lineText = (key, params, lang = speechKey()) => {
  const line = lines.get(key);
  if (!line) return '';
  const template = localized(line.zh, line.en, lang);
  return fill(template, params, lang);
};
/** 大概要講多久，靜音時場景照樣等得到。 */
export const guess = (text, lang) => 420 + (lang === 'en' ? text.length * 62 : text.length * 190);


const recorded = new Map(Array.isArray(AUDIO) ? AUDIO.map(path => [path, path]) : Object.entries(AUDIO));
/** 先找完整的一句，再找分段。只能接上同一種語言和同一個數量的錄音。 */
export function recordingsFor(key, params, lang, clips = recorded) {
  const n = params?.n, whole = lang + '/' + key + (n == null ? '' : '-' + n);
  if (clips.has(whole)) return [clips.get(whole)];
  if (lang === 'zh' && n == null && clips.has(key)) return [clips.get(key)];
  if (n == null) return [];
  const unit = /\{n:([^}|]+)/.exec(lines.get(key)?.zh || '')?.[1];
  const prefix = clips.get(lang + '/' + key + '.a'), suffix = clips.get(lang + '/' + key + '.b');
  const number = clips.get(lang + '/unit/' + unit + '-' + n);
  return number && (prefix || suffix) ? [prefix, number, suffix].filter(Boolean) : [];
}

let current = null, speaking = false, frozen = false, onDuck = () => {};
const listeners = new Set();
function state(on) {
  if (speaking === on) return;
  speaking = on; onDuck(on);
  for (const fn of listeners) fn(on);
}
const quiet = { spoken: false, backend: 'none' };
function finish(job) {
  if (current !== job) return;
  current = null; job.cancel?.(); job.end(); state(false);
}
/** 換題、切到背景和靜音時立刻結束等待。外掛或音檔沒有回應時也能往下玩。 */
function wait(job, ms, work, fallback) {
  return new Promise(resolve => {
    let timer, finished = false;
    const close = result => {
      if (finished) return;
      finished = true; clearTimeout(timer); job.cancel = null; resolve(result);
    };
    job.cancel = () => close(quiet);
    timer = setTimeout(() => close(fallback), ms);
    work?.then(close, () => close(fallback));
  });
}
async function playFile(job, path) {
  if (typeof Audio === 'undefined') return false;
  let audio;
  try {
    audio = new Audio(appUrl('audio/coach/' + path + '.m4a'));
    const playback = new Promise(resolve => {
      audio.onplaying = () => { if (current === job) state(true); };
      audio.onended = () => resolve({ spoken: true });
      audio.onerror = () => resolve(quiet);
      audio.play().catch(() => resolve(quiet));
    });
    return (await wait(job, 30000, playback, quiet)).spoken;
  } catch { return false; }
  finally {
    if (audio) { audio.onended = audio.onerror = audio.onplaying = null; audio.pause(); }
  }
}

async function narrate({ key, text, lang, paths, options }) {
  voice.stop();
  if (frozen || (!text && !paths.length)) return quiet;
  const settings = readSettings(), ms = guess(text, lang), job = { key, text };
  current = job; job.done = new Promise(end => { job.end = end; });
  bus.emit('say', { key, text });
  try {
    if (settings.muted || settings.voice === false) {
      if (key) await wait(job, ms, null, quiet);
      return quiet;
    }
    if (paths.length) {
      let ok = true;
      for (const path of paths) {
        if (current !== job) return quiet;
        if (!await playFile(job, path)) { ok = false; break; }
      }
      if (ok) return { spoken: true, backend: 'recorded' };
      if (current !== job) return quiet;
      state(false);
    }
    const started = performance.now(), timeout = { ...quiet, reason: 'speech-timeout' };
    const { demo, ...speech } = options;
    const result = text
      ? await wait(job, ms + 4500, speakNative(text, { rate: .88, pitch: 1.02, volume: .84, ...speech }), timeout)
      : { ...quiet, reason: 'recording-unavailable' };
    if (current !== job) return quiet;
    if (result === timeout) void stopNativeSpeech();
    if (!result.spoken && result.reason) {
      state(false);
      bus.emit('speech-unavailable', { key, text, reason: result.reason });
      demo?.();
    }
    // 瀏覽器語音會立刻回來，數數時要給孩子時間聽完。手機會等真正唸完才回來。
    const remaining = ms - (performance.now() - started);
    if (remaining > 0 && result.backend !== 'native-local' && (key || result.spoken)) await wait(job, remaining, null, quiet);
    return result;
  } finally { finish(job); }
}

export const voice = {
  init({ duck } = {}) {
    if (duck) onDuck = duck;
    onNativeSpeech({ start: () => { if (current) state(true); } });
    onLanguageChange(() => voice.stop());
    subscribeSettings(s => { if (s.muted || s.voice === false) voice.stop(); });
  },
  async say(key, params = {}, { force = false, demo, fallbackText } = {}) {
    const lang = speechKey();
    const text = lineText(key, params, lang) || localized(fallbackText || '');
    if (current?.key === key && current.text === text && !force) return false;
    const paths = recordingsFor(key, params, lang);
    if (!text && !paths.length) { console.warn('沒有這句台詞：' + key); demo?.(); return false; }
    const result = await narrate({ key, text, lang, paths, options: { demo } });
    return result.spoken;
  },
  /** 動態題目和圖鑑。沒有可用的語音時，demo 可以直接示範當前步驟。 */
  read(text, options = {}) {
    return narrate({ key: null, text: localized(String(text || '').trim()), lang: speechKey(), paths: [], options });
  },
  stop() { if (current) finish(current); void stopNativeSpeech(); },
  busy: () => !!current,
  done: () => current?.done || Promise.resolve(),
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  freeze(on) { frozen = on; if (on) voice.stop(); },
  text: lineText, has: hasLine,
};

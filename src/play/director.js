// 導演：現在在哪個場景、怎麼換場、房子和返回鍵去哪裡、切背景怎麼停。
import { createStage, readView } from './stage/stage.js';
import { createInput, dropFingers } from './stage/input.js';
import { createFx } from './stage/fx.js';
import { art } from './stage/art.js';
import { createHud } from './hud.js';
import { createHand } from './hand.js';
import { createCoach } from './coach.js';
import { createCelebrate } from './celebrate.js';
import { createRest } from './rest.js';
import { createTransitions, COVER_ART } from './transitions.js';
import { sfx } from './sound/sfx.js';
import { voice } from './sound/voice.js';
import { music } from './sound/music.js';
import { buzz } from './sound/haptics.js';
import { progress } from './progress.js';
import { bus } from './bus.js';

// 場景自己找，檔案路徑就是代號。不經過 Vite 的測試用 useScenes() 給。
let files = import.meta.env ? import.meta.glob(['./scenes/**/*.js', '!./scenes/**/*.wip.js']) : {};
export const SCENES = Object.keys(files).map(p => p.slice('./scenes/'.length, -3));
export function useScenes(map) { files = map; SCENES.splice(0, SCENES.length, ...Object.keys(map).map(p => p.slice('./scenes/'.length, -3))); }
export const hasScene = id => SCENES.includes(id);
const MAX_WAIT = 3000;
const later = ms => new Promise(done => setTimeout(done, ms));

/** 房子點了去哪裡：小遊戲回數學小火車，其他回小島。 */
export const parentOf = id => (id.startsWith('game/') ? 'mathtrain' : 'island');
/** 點房子會先「停一下」的地方：三種駕駛和海岸課。 */
export const pausesFirst = id => id.startsWith('ride/') || id.startsWith('lesson/');
export const viaFor = (id, from) => (id === 'island' ? 'cloud' : ['backpack', 'roundhouse', 'grownups'].includes(id) || id.startsWith('backpack/') ? 'door' : id === 'trip' ? 'sail' : from?.startsWith?.('game/') ? 'train' : 'train');

export function createDirector(root) {
  let now = null, busy = false, paused = false, next = null, leaving = 0, awake = null, clock = 0; const troubles = [], times = [];
  const modules = new Map(), covers = createTransitions(root);
  const rest = createRest(root, { voice });
  const load = id => { if (!modules.has(id)) modules.set(id, files[`./scenes/${id}.js`]().catch(error => { modules.delete(id); throw error; })); return modules.get(id); };
  const packsOf = (mod, params) => ['common/hud', 'common/hand', 'common/puffs', 'common/digits', 'party/bits', 'island/acts', ...((typeof mod.packs === 'function' ? mod.packs(params) : mod.packs) || []).flatMap(p => (p === 'coach' ? ['coach/coach-idle', 'coach/coach-talk', 'coach/coach-point', 'coach/coach-think','coach/coach-cheer'] : [p]))];

  async function build(id, params) {
    const mod = await load(id), stage = createStage(root, { name: id, index: 10 }); stage.hide(true);
    try {
      const input = createInput(stage), fx = createFx(stage), hand = createHand(stage), scene = { id, params, mod, stage, input, api: {} };
      const coach = createCoach({ stage, input, voice, hand, progress, sfx, id }), hud = createHud(stage, input, { onHouse: () => director.house() });
      await Promise.race([art.load(packsOf(mod, params), stage.owner), later(MAX_WAIT)]);
      scene.coach = coach; scene.hand = hand; scene.celebrate = createCelebrate({ stage, hud, voice, coach, progress });
      const ctx = { id, stage, input, fx, sfx, voice, coach, hand, hud, progress, music, bus, buzz, rest, go: director.go, back: director.back, preload: director.preload, warm: director.warm, trouble: director.trouble, troubles, params, celebrate: scene.celebrate };
      const api = await Promise.race([mod.create(ctx), later(MAX_WAIT + 1500).then(() => { throw new Error(`${id} 太久沒擺好`); })]);
      scene.api = api || {}; if (mod.house !== false && !['island', 'opening'].includes(id)) hud.showHouse(mod.house || {});
      return scene;
    } catch (error) { stage.destroy(); throw error; }
  }
  function drop(scene) { if (!scene) return; try { scene.api.leave?.(); } catch (error) { console.error(error); } scene.coach?.destroy(); scene.hand?.destroy?.(); scene.stage.destroy(); }
  async function keepAwake(on) { try { if (on && !awake) awake = await navigator.wakeLock?.request('screen'); else if (!on && awake) { const lock = awake; awake = null; await lock.release(); } } catch { awake = null; } }

  const director = {
    /** 換到另一個場景。沒有這個場景（還沒做好）就回傳 false，阿路說一聲。 */
    async go(id, params = {}, { via = null } = {}) {
      const soon = () => { void voice.say('home/soon', {}, { force: true }); return false; };
      if (!hasScene(id)) return soon();
      if (!busy) try { const mod = await load(id); if (mod.needs?.some(key => !art.has(key))) return soon(); } catch (error) { director.trouble(id, error); return soon(); }
      if (busy) { next = [id, params, { via }]; return true; }
      busy = true; const from = now, t0 = performance.now(), want = via || viaFor(id, from?.id), look = art.ready(COVER_ART[want] || []) ? want : 'cloud'; leaving = 0; void art.load(COVER_ART[look] || [], 'covers-now');   // 木門、船帆的圖還沒到就先用雲
      from?.input.enable(false); from?.coach?.quiet(); voice.stop(); bus.emit('scene', { from: from?.id || null, to: id, params });
      let made = null, failed = null; const ready = build(id, params).then(s => { made = s; }, error => { failed = error; });
      await covers.cover(look); const covered = performance.now(); drop(from); now = null; if (paused) { paused = false; }
      await ready;
      if (failed) { director.trouble(id, failed); if (id !== 'island') { busy = false; covers.start(look); await director.go('island', { broken: true }, { via: 'cloud' }); return false; } throw failed; }
      now = made; now.stage.hide(false); art.drop('preload'); await new Promise(done => requestAnimationFrame(() => done()));
      void keepAwake(id.startsWith('ride/'));
      const opening = covers.open(); setTimeout(() => art.drop('covers-now'), 500); now.input.enable(true); try { now.api.enter?.(); } catch (error) { director.trouble(id, error); }
      await opening; times.push({ id, from: from?.id || null, via: look, ms: Math.round(performance.now() - t0), covered: Math.round(covered - t0) }); if (times.length > 60) times.shift();
      busy = false; if (next) { const [a, b, c] = next; next = null; if (a !== id) return director.go(a, b, c); } return true;
    },
    /** 第一個場景：蓋子已經蓋著，直接掀開。 */
    async start(id, params = {}) { busy = true; covers.start('cloud'); bus.emit('scene', { from: null, to: id, params }); now = await build(id, params); now.stage.hide(false); await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); return async () => { const o = covers.open(); now.input.enable(true); now.api.enter?.(); await o; busy = false; if (next) { const [a, b, c] = next; next = null; await director.go(a, b, c); } }; },
    /** 換場但不蓋蓋子：開場雲還沒散開，後面直接換成小島。 */
    preload(id, params = {}) { if (!hasScene(id)) return Promise.resolve(); return load(id).then(mod => art.load([...COVER_ART[viaFor(id, now?.id)], ...packsOf(mod, params)], 'preload')).catch(() => {}); },
    warm(id, params = {}) { if (hasScene(id)) void load(id).then(mod => art.warm(packsOf(mod, params))).catch(() => {}); },
    warmCovers: () => art.load([...COVER_ART.train, ...COVER_ART.cloud], 'covers'),
    current: () => (now ? { id: now.id, params: now.params } : null),
    get scene() { return now; }, get busy() { return busy; }, get paused() { return paused; }, times, troubles, rest, covers,
    trouble(id, error) { const text = error?.message || String(error); console.error(`${id}：${text}`, error); troubles.push({ id, text, at: Date.now() }); if (troubles.length > 20) troubles.shift(); },
    /** 點房子。 */
    house() { if (!now || busy) return; if (now.api.back?.() === true) return; if (pausesFirst(now.id)) return void director.pause(); void director.go(parentOf(now.id)); },
    /** 返回鍵跟房子一樣。回傳 'leave' 表示可以縮到背景。 */
    back() {
      if (busy) return 'stay'; if (rest.isOpen) { rest.back(); return 'stay'; } if (!now) return 'leave';
      if (now.api.back?.() === true) return 'stay';
      if (now.id === 'island') { const t = performance.now(); if (leaving && t - leaving < 4000) { leaving = 0; return 'leave'; } leaving = t; now.api.bye?.(); void voice.say('home/bye', {}, { force: true }); return 'stay'; }
      director.house(); return 'stay';
    },
    freeze(on) { if (!now) return; now.stage.freeze(on); try { now.api.freeze?.(on); } catch (error) { console.error(error); } bus.emit('freeze', on); },
    /** 停一下。sleepy：從背景回來。 */
    async pause({ sleepy = false } = {}) {
      if (!now || paused || busy) return; paused = true; const scene = now, id = scene.id; dropFingers(); scene.input.enable(false); director.freeze(true); const twin = scene.coach?.alu?.el; if (twin) twin.style.visibility = 'hidden';   // 門邊已經有一個阿路
      const door = pausesFirst(id), what = await rest.open({ sleepy, door, third: door ? scene.api.third || scene.mod.third || null : null });
      if (now !== scene) return; music.freeze(false); sfx.freeze(false);
      if (what === 'home') { await director.go('island', { from: id }); paused = false; return; }
      await later(sleepy ? 0 : 140); if (now !== scene) return; if (twin) twin.style.visibility = ''; paused = false; scene.stage.freeze(false); try { scene.api.freeze?.(false); } catch (error) { console.error(error); } bus.emit('freeze', false); scene.input.enable(true);
      if (what === 'third') scene.api.onThird?.();
    },
    /** 切到背景、來電：聲音停，畫面停，阿路打瞌睡等人。 */
    background() { voice.freeze(true); voice.stop(); sfx.freeze(true); music.freeze(true); if (!now || busy || now.mod.nap === false || now.id === 'opening') return; if (rest.isOpen) return; void director.pause({ sleepy: true }); },
    foreground() { voice.freeze(false); sfx.freeze(false); if (!paused) music.freeze(false); if (now?.id.startsWith('ride/')) { awake = null; void keepAwake(true); } },
    /** 轉向、視窗變大小：100 毫秒內重新排。 */
    layout() { clearTimeout(clock); clock = setTimeout(() => { const v = readView(); if (now && Math.abs(v.px.w - now.stage.view.px.w) + Math.abs(v.px.h - now.stage.view.px.h) + Math.abs(v.safe.t - now.stage.view.safe.t) + Math.abs(v.safe.l - now.stage.view.safe.l) + Math.abs(v.safe.b - now.stage.view.safe.b) + Math.abs(v.safe.r - now.stage.view.safe.r) < .5) return; dropFingers(); now?.stage.relayout(paused ? 0 : 260); rest.stage?.relayout(200); }, 60); },
  };
  return director;
}

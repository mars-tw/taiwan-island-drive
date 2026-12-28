// 一座舞台：圖層、時間、鏡頭。每個場景自己一座，離場整座丟掉，沒跑完的事就不會再跑。
import { TEST } from '../flags.js';
import { Actor } from './actor.js';
import { art } from './art.js';
import { EASE, measure, mix, resolve } from './math.js';
import { bus } from '../bus.js';

let serial = 0, probe = null;
/** 缺口有多大（px）。iOS 用 env()，Android 由外殼寫進 --sai-*；測試可以指定。 */
export function readSafe() {
  if (TEST && globalThis.__playSafe) return globalThis.__playSafe;
  if (!probe) { probe = document.createElement('i'); probe.id = 'safe'; document.body.append(probe); }
  const s = getComputedStyle(probe), n = v => parseFloat(v) || 0;
  return { l: n(s.paddingLeft), t: n(s.paddingTop), r: n(s.paddingRight), b: n(s.paddingBottom) };
}
export const readView = () => measure(innerWidth || 1, innerHeight || 1, readSafe());

/** 會停的時鐘：凍結時剩下多久先記著，解凍再接著算。 */
export function createClock({ now = () => performance.now(), set = (fn, ms) => setTimeout(fn, ms), clear = id => clearTimeout(id) } = {}) {
  const timers = new Set(); let frozen = false, dead = false;
  const arm = t => { t.start = now(); t.id = set(() => { timers.delete(t); if (!dead) t.fn(); }, Math.max(0, t.left)); };
  return {
    after(ms, fn) { const t = { left: ms, fn, id: 0, start: 0 }; if (dead) return () => {}; timers.add(t); if (!frozen) arm(t); return () => { clear(t.id); timers.delete(t); }; },
    freeze(on) { if (on === frozen) return; frozen = on; for (const t of timers) if (on) { clear(t.id); t.left -= now() - t.start; } else arm(t); },
    kill() { dead = true; for (const t of timers) clear(t.id); timers.clear(); },
    get size() { return timers.size; },
  };
}

const d_ = (node, f, size, u) => { node.style.backgroundRepeat = 'repeat'; node.style.backgroundSize = `${size * u}px ${size * f.h / f.w * u}px`; };
class Layer {
  constructor(stage, name, { z = 0, parallax = 1 } = {}) {
    this.stage = stage; this.name = name; [this.px, this.py] = Array.isArray(parallax) ? parallax : [parallax, parallax]; this.parallax = this.px || this.py; this.el = document.createElement('div'); this.el.className = 'layer'; this.el.dataset.layer = name; this.el.style.zIndex = z;
    stage.root.append(this.el); stage.layers.set(name, this); this.follow();
  }
  /** 沒寫位置、名字是 back／front／sky 的，就是底圖。 */
  actor(id, opts = {}) {
    const last = String(id || '').split('#')[0].split('/').pop();
    if (!opts.land && !opts.port && !opts.at && !opts.fill && opts.x === undefined && ['back', 'front', 'sky'].includes(last)) opts = { ...opts, fill: last === 'front' ? 'front' : last === 'sky' ? 'cover' : 'back' };
    return new Actor(this, id, opts);
  }
  /** 一大群小東西共用一塊觸控區：點在哪裡就算最近、還沒數過的那一個。 */
  crowd(actors, onHit, opts) { return this.stage.input?.crowd(actors, onHit, opts); }
  /** 可以四面接續的圖鋪滿一塊（海面）。land、port 是 [x, y, 寬, 高]（左上角），size 是一張圖多寬（su）。 */
  tile(id, { land, port = land, size = 760, ...opts }) {
    const mid = b => [b[0] + b[2] / 2, b[1] + b[3] / 2], a = new Actor(this, id, { ...opts, land: mid(land), port: mid(port), w: { land: land[2], port: port[2] }, h: { land: land[3], port: port[3] } }), paint = a.measure.bind(a);
    a.measure = () => { paint(); const f = a.found, u = this.stage.view.unit; if (!f || !a.skin) return; if (a.skin.tagName === 'IMG') { const d = document.createElement('div'); d.className = 's'; a.skin.remove(); a.el.prepend(d); a.skin = d; if (a.tileUrl) d.style.backgroundImage = `url("${a.tileUrl}")`; } d_(a.skin, f, size, u); }; a.paint = () => a.measure();
    void art.use(a.found?.src || art.lookup(id).src, this.stage.owner).ready.then(item => { if (!a.gone && item.ok) { a.tileUrl = item.img.src; a.skin.style.backgroundImage = `url("${item.img.src}")`; a.el.classList.remove('wait'); a.measure(); } }); a.measure(); return a;
  }
  css(cam = this.stage.cam) { const u = this.stage.view.unit; return `${(-cam.x * this.px * u).toFixed(2)}px ${(-cam.y * this.py * u).toFixed(2)}px`; }
  follow() { this.el.style.translate = this.css(); }
}

export function createStage(root, { name = 'stage', index = 0 } = {}) {
  const el = document.createElement('div'); el.className = 'stage'; el.dataset.stage = name; el.style.zIndex = index; root.append(el);
  const clock = createClock(), layouts = new Set(), tickers = new Set(), paused = new Set(); let raf = 0, last = 0, camAnims = [];
  const stage = {
    root: el, name, owner: `stage-${++serial}`, view: readView(), layers: new Map(), actors: new Set(), cam: { x: 0, y: 0 }, frozen: false, dead: false, dozing: false, input: null, origin: null,
    layer(id, opts) { return stage.layers.get(id) || new Layer(stage, id, opts); },
    onLayout(fn) { layouts.add(fn); return () => layouts.delete(fn); },
    after: clock.after,
    wait: ms => new Promise(done => { clock.after(ms, done); }),
    /** 每一格叫一次，只給拖曳、物理用。dt 是秒，最多 0.05。 */
    every(fn) { tickers.add(fn); if (!raf && !stage.frozen) { last = 0; raf = requestAnimationFrame(tick); } return () => tickers.delete(fn); },
    animate(node, keys, opts) {
      const anim = node.animate(keys, opts);
      if (stage.frozen) { anim.pause(); paused.add(anim); }
      return anim;
    },
    freeze(on) {
      if (on === stage.frozen || stage.dead) return; stage.frozen = on; clock.freeze(on);
      if (on) { for (const anim of document.getAnimations?.() || []) if (anim.playState === 'running' && el.contains(anim.effect?.target)) { anim.pause(); paused.add(anim); } if (raf) { cancelAnimationFrame(raf); raf = 0; } }
      else { for (const anim of paused) if (anim.playState === 'paused') anim.play(); paused.clear(); if (tickers.size) { last = 0; raf = requestAnimationFrame(tick); } }
    },
    /** 鏡頭移到哪裡（離原位多少 su）。ms 是 0 就直接到。 */
    look(x, y, ms = 0, ease = 'inOut') {
      const from = stage.camNow(); for (const a of camAnims) a.cancel(); camAnims = []; stage.cam = { x, y };
      const moving = [...stage.layers.values()].filter(l => l.parallax); for (const l of moving) l.follow();
      if (ms <= 0) return Promise.resolve();
      stage.camMove = { from, to: { x, y } };
      camAnims = moving.map(l => stage.animate(l.el, [{ translate: l.css(from) }, { translate: l.css({ x, y }) }], { duration: ms, easing: EASE[ease] || ease }));
      const lead = camAnims[0]; return new Promise(done => { if (!lead) return done(); lead.onfinish = () => { if (camAnims[0] === lead) { camAnims = []; stage.camMove = null; } if (!stage.dead) done(); }; });
    },
    camNow() { const m = stage.camMove, p = camAnims[0]?.effect?.getComputedTiming?.().progress; return m && p !== null && p !== undefined ? { x: mix(m.from.x, m.to.x, p), y: mix(m.from.y, m.to.y, p) } : { ...stage.cam }; },
    /** 3D 畫面，墊在所有圖層下面。t、b 是離上下緣多少 su；canvas 可以自己帶來，離場只拿掉、不銷毀。 */
    view3d({ land = { t: 0, b: 0 }, port = { t: 0, b: 0 }, canvas = document.createElement('canvas') } = {}) {
      const place = () => { const v = stage.view, p = v.land ? land : port, u = v.unit; Object.assign(canvas.style, { top: `${(p.t || 0) * u}px`, height: `${(v.h - (p.t || 0) - (p.b || 0)) * u}px`, bottom: 'auto' }); };
      canvas.classList.add('view3d'); el.prepend(canvas); place(); layouts.add(place); stage.canvas3d = canvas; return canvas;
    },
    resolve: ref => resolve(ref, stage.view),
    sky(color) { el.style.background = color; return stage; },
    dim(alpha = .5, ms = 200) { let v = el.querySelector(':scope>.veil'); if (!v) { v = document.createElement('i'); v.className = 'veil'; v.style.zIndex = 8000; el.append(v); } const from = getComputedStyle(v).opacity; v.style.opacity = alpha; stage.animate(v, [{ opacity: from }, { opacity: alpha }], { duration: ms }); return v; },
    relayout(ms = 260) {
      stage.view = readView(); for (const l of stage.layers.values()) l.follow();
      const list = [...stage.actors].filter(a => !a.gone); for (const a of list) if (!a.where && !a.parent) a.relayout(ms); for (const a of list) if (a.where || a.parent) a.relayout(ms);
      for (const fn of [...layouts]) fn(stage.view); bus.emit('layout', stage.view);
    },
    hide(on) { el.classList.toggle('back', !!on); },
    destroy() {
      if (stage.dead) return; stage.dead = true; clock.kill(); cancelAnimationFrame(raf); tickers.clear(); stage.input?.destroy(); stage.fx?.destroy?.();
      stage.canvas3d?.remove(); for (const anim of document.getAnimations?.() || []) if (el.contains(anim.effect?.target)) { anim.onfinish = null; anim.cancel(); }
      el.remove(); stage.actors.clear(); stage.layers.clear(); art.drop(stage.owner);
    },
  };
  function tick(t) { raf = 0; if (stage.frozen || stage.dead) return; const dt = last ? Math.min(.05, (t - last) / 1000) : 1 / 60; last = t; for (const fn of [...tickers]) fn(dt); if (tickers.size) raf = requestAnimationFrame(tick); }
  return stage;
}

// 手指。整個畫面一個監聽，用座標找最近的東西；每根手指分開算。
// 規格 2.3 的手指規則和 2.7「點一下也可以」都寫在這裡，場景不用管。
import { Actor } from './actor.js';
import { HIT, TAP, isTap, nearest } from './math.js';
import { sfx } from '../sound/sfx.js';
import { buzz } from '../sound/haptics.js';
import { bus } from '../bus.js';

const stack = [];                 // 疊在最上面、開著的那一座收得到手指
const fingers = new Map();        // pointerId → { ... }
const top = () => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].enabled) return stack[i]; return null; };
const inPaper = target => !!target?.closest?.('[data-paper]');

// 3.0 的圖層不接 DOM 點擊。連點保護要和真正收到手指的物件共用同一套判定。
export function stageTapAt(cx, cy, paper) {
  const box = top();
  if (!box) return null;
  const actor = paper ? null : box.pick(cx, cy)?.it.actor;
  return { scene: box.stage.owner, born: box.born, key: actor?.name || '' };
}

export function installPointer(root = document) {
  root.addEventListener('pointerdown', e => { sfx.wake(); if (inPaper(e.target)) return; const box = top(); if (!box) return bus.emit('touch', { box: null }); const f = box.down(e.pointerId, e.clientX, e.clientY); if (f) fingers.set(e.pointerId, f); bus.emit('touch', { box, hit: !!f?.it, actor: f?.it?.actor || null }); });
  root.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; const list = e.getCoalescedEvents?.(); if (f.g?.fine && list?.length > 1) for (const c of list) f.box.move(f, c.clientX, c.clientY); else f.box.move(f, e.clientX, e.clientY); });
  const end = lost => e => { sfx.wake(); const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); f.box.up(f, e.clientX, e.clientY, lost); };
  root.addEventListener('pointerup', end(false)); root.addEventListener('pointercancel', end(true));
  const stop = e => { if (!inPaper(e.target) && e.cancelable) e.preventDefault(); };
  for (const type of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'gesturechange', 'dblclick']) root.addEventListener(type, stop);
  root.addEventListener('touchmove', stop, { passive: false });
  root.addEventListener('touchend', e => { if (!inPaper(e.target) && e.cancelable) e.preventDefault(); }, { passive: false }); // 擋 iPhone 的雙擊放大
}
/** 把所有手指放掉，像系統搶走一樣，不算做錯。 */
export function dropFingers() { for (const [id, f] of fingers) { fingers.delete(id); f.box.up(f, f.px, f.py, true); } }

export function createInput(stage) {
  const items = new Set(), grounds = new Set(); let panner = null, tracer = null, armed = null, scope = null;
  const point = (cx, cy) => ({ x: cx / stage.view.unit, y: cy / stage.view.unit });
  const live = () => [...items].filter(i => i.actor.visible && (!scope || scope.has(i.actor)));

  /** 登記一樣可以碰的東西。回傳取消函式。 */
  function add(actor, item) {
    const it = item; it.actor = actor; it.sound = item.sound === undefined ? 'tap' : item.sound; it.buzz = item.buzz === undefined ? 'tap' : item.buzz; it.priority = item.priority || 0; items.add(it);
    const off = () => { items.delete(it); if (armed?.it === it) disarm(); for (const f of fingers.values()) if (f.it === it) { f.it = null; f.g = null; } };
    (actor.onRemove ||= []).push(off); return off;
  }
  const box = {
    stage, enabled: false, born: null,
    pick(cx, cy, held) {
      const p = point(cx, cy);
      const list = live().filter(i => !held?.has(i.actor)).map(i => ({ it: i, box: i.area ? i.area() : i.actor.box(), priority: i.priority }));
      return nearest(list, p.x, p.y);
    },
    down(id, cx, cy) {
      const p = point(cx, cy), now = performance.now();
      const f = { box, id, px: cx, py: cy, x0: p.x, y0: p.y, x: p.x, y: p.y, t0: now, moved: 0, it: null, g: null, pan: false };
      const held = new Set([...fingers.values()].filter(o => o.it && (now - o.t0 < TAP.palm || o.moved > TAP.far || o.it.keep)).map(o => o.it.actor));
      const hit = box.pick(cx, cy, held);
      if (hit) {
        f.it = hit.it; f.g = hit.it.begin(f) || {}; const it = hit.it;
        if (it.pop !== false) (it.crowdHit?.(f) || it.actor).pop(); if (it.sound) sfx.play(it.sound); if (it.buzz) buzz(it.buzz); performance.mark?.('touch-react');
      } else if (tracer && inLayer(p)) { f.g = tracer.begin(f); }
      else if (panner) { panner.begin(f); f.pan = true; }
      else f.empty = true;
      return f;
    },
    move(f, cx, cy) {
      f.px = cx; f.py = cy; const p = point(cx, cy), dx = p.x - f.x, dy = p.y - f.y; f.x = p.x; f.y = p.y; const far = Math.hypot(p.x - f.x0, p.y - f.y0); f.moved = Math.max(f.moved, far);
      if (f.pan) return panner?.move(f, dx, dy);
      if (f.g?.move) f.g.move(f, dx, dy);
      else if (panner && f.it?.taps && !isTap(far, performance.now() - f.t0)) { f.it = null; f.g = null; f.pan = true; panner.begin(f); }
    },
    up(f, cx, cy, lost) {
      const ms = performance.now() - f.t0, tap = !lost && isTap(f.moved, ms);
      if (f.pan) { panner?.end(f, tap, lost); if (tap) ground(f); return; }
      if (armed && tap && tryArmed(f)) return;
      if (f.g?.up) f.g.up(f, tap, lost);
      else if (!f.it && tap) ground(f);
    },
    destroy() { box.enabled = false; items.clear(); grounds.clear(); const i = stack.indexOf(box); if (i >= 0) stack.splice(i, 1); for (const [id, f] of fingers) if (f.box === box) fingers.delete(id); },
  };
  const inLayer = () => !!tracer;
  function ground(f) { if (armed) disarm(); for (const fn of grounds) if (fn({ x: f.x, y: f.y }) !== false) return; stage.fx?.poke?.(f.x, f.y); }

  // ---- 拿起來、等著點下一個地方
  function arm(it, targets) { disarm(); armed = { it, targets }; it.actor.lift(true); it.actor.glow(true); for (const t of targets) if (t instanceof Actor) t.glow(true); }
  function disarm() { if (!armed) return; const { it, targets } = armed; armed = null; it.actor.glow(false); it.actor.lift(false); for (const t of targets) if (t instanceof Actor) t.glow(false); }
  function tryArmed(f) {
    const { it, targets } = armed; if (f.it === it) return false;
    const list = targets.map(t => ({ t, box: t instanceof Actor ? t.box() : { x: t.x, y: t.y, w: t.w || HIT, h: t.h || HIT } })), hit = nearest(list, f.x, f.y);
    if (!hit) { if (f.it) { disarm(); return false; } return false; }
    disarm(); it.drop(hit.t, true); return true;
  }

  const input = {
    enable(on = true) { if (on) box.born ??= performance.now(); box.enabled = on; if (on && !stack.includes(box)) stack.push(box); if (!on) for (const [id, f] of fingers) if (f.box === box) { fingers.delete(id); box.up(f, f.px, f.py, true); } return input; },
    get enabled() { return box.enabled; },
    /** 只准碰這幾樣（傳 null 就恢復）。 */
    only(actors) { scope = actors ? new Set(actors) : null; return input; },
    touchables: () => live().map(i => i.actor),
    destroy: box.destroy,

    tap(a, fn, { sound = 'tap', buzz: shake = 'tap', priority = 0, pop = true, down = null } = {}) {
      return add(a, { taps: true, sound, buzz: shake, priority, pop, fire: fn, begin: () => (down?.(a), { up: (f, tap) => { if (tap) fn(a, { x: f.x, y: f.y }); } }) });
    },
    /** 空的地方被點了。回傳 false 就讓預設的小花、小水花出來。 */
    ground(fn) { grounds.add(fn); return () => grounds.delete(fn); },

    drag(a, { targets = [], snap = 160, onStart, onMove, onDrop, sound = 'lift', buzz: shake = 'tap', priority = 0, back = 2000, tap: onTap = true } = {}) {
      const list = () => (typeof targets === 'function' ? targets() : targets) || []; let waiting = null;
      const drop = (target, tapped) => { waiting?.(); waiting = null; onDrop?.(target, { tapped }); };
      const it = { sound, buzz: shake, priority, keep: true, drop, begin(f) {
        waiting?.(); waiting = null; const from = a.rect(), gx = from.x - f.x0, gy = from.y - f.y0; let going = false, cam = null, wasLoose = false;
        return {
          move(q) {
            if (!going) { if (Math.hypot(q.x - q.x0, q.y - q.y0) < 10) return; going = true; wasLoose = a.where || null; if (armed) disarm(); a.lift(true); onStart?.(a); }
            const k = Math.min(1, (performance.now() - q.t0) / 160 + .3); cam = stage.cam;
            a.set({ x: q.x + gx * (1 - k) + cam.x * a.layer.px, y: q.y + gy * (1 - k) - 40 * k + cam.y * a.layer.py }); onMove?.(a, { x: q.x, y: q.y });
          },
          up(q, isIt, lost) {
            if (going) a.lift(false);
            if (lost) { if (going) { if (wasLoose) a.to({ at: wasLoose }, 240, 'back'); else void a.home(); } return; }
            const places = list();
            if (isIt && typeof onTap === 'function') { if (going) void (wasLoose ? a.to({ at: wasLoose }, 160) : a.home(160)); return onTap(a, { x: q.x, y: q.y }); }
            if (isIt && onTap) { if (places.length === 1) return drop(places[0], true); if (places.length > 1) { if (going) { if (wasLoose) a.to({ at: wasLoose }, 160); else void a.home(160); } return arm(it, places); } return drop(null, true); }
            const p = a.point(); let best = null, near = Infinity;
            for (const t of places) { const r = t instanceof Actor ? t.rect() : { x: t.x, y: t.y, w: t.w || 0, h: t.h || 0 }, dx = Math.max(0, Math.abs(p.x - r.x) - r.w / 2), dy = Math.max(0, Math.abs(p.y - r.y) - r.h / 2), edge = Math.hypot(dx, dy), d = Math.hypot(p.x - r.x, p.y - r.y); if ((edge <= snap / 2 || d <= snap) && d < near) { near = d; best = t; } }
            if (best) return drop(best, false);
            onDrop?.(null, { tapped: false }); if (back) waiting = stage.after(back, () => { waiting = null; if (!a.gone) { if (wasLoose) a.to({ at: wasLoose }, 320, 'inOut'); else void a.home(320, 'inOut'); } });
          },
        };
      } };
      const off = add(a, it); return () => { waiting?.(); off(); };
    },

    /** 按著的時候一直回報位置。x、y 是離東西中心多遠，dx、dy 是離按下去的地方多遠。 */
    press(a, { onDown, onMove, onUp, sound = 'tap', buzz: shake = 'tap', priority = 0, area } = {}) {
      return add(a, { sound, buzz: shake, priority, keep: true, area, begin(f) {
        const c = a.rect(), at = q => ({ x: q.x - c.x, y: q.y - c.y, dx: q.x - q.x0, dy: q.y - q.y0, ms: performance.now() - q.t0, w: c.w, h: c.h }); onDown?.(at(f));
        return { fine: false, move: q => onMove?.(at(q)), up: (q, tap, lost) => onUp?.({ ...at(q), tap, lost }) };
      } });
    },

    turn(a, { min = -Infinity, max = Infinity, step = 0, spring = false, start = 0, move = true, onTurn, onEnd, sound = 'tap', buzz: shake = 'tap', priority = 0, area, cancelRestores = false, tap: byTap = step || 90 } = {}) {
      let deg = start; const clamp = v => Math.min(max, Math.max(min, v)), put = (v, ms = 0) => { deg = v; if (move) { if (ms) void a.to({ rot: v }, ms, 'back'); else a.set({ rot: v }); } };
      const rest = tapped => { const end = spring ? start : step ? clamp(Math.round(deg / step) * step) : deg; if (end !== deg || tapped) put(end, 180); onTurn?.(end); onEnd?.(end); };
      const off = add(a, { sound, buzz: shake, priority, keep: true, pop: false, area, begin(f) {
        const c = a.rect(), ang = q => Math.atan2(q.y - c.y, q.x - c.x) * 180 / Math.PI; const initial = deg; let last = ang(f), raw = deg, tick = Math.round(deg / (step || 45));
        return {
          move(q) { let d = ang(q) - last; last += d; if (d > 180) d -= 360; if (d < -180) d += 360; if (Math.hypot(q.x - c.x, q.y - c.y) < 24) return; raw = clamp(raw + d); put(raw); const n = Math.round(raw / (step || 45)); if (n !== tick) { tick = n; sfx.play('click-latch'); buzz('snap'); } onTurn?.(raw); },
          up(q, tap, lost) { if (lost && cancelRestores) { put(initial, 120); return; } if (lost) return rest(false); if (tap && q.moved < 14) { let next = deg + (Math.abs(byTap) || 90) * Math.sign(byTap || 1); if (next > max || next < min) next = clamp(deg - byTap); if (next > max || next < min) next = start; put(spring ? next : clamp(next), 200); onTurn?.(deg); if (spring) void stage.wait(260).then(() => rest(true)); else onEnd?.(deg); return; } rest(false); },
        };
      } });
      off.set = (v, ms) => put(clamp(v), ms); Object.defineProperty(off, 'value', { get: () => deg }); return off;
    },

    /** 推拉。v 從 0（原位）到 1（推到底）；length 是正的就往右或往下，負的就往左或往上。 */
    pull(a, { axis = 'y', length = 200, stops = [0, 1], start = 0, spring = false, move = true, onMove, onRest, sound = 'tap', buzz: shake = 'tap', priority = 0, area } = {}) {
      let v = start, from = a.goal(); const dir = Math.sign(length) || 1, clamp = n => Math.min(1, Math.max(0, n));
      const put = (n, ms = 0) => { v = n; if (move) { from = a.homeSpot(); const p = { x: from.x + (axis === 'x' ? v * length : 0), y: from.y + (axis === 'y' ? v * length : 0) }; if (ms) void a.to(p, ms, 'out'); else a.set(p); } };
      const near = n => stops.reduce((b, s, i) => (Math.abs(s - n) < Math.abs(stops[b] - n) ? i : b), 0);
      const rest = i => { const t = spring ? 0 : i; put(stops[t], 140); onMove?.(v); if (!spring) { sfx.play('click-latch'); buzz('snap'); } onRest?.(i); };
      const off = add(a, { sound, buzz: shake, priority, keep: true, pop: false, area, begin(f) {
        const v0 = v, c = area ? area() : a.rect();
        return {
          move(q) { put(clamp(v0 + (axis === 'x' ? q.x - q.x0 : q.y - q.y0) / length)); onMove?.(v); },
          up(q, tap, lost) {
            if (tap && q.moved < 24) { const side = (axis === 'x' ? q.x0 - c.x : q.y0 - c.y) >= 0 ? 1 : -1; if (spring) { put(1, 160); onMove?.(1); onRest?.(stops.length - 1); void stage.wait(240).then(() => { put(0, 200); onMove?.(0); }); return; } return rest(Math.min(stops.length - 1, Math.max(0, near(v0) + side * dir))); }
            if (spring) { const i = near(v); put(0, 200); onMove?.(0); if (!lost) onRest?.(i); return; }
            rest(near(v));
          },
        };
      } });
      off.set = (n, ms = 140) => put(clamp(n), ms); Object.defineProperty(off, 'value', { get: () => v }); return off;
    },

    /** 按住。latch 毫秒內就放開（點一下）會黏住，再點一下放開；不寫就不黏。 */
    hold(a, { onDown, onUp, latch = 0, sound = 'pedal', buzz: shake = 'tap', priority = 0, area } = {}) {
      let stuck = false, on = false; const press = () => { if (!on) { on = true; onDown?.(a); } }, release = () => { stuck = false; if (on) { on = false; onUp?.(a); } };
      const off = add(a, { sound, buzz: shake, priority, keep: true, area, begin() {
        const was = stuck; stuck = false; press();
        return { up(q, tap, lost) { if (!lost && latch && !was && performance.now() - q.t0 < latch) { stuck = true; return; } release(); } };
      } });
      off.release = release; Object.defineProperty(off, 'down', { get: () => on }); return off;
    },

    /** 往左右（或上下）撥一格；點一下就往點的那一邊換一個。 */
    swipe(a, { axis = 'x', far = 70, onMove, onSwipe, sound = 'tap', priority = 0, area } = {}) {
      return add(a, { sound, buzz: 'tap', priority, keep: true, pop: false, area, begin(f) {
        const c = area ? area() : a.rect(), d = q => (axis === 'x' ? q.x - q.x0 : q.y - q.y0);
        return { move: q => onMove?.(d(q)), up(q, tap, lost) { const n = d(q); if (!lost && Math.abs(n) >= far) return onSwipe?.(n < 0 ? 1 : -1, { tapped: false }); if (tap) return onSwipe?.((axis === 'x' ? q.x0 - c.x : q.y0 - c.y) >= 0 ? 1 : -1, { tapped: true, x: q.x0 - c.x, y: q.y0 - c.y }); onSwipe?.(0, { tapped: false }); } };
      } });
    },

    /** 沿路拖：塗格子、走迷宮。cellAt 收畫面座標（su），回傳第幾格，不是格子就回傳 -1。 */
    trace(layer, { cellAt, onCell, onEnd, sound = 'tap' }) {
      const mine = { begin(f) {
        let last = -1; const step = (x, y) => { const i = cellAt(x, y); if (i >= 0 && i !== last) { last = i; onCell(i); buzz('tap'); } };
        if (sound) sfx.play(sound); step(f.x0, f.y0);
        return { fine: true, move(q, dx, dy) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 24)); for (let k = 1; k <= n; k++) step(q.x - dx * (1 - k / n), q.y - dy * (1 - k / n)); }, up(q, tap, lost) { onEnd?.({ tap, lost, last }); } };
      } }; tracer = mine; return () => { if (tracer === mine) tracer = null; };
    },

    /** 拖著看：小島、車廂。bounds() 回傳 { x:[最小,最大], y:[最小,最大] }，是鏡頭可以到哪裡。 */
    pan(layer, { bounds, inertia = true, onMove, onEnd } = {}) {
      let vx = 0, vy = 0, stop = null, far = 0, cam = { x: 0, y: 0 }; const lim = () => (typeof bounds === 'function' ? bounds() : bounds) || { x: [0, 0], y: [0, 0] };
      const soft = (v, [lo, hi]) => (v < lo ? lo - (lo - v) * .35 : v > hi ? hi + (v - hi) * .35 : v), clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
      const mine = {
        begin() { stop?.(); stop = null; const now = stage.camNow(); stage.look(now.x, now.y); cam = { ...now }; vx = vy = far = 0; },
        move(f, dx, dy) {
          far = Math.max(far, Math.hypot(f.x - f.x0, f.y - f.y0)); if (far < TAP.far && performance.now() - f.t0 < 1500) { return; }
          cam.x -= dx; cam.y -= dy; const b = lim(); vx = vx * .6 - dx * .4 * 60; vy = vy * .6 - dy * .4 * 60; stage.look(soft(cam.x, b.x), soft(cam.y, b.y)); onMove?.(stage.cam);
        },
        end() {
          const b = lim(), out = () => { const x = clamp(stage.cam.x, b.x), y = clamp(stage.cam.y, b.y); if (x !== stage.cam.x || y !== stage.cam.y) void stage.look(x, y, 260, 'out'); onEnd?.(stage.cam); };
          if (!inertia || far < TAP.far || Math.hypot(vx, vy) < 60) return out();
          stop = stage.every(dt => { const k = Math.exp(-4.2 * dt); vx *= k; vy *= k; stage.look(soft(stage.cam.x + vx * dt, b.x), soft(stage.cam.y + vy * dt, b.y)); const over = stage.cam.x < b.x[0] || stage.cam.x > b.x[1] || stage.cam.y < b.y[0] || stage.cam.y > b.y[1]; if (over) { vx *= .8; vy *= .8; } if (Math.hypot(vx, vy) < 30) { stop?.(); stop = null; out(); } });
        },
      };
      panner = mine; if (layer) layer.el.classList.add('moving'); return () => { stop?.(); if (panner === mine) panner = null; };
    },

    /** 一大群小東西共用一塊觸控區。 */
    crowd(actors, onHit, { sound = 'tap', pad = 30 } = {}) {
      const left = new Set(actors), first = actors[0]; let pick = null; if (!first) return () => {};
      const area = () => { const r = actors.filter(a => a.visible).map(a => a.rect()); if (!r.length) return { x: -9999, y: -9999, w: 0, h: 0 }; const x0 = Math.min(...r.map(q => q.x - q.w / 2)) - pad, x1 = Math.max(...r.map(q => q.x + q.w / 2)) + pad, y0 = Math.min(...r.map(q => q.y - q.h / 2)) - pad, y1 = Math.max(...r.map(q => q.y + q.h / 2)) + pad; return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }; };
      const off = add(first, { sound, buzz: 'tap', area, crowdHit: () => pick, begin(f) { pick = [...left].filter(a => a.visible).map(a => ({ a, d: Math.hypot(a.point().x - f.x, a.point().y - f.y) })).sort((p, q) => p.d - q.d)[0]?.a || first; const mine = pick; if (!left.has(mine)) return {}; left.delete(mine); onHit(mine); return {}; } });
      off.reset = () => { left.clear(); for (const a of actors) left.add(a); }; return off;
    },
    /** 測試和鍵盤用：直接當作點了它。 */
    poke(a) { for (const it of items) if (it.actor === a && it.fire) { a.pop(); it.fire(a, a.point()); return true; } return false; },
  };
  stage.input = input; stack.push(box); return input;
}
export { Actor };

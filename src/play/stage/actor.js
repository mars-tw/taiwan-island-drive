import { getLanguage, localized } from '../../shared/i18n.js';
// 舞台上的一樣東西。位置用 su，只動 translate／rotate／scale／opacity 四樣，彼此分開跑，不會打架。
import { art, splitKey } from './art.js';
import { EASE, HIT, bounce, hitBox, mix, resolve, samplePath } from './math.js';

const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORIGIN = Object.freeze({ x: 0, y: 0 });

export class Actor {
  /** opts：land、port、at、w、h、z、alpha、scale、rot、flip、live、label、tint、clip、text */
  constructor(layer, id, opts = {}) {
    this.layer = layer; this.stage = layer.stage; this.id = id || ''; this.opts = opts; this.parent = null; this.kids = new Set();
    this.name = opts.name || (id ? splitKey(id).cell || splitKey(id).key.split('/').pop() : 'thing');
    this.state = { x: 0, y: 0, scale: opts.scale ?? 1, rot: opts.rot || 0, alpha: opts.alpha ?? 1, flip: !!opts.flip, lift: 1, sx: 1, sy: 1 };
    this.size = { w: 0, h: 0 }; this.pad = 0; this.tracks = {}; this.gone = false; this.where = opts.at || null; this.loose = false; this.enabled = true;
    this.el = el('div', `a${opts.live ? ' live' : ''}`); this.el.dataset.actor = this.name; this.el.style.zIndex = opts.z ?? 0;
    this.skin = null; if (id) this.art(id); else this.measure();
    if (opts.label) this.label(opts.label);
    this.place(); this.write();
    layer.el.append(this.el); this.stage.actors.add(this);
  }
  label(text) { this.el.setAttribute('aria-label', localized(text)); this.el.setAttribute('role', 'button'); return this; }

  // ---------------------------------------------------------------- 圖
  art(id) {
    if (this.gone) return this;
    const found = art.lookup(id); this.id = id; this.clipTimer?.(); this.clipTimer = null;
    if (!found || !found.ready) { this.block(id, found); return this; }
    const item = art.use(found.src, this.stage.owner);
    const show = () => { if (this.gone || this.id !== id) return; this.found = found; this.paint(); };
    if (item.ok || !this.skin) { this.found = found; this.paint(); if (!item.ok) { this.el.classList.add('wait'); void item.ready.then(() => { this.el.classList.remove('wait'); show(); }); } }
    else void item.ready.then(show);
    return this;
  }
  /** 還沒有圖：畫一塊有名字的色塊，只有測試版看得到字。 */
  block(id, found) {
    if (!this.skin || !this.skin.classList.contains('ph')) { this.skin?.remove(); this.skin = el('div', 's ph'); this.el.prepend(this.skin); }
    this.found = found || { w: 200, h: 200, box: [0, 0, 200, 200], whole: true }; this.isBlock = true;
    let hue = 0; for (const c of id) hue = (hue * 31 + c.charCodeAt(0)) % 360;
    this.skin.style.background = `hsl(${hue} 55% 72%)`; this.skin.textContent = art.debug ? splitKey(id).cell || id : '';
    this.measure();
  }
  paint() {
    const f = this.found; this.isBlock = false;
    const kind = f.whole ? 'IMG' : 'DIV';
    if (!this.skin || this.skin.tagName !== kind || this.skin.classList.contains('ph')) { const next = el(kind.toLowerCase(), 's'); if (kind === 'IMG') { next.alt = ''; next.draggable = false; } this.skin?.remove(); this.skin = next; if (this.glowEl) this.glowEl.after(next); else this.el.prepend(next); }
    const url = art.use(f.src, this.stage.owner).img.src;
    if (f.whole) { if (this.skin.src !== url) this.skin.src = url; } else this.skin.style.backgroundImage = `url("${url}")`;
    this.measure();
  }
  measure() {
    const f = this.found, o = this.opts, land = this.stage.view.land, pick = v => (v && typeof v === 'object' ? (land ? v.land : v.port) : v);
    let w = pick(o.w), h = pick(o.h); const [bx, by, bw, bh] = f ? f.box : [0, 0, w || HIT, h || HIT];
    if (!w && !h) w = bw / 2; if (!w) w = h * bw / bh; if (!h) h = w * bh / bw;
    this.size = { w, h };
    const u = this.stage.view.unit, s = this.el.style; s.width = `${w * u}px`; s.height = `${h * u}px`; s.marginLeft = `${-w * u / 2}px`; s.marginTop = `${-h * u / 2}px`;
    if (f && !f.whole && this.skin) { const k = w * u / bw, ky = h * u / bh; this.skin.style.backgroundSize = `${f.w * k}px ${f.h * ky}px`; this.skin.style.backgroundPosition = `${-bx * k}px ${-by * ky}px`; }
    if (f?.pivot) s.transformOrigin = `${f.pivot[0] * 100}% ${f.pivot[1] * 100}%`;
  }
  /** 改大小（su）。 */
  resize(w, h) { this.opts.w = w; this.opts.h = h; this.measure(); return this; }
  /** 切格動畫。名字可以跨檔：clip('coach/coach-talk#talk')。沒有切格就換成那張圖，靜靜的。 */
  clip(name, { loop = true, fps = 10, then = null } = {}) {
    if (this.gone) return this; if (this.clipName === name && this.clipTimer) return this;
    const { key, cell } = name.includes('#') ? splitKey(name) : { key: splitKey(this.id).key, cell: name }, list = art.frames(key, cell);
    this.clipTimer?.(); this.clipTimer = null; this.clipName = name;
    if (list.length < 2) { const one = list[0] || (name.includes('#') && art.lookup(`${key}#${cell}`) ? `${key}#${cell}` : name.includes('#') ? key : null); if (one && one !== this.id) { this.art(one); this.clipName = name; } if (!loop && then) this.stage.after(400, then); return this; }
    const src = art.lookup(list[0]), item = art.use(src.src, this.stage.owner), boxes = list.map(id => art.lookup(id).box); let i = 0;
    const start = () => {
      if (this.gone || this.clipName !== name) return;
      this.id = list[0]; this.found = src; this.paint();
      const w = this.size.w, u = () => this.stage.view.unit, step = () => {
        i++; if (i >= list.length) { if (!loop) { this.clipTimer = null; this.clipName = ''; then?.(); return; } i = 0; }
        if (!this.stage.dozing) { const [x, y, bw, bh] = boxes[i], k = w * u() / bw, ky = this.size.h * u() / bh; this.found = { ...src, box: boxes[i] }; this.skin.style.backgroundPosition = `${-x * k}px ${-y * ky}px`; }
        this.clipTimer = this.stage.after(1000 / fps, step);
      };
      this.clipTimer = this.stage.after(1000 / fps, step);
    };
    if (item.ok) start(); else { this.clipTimer = () => {}; void item.ready.then(start); }
    return this;
  }
  text(value, { size = 56, color = '#16375f', weight = 900 } = {}) {
    if (!this.words) { this.words = el('span', 't'); this.el.append(this.words); }
    // 原始數值和圖案名稱留在場景內，只有顯示字串跟著語言改變。
    value = localized(value);
    if ((getLanguage()==='ja' || getLanguage()==='ko') && this.size.w && value.length>2) {
      // 看板維持原來的觸控面積。依顯示文字保留邊緣木框，不縮圖案或數字。
      const units=[...value].reduce((total, c) => total + (c.codePointAt(0)<128 ? .55 : 1),0);
      size=Math.min(size, Math.max(size*.64, this.size.w*.86/Math.max(units,1)));
    }
    this.words.textContent = value; this.wordSize = size; Object.assign(this.words.style, { color, fontWeight: weight, fontSize: `${size * this.stage.view.unit}px` }); return this;
  }

  // ---------------------------------------------------------------- 位置
  spot(where) {
    const view = this.stage.view;
    if (!where) return null;
    if (where instanceof Actor) { const p = where.goal(); return { x: p.x, y: p.y }; }
    if (Array.isArray(where) && where[0] instanceof Actor) { const p = where[0].goal(); return { x: p.x + (where[1] || 0), y: p.y + (where[2] || 0) }; }
    if (Array.isArray(where) && typeof where[0] === 'number') return { x: where[0], y: where[1] };
    if (Array.isArray(where)) return resolve(where, view);
    const ref = view.land ? where.land || where.port : where.port || where.land; return ref ? this.spot(ref) : null;
  }
  /** 照自己的 land／port 找位置；子物件的位置是離爸爸中心多遠。 */
  homeSpot() {
    const o = this.opts, view = this.stage.view, ref = view.land ? o.land || o.port : o.port || o.land;
    if (this.parent) return { x: ref ? ref.at(-2) || 0 : o.x || 0, y: ref ? ref.at(-1) || 0 : o.y || 0 };
    if (ref) return this.spot(ref);
    if (o.x !== undefined || o.y !== undefined) return { x: o.x || 0, y: o.y || 0 };
    if (o.fill) return this.fillSpot(o.fill);
    return resolve(['C', 'C', 0, 0], view);
  }
  /** 底圖：後層貼上緣、前層貼下緣，圖寬橫向 1600、直向 1250，不夠寬就放大。 */
  fillSpot(kind) {
    const view = this.stage.view, f = this.found, bw = f?.box[2] || 1536, bh = f?.box[3] || 1024;
    const w = Math.max(view.land ? 1600 : 1250, view.w + 24, kind === 'cover' ? (view.h + 24) * bw / bh : 0), h = w * bh / bw;
    this.opts.w = w; this.opts.h = h;
    const y = kind === 'front' ? view.h - h / 2 : kind === 'cover' ? view.h / 2 : view.land ? Math.max(view.h - h / 2, Math.min(h / 2, h / 2 - (h - view.h) * .35)) : h / 2;
    return { x: view.w / 2, y };
  }
  place() {
    const p = (this.where && this.spot(this.where)) || this.homeSpot(); if (!p) return;
    if (this.opts.fill) this.measure();
    Object.assign(this.state, { x: p.x, y: p.y }); if (p.scale && p.scale !== 1 && !this.where) this.state.scale = p.scale * (this.opts.scale ?? 1);
  }
  /** 轉向或改大小：重新量、滑過去。 */
  relayout(ms) {
    if (this.gone) return; this.measure(); this.write(); if (this.words) this.words.style.fontSize = `${this.wordSize * this.stage.view.unit}px`;
    if (this.running) { this.running.cancel(); this.running = null; }
    if (this.parent && !this.opts.land && !this.opts.port) return;                 // 掛在別人身上的，跟著爸爸就好
    const p = (this.where && this.spot(this.where)) || this.homeSpot(); this.loose = false;
    if (this.opts.fill) { this.measure(); this.set({ x: p.x, y: p.y }); return; }
    this.to({ x: p.x, y: p.y, scale: p.scale && !this.where ? p.scale * (this.opts.scale ?? 1) : this.state.scale }, ms); this.loose = false;
  }
  goal() { return this.parent ? (() => { const p = this.parent.goal(); return { x: p.x + this.state.x * this.parent.state.scale, y: p.y + this.state.y * this.parent.state.scale }; })() : { x: this.state.x, y: this.state.y }; }

  css(ch, v) {
    const u = this.stage.view.unit;
    if (ch === 'translate') return `${(v[0] * u).toFixed(2)}px ${(v[1] * u).toFixed(2)}px`;
    if (ch === 'rotate') return `${v[0]}deg`;
    if (ch === 'scale') return `${v[0]} ${v[1]}`;
    return String(v[0]);
  }
  values(s = this.state) { const k = s.scale * s.lift; return { translate: [s.x, s.y], rotate: [s.rot], scale: [k * s.sx * (s.flip ? -1 : 1), k * s.sy], opacity: [s.alpha] }; }
  write(only) { const v = this.values(); for (const ch of only || Object.keys(v)) this.el.style[ch] = this.css(ch, v[ch]); }
  /** 動到一半的時候，現在是多少。 */
  now(ch) {
    const t = this.tracks[ch]; if (!t) return this.values()[ch];
    const p = t.anim.effect?.getComputedTiming?.().progress ?? 1, q = t.shape ? t.shape(p) : p; return t.from.map((a, i) => mix(a, t.to[i], q));
  }
  set(next) {
    const before = this.values(); const { at, ...rest } = next;
    if (at !== undefined) { this.where = at; const p = this.spot(at) || this.homeSpot(); rest.x = p.x; rest.y = p.y; } else if ('x' in rest || 'y' in rest) this.loose = true;
    Object.assign(this.state, rest); const after = this.values();
    for (const ch of Object.keys(after)) if (after[ch].some((v, i) => v !== before[ch][i])) { this.stopTrack(ch); this.el.style[ch] = this.css(ch, after[ch]); }
    return this;
  }
  stopTrack(ch) { const t = this.tracks[ch]; if (!t) return; delete this.tracks[ch]; t.anim.onfinish = null; t.anim.cancel(); t.done(); }
  /** 動到新的地方。被下一個動作蓋掉的那一次，會直接算結束。 */
  to(next, ms = 240, ease = 'out') {
    if (this.gone || this.stage.dead) return new Promise(() => {});
    const start = {}; for (const ch of ['translate', 'rotate', 'scale', 'opacity']) start[ch] = this.now(ch);
    const { at, ...rest } = next;
    if (at !== undefined) { this.where = at; const p = this.spot(at) || this.homeSpot(); rest.x = p.x; rest.y = p.y; } else if ('x' in rest || 'y' in rest) this.loose = true;
    Object.assign(this.state, rest); const end = this.values(), waits = [];
    for (const ch of Object.keys(end)) {
      if (end[ch].every((v, i) => Math.abs(v - start[ch][i]) < 1e-4)) { if (!this.tracks[ch]) continue; }
      this.stopTrack(ch); this.el.style[ch] = this.css(ch, end[ch]);
      if (ms <= 0) continue;
      const shape = ease === 'bounce' ? bounce : null, keys = shape ? Array.from({ length: 13 }, (_, i) => ({ [ch]: this.css(ch, start[ch].map((a, k) => mix(a, end[ch][k], shape(i / 12)))) })) : [{ [ch]: this.css(ch, start[ch]) }, { [ch]: this.css(ch, end[ch]) }];
      const anim = this.stage.animate(this.el, keys, { duration: ms, easing: shape ? 'linear' : EASE[ease] || ease });
      waits.push(new Promise(done => { this.tracks[ch] = { anim, from: start[ch], to: end[ch], shape, done }; anim.onfinish = () => { if (this.tracks[ch]?.anim === anim) delete this.tracks[ch]; done(); }; }));
    }
    const all = waits.length ? Promise.all(waits) : ms > 0 ? this.stage.wait(ms) : Promise.resolve();
    return all.then(() => (this.stage.dead ? new Promise(() => {}) : this));
  }
  /** 沿路線走。points 是座標，或 fx.path() 給的關鍵影格。 */
  path(points, ms, { ease = 'linear', loop = false, turn = true, flat = false, delay = 0 } = {}) {
    const f = points[0]?.rot !== undefined ? points : samplePath(points, 60); this.stopTrack('translate'); if (turn) this.stopTrack('rotate');
    this.running?.cancel();
    const keys = f.map(p => ({ translate: this.css('translate', [p.x, p.y]), ...(turn ? { rotate: `${flat ? 0 : p.rot}deg` } : {}) }));
    const anim = this.stage.animate(this.el, keys, { duration: ms, easing: EASE[ease] || ease, iterations: loop ? Infinity : 1, delay, fill: delay ? 'backwards' : 'none' });
    this.running = anim; const last = f.at(-1);
    if (!loop) { Object.assign(this.state, { x: last.x, y: last.y }); if (turn && !flat) this.state.rot = last.rot; this.write(['translate', 'rotate']); this.loose = true; }
    return new Promise(done => { anim.onfinish = () => { if (this.running === anim) this.running = null; if (!this.stage.dead) done(this); }; });
  }

  // ---------------------------------------------------------------- 小動作（疊在位置上面，不影響位置）
  play(name, keys, opt) { this.acts ||= {}; this.acts[name]?.cancel(); const anim = this.stage.animate(this.el, keys, opt); this.acts[name] = anim; return new Promise(done => { anim.onfinish = () => { if (this.acts[name] === anim) delete this.acts[name]; if (!this.stage.dead) done(this); }; }); }
  /** 壓扁回彈。手指碰下去的那一刻就要看得到。 */
  pop(amount = .92) { return this.play('pop', [{ transform: 'scale(1)' }, { transform: `scale(${amount + .02},${amount - .03})`, offset: .28 }, { transform: 'scale(1.05,1.06)', offset: .62 }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' }); }
  wiggle(times = 2, deg = 5) { if (calm()) return this.pop(.97); const k = [{ transform: 'rotate(0)' }]; for (let i = 0; i < times * 2; i++) k.push({ transform: `rotate(${i % 2 ? -deg : deg}deg)` }); k.push({ transform: 'rotate(0)' }); return this.play('pop', k, { duration: 150 * times + 120, easing: 'ease-in-out' }); }
  nod(by = 14) { const y = by * this.stage.view.unit; return this.play('pop', [{ transform: 'translateY(0)' }, { transform: `translateY(${-y}px)` }, { transform: 'translateY(0)' }], { duration: 320, easing: 'ease-in-out' }); }
  /** 一直輕輕晃：「可以碰我」。 */
  sway(on = true, { deg = 2.4, ms = 900 } = {}) { this.swaying?.cancel(); this.swaying = null; if (on && !calm()) this.swaying = this.stage.animate(this.el, [{ transform: `rotate(${-deg}deg) scale(1)` }, { transform: `rotate(${deg}deg) scale(1.03)` }], { duration: ms, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }); return this; }
  /** 上下輕輕飄。 */
  float(by = 10, ms = 1700, delay = 0) { this.swaying?.cancel(); const y = by * this.stage.view.unit; this.swaying = calm() ? null : this.stage.animate(this.el, [{ transform: 'translateY(0)' }, { transform: `translateY(${-y}px)` }], { duration: ms, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', delay: -delay }); return this; }
  /** 暖黃光圈一亮一暗。 */
  glow(on = true) {
    if (!on) { this.glowAnim?.cancel(); this.glowEl?.remove(); this.glowEl = this.glowAnim = null; return this; }
    if (this.glowEl) return this;
    this.glowEl = el('i', 'glow'); this.el.prepend(this.glowEl);
    this.glowAnim = this.stage.animate(this.glowEl, [{ opacity: .45, scale: '.94' }, { opacity: 1, scale: '1.08' }], { duration: 760, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }); return this;
  }
  get glowing() { return !!this.glowEl; }
  /** 拿起來：放大一點、影子拉遠。 */
  lift(on = true) {
    if (on && !this.shade) { this.shade = el('i', 'shade'); this.el.prepend(this.shade); this.zBefore = this.el.style.zIndex; this.el.style.zIndex = 500; }
    if (!on && this.shade) { this.shade.remove(); this.shade = null; this.el.style.zIndex = this.zBefore; }
    const before = this.now('scale'); this.state.lift = on ? 1.08 : 1; const after = this.values().scale; this.stopTrack('scale'); this.el.style.scale = this.css('scale', after);
    const anim = this.stage.animate(this.el, [{ scale: this.css('scale', before) }, { scale: this.css('scale', after) }], { duration: 120, easing: EASE.back }); this.tracks.scale = { anim, from: before, to: after, done: () => {} }; anim.onfinish = () => { if (this.tracks.scale?.anim === anim) delete this.tracks.scale; };
    return this;
  }
  /** 彈回原位。做錯、沒放好、手指被搶走都用這個。 */
  home(ms = 240, ease = 'back') { this.where = null; const p = this.homeSpot(); const r = this.to({ x: p.x, y: p.y, rot: this.opts.rot || 0, scale: (p.scale || 1) * (this.opts.scale ?? 1), alpha: 1 }, ms, ease); this.loose = false; return r; }

  // ---------------------------------------------------------------- 其他
  add(child) { if (!(child instanceof Actor)) return this; child.parent = this; this.kids.add(child); this.el.append(child.el); child.el.classList.add('kid'); child.where = null; child.place(); child.write(); return child; }
  hit(pad = 0) { this.pad = pad; return this; }
  z(n) { this.el.style.zIndex = n; return this; }
  hide() { this.el.style.visibility = 'hidden'; this.enabled = false; return this; }
  show() { this.el.style.visibility = ''; this.enabled = true; return this; }
  get visible() { return !this.gone && this.enabled && this.el.style.visibility !== 'hidden' && this.state.alpha > .05; }
  /** 現在在畫面上的哪裡（離畫面左上角多少 su），動到一半也準。 */
  rect() { const r = this.el.getBoundingClientRect(), u = this.stage.view.unit, o = this.stage.origin || ORIGIN; return { x: (r.x + r.width / 2 - o.x) / u, y: (r.y + r.height / 2 - o.y) / u, w: r.width / u, h: r.height / u }; }
  point() { const r = this.rect(); return { x: r.x, y: r.y }; }
  box() { return hitBox(this.rect(), this.pad); }
  remove() {
    if (this.gone) return; this.gone = true; this.clipTimer?.(); for (const ch of Object.keys(this.tracks)) this.stopTrack(ch); this.running?.cancel(); this.swaying?.cancel(); this.glowAnim?.cancel();
    for (const kid of [...this.kids]) kid.remove(); this.parent?.kids.delete(this); this.stage.actors.delete(this); this.onRemove?.forEach(fn => fn()); this.el.remove();
  }
}

// 特效：星星、水花、煙、紙花畫在一張 canvas 上；沒東西要畫就整張藏起來。鐵軌貼一次就變成不動的圖。
import { Actor } from './actor.js';
import { art } from './art.js';
import { samplePath, mix } from './math.js';

const KINDS = {
  star: { g: 520, v: 420, life: .9, size: 46, spin: 4, art: ['common/hud#star'] },
  confetti: { g: 460, v: 560, life: 1.5, size: 20, spin: 8, paper: true },
  dust: { g: -30, v: 130, life: .55, size: 44, colors: ['#e9d3a5', '#f6e7c4'] },
  smoke: { g: -160, v: 46, life: 1.5, size: 54, grow: 1.6, colors: ['#ffffff', '#f1f6fb'] },
  splash: { g: 760, v: 330, life: .7, size: 22, colors: ['#bdeefe', '#ffffff', '#6fcdf2'] },
  leaf: { g: 190, v: 170, life: 1.3, size: 22, spin: 5, colors: ['#6fbf4a', '#93d25e', '#4e9c3c'], leaf: true },
  spark: { g: 240, v: 330, life: .45, size: 14, colors: ['#ffe071', '#fff6bf'] },
};
const PAPER = ['#ff6f61', '#ffc93a', '#43b8a3', '#4aa8e8', '#ff9a3d', '#8fd069'];

export function createFx(stage) {
  const canvas = document.createElement('canvas'); canvas.className = 'fx'; canvas.style.zIndex = 700; canvas.style.display = 'none'; stage.root.append(canvas);
  const ctx = canvas.getContext('2d'), list = []; let stop = null, dpr = 1;
  const fit = () => { const v = stage.view; dpr = Math.min(1.5, devicePixelRatio || 1); canvas.width = Math.round(v.px.w * dpr); canvas.height = Math.round(v.px.h * dpr); };
  const sprite = (id, i = 0) => { const names = Array.isArray(id) ? id : art.frames('common/puffs', id), key = names[Math.min(i, names.length - 1)]; if (!key) return null; const f = art.lookup(key); if (!f?.ready) return null; const item = art.use(f.src, stage.owner); return item.ok ? { img: item.img, f } : null; };
  const names = { dust: 'dust', smoke: 'smoke', splash: 'splash', spark: 'glint' };
  function draw(dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); const k = stage.view.unit * dpr;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]; p.t += dt; const q = p.t / p.life; if (q >= 1) { list.splice(i, 1); continue; } if (q < 0) continue;
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .985; p.r += p.spin * dt;
      const size = p.size * (1 + (p.grow || 0) * q), a = q > .7 ? (1 - q) / .3 : 1;
      ctx.setTransform(k, 0, 0, k, p.x * k, p.y * k); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, a);
      const count = p.pic ? 1 : art.frames('common/puffs', names[p.kind] || p.kind).length, pic = p.pic ? sprite(p.pic) : count ? sprite(names[p.kind] || p.kind, Math.floor(q * count)) : null;
      if (pic) { const [bx, by, bw, bh] = pic.f.box, h = size * bh / bw; ctx.drawImage(pic.img, bx, by, bw, bh, -size / 2, -h / 2, size, h); continue; }
      ctx.fillStyle = p.color; ctx.strokeStyle = '#16375f'; ctx.lineWidth = 3;
      if (p.paper) { const w = size * Math.abs(Math.cos(p.t * 9 + p.seed)); ctx.fillRect(-w / 2, -size / 2, w, size * .7); }
      else if (p.leaf) { ctx.beginPath(); ctx.ellipse(0, 0, size / 2, size / 4, 0, 0, 7); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(0, 0, size / 2 * (p.kind === 'splash' ? 1 - q * .6 : 1), 0, 7); ctx.fill(); }
    }
    if (!list.length) { stop?.(); stop = null; canvas.style.display = 'none'; }
  }
  const wake = () => { if (stop || stage.dead) return; fit(); canvas.style.display = ''; stop = stage.every(draw); };
  stage.onLayout(() => { if (stop) fit(); });

  const fx = stage.fx = {
    /** 在 (x, y) 噴 n 個。kind：star confetti dust smoke splash leaf spark */
    burst(kind, x, y, n = 12, { spread = Math.PI * 2, dir = -Math.PI / 2, power = 1 } = {}) {
      const K = KINDS[kind] || KINDS.star; if (x && typeof x === 'object') { const p = x.point ? x.point() : x; n = typeof y === 'number' ? y : n; x = p.x; y = p.y; }
      for (let i = 0; i < Math.min(n, 80) && list.length < 220; i++) {
        const a = dir + (Math.random() - .5) * spread, v = K.v * power * (.45 + Math.random() * .75), colors = K.colors || PAPER;
        list.push({ kind, x: x + (Math.random() - .5) * 16, y: y + (Math.random() - .5) * 16, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: K.g, life: K.life * (.75 + Math.random() * .5), size: K.size * (.7 + Math.random() * .6), r: Math.random() * 6, spin: (K.spin || 0) * (Math.random() - .5) * 2, grow: K.grow, t: 0, color: colors[i % colors.length], pic: K.art, paper: K.paper, leaf: K.leaf, seed: Math.random() * 6 });
      }
      wake();
    },
    /** 一顆東西從這裡飛到那裡，邊飛邊轉。kind 是 'star' 或圖的名字。 */
    fly(kind, from, to, ms = 620, { w = 90, spin = 360, arc = 160 } = {}) {
      const a = from.point ? from.point() : from, b = to.point ? to.point() : to, id = kind === 'star' ? 'common/hud#star' : kind, layer = stage.layer('fly', { z: 720, parallax: 0 });
      const thing = new Actor(layer, id, { x: a.x, y: a.y, w }), keys = [];
      for (let i = 0; i <= 16; i++) { const p = i / 16, e = p * p * (3 - 2 * p); keys.push({ translate: thing.css('translate', [mix(a.x, b.x, e), mix(a.y, b.y, e) - Math.sin(e * Math.PI) * arc]), rotate: `${spin * e}deg`, scale: String(1 + Math.sin(e * Math.PI) * .35 - e * .25) }); }
      thing.set({ x: b.x, y: b.y }); const anim = stage.animate(thing.el, keys, { duration: ms, easing: 'linear' });
      return new Promise(done => { anim.onfinish = () => { thing.remove(); if (!stage.dead) done(); }; });
    },
    path: (points, n = 60, opt) => samplePath(points, n, opt),
    /** 沿路線貼軌道條，貼好就是一張不動的圖。points 是圖層座標（su）。 */
    rail(layer, points, { width = 60, z = 0, id = 'island/rail', scale = 1 } = {}) {
      const list = Array.isArray(points[0]) || points[0]?.x !== undefined ? [points] : points, lines = list.map(p => samplePath(p, Math.max(40, Math.round(p.length * 30))));
      const xs = lines.flat().map(p => p.x), ys = lines.flat().map(p => p.y), pad = width, x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x0, h = Math.max(...ys) + pad - y0;
      const f = art.lookup(id), a = new Actor(layer, '', { x: x0 + w / 2, y: y0 + h / 2, w, h, z, name: 'rail' }); a.found = null; a.size = { w, h };
      const paint = item => {
        if (a.gone || !item.ok) return; const k = Math.min(1.6, stage.view.unit * Math.min(2, devicePixelRatio || 1)) * scale, c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d');
        const [bx, by, bw, bh] = f.box, per = bh / width;
        for (const line of lines) for (let i = 0; i < line.length - 1; i++) {
          const p = line[i], q = line[i + 1], len = q.at - p.at, sx = (p.at * per) % (bw - len * per); g.setTransform(k, 0, 0, k, (p.x - x0) * k, (p.y - y0) * k); g.rotate(p.rot * Math.PI / 180);
          g.drawImage(item.img, bx + Math.max(0, sx), by, Math.min(bw, len * per), bh, -.6, -width / 2, len + 1.6, width);
        }
        const url = c; url.className = 's'; a.skin?.remove(); a.skin = url; a.el.prepend(url);
      };
      if (f) void art.use(f.src, stage.owner).ready.then(paint); return a;
    },
    /** 點到空的地方：冒一朵小花或一點水花。 */
    poke(x, y, kind) { fx.burst(kind || 'spark', x, y, 7); },
    clear() { list.length = 0; },
    destroy() { list.length = 0; canvas.width = canvas.height = 1; canvas.remove(); },
  };
  return fx;
}

// 換場：火車開過去、雲合起來、木門關上、船帆拉過去。蓋上 340 毫秒、掀開 340 毫秒。
// 蓋子蓋著的時候一直有東西在動；整片底下墊著同色的布，不會漏出空白。
import { Actor } from './stage/actor.js';
import { art } from './stage/art.js';
import { createStage } from './stage/stage.js';
import { sfx } from './sound/sfx.js';

export const COVER = 340, OPEN = 340;
/** 火車和雲一直留在記憶體；木門和船帆要用之前才載。 */
export const COVER_ART = { train: ['common/pass-train'], cloud: ['common/cloud-l'], door: ['common/door-leaf'], sail: ['common/sail'] };
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const cloth = { train: 'linear-gradient(#1b4f9c 0 50%,#1a2742 50%)', cloud: 'radial-gradient(circle at 30% 30%,#fff,#dff3ff 60%,#c8e9fb)', door: 'repeating-linear-gradient(90deg,#b9743a 0 118px,#8a5026 118px 124px)', sail: 'linear-gradient(100deg,#fff4d8,#ffe3ad 60%,#f7cf85)' };

export function createTransitions(root) {
  let now = null;
  const make = kind => {
    const stage = createStage(root, { name: 'cover', index: 9000 }), layer = stage.layer('cover', { parallax: 0 }), v = stage.view, W = v.w, H = v.h, u = v.unit; stage.root.style.contain = 'none';
    const sheet = (css, w) => { const e = document.createElement('div'); e.style.cssText = `position:absolute;left:0;top:0;width:${w * u}px;height:${H * u}px;background:${css}`; layer.el.append(e); return e; };
    const move = (e, from, to, ms, ease = 'linear') => { e.style.transform = `translateX(${to * u}px)`; return stage.animate(e, [{ transform: `translateX(${from * u}px)` }, { transform: `translateX(${to * u}px)` }], { duration: ms, easing: ease }).finished.catch(() => {}); };
    const put = (host, id, w, h, x, flip = false) => { const f = art.lookup(id); if (!f?.ready) return null; const a = new Actor(layer, id, { w, h }); host.append(a.el); a.set({ x: x + w / 2, y: H / 2, flip }); return a; };

    if (calm()) { const e = sheet(cloth[kind], W); e.style.opacity = 0; const fade = (a, b, ms) => { e.style.opacity = b; return stage.animate(e, [{ opacity: a }, { opacity: b }], { duration: ms }).finished; }; return { stage, cover: () => fade(0, 1, 200), open: () => fade(1, 0, 200) }; }
    if (kind === 'train') {
      // 車頭朝左，從右邊開進來。車身一節 0.89 個畫面高，接到蓋滿為止；要多等，就再接。
      const h = H * 1.02, body = Math.round(h * 768 / 864), head = body, n = Math.ceil(W / body) + 1, long = head + body * n, strip = sheet('none', long); strip.style.height = `${H * u}px`;
      const back = document.createElement('div'); back.style.cssText = `position:absolute;left:${head * u}px;top:0;width:${(long - head) * u}px;height:100%;background:${cloth.train}`; strip.append(back);
      const real = put(strip, 'common/pass-train#head', head + 2, h, 0); if (real) for (let i = 0; i < n; i++) put(strip, 'common/pass-train#body', body + 2, h, head + body * i); const cars = strip.children.length;
      let hold = null; const covered = -(head + 4);
      return { stage, cover: () => { sfx.play('whistle-short'); return move(strip, W, covered, COVER, 'cubic-bezier(.3,.1,.6,1)'); },
        hold() { if (cars > 1) hold = stage.animate(strip, [{ transform: `translateX(${covered * u}px)` }, { transform: `translateX(${(covered - (body * n - W > 0 ? Math.min(body, body * n - W) : 0)) * u}px)` }], { duration: 3000, easing: 'ease-out' }); },
        open: () => { let from = covered; if (hold) { const p = hold.effect.getComputedTiming().progress ?? 0; from = covered - Math.min(body, Math.max(0, body * n - W)) * p; hold.cancel(); } return move(strip, from, -long - 20, OPEN, 'cubic-bezier(.4,0,.7,.7)'); } };
    }
    if (kind === 'sail') { const e = sheet(cloth.sail, W + 80); put(e, 'common/sail', Math.max(W + 80, H), Math.max(W + 80, H), 0); return { stage, cover: () => { sfx.play('wind'); return move(e, W + 40, -40, COVER, 'cubic-bezier(.2,.6,.4,1)'); }, open: () => move(e, -40, -W - 120, OPEN, 'cubic-bezier(.6,0,.8,.4)') }; }
    // 雲和木門都是左右兩片合起來。雲的圖左邊六成是滿的，所以往中間多推一點，兩邊的雲疊在一起才不會漏縫。
    const id = kind === 'door' ? 'common/door-leaf' : 'common/cloud-l', soft = kind === 'cloud', half = W / 2 + 2, side = soft ? Math.max(half / .56, H * 1.02) : Math.max(half, H), x0 = soft ? half + 30 - side * .6 : half - side, L = sheet(soft ? 'none' : cloth.door, half), R = sheet(soft ? 'none' : cloth.door, half);
    const got = put(L, id, side, side, x0); put(R, id, side, side, half - x0 - side, true); R.style.left = `${(W - half) * u}px`;
    if (soft && !got) for (const e of [L, R]) e.style.background = cloth.cloud;
    const veil = soft ? sheet(cloth.cloud, W) : null; if (veil) { veil.style.opacity = 0; layer.el.prepend(veil); }
    const far = Math.max(half, x0 + side) + 30;
    return { stage,
      cover: () => { sfx.play(soft ? 'wind' : 'door-close'); if (veil) { veil.style.opacity = 1; stage.animate(veil, [{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }], { duration: COVER }); } return Promise.all([move(L, -far, 0, COVER, 'cubic-bezier(.2,.7,.3,1)'), move(R, far, 0, COVER, 'cubic-bezier(.2,.7,.3,1)')]); },
      hold() { stage.animate(L, [{ transform: 'translateX(0)' }, { transform: `translateX(${-10 * u}px)` }], { duration: 700, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }); stage.animate(R, [{ transform: 'translateX(0)' }, { transform: `translateX(${10 * u}px)` }], { duration: 700, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }); },
      open: () => { if (!soft) sfx.play('door-open'); if (veil) { veil.style.opacity = 0; stage.animate(veil, [{ opacity: 1 }, { opacity: 0, offset: .4 }, { opacity: 0 }], { duration: OPEN }); } return Promise.all([move(L, 0, -far, OPEN, 'cubic-bezier(.6,0,.8,.4)'), move(R, 0, far, OPEN, 'cubic-bezier(.6,0,.8,.4)')]); } };
  };
  return {
    async cover(kind) { now?.stage.destroy(); now = make(cloth[kind] ? kind : 'train'); await now.cover(); now.hold?.(); },
    async open() { const mine = now; if (!mine) return; now = null; await mine.open(); mine.stage.destroy(); },
    get busy() { return !!now; },
    /** 開場：第一格就是蓋著的。 */
    start(kind = 'cloud') { now?.stage.destroy(); now = make(kind); if (now.stage) for (const a of document.getAnimations()) if (now.stage.root.contains(a.effect?.target)) a.finish(); now.hold?.(); return now; },
  };
}

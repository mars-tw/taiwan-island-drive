// 示範的小手（白手套）。每一種手勢都真的演一次完整動作；手指一碰畫面就收起來。
import { Actor } from './stage/actor.js';
import { art } from './stage/art.js';
import { bus } from './bus.js';

const POSE = { open: 'common/hand#open', pinch: 'common/hand#pinch', press: 'common/hand#press' };
export function createHand(stage) {
  let glove = null, turn = 0, count = 0; const layer = () => stage.layer('hand', { z: 860, parallax: 0 });
  const spotOf = t => (typeof t === 'function' ? t() : t?.point ? t.point() : t);
  // 指尖在圖的左上，手的中心往右下偏一點，指尖才會剛好碰到東西。
  const tip = p => { const f = art.lookup(POSE.press), k = f?.pivot || [.3, .12]; return { x: p.x + (.5 - k[0]) * 150, y: p.y + (.5 - k[1]) * 150 }; };
  function show(pose, p) { if (!glove || glove.gone) { glove = new Actor(layer(), POSE[pose], { x: p.x, y: p.y, w: 150, name: 'hand', alpha: 0, live: true }); } else glove.art(POSE[pose]); return glove; }
  function hide(ms = 160) { turn++; if (glove && !glove.gone) { const g = glove; glove = null; void g.to({ alpha: 0 }, ms).then(() => g.remove()); } }
  async function run(steps) {
    const mine = ++turn; count++; if (glove) { glove.remove(); glove = null; }
    for (const step of steps) { if (mine !== turn || stage.dead) return false; await step(); }
    if (mine === turn) hide(220); return true;
  }
  const come = target => async () => { const p = tip(spotOf(target)); const g = show('open', { x: p.x + 60, y: p.y + 90 }); g.set({ x: p.x + 60, y: p.y + 90, alpha: 0 }); await g.to({ x: p.x, y: p.y, alpha: 1 }, 380); };
  const pose = (name, ms = 120) => async () => { glove?.art(POSE[name]); if (name !== 'open') void glove?.pop(.9); await stage.wait(ms); };
  const move = (target, ms = 760) => async () => { const p = tip(spotOf(target)); await glove?.to({ x: p.x, y: p.y }, ms, 'inOut'); };
  const by = (dx, dy, ms) => async () => { const g = glove?.goal(); if (g) await glove.to({ x: g.x + dx, y: g.y + dy }, ms, 'inOut'); };
  const arc = (target, deg, r = 90) => async () => { const c = spotOf(target), pts = []; for (let i = 0; i <= 12; i++) { const a = (-90 + deg * i / 12 - deg / 2) * Math.PI / 180, p = tip({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }); pts.push([p.x, p.y]); } await glove?.path(pts, 900, { turn: false, ease: 'inOut' }); };
  const hand = {
    tap: a => run([come(a), pose('press', 160), () => { a.pop?.(.96); return stage.wait(80); }, pose('open', 260)]),
    drag: (a, b) => run([come(a), pose('pinch', 160), move(b), pose('open', 300)]),
    turn: (a, deg = 120, r) => run([come(a), pose('pinch', 120), arc(a, deg, r), pose('open', 240)]),
    pull: (a, dx = 0, dy = 160) => run([come(a), pose('pinch', 140), by(dx, dy, 620), pose('open', 240)]),
    hold: (a, ms = 900) => run([come(a), pose('press', ms), pose('open', 220)]),
    trace: points => run([come(points[0]), pose('press', 120), async () => { const p = points.map(q => { const t = tip(spotOf(q)); return [t.x, t.y]; }); await glove?.path(p, 340 * p.length, { turn: false, ease: 'inOut' }); }, pose('open', 240)]),
    stop: () => hide(120), get busy() { return !!glove; }, get count() { return count; },
  };
  const off = bus.on('touch', ({ box }) => { if (box?.stage === stage) hide(90); }); hand.destroy = off;
  return hand;
}

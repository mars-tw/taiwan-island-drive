// 「接起來」的共用手法（規格 5.3）：主線上一排空位，車廂一節一節掛上去，最後整列開走。
// 用在排車廂、規律、消失的車號。只管車廂怎麼動，順序對不對由場景問規則。
import { samplePath } from '../stage/math.js';

/**
 * 一條主線。opts:
 *   spot(i) → { land:[…], port:[…] }   第 i 節停在哪裡
 *   route() → [[x,y],…]                從最後一節的後面，一路到車頭開出去的地方（離畫面左上角多少 su）
 *   ghost, ghostW                      空位的圖和寬度
 */
export function createLine(t, layer, opts) {
  const { stage, sfx, fx, buzz = () => {} } = t;
  let cars = [], ghosts = [], blink = null;

  const api = {
    get cars() { return cars; },
    get full() { return cars.length >= ghosts.length; },
    /** 換一題：需要幾節。 */
    reset(count) {
      cars = []; ghosts.forEach(g => g.remove());
      ghosts = Array.from({ length: count }, (_, i) => layer.actor(opts.ghost, { ...opts.spot(i), w: opts.ghostW, z: 3, name: `slot-${i}` }));
      api.call();
    },
    /** 下一個空位閃一閃：「接這裡」。 */
    call(on = true) {
      blink?.sway(false); blink = on ? ghosts[cars.length] || null : null;
      blink?.sway(true, { deg: 1.4, ms: 620 });
    },
    next: () => ghosts[cars.length] || ghosts.at(-1),
    /** 接到車尾。loco 會往後頓一下，像真的撞上掛勾。 */
    async join(car, loco) {
      const i = cars.length; cars.push(car); car.joined = true; car.z(6);
      ghosts[i]?.to({ alpha: 0 }, 120); api.call();
      await car.to({ at: opts.spot(i), scale: 1, rot: 0 }, 220, 'out');
      if (!car.joined) return;
      sfx.play('couple'); buzz('snap');
      const p = car.point(); fx.burst('spark', p.x - car.size.w * .48, p.y + car.size.h * .28, 6);
      for (const other of [loco, ...cars.slice(0, i)]) other?.play('pop', [{ transform: 'translateX(0)' }, { transform: `translateX(${7 * stage.view.unit}px)` }, { transform: 'translateX(0)' }], { duration: 220 });
    },
    /** 某一節被拿走，後面的往前補。 */
    lose(car) {
      const at = cars.indexOf(car); if (at < 0) return -1;
      cars.splice(at, 1); car.joined = false;
      cars.slice(at).forEach((c, k) => { void c.to({ at: opts.spot(at + k) }, 220); });
      ghosts.forEach((g, i) => { void g.to({ alpha: i < cars.length ? 0 : 1 }, 140); }); api.call();
      return at;
    },
    /** 從第 keep 節開始掛勾鬆開，一節一節滑回側線。 */
    async loosen(keep) {
      const off = cars.splice(keep); off.forEach(c => { c.joined = false; });
      ghosts.forEach((g, i) => { if (i >= keep) void g.to({ alpha: 1 }, 160); });
      if (off[0]) { const p = off[0].point(); fx.burst('spark', p.x - off[0].size.w * .48, p.y, 9); await off[0].wiggle(1, 5); }
      await Promise.all(off.reverse().map((car, i) => stage.wait(i * 80).then(() => { sfx.play('clunk', { rate: 1 + i * .06, volume: .7 }); return car.home(420, 'inOut'); })));
      api.call(); return off;
    },
    /** 整列開走。每一節走同樣長的路，車距不會變。 */
    async depart(loco, ms = 1500) {
      api.call(false); ghosts.forEach(g => { void g.to({ alpha: 0 }, 100); });
      const line = opts.route(), whole = samplePath(line, 160), train = [loco, ...cars];
      const near = p => whole.reduce((b, q, i) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(whole[b].x - p.x, whole[b].y - p.y) ? i : b), 0);
      const starts = train.map(a => near(a.goal())), run = whole.total - whole[Math.min(...starts)].at, end = whole.at(-1), dir = Math.sign(end.x - whole.at(-2).x) || 1;
      const place = s => {
        if (s >= whole.total) return { x: end.x + dir * (s - whole.total), y: end.y, rot: 0 };
        const i = Math.min(whole.length - 2, Math.floor(s / whole.total * 160)), a = whole[i], b = whole[i + 1], k = (s - a.at) / Math.max(1e-6, b.at - a.at);
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, rot: -26 * Math.sin(2 * a.rot * Math.PI / 180) };   // 過彎歪一歪，車子不會翻過來
      };
      await Promise.all(train.map((a, n) => {
        const s0 = whole[starts[n]].at, p0 = a.goal(), first = place(s0), off = { x: p0.x - first.x, y: p0.y - first.y };
        const keys = Array.from({ length: 41 }, (_, i) => { const p = place(s0 + run * i / 40); return { x: p.x + off.x, y: p.y + off.y, rot: p.rot }; });
        return a.path(keys, ms, { ease: 'in' });
      }));
    },
  };
  return api;
}

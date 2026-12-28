// 方向盤。3～4 歲：手指壓在右半邊就往右、左半邊就往左，離中心越遠轉越多。
// 5 歲以上：真的用轉的，左右各 100 度，放開 0.3 秒回正。兩種都可以只點一下：點哪一邊就往哪邊轉一下。
import { wheelInput } from './assist.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NUDGE = 1.1;                                        // 點一下轉多久（秒）

export function createWheel({ layer, input, land, port, w, small = true, z = 20, art = 'ride-car/controls#wheel', onTouch }) {
  const wheel = layer.actor(art, { land, port, w, z, live: true, name: 'wheel', label: '方向盤' }), held = `${art}-held`;
  let deg = 0, goal = 0, value = 0, down = false, raw = 0, last = 0, nudge = 0, coach = null, push = 0;
  const side = p => clamp(p.x / (p.w * 0.36), -1, 1), angle = p => Math.atan2(p.y, p.x) * 180 / Math.PI;
  const off = input.press(wheel, {
    sound: 'tap',
    onDown(p) { down = true; coach = null; nudge = 0; raw = deg; last = angle(p); if (small) goal = side(p); wheel.art(held); onTouch?.(); },
    onMove(p) {
      if (small) { goal = side(p); return; }
      if (Math.hypot(p.x, p.y) < 24) return;
      let d = angle(p) - last; last += d; if (d > 180) d -= 360; if (d < -180) d += 360; raw = clamp(raw + d, -100, 100); goal = wheelInput(raw);
    },
    onUp(p) { down = false; wheel.art(art); if (p.tap && Math.abs(p.x) > 12) { goal = Math.sign(p.x) * (small ? Math.max(0.6, Math.abs(side(p))) : 0.7); nudge = NUDGE; } else goal = 0; },
  });
  return {
    actor: wheel, off,
    get touched() { return down || nudge > 0; },
    get value() { return value; },
    /** 阿路伸手幫忙轉；傳 null 就還給孩子。 */
    help(v) { coach = v; },
    /** 靠近路邊時方向盤自己頂回來一點，手上感覺得到。 */
    feel(v) { push = v; },
    /** 每一格叫一次，回傳 −1（左）～1（右）。 */
    update(dt) {
      if (nudge > 0 && !down) { nudge -= dt; if (nudge <= 0) goal = 0; }
      const want = !down && nudge <= 0 && coach !== null ? coach : goal;
      value += (want - value) * Math.min(1, dt * (down ? 13 : 8));
      if (Math.abs(value) < 0.004 && !want) value = 0;
      const show = down && !small ? raw + push * 26 : (value + push * 0.4) * 78;
      if (Math.abs(show - deg) > 0.05) { deg += (show - deg) * Math.min(1, dt * 22); wheel.set({ rot: deg }); }
      return value;
    },
  };
}

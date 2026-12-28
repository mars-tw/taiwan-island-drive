// 三種駕駛場景共用的底：把立體畫面放進舞台、換算位置、靜音、凍結、繪圖環境被收走時回小島。
import { take, mark, drop, canvasOf, onLost } from '../gl.js';
import { readSettings, subscribeSettings } from '../../shared/settings.js';

export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const quality = () => readSettings().quality;

/**
 * 儀表台上緣在畫布的哪裡，切成 25 段。dash：{ land:{w,y}, port:{w,y}, top:[圖上 17 個位置的上緣，圖高 512] }，跟場景擺圖用同一組數字。
 * 往裡面多留 10 su，邊邊不會露出沒畫到的地方。
 */
export function hidden(v, view, dash) {
  const p = v.land ? dash.land : dash.port, side = v.land ? view.land : view.port, k = p.w / 1536, t = side.t || 0, h = v.h - t - (side.b || 0), out = [];
  for (let i = 0; i <= 24; i++) {
    const x = ((i / 24 - 0.5) * v.w / k + 768) / 1536 * 16, a = Math.max(0, Math.min(15, Math.floor(x))), q = Math.max(0, Math.min(1, x - a)), top = dash.top[a] * (1 - q) + dash.top[a + 1] * q;
    out.push(Math.min(1, (v.h + p.y + (top - 256) * k + 10 - t) / h));
  }
  return out;
}

/** view：{ land:{t,b}, port:{t,b} }，離上下緣多少 su，被儀表台蓋住的地方不畫。 */
export async function mountRide({ stage, kind, options, view, lift = { land: 0, port: 0 }, dash = null, go }) {
  const ride = await take(kind, { quality: quality(), ...options }), since = mark();
  stage.view3d({ ...view, canvas: canvasOf() });
  ride.mute(readSettings().muted); const raise = () => { ride.lift(stage.view.land ? lift.land : lift.port); ride.cover(dash ? hidden(stage.view, view, dash) : null); }; raise();
  const offs = [
    subscribeSettings(s => ride.mute(s.muted)),
    onLost(() => go('island', {}, { via: 'cloud' })),
    stage.onLayout(() => { raise(); ride.resize(); ride.still(); }),
  ];
  return {
    ride,
    /** 立體畫面上的位置（0～1）→ 舞台上的位置（su）。 */
    spot(p) { if (!p) return null; const v = stage.view, side = v.land ? view.land : view.port, t = side.t || 0; return { x: p.x * v.w, y: t + p.y * (v.h - t - (side.b || 0)) }; },
    freeze(on) { ride.freeze(on); },
    leave() { for (const off of offs) off?.(); ride.freeze(true); drop(since); },
  };
}

/** 三個圓燈、大門、阿路這些東西都等手指或時間，不等別人：同一件事不會重複做兩次。 */
export function once(fn) { let done = false; return (...args) => { if (done) return undefined; done = true; return fn(...args); }; }

/** 開車、開飛機時阿路躲在儀表台後面，只有要說話才探頭出來（規格 4）。 */
export function peekingCoach({ stage, coach, voice }, { layer, land, port, w, sink = 230, z = 1 }) {
  const alu = seatedCoach(coach, { layer, land, port, w, z }), low = ref => [ref[0], ref[1], ref[2], ref[3] + sink]; let up = false, timer = null;
  const place = (on, ms) => { up = on; void alu.to({ at: on ? { land, port } : { land: low(land), port: low(port) } }, ms, on ? 'back' : 'in'); };
  place(false, 0);
  const off = voice.onChange(on => {
    timer?.(); timer = null; if (alu.gone) return;
    if (on) { if (!up) place(true, 260); } else timer = stage.after(900, () => place(false, 300));
  });
  (alu.onRemove ||= []).push(off);
  Object.defineProperty(alu, 'peeking', { get: () => up }); return alu;
}

/** 一顆星星飛進罐子，拿得越多音越高。 */
export function starToJar({ fx, sfx, jar }, from, n) {
  sfx.play('star-1', { rate: 1 + Math.min(12, n) * 0.055 });
  return fx.fly('star', from, jar, 560).then(() => { jar.setCount(jar.count() + 1); void jar.pop(1.06); fx.burst('spark', jar, 8); });
}

const DRIVE = 'coach/coach-drive#';
/** 繫好安全帶坐在旁邊的阿路：看前面、指左邊、指右邊、拍手。 */
export function seatedCoach(coach, opts) {
  const alu = coach.stand({ drive: true, ...opts });
  alu.lean = (way, ms = 1700) => alu.act(`${DRIVE}${way}`, { ms, fps: 3 });
  alu.clap = (ms = 2600) => alu.act(`${DRIVE}clap`, { ms, fps: 6 });
  alu.point_to = target => { const p = alu.point(), q = target?.point ? target.point() : target; return q ? alu.lean(q.x < p.x ? 'left' : 'right') : alu; };
  alu.cheer = alu.clap; alu.think = ms => alu.lean('left', ms); return alu;
}

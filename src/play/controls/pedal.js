// 踏板。點一下就黏住，再點一下彈起來；踩住超過 1.2 秒放開也黏住（5 歲以上踩一下下就放，只算踩一下下）。
// 3～4 歲踩過就黏著，手可以放開。黏住一秒半內的連點不算彈起來，小孩很愛連續拍。
import { sfx } from '../sound/sfx.js';

export function createPedal({ layer, input, id, land, port, w, small = true, latch = false, z = 18, onDown, onUp, label }) {
  const up = `ride-car/controls#${id}-up`, pressed = `ride-car/controls#${id}-down`;
  const pedal = layer.actor(up, { land, port, w, z, live: true, name: id, label });
  let on = false, stuck = false, since = 0, brief = 0;
  const put = (next, quiet) => {
    if (next === on) return; on = next; pedal.art(on ? pressed : up);
    if (!quiet) { if (on) onDown?.(); else onUp?.(); }
  };
  const off = input.press(pedal, {
    sound: 'pedal',
    onDown() { const was = stuck; brief = 0; pedal.before = was; stuck = false; if (!on) since = performance.now(); put(true); },
    onUp(p) {
      if (p.lost) { if (pedal.before) stuck = true; else put(false); return; }
      if (!latch) { if (p.ms < 260) brief = 0.55; else put(false); return; }                     // 煞車：點一下就踩半秒
      const quick = p.ms < 300;
      if (pedal.before && quick && performance.now() - since > 1500) { put(false); sfx.play('pedal', { rate: 0.8 }); return; }
      if (small || quick || p.ms > 1200 || pedal.before) stuck = true; else put(false);
    },
  });
  return {
    actor: pedal, off,
    get down() { return on; },
    release() { stuck = false; brief = 0; put(false, true); },
    /** 阿路幫忙踩。 */
    press() { stuck = true; since = performance.now(); put(true); },
    update(dt) { if (brief > 0) { brief -= dt; if (brief <= 0) put(false); } },
  };
}

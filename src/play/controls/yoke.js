// 雙手操縱桿：左右各一個握把，中間一根橫桿。抓著往左右帶就轉彎，往上推飛機往上，往下拉飛機往下，放開就平飛。
// 點左邊握把往左轉一下，點右邊往右轉一下。單手也能開，兩隻手一起就取平均。
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createYoke({ layer, input, bar, left, right, z = 18, onTouch }) {
  const K = 'ride-flight/controls#';
  const beam = { land: layer.actor(`${K}bar`, { ...bar, z, live: true, name: 'yoke-bar' }), port: layer.actor(`${K}bar-short`, { ...bar, z, live: true, name: 'yoke-bar-short' }) };
  // 握把離兩邊 200 su；螢幕很寬的時候不再往外，橫桿跟著變長，兩端永遠接在握把後面
  const reach = () => { const v = layer.stage.view; return v.land ? Math.min(v.w / 2 - 200, 500) : 235; };
  const showBar = () => { const v = layer.stage.view.land; beam[v ? 'land' : 'port'].show(); beam[v ? 'port' : 'land'].hide(); if (v) beam.land.resize(reach() * 2 + 120, 170); }; showBar();
  const hands = [], grips = [['grip-l', left, '往左'], ['grip-r', right, '往右']].map(([art, place, label], i) => {
    const grip = layer.actor(K + art, { ...place, land: ['C', 'B', (i ? 1 : -1) * reach(), place.land[3]], z: z + 1, live: true, name: art, label });
    hands[i] = null;
    const off = input.press(grip, {
      sound: 'lift',
      onDown() { hands[i] = { roll: 0, pitch: 0 }; tap = null; grip.art(`${K}${art}-held`); onTouch?.(); },
      onMove(p) { hands[i] = { roll: clamp(p.dx / 95, -1, 1), pitch: clamp(-p.dy / 80, -1, 1) }; },
      onUp(p) { hands[i] = null; grip.art(K + art); if (p.tap) { const up = p.y < -p.h * 0.28, low = p.y > p.h * 0.3; tap = { roll: up || low ? 0 : i ? 0.85 : -0.85, pitch: up ? 0.8 : low ? -0.8 : 0, left: 1.1 }; } },
    });
    return { grip, off };
  });
  let tap = null, roll = 0, pitch = 0, coach = null, still = true;
  layer.stage.onLayout(() => { showBar(); grips.forEach(({ grip }, i) => { grip.opts.land = ['C', 'B', (i ? 1 : -1) * reach(), left.land[3]]; }); pose(); });
  return {
    grips: grips.map(g => g.grip), bar: beam,
    get touched() { return hands.some(Boolean) || !!tap; },
    help(stick) { coach = stick; },
    /** 回傳 { roll, pitch }，沒有人碰就是 null（交給助飛平飛）。 */
    update(dt) {
      const on = hands.filter(Boolean); let stick = null;
      if (on.length) stick = { roll: on.reduce((s, h) => s + h.roll, 0) / on.length, pitch: on.reduce((s, h) => s + h.pitch, 0) / on.length };
      else if (tap) { tap.left -= dt; stick = { roll: tap.roll, pitch: tap.pitch }; if (tap.left <= 0) tap = null; }
      else if (coach) stick = coach;
      const want = stick || { roll: 0, pitch: 0 }, k = Math.min(1, dt * 12);
      roll += (want.roll - roll) * k; pitch += (want.pitch - pitch) * k;
      if (Math.abs(roll) < 0.003 && Math.abs(pitch) < 0.003 && !stick) { if (!still) { still = true; pose(); } return null; }
      still = false; pose(); return stick && Math.hypot(stick.roll, stick.pitch) > 0.1 ? stick : null;
    },
    off() { for (const g of grips) g.off(); },
  };
  /** 整支桿一起歪、一起推拉：橫桿轉，兩個握把繞著中間走。 */
  function pose() {
    const now = layer.stage.view.land, main = now ? beam.land : beam.port, c = main.homeSpot(), turn = roll * 12, lift = -pitch * 26, a = turn * Math.PI / 180;
    main.set({ x: c.x, y: c.y + lift, rot: turn });
    for (const { grip } of grips) { const h = grip.homeSpot(), dx = h.x - c.x, dy = h.y - c.y; grip.set({ x: c.x + dx * Math.cos(a) - dy * Math.sin(a), y: c.y + lift + dx * Math.sin(a) + dy * Math.cos(a), rot: turn }); }
  }
}

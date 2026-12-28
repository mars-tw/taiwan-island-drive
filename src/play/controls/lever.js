// 拉桿：一根直立的槽，一顆球在上面滑，會卡在幾個位置。整根槽都碰得到，不用剛好抓到球。
// 點球的上面就往上一格，點下面就往下一格。火車的拉桿和飛機的推力桿都用這支。
export function createLever({ layer, input, base, ball, land, port, w, ballWidth, travel, stops = [0, 0.5, 1], start = 1, z = 18, onMove, onRest, onTouch, name = 'lever', label = '拉桿', drop = 0 }) {
  const slot = layer.actor(base, { land, port, w, z, name: `${name}-base` }), pick = v => (typeof v === 'object' ? (layer.stage.view.land ? v.land : v.port) : v);
  // 球的原位是最上面那一格；往下推 travel su 到最下面
  const top = ref => [ref[0], ref[1], ref[2], ref[3] - pick(travel) / 2 + drop];
  const knob = layer.actor(ball, { land: top(land), port: top(port), w: ballWidth, z: z + 1, live: true, name, label }), held = `${ball}-held`;
  const area = () => { const r = slot.rect(), k = knob.rect(), up = Math.min(r.y - r.h / 2, k.y - k.h / 2), low = Math.max(r.y + r.h / 2, k.y + k.h / 2); return { x: r.x, y: (up + low) / 2, w: Math.max(136, r.w, k.w), h: Math.max(136, low - up) }; };
  let where = stops[start] ?? 1, off;
  const grab = () => {
    off = input.pull(knob, { axis: 'y', length: pick(travel), stops, start: where, area, sound: 'lift', onMove(v) { if (!touching) { touching = true; knob.art(held); onTouch?.(); } where = v; onMove?.(v); }, onRest(i) { touching = false; knob.art(ball); where = stops[i]; onRest?.(i); } });
    off.set(where, 0);
  };
  let touching = false; grab();
  // 點擊算位置的時候要以球為準，不是整根槽的中間
  layer.stage.onLayout(() => { off(); knob.opts.land = top(land); knob.opts.port = top(port); grab(); });
  return {
    actor: knob, base: slot, area,
    get touched() { return touching; },
    get value() { return where; },
    /** 自己走到第幾格（阿路拉、或東西鎖著彈回去）。 */
    go(i, ms = 260) { where = stops[i]; off.set(where, ms); },
    off: () => off(),
  };
}

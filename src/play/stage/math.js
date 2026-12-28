// 舞台的算式，不碰畫面，測試直接叫。
export const HIT = 136, GAP = 28;            // su：手指會碰的東西最小多大、彼此至少隔多遠
export const TAP = Object.freeze({ far: 46, quick: 250, quickFar: 70, palm: 1500 });

/** 畫面多大、缺口多少（px）→ 這個畫面用幾個 su 來排。 */
export function measure(width, height, safe = {}) {
  const l = safe.l || 0, t = safe.t || 0, r = safe.r || 0, b = safe.b || 0;
  const land = width >= height, sw = Math.max(1, width - l - r), sh = Math.max(1, height - t - b);
  const unit = land ? Math.min(sw / 1280, sh / 720) : Math.min(sw / 720, sh / 1280);
  const u = n => n / unit;
  return { w: u(width), h: u(height), unit, land, safe: { l: u(l), t: u(t), r: u(r), b: u(b) }, px: { w: width, h: height } };
}
/** ['L','B',175,-190] → 離畫面左上角多少 su。基準是安全區的邊。 */
export function resolve(ref, view) {
  const { w, h, safe } = view, [hz, vt, x = 0, y = 0, scale = 1] = ref;
  const ax = hz === 'L' ? safe.l : hz === 'R' ? w - safe.r : (safe.l + w - safe.r) / 2;
  const ay = vt === 'T' ? safe.t : vt === 'B' ? h - safe.b : (safe.t + h - safe.b) / 2;
  return { x: ax + x, y: ay + y, scale };
}
/** 手指放開時算不算「點一下」：小孩的手會滑，壓著超過 1.5 秒的是手掌。 */
export const isTap = (distance, ms) => ms < TAP.palm && (distance <= TAP.far || (ms <= TAP.quick && distance < TAP.quickFar));

/** 觸控範圍：至少 136 su。rect 是 {x,y,w,h}（中心和大小）。 */
export const hitBox = (rect, pad = 0) => ({ x: rect.x, y: rect.y, w: Math.max(HIT, rect.w + pad * 2), h: Math.max(HIT, rect.h + pad * 2) });
export const inside = (box, x, y) => Math.abs(x - box.x) <= box.w / 2 && Math.abs(y - box.y) <= box.h / 2;
/** 疊到的時候，算中心比較近的那個（大東西的「近」照它自己的大小算）。 */
export function nearest(list, x, y) {
  let best = null, score = Infinity;
  for (const item of list) {
    if (!inside(item.box, x, y)) continue;
    const d = Math.hypot((x - item.box.x) / Math.max(1, item.box.w), (y - item.box.y) / Math.max(1, item.box.h)) - (item.priority || 0);
    if (d < score) { score = d; best = item; }
  }
  return best;
}

const bez = (x1, y1, x2, y2) => `cubic-bezier(${x1},${y1},${x2},${y2})`;
export const EASE = Object.freeze({ linear: 'linear', out: bez(.2, .75, .35, 1), in: bez(.55, 0, .85, .35), inOut: bez(.5, 0, .3, 1), back: bez(.34, 1.5, .55, 1) });
/** 掉下去彈兩下。瀏覽器沒有這種曲線，用一格一格的關鍵影格做。 */
export function bounce(p) {
  if (p < .55) return (p / .55) ** 2;
  if (p < .8) return 1 - .16 * (1 - ((p - .675) / .125) ** 2);
  return 1 - .05 * (1 - ((p - .9) / .1) ** 2);
}
export const mix = (a, b, p) => a + (b - a) * p;

/** 沿路線等距離取點：[{x,y,rot,at}]。points 是 [[x,y],…] 或 [{x,y},…]，中間自動變圓滑。 */
export function samplePath(points, n = 60, { smooth = true } = {}) {
  const p = points.map(q => (Array.isArray(q) ? { x: q[0], y: q[1] } : { x: q.x, y: q.y }));
  if (p.length === 1) return Array.from({ length: n + 1 }, () => ({ ...p[0], rot: 0, at: 0 }));
  const dense = [];
  if (!smooth || p.length === 2) { for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 24; k++) dense.push({ x: mix(p[i].x, p[i + 1].x, k / 24), y: mix(p[i].y, p[i + 1].y, k / 24) }); dense.push(p.at(-1)); }
  else for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let k = 0; k < 24; k++) { const t = k / 24, t2 = t * t, t3 = t2 * t, f = (A, B, C, D) => .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t2 + (3 * B - A - 3 * C + D) * t3); dense.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) }); }
    if (i === p.length - 2) dense.push(c);
  }
  const len = [0]; for (let i = 1; i < dense.length; i++) len.push(len[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y));
  const total = len.at(-1) || 1, out = []; let j = 1;
  for (let i = 0; i <= n; i++) {
    const at = total * i / n; while (j < len.length - 1 && len[j] < at) j++;
    const s = Math.max(1e-6, len[j] - len[j - 1]), k = Math.min(1, Math.max(0, (at - len[j - 1]) / s)), a = dense[j - 1], b = dense[j];
    out.push({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), rot: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, at });
  }
  out.total = total; return out;
}

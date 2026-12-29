// 列車、牌子、號誌和按鈕照舊放在上面的 SVG 和 HTML。鐵軌是一條手繪長條，沿著路線一小段一小段鋪過去，
// 所以關卡怎麼彎都接得起來。圖還沒載入時先留草地色，載好會自動補畫；大小變了也會重畫。
import { appUrl } from '../../shared/paths.js';
import { readSettings } from '../../shared/settings.js';

const FILES = Object.freeze({
  rail: 'rail-strip', tiles: 'rail-tiles', platform: 'platform-top', buffer: 'buffer',
  coast: 'board-coast', yard: 'board-yard', valley: 'board-valley',
});
const images = new Map(), waiting = new Set();
function image(key) {
  let img = images.get(key);
  if (!img) {
    img = new Image(); img.decoding = 'async';
    img.onload = () => { for (const redraw of [...waiting]) redraw(); };
    img.src = appUrl(`art/r54/${FILES[key]}.webp`); images.set(key, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

// 主圖尚未抵達或解碼失敗時，取拼軌原畫左半格的直軌。只轉換一次，與正式長條共用鋪設邏輯。
let spareRail = null;
function railTexture() {
  const strip = image('rail');
  if (strip) return strip;
  if (spareRail) return spareRail;
  const tiles = image('tiles');
  if (!tiles) return null;
  const spare = document.createElement('canvas');
  spare.width = tiles.naturalHeight;
  spare.height = Math.round(tiles.naturalWidth * 120 / 576);
  const start = Math.round(tiles.naturalWidth / 4 - spare.height / 2);
  const ctx = spare.getContext('2d');
  ctx.setTransform(0, -1, 1, 0, 0, spare.height);
  ctx.drawImage(tiles, start, 0, spare.height, spare.width, 0, 0, spare.height, spare.width);
  spareRail = spare;
  return spare;
}

export const TRACK_BAND = 44; // 寬度 1 的軌道，碎石邊到碎石邊
const RAILS = [0.09, 0.91];   // 長條裡枕木上下緣的位置：第二遍只補這一段，交會的地方就看不到碎石邊

/** 沿路線取點，回傳 [{x, y, a, at}]；a 是方向，at 是走了多遠。 */
function samplePath(path, step) {
  const total = path.getTotalLength(), count = Math.max(1, Math.ceil(total / step)), points = [];
  for (let i = 0; i <= count; i++) { const at = (total * i) / count, p = path.getPointAtLength(at); points.push({ x: p.x, y: p.y, at }); }
  return points;
}

export function createPainter(wrap) {
  const canvas = document.createElement('canvas');
  canvas.className = 'rp-canvas'; canvas.setAttribute('aria-hidden', 'true');
  wrap.prepend(canvas);
  const ctx = canvas.getContext('2d');
  let view = [1000, 600], ground = 'coast', items = [], frame = 0;
  const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (canvas.isConnected) paint(); else waiting.delete(schedule); }); };

  function drawGround() {
    const img = image(ground), [w, h] = view;
    ctx.fillStyle = '#a9d36c'; ctx.fillRect(0, 0, w, h);
    if (!img) return;
    ctx.save();
    // 直拿時整張俯視圖轉 90 度；四周的樹裁掉一點，把空地留給鐵軌。
    const tall = h > w, bw = tall ? h : w, bh = tall ? w : h;
    if (tall) { ctx.translate(w, 0); ctx.rotate(Math.PI / 2); }
    const scale = Math.max(bw / img.naturalWidth, bh / img.naturalHeight) * (ground === 'coast' ? 1.06 : 1.2), dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
    ctx.drawImage(img, (bw - dw) / 2, (bh - dh) / 2, dw, dh);
    ctx.restore();
  }
  function trace(points) { ctx.beginPath(); points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); }
  function drawRail(item, [from, to], img) {
    const band = TRACK_BAND * item.width, { points } = item;
    const wide = img.naturalWidth || img.width, tall = img.naturalHeight || img.height, perUnit = tall / band;
    ctx.save();
    const base = ctx.getTransform();
    for (let i = 0; i < points.length - 1; i++) {
      const p = points[i], q = points[i + 1], len = Math.hypot(q.x - p.x, q.y - p.y);
      const sx = (p.at * perUnit) % wide, sw = Math.min(wide - sx, len * perUnit);
      ctx.setTransform(base); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
      ctx.drawImage(img, sx, tall * from, Math.max(1, sw), tall * (to - from), -0.5, band * (from - 0.5), len + 1.4, band * (to - from));
    }
    ctx.setTransform(base);
    if (item.dim) { trace(points); ctx.lineWidth = band; ctx.strokeStyle = '#c6df97a6'; ctx.stroke(); } // 現在走不到的路淡一點
    ctx.restore();
  }
  function drawPlatform({ from, to, depth, side }) {
    const img = image('platform');
    let [ax, ay] = from, [bx, by] = to;
    const len = Math.hypot(bx - ax, by - ay), ex = (bx - ax) / len, ey = (by - ay) / len;
    // 黃線要朝向鐵軌：外側方向如果不在「圖的上方」，就把頭尾對調。
    if (ex * side[1] - ey * side[0] > 0) { [ax, ay, bx, by] = [bx, by, ax, ay]; }
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.atan2(by - ay, bx - ax));
    ctx.shadowColor = '#143b6170'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    if (!img) { ctx.fillStyle = '#efe4cc'; ctx.fillRect(0, -depth, len, depth); ctx.restore(); return; }
    const count = Math.max(1, Math.round(len / (depth * img.naturalWidth / img.naturalHeight)));
    for (let i = 0; i < count; i++) ctx.drawImage(img, (len / count) * i, -depth, len / count, depth);
    ctx.restore();
  }
  function drawSprite({ key, x, y, w, h, angle }) {
    const img = image(key); if (!img) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle * Math.PI / 180); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  }
  function paint() {
    const box = wrap.getBoundingClientRect(), dpr = Math.min(readSettings().quality === 'low' ? 1 : 2, globalThis.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(box.width * dpr)), h = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(w / view[0], 0, 0, h / view[1], 0, 0);
    ctx.imageSmoothingQuality = 'high';
    drawGround();
    for (const item of items) if (item.kind === 'platform') drawPlatform(item);
    const texture = items.some(item => item.kind === 'track') ? railTexture() : null;
    // 尚無軌道圖時不畫單獨的選取線。兩張圖的 onload 都會安排重繪。
    const tracks = texture ? items.filter(item => item.kind === 'track') : [];
    for (const item of tracks) if (item.lit) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; trace(item.points);
      ctx.strokeStyle = '#143b61'; ctx.lineWidth = TRACK_BAND * item.width + 20; ctx.stroke();
      ctx.strokeStyle = '#ffd344'; ctx.lineWidth = TRACK_BAND * item.width + 14; ctx.stroke(); ctx.restore();
    }
    for (const item of tracks) drawRail(item, [0, 1], texture);
    for (const item of tracks) if (!item.dim) drawRail(item, RAILS, texture);
    for (const item of items) if (item.kind === 'sprite') drawSprite(item);
  }
  waiting.add(schedule);
  return {
    canvas, paint: schedule,
    begin(w, h, scene = 'coast') { view = [w, h]; ground = FILES[scene] ? scene : 'coast'; items = []; schedule(); },
    track(path, { width = 1, lit = false, dim = false } = {}) { items.push({ kind: 'track', points: samplePath(path, 5), width, lit, dim }); schedule(); },
    platform(from, to, depth, side) { items.push({ kind: 'platform', from, to, depth, side }); schedule(); },
    sprite(key, x, y, w, h, angle = 0) { items.push({ kind: 'sprite', key, x, y, w, h, angle }); schedule(); },
  };
}

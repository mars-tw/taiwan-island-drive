// R48 B line: drawing helpers for the rail boards. R54: rails, platforms and ground are hand-painted on the
// board's canvas (rail-paint.js); trains, carriages, plates and signals are painted pictures placed in the SVG.
import { svgEl, artUrl, painterOf } from './rail-shell.js';

export const TRAIN_RATIO = 237 / 640; // r54/train-*.webp height / width (side view, nose to the right)
export const TRAIN_TOP_RATIO = 117 / 480; // r54/top-*.webp height / width (seen from above, nose to the right)
const CAR_RATIO = 110 / 300; // r54/car-*.webp
const COLORS = ['blue', 'green', 'purple', 'red', 'orange'], SHAPES = ['circle', 'triangle', 'square', 'star'];
const colorOf = color => (COLORS.includes(color) ? color : 'blue');

/** Lays a painted track along the path. */
export function drawTrack(parent, d, options = {}) {
  const path = svgEl('path', { d, class: 'rp-route-ghost' }, parent);
  painterOf(parent)?.track(path, options);
  path.remove();
}

/** Round white plate with a coloured shape: the sign language shared by trains and platforms. */
export function drawPlate(parent, x, y, r, color, shape, className = '') {
  const g = svgEl('g', { class: `rp-plate ${className}`.trim(), transform: `translate(${x} ${y})` }, parent);
  svgEl('image', { href: artUrl('disc'), x: -r * 1.12, y: -r * 1.12, width: r * 2.24, height: r * 2.24, preserveAspectRatio: 'none' }, g);
  const size = r * 1.5, col = COLORS.indexOf(colorOf(color)), row = Math.max(0, SHAPES.indexOf(shape));
  const face = svgEl('svg', { x: -size / 2, y: -size / 2, width: size, height: size, viewBox: `${col * 112} ${row * 112} 112 112` }, g);
  svgEl('image', { href: artUrl('tokens'), width: 560, height: 448 }, face);
  return g;
}

/** One carriage seen from above, lying along +x. */
export function drawCar(parent, x, y, w, color, h = w * CAR_RATIO) {
  return svgEl('image', { class: 'rp-car', href: artUrl(`car-${colorOf(color)}`), x, y, width: w, height: h, preserveAspectRatio: 'none' }, parent);
}

/**
 * A train facing +x. anchor 'front' puts the nose at (0,0); 'center' centres the whole consist.
 * Extra cars (beyond the two-car unit in the art) are coupled behind the engine.
 * view 'top' (R49, every board since R54) is the train seen from straight above, so it sits on a map track the
 * right way whichever way the board turns; 'side' is the same livery seen from the side.
 */
export function drawTrain(parent, { color = 'blue', length = 170, extraCars = 0, anchor = 'front', className = '', view = 'side' } = {}) {
  const top = view === 'top', g = svgEl('g', { class: `rp-train ${top ? 'is-top ' : ''}${className}`.trim() }, parent);
  const body = svgEl('g', { class: 'rp-train-body' }, g);
  const h = length * (top ? TRAIN_TOP_RATIO : TRAIN_RATIO), carW = length * 0.52, total = length + extraCars * (carW + 2);
  const front = anchor === 'front' ? 0 : total / 2;
  for (let i = 0; i < extraCars; i++) drawCar(body, front - length - (i + 1) * (carW + 2), -h / 2, carW, color, h);
  svgEl('image', { href: artUrl(`${top ? 'top' : 'side'}-${colorOf(color)}`), x: front - length, y: -h / 2, width: length, height: h, preserveAspectRatio: 'none' }, body);
  g.dataset.length = String(total);
  return g;
}

/** Painted colour-light signal (red / green) standing beside the track. */
export function drawSignal(parent, x, y, aspect, size = 1) {
  const h = 74 * size, w = h * 81 / 200;
  return svgEl('image', { class: `rp-signal is-${aspect}`, href: artUrl(aspect === 'green' ? 'signal-green' : 'signal-red'), x: x - w / 2, y: y - h / 2, width: w, height: h }, parent);
}

/** Path string from abstract segments, mapped through to(u, v) -> [x, y]. */
export function segmentsToPath(segments, map) {
  return segments.map(s => {
    const [x, y] = map(...s.to);
    if (s.type === 'M') return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    if (s.type === 'L') return `L${x.toFixed(1)} ${y.toFixed(1)}`;
    const [ax, ay] = map(...s.c1), [bx, by] = map(...s.c2);
    return `C${ax.toFixed(1)} ${ay.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
}

// 機棚：草地機場，天上四個熱氣球（規格 4.1）。點一個氣球，飛機滑到跑道頭就出發。
import { createDepot } from '../../controls/depot.js';
import { pilot } from '../../controls/pro.js';
import { getLanguage } from '../../../shared/i18n.js';

export const packs = ['hub-flight', 'coach/coach-idle', 'coach/coach-talk', 'coach/coach-point', 'common/hud'];
export const via = 'train';
const SKIN = { coast: 'coast', island: 'island', valley: 'valley', metro: 'river' };
const X = [-330, -70, 190, 450];
const PRACTICE = [
  ['treasure', 'net', '尋寶', 'Stars'], ['mail', 'mailbag', '送信', 'Mail'], ['tour', 'scope', '巡航', 'Tour'],
  ['takeoff', 'cone', '起飛', 'Lift off'], ['navigation', 'ring', '導航', 'Rings'],
  ['landing', 'light', '降落', 'Land'], ['free', 'cloud', '自由飛', 'Free'],
];

export async function create(ctx) {
  const { stage, input, fx, sfx, coach, hand, buzz } = ctx;
  const back = stage.layer('back', { z: 0 }), field = stage.layer('field', { z: 10 });
  // 底圖自己擺：橫向讓海平線露在草地上面，直向天空多留一點
  back.actor('hub-flight/back', { land: ['C', 'T', 0, 72], port: ['C', 'T', 0, 440], w: { land: 1640, port: 1320 } }); back.actor('hub-flight/front', { land: ['C', 'T', 0, 873], port: ['C', 'T', 0, 1176], w: { land: 1640, port: 1250 }, z: 2 });
  let kind = 'trainer';
  const depot = createDepot({ ...ctx, kind: 'flight', options: trip => ({ map: trip.map, plane: kind }) });
  const balloons = depot.trips.map((trip, i) => {
    const b = field.actor(`hub-flight/balloons#${SKIN[trip.map]}`, { land: ['C', 'T', X[i], 175], port: ['C', 'T', i % 2 ? 170 : -170, i < 2 ? 330 : 620], w: { land: 196, port: 186 }, z: 2, live: true, name: `balloon-${i + 1}`, label: '熱氣球' });
    b.trip = trip; if (!depot.shown.includes(trip)) b.hide(); b.float(12 + i * 2, 1500 + i * 190, i * 400); return b;
  });
  const lit = balloons[depot.trips.indexOf(depot.next)], second = depot.visits > 0;
  const plane = field.actor('hub-flight/planes#plane-1-0', { land: ['C', 'B', -40, -190], port: ['C', 'T', 0, 900], w: { land: 440, port: 420 }, z: 4, live: true, name: 'plane', label: '飛機' });
  const other = field.actor('hub-flight/planes#plane-2-0', { land: ['R', 'B', -200, -290], port: ['R', 'B', -150, -140], w: { land: 260, port: 230 }, z: 3, name: 'other-plane', label: '另一架飛機' }); if (!second) other.hide();
  const alu = coach.stand({ layer: field, land: ['L', 'B', 200, -172], port: ['L', 'B', 130, -160], w: { land: 262, port: 250 }, z: 6 });
  const paint = () => { const me = kind === 'trainer' ? 1 : 2; plane.art(`hub-flight/planes#plane-${me}-0`); other.art(`hub-flight/planes#plane-${3 - me}-0`); };
  const spin = ms => { plane.clip(`plane-${kind === 'trainer' ? 1 : 2}`, { fps: 14 }); if (ms) void stage.wait(ms).then(() => !depot.gone && paint()); };

  // 點選或把工具放進飛機，再點氣球選地圖。機長帽的選擇只跟著這一次出發。
  let lesson = 'treasure';
  const english = getLanguage() === 'en';
  const tools = PRACTICE.map(([id, art, zh, en], i) => {
    const a = field.actor('hub-flight/props#' + art, {
      land: ['C', 'B', (i - 3) * 160, -128],
      port: ['C', 'B', i < 4 ? (i - 1.5) * 162 : (i - 5) * 165, i < 4 ? -308 : -130],
      w: 122, z: 9, name: 'practice-' + id, label: english ? en : zh,
    });
    ctx.hud.sign(a, english ? en : zh, { y: 73, w: 136, size: english ? 24 : 31 });
    input.drag(a, {
      targets: [plane], snap: 185,
      onDrop(target) {
        void a.home(220);
        if (target !== plane || !cap.real || depot.gone) return;
        lesson = id;
        tools.forEach((tool, j) => tool.glow(j === i));
        sfx.play('snap'); void plane.pop();
        coach.guide({ text: english ? en + '. Pick a balloon.' : zh + '，選一顆氣球。', demo: () => hand.tap(lit) });
      },
    });
    return a;
  });
  function layout(real) {
    tools.forEach((a,i) => {
      if (real) { a.show(); a.glow(PRACTICE[i][0] === lesson); } else a.hide();
    });
    for (const [i, b] of balloons.entries()) {
      if (real || depot.shown.includes(b.trip)) b.show(); else b.hide();
      b.resize({ land: 196, port: real ? 144 : 186 });
      b.set({ at: real ? { land: ['C','T',(i-1.5)*244,154], port: ['C','T',i % 2 ? 112 : -112,i < 2 ? 243 : 473] } : null });
    }
    if (real || second) other.show(); else other.hide();
    plane.set({ at: real ? { land: ['C','B',0,-322], port: ['C','B',0,-548] } : null, scale: real ? .71 : 1 });
    other.set({ at: real ? { land: ['R','B',-188,-316], port: ['R','B',-100,-484] } : null, scale: real ? .62 : 1 });
    alu.set({ at: real ? { land: ['L','B',159,-315], port: ['L','B',100,-484] } : null, scale: real ? .65 : 1 });
  }
  function guide(real) {
    if (real) coach.guide({ text: english ? 'Pick a tool, then a balloon.' : '選一樣工具，再點氣球。', demo: () => hand.drag(tools[0], plane) });
    else coach.guide({ say: 'fly/pick', look: lit, demo: () => hand.tap(lit) });
    coach.stuck(real ? null : () => depart(lit));
  }
  const cap = pilot(ctx, 'flight', real => { layout(real); guide(real); });
  layout(cap.real);

  function depart(b) {
    if (depot.gone) return; buzz('snap'); b.glow(true);
    void depot.launch(b.trip, { params: { plane: kind, real: cap.real, lesson: cap.real ? lesson : b.trip.lesson },
      async show() { sfx.play('prop-start'); spin(); fx.burst('dust', plane.point().x - 160, plane.point().y + 70, 10); await stage.wait(420); const p = plane.goal(), q = b.goal(); plane.set({ flip: q.x < p.x }); await plane.to({ x: p.x + (q.x - p.x) * 0.45, y: p.y - 10 }, 520, 'in'); await plane.to({ x: q.x, y: q.y + 40, scale: 0.3, rot: q.x < p.x ? 14 : -14 }, 760, 'inOut'); void b.pop(1.06); await plane.to({ alpha: 0 }, 160); },
      async busy() { sfx.play('wind', { volume: 0.4 }); void b.pop(1.04); await stage.wait(600); },
    });
  }
  for (const b of balloons) input.tap(b, () => depart(b));
  input.tap(plane, () => { sfx.play('prop-start'); spin(1100); void plane.nod(18); });
  input.tap(other, async () => {
    if (depot.gone) return; kind = kind === 'trainer' ? 'touring' : 'trainer'; sfx.play('prop-start'); const a = { ...plane.state }, c = { ...other.state };
    void plane.to({ x: c.x, y: c.y, scale: 0.6 }, 420, 'inOut'); await other.to({ x: a.x, y: a.y, scale: 1.6 }, 420, 'inOut'); paint(); layout(cap.real); void plane.pop(); depot.warm();
  });
  return {
    enter() { guide(cap.real); void stage.wait(350).then(() => depot.warm()); },
    leave() { depot.leave(); },
    debug: () => ({ next: depot.next.id, shown: (cap.real ? depot.trips : depot.shown).map(t => t.id), plane: kind, lesson, real: cap.real, gone: depot.gone, broken: depot.broken?.message || null }),
  };
}

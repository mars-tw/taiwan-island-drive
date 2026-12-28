// 停車場：一台車停在中間，後面四條路（規格 4.1）。點路、或把車往路那邊推，車子就開出去。
// 點車會叭一聲，撥車子或點車庫門換一台，點油漆桶換顏色。車、顏色照舊記住上次的。
import { VEHICLES, COLORS, TRACK_LENGTH } from '../../../games/car/config.js';
import { progressStorage } from '../../../shared/student-save.js';
import { progress } from '../../progress.js';
import { art } from '../../stage/art.js';
import { getLanguage } from '../../../shared/i18n.js';
import { pilot } from '../../controls/pro.js';
import { createDepot } from '../../controls/depot.js';

const CARS = VEHICLES.map(v => v.id);
// 只先載現在這一台的五個顏色，下一台等進來以後再載
const mine = () => { const v = progress.ride('car').vehicle; return CARS.includes(v) ? v : CARS[0]; };
export const packs = () => ['game-order/props', 'hub-car/back', 'hub-car/front', 'hub-car/props', `hub-car/${mine()}`, 'coach/coach-idle', 'coach/coach-talk', 'coach/coach-point', 'common/hud'];
export const via = 'train';
const X = { port: [-262, -98, 88, 262] };
const MOUTH = [300, 555, 950, 1325];                       // 四條路的路口在底圖上的 x（像素），橫向照這個排
const fit = view => { const k = Math.max(1400, view.w + 24) / 1536; return { w: 1536 * k, y: 277 * k, road: i => ['C', 'T', (MOUTH[i] - 768) * k, 296 * k] }; };

export async function create(ctx) {
  const { stage, input, fx, sfx, coach, hand, buzz, voice } = ctx;
  const back = stage.layer('back', { z: 0 }), lot = stage.layer('lot', { z: 10 });
  // 四條路畫在底圖裡，碰的範圍跟著路口走；直向的底圖縮小一點，四條路才都看得到，上緣淡進天空
  const F = fit(stage.view), land = back.actor('hub-car/back', { land: ['C', 'T', 0, F.y], port: ['C', 'T', 0, 392], w: { land: F.w, port: 880 }, name: 'hills' }); const sky = () => { land.el.style.webkitMaskImage = land.el.style.maskImage = stage.view.land ? '' : 'linear-gradient(transparent, #000 16%)'; stage.sky('#2f97f0'); }; sky(); stage.onLayout(sky);
  back.actor('hub-car/front', { land: ['C', 'T', 0, 866], port: ['C', 'T', 0, 957], w: { land: 1640, port: 1800 }, z: 2 });
  const last = progress.ride('car'); let car = mine(), paint = COLORS.includes(last.paint) ? last.paint : COLORS[0], swapping = false;
  let timed = false;
  const depot = createDepot({ ...ctx, kind: 'car', options: trip => ({
    map: trip.map, vehicle: car, paint, distance: timed || !trip.open ? TRACK_LENGTH : trip.distance,
  }) });
  const skin = (id = car, c = paint) => `hub-car/${id}#color-${COLORS.indexOf(c)}`;

  // 路是畫在背景裡的，這裡是蓋在路口上面的那面旗子和碰得到的範圍
  const roads = depot.trips.map((trip, i) => {
    const road = lot.actor('', { land: F.road(i), port: ['C', 'T', X.port[i], 510], w: { land: 190, port: 136 }, h: { land: 160, port: 220 }, z: 1, name: `road-${i + 1}`, label: '出發的路' });
    // 路口也要有實物。沿用調車場的綠旗，讓小手指在可以點的地方。
    road.add(lot.actor('game-order/props#flag', {
      name: 'route-flag-' + (i + 1), w: { land: 107, port: 98 }, x: 0, y: -20, z: 2,
    }));
    road.trip = trip; if (!depot.shown.includes(trip)) road.hide(); return road;
  });
  stage.onLayout(view => { const f = fit(view); land.opts.land = ['C', 'T', 0, f.y]; land.opts.w = { land: f.w, port: 880 }; land.relayout(0); roads.forEach((road, i) => { road.opts.land = f.road(i); road.relayout(0); }); });
  const lit = roads[depot.trips.indexOf(depot.next)], more = depot.visits;
  const body = lot.actor(skin(), { land: ['C', 'B', -20, -158], port: ['C', 'T', 0, 822], w: { land: 384, port: 450 }, z: 5, live: true, name: 'car', label: '車子' });
  const bucket = lot.actor('hub-car/props#bucket-0', { land: ['L', 'B', 120, -150], port: ['L', 'B', 115, -150], w: { land: 200, port: 200 }, z: 6, live: true, name: 'bucket', label: '油漆桶' }); if (more < 1) bucket.hide();
  const garage = lot.actor('hub-car/props#garage-0', { land: ['R', 'B', -145, -176], port: ['R', 'B', -130, -170], w: { land: 256, port: 230 }, z: 3, name: 'garage', label: '換一台車' }); if (more < 2) garage.hide();
  coach.stand({ layer: lot, land: ['C', 'B', 321, -176], port: ['C', 'B', 30, -170], w: { land: 240, port: 230 }, z: 4 });

  // 計時旗是可取下的挑戰，不會把還沒輪到的旅程當成通關。
  const flag = lot.actor('hub-car/props#timer', {
    land: ['L','T',88,262], port: ['L','T',88,262], w: 146, z: 12, name: 'timer-flag',
    label: getLanguage() === 'en' ? 'Time trial, 2.4 kilometres' : '計時挑戰，兩點四公里',
  });
  function showFlag(real) {
    if (!real || progress.level() === 'small') { flag.hide(); timed = false; }
    else flag.show();
    flag.glow(timed); flag.el.setAttribute('aria-pressed', String(timed));
  }
  const cap = pilot(ctx, 'car', real => { showFlag(real); depot.warm(); });
  timed = cap.real && (ctx.params?.timed ?? last.mode === 'timeattack');
  showFlag(cap.real);
  input.press(flag, { sound: 'click-latch', onUp(p) {
    if (!cap.real || !flag.visible || depot.gone || p.lost || (!p.tap && p.dy < 34)) return;
    timed = !timed; showFlag(true); keep(); depot.warm();
    const line = getLanguage() === 'en'
      ? timed ? 'Beat the clock. Pick a road!' : 'Take a drive. Pick a road!'
      : timed ? '來比時間！選一條路。' : '慢慢開，選一條路。';
    void voice.read(line);
  } });

  function keep(map = last.map) {
    const mode = timed ? 'timeattack' : 'cruise';
    const now = { ...last, map, mode, vehicle: car, paint }; delete now.records;
    if (progress.keepRide) return progress.keepRide('car', { map, mode, vehicle: car, paint }); try { progressStorage.setItem('island-drive:preferences', JSON.stringify(now)); } catch { /* 存不進去也照玩 */ } return undefined;
  }
  const ahead = () => { if (more >= 2) void art.load([1, CARS.length - 1].map(n => `hub-car/${CARS[(CARS.indexOf(car) + n) % CARS.length]}`), stage.owner); };
  const honk = () => { sfx.play('horn-car'); void body.nod(20); fx.burst('spark', body.point().x - 150, body.point().y, 5); };
  async function swap(step = 1) {
    if (swapping || depot.gone) return; swapping = true; garage.art('hub-car/props#garage-1'); sfx.play('door-open');
    const home = { ...body.state }; await body.to({ x: home.x - step * (stage.view.w * 0.7) }, 380, 'in'); car = CARS[(CARS.indexOf(car) + step + CARS.length) % CARS.length]; body.art(skin()); body.set({ x: home.x + step * stage.view.w * 0.7 }); await body.home(420, 'out'); void body.pop(); swapping = false; ahead(); garage.art('hub-car/props#garage-0'); keep(); depot.warm();
  }
  async function recolor() {
    if (swapping || depot.gone) return; swapping = true; paint = COLORS[(COLORS.indexOf(paint) + 1) % COLORS.length]; bucket.art('hub-car/props#bucket-1'); sfx.play('splash');
    const p = body.point(), drop = lot.actor(`hub-car/props#splash-${COLORS.indexOf(paint)}`, { x: p.x, y: p.y, w: 300, z: 7, live: true, scale: 0.2, name: 'splash' }); await drop.to({ scale: 1.25 }, 200, 'out'); body.art(skin()); void body.pop(); void drop.to({ alpha: 0, scale: 1.5 }, 260).then(() => drop.remove());
    await stage.wait(200); bucket.art('hub-car/props#bucket-0'); swapping = false; keep(); depot.warm();
  }
  function depart(road) {
    if (depot.gone || swapping) return; buzz('snap'); road.glow(true);
    keep(road.trip.map);
    void depot.launch(road.trip, { params: { vehicle: car, paint, real: cap.real, timed },
      async show() { sfx.play('horn-car'); fx.burst('dust', body.point().x + 130, body.point().y + 60, 10); const p = body.goal(), q = road.goal(); body.set({ flip: q.x > p.x }); await stage.wait(200); await body.to({ x: p.x + (q.x - p.x) * 0.55, y: p.y - (p.y - q.y) * 0.35, scale: 0.7 }, 480, 'in'); await body.to({ x: q.x, y: q.y, scale: 0.2 }, 560, 'out'); await body.to({ alpha: 0 }, 120); },
      async busy() { sfx.play('steam', { volume: 0.3 }); fx.burst('dust', road, 6); await road.pop(1.04); },
    });
  }
  for (const road of roads) input.tap(road, () => depart(road));
  input.tap(bucket, recolor, { sound: 'splash' }); input.tap(garage, () => swap(1), { sound: 'door-open' });
  // 車子：點一下叭一聲；左右撥換一台；往上推到路口就出發
  input.press(body, { sound: 'tap', onMove(p) { if (!depot.gone && !swapping) { const h = body.homeSpot(); body.set({ x: h.x + p.dx * 0.8, y: h.y + Math.min(0, p.dy) * 0.8 }); } }, onUp(p) {
    if (depot.gone || swapping) return; if (p.tap) { void body.home(120); return honk(); }
    if (!p.lost && p.dy < -90) { const me = body.point(), open = roads.filter(r => r.visible).sort((a, b) => Math.hypot(a.point().x - me.x, a.point().y - me.y) - Math.hypot(b.point().x - me.x, b.point().y - me.y)); return depart(open[0]); }
    void body.home(220); if (!p.lost && Math.abs(p.dx) > 80 && more >= 2) void swap(p.dx < 0 ? 1 : -1);
  } });

  return {
    enter() {
      coach.guide({ say: more === 1 ? 'car/paint' : 'car/pick', look: lit, demo: () => hand.tap(lit) }); coach.stuck(() => depart(lit)); if (more === 1) { bucket.sway(true); void stage.wait(3600).then(() => voice.say('car/pick')); }
      void stage.wait(350).then(() => { depot.warm(); ahead(); });
    },
    leave() { depot.leave(); },
    debug: () => ({ next: depot.next.id, shown: depot.shown.map(t => t.id), car, paint, real: cap.real, timed, gone: depot.gone, broken: depot.broken?.message || null }),
  };
}

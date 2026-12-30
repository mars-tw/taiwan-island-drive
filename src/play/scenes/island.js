// 小島大廳：一座會動的島。每棟房子就是一個遊戲，點下去就過去；手指可以拖著看。
// 位置都在 ../island-map.js，拿到什麼由 progress.world() 從現有存檔算出來。
import { Actor } from '../stage/actor.js';
import { art } from '../stage/art.js';
import { samplePath } from '../stage/math.js';
import { ANIMALS, BESIDE, BRIDGES, DECOR, HOUSES, HOUSE_W, ORDER, PLACES, PLANTS, PLATES, PORT, RAILS, TUNNELS, onPlate, plateBox } from '../island-map.js';
import { getLanguage } from '../../shared/i18n.js';

const FILES = ['sky', 'sea', 'far', 'ground-station', 'ground-airport', 'ground-harbor', 'station', 'station-lit', 'places-1', 'places-1-lit', 'places-2', 'places-2-lit', 'garage-open', 'vehicles', 'backpack', 'rail', 'rail-bits', 'train-toy', 'houses', 'plants', 'rewards', 'acts', 'zebra', 'stickers-s', 'clouds'];
export const packs = () => ['coach', 'routes/fire', ...FILES.map(f => `island/${f}`)], house = false;

/** 點了去哪裡。沒寫的只有小反應，不換場。 */
const GO = { station: 'hub/train', carpark: 'hub/car', airport: 'hub/flight', garage: 'roundhouse', cake: 'lesson/cake', booth: 'lesson/shapes', pier: 'trip', ferry: 'trip', signal: 'safety', zebra: 'lesson/crossing', backpack: 'backpack', stop: 'mathtrain' };
const SPOT_OF = [[/^(hub|ride)\/train/, 'station'], [/^(hub|ride)\/car/, 'carpark'], [/^(hub|ride)\/flight/, 'airport'], [/^(mathtrain|game\/)/, 'math'], [/^roundhouse/, 'garage'], [/^lesson\/cake/, 'cake'], [/^lesson\/shapes/, 'booth'], [/^lesson\/crossing/, 'zebra'], [/^safety/, 'signal'], [/^trip/, 'pier'], [/^backpack/, 'backpack']];
export const spotOf = scene => SPOT_OF.find(([re]) => re.test(scene || ''))?.[1] || null;
const SIGNS = { station: ['火車站', 'Trains'], carpark: ['停車場', 'Cars'], airport: ['機場', 'Planes'], garage: ['車庫', 'Shed'], cake: ['蛋糕店', 'Cakes'], booth: ['售票亭', 'Tickets'], pier: ['碼頭', 'Pier'] };
/** 木牌掛在房子的哪裡（離中心多少 su）。 */
const SIGN_AT = { station: [76, -40], carpark: [-6, -52], airport: [40, 104], garage: [0, 100], cake: [0, 84], booth: [0, 92], pier: [-60, 60] };
const SAY = { station: 'home/today-train', carpark: 'home/today-car', airport: 'home/today-flight', math: 'home/today-math' };
/** 小擺設跟大地方疊在一起的時候，讓大地方先。 */
const LOW = { priority: -.5 };
const WAGONS = ['apple', 'crate', 'clock', 'ticket', 'marble', 'picnic'], LIT = { station: 'island/station-lit', carpark: 'island/places-1-lit#carpark', airport: 'island/places-1-lit#airport', garage: 'island/places-1-lit#garage', cake: 'island/places-1-lit#cake', booth: 'island/places-2-lit#booth', lighthouse: 'island/places-2-lit#lighthouse' };

export async function create({ stage, input, fx, sfx, voice, coach, hand, hud, progress, bus, go, preload, warm, params }) {
  const sky = stage.layer('sky', { z: 0, parallax: [.12, 1] }), hills = stage.layer('far', { z: 1, parallax: [.35, 1] }), sea = stage.layer('sea', { z: 2 }), waves = stage.layer('waves', { z: 3 }), land = stage.layer('land', { z: 4 }), life = stage.layer('life', { z: 5 }), front = stage.layer('front', { z: 6 }), dusk = stage.layer('dusk', { z: 7, parallax: 0 }), lamps = stage.layer('lamps', { z: 8 }), near = stage.layer('near', { z: 9 });
  const isLand = () => stage.view.land, ratio = id => { const f = art.lookup(id); return f ? f.box[3] / f.box[2] : 1; };
  const everything = new Map(), world = progress.world(), today = progress.today(), hidden = new Set(progress.fresh());

  // ---------------------------------------------------------------- 天、遠山、海
  stage.sky('#bfe6f6');
  sky.actor('island/sky', { land: [850, 50], port: [430, -20], w: { land: 1800, port: 1000 }, h: { land: 480, port: 520 } });
  hills.actor('island/far', { land: [860, 214], port: [430, 150], w: { land: 1900, port: 1200 } });
  sea.tile('island/sea', { land: [-60, 262, 2560, 1000], port: [-60, 214, 980, 1420], size: 760 });
  const swell = waves.tile('island/sea', { land: [-110, 278, 2660, 1000], port: [-110, 230, 1080, 1420], size: 1010, alpha: .34, live: true }); stage.animate(swell.el, [{ transform: 'translate(-46px,-14px)' }, { transform: 'translate(46px,14px)' }], { duration: 5200, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
  [[430, 112, 170, 38000, 250, 44], [820, 74, 130, 52000, 470, 100], [1300, 104, 150, 44000, 660, 30]].forEach(([x, y, w, ms, px, py], i) => { const c = sky.actor(`island/clouds#cloud-${i}`, { land: [x, y], port: [px, py], w, live: true }); stage.animate(c.el, [{ transform: 'translateX(-40px)' }, { transform: 'translateX(40px)' }], { duration: ms, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }); });

  // ---------------------------------------------------------------- 站在地上的東西：位置是底邊中央
  const stand = (layer, id, [plate, x, y], [wl, wp], opts = {}, port = null) => {
    const k = ratio(id), at = (isL, w) => { const q = isL ? [plate, x, y] : port ? (port.length > 2 ? port : [plate, ...port]) : [plate, x, y], p = onPlate(...q, isL); return [p.x, p.y - w * k / 2]; };
    return new Actor(layer, id, { land: at(true, wl), port: at(false, wp), w: { land: wl, port: wp }, z: (opts.lift || 0) + ORDER.indexOf(plate) * 1000 + Math.round(y), ...opts });
  };
  for (const [i, g] of ORDER.entries()) {
    const f = art.lookup(`island/ground-${g}`), size = [f.w, f.h], L = plateBox(g, size, true), P = plateBox(g, size, false);
    land.actor(`island/ground-${g}`, { land: [L.x, L.y], port: [P.x, P.y], w: { land: L.w, port: P.w }, z: i * 1000 - 5, name: `ground-${g}` });
    const line = RAILS[g].map(([x, y]) => [x, y]), at = isL => line.map(([x, y]) => { const p = onPlate(g, x, y, isL); return [p.x, p.y]; });
    let track = null; const lay = () => { track?.remove(); track = fx.rail(land, at(isLand()), { width: isLand() ? 34 : 32, z: i * 1000 + 1 }); }; lay(); stage.onLayout(lay);
    for (const [x, y, flip] of TUNNELS[g]) stand(front, 'island/rail-bits#tunnel', [g, x, y], [150, 138], { flip, name: 'tunnel', lift: -40 });
  }
  BRIDGES.land.forEach((b, i) => { const p = BRIDGES.port[i], a = land.actor('island/rail-bits#bridge', { land: [b[0], b[1]], port: p ? [p[0], p[1]] : [-900, 0], w: { land: b[2], port: p?.[2] || 200 }, z: 990, name: 'bridge' }); });

  for (const [name, [plate, x, y, wl, wp, id]] of Object.entries(PLACES)) {
    if (name === 'alu') continue; const ahead = ['cake', 'zebra', 'signal'].includes(name), live = ['ferry', 'backpack'].includes(name), layer = name === 'backpack' ? near : live ? front : name === 'cake' ? front : land;
    const a = stand(layer, id, [plate, x, y], [wl, wp], { name, live, label: SIGNS[name]?.[getLanguage() === 'en' ? 1 : 0] || name, lift: ahead ? 2 : 0 }, PORT[name]); everything.set(name, a);
    if (SIGNS[name] && art.has('common/hud#sign')) {
      const [sx, sy] = SIGN_AT[name], text = SIGNS[name][getLanguage() === 'en' ? 1 : 0];
      const sign = a.sign = hud.sign(a, text, { x: sx, y: sy, w: 132, size: getLanguage() === 'en' ? 27 : 33 });
      // 直向蛋糕店靠左，木牌掛在店面右半，整塊仍留在店面內。轉回橫向用原本的掛點。
      if (name === 'cake') {
        sign.opts.port = [0, 0, (wp - sign.size.w) / 2 - 4, sy];
        sign.place();
        sign.write();
        // 直向的門口路燈比店面靠前，依木牌下緣排遮擋順序，避免燈柱穿過店名。
        const orderCake = view => {
          a.el.style.zIndex = view.land ? a.opts.z : a.opts.z + Math.ceil(sy + sign.size.h / 2);
        };
        orderCake(stage.view);
        stage.onLayout(orderCake);
      }
    }
    if (LIT[name] && art.has(LIT[name])) { a.lit = new Actor(layer, LIT[name], { w: { land: wl, port: wp }, alpha: 0, name: 'lit' }); a.add(a.lit); }
  }
  const at = name => everything.get(name);
  at('ferry').float(9, 1500); if (world.boats && art.has('island/rewards#boat-flag-1')) for (let i = 1; i <= world.boats; i++) { const f = new Actor(front, `island/rewards#boat-flag-${i}`, { w: 58, name: 'flag' }); at('ferry').add(f); f.set({ x: -86 + i * 30, y: -84 }); }

  // ---------------------------------------------------------------- 拿到的東西
  const on = id => !hidden.has(id), houses = {}, animals = {}, decor = {};
  const houseArt = h => `island/houses#${HOUSES[h.id][3]}-${!h.stars || !on(`house:${h.id}`) ? 'dark' : h.stars >= 3 && on(`flower:${h.id}`) ? 'flower' : 'lit'}`;
  if (art.has('island/houses')) for (const h of world.houses) { const [plate, x, y] = HOUSES[h.id], a = houses[h.id] = stand(land, houseArt(h), [plate, x, y], HOUSE_W, { name: `house-${h.id}` }); a.data = h; input.tap(a, () => { sfx.play('door-bell'); fx.burst('spark', a, 8); }, LOW); }
  const wants = world.animals.map(id => `island/animal-${id}`).filter(id => art.lookup(id)?.ready); void art.load([...wants, 'island/animal-gull'], stage.owner).then(() => { if (!stage.dead) for (const id of world.animals) moveIn(id); });
  function moveIn(id) {
    if (animals[id] || !ANIMALS[id] || !art.has(`island/animal-${id}`)) return; const [plate, x, y, w, walk] = ANIMALS[id], a = animals[id] = stand(life, `island/animal-${id}#${id}-0`, [plate, x, y], [w, w], { name: `animal-${id}`, live: true, label: id }, PORT[id]); if (!on(`animal:${id}`)) a.hide();
    let petted = -Infinity;
    input.tap(a, () => {
      a.nod(30);
      if (id === 'cat') {
        const now = performance.now(), gap = now - petted;
        if (gap < 800) return;
        if (gap < 3000) sfx.play('cat-purr', { volume: .56 });
        else sfx.play('cat');
        petted = now;
        return;
      }
      sfx.play({ goat: 'goat', egret: 'gull', gull: 'gull', whale: 'splash', turtle: 'splash' }[id] || 'boing', { rate: .9 + Math.random() * .3 });
      if (id === 'whale') fx.burst('splash', a, 16);
    }, LOW);
    void stroll(a, id, plate, x, y, walk, PORT[id]);
  }
  /** 走走停停。畫面外的不動。 */
  async function stroll(a, id, plate, x, y, walk, port) {
    const k = ratio(`island/animal-${id}#${id}-0`), spot = dx => { const q = isLand() || !port ? [plate, x, y] : port, p = onPlate(q[0], q[1] + dx, q[2], isLand()); return { x: p.x, y: p.y - a.size.w * k / 2 }; }; let side = 0; await stage.wait(Math.random() * 2500);
    for (;;) {
      const seen = onScreen(a, 160); if (seen && walk) { const next = side ? 0 : walk * (.5 + Math.random() * .5), dir = next < side; side = next; a.set({ flip: !dir }); a.clip(id, { fps: 8 }); await a.to(spot(side), 1500 + Math.random() * 1200, 'inOut'); }
      else if (seen) { a.clip(id, { fps: 6 }); await stage.wait(1400); }
      a.clipTimer?.(); a.clipTimer = null; a.clipName = ''; await stage.wait(1800 + Math.random() * 3200);
    }
  }
  const onScreen = (a, pad = 0) => { const g = a.goal(), c = stage.cam, v = stage.view; return g.x > c.x - pad && g.x < c.x + v.w + pad && g.y > c.y - pad && g.y < c.y + v.h + pad; };
  if (art.has('island/stickers-s')) for (const { game } of world.stickers) { if (!DECOR[game]) continue; const a = decor[game] = stand(land, `island/stickers-s#${game}`, DECOR[game], [66, 66], { name: `decor-${game}` }); if (!on(`sticker:${game}`)) a.hide(); input.tap(a, () => { void a.nod(34); fx.burst('spark', a, 6); }, LOW); }
  // ---------------------------------------------------------------- 晚上六點到早上六點：天暗下來，窗戶都亮著，螢火蟲出來
  const hour = params.hour ?? new Date().getHours(), night = hour >= 18 || hour < 6;
  if (night) {
    const veil = new Actor(dusk, '', { land: ['C', 'C', 0, 0], port: ['C', 'C', 0, 0], w: { land: 4000, port: 2600 }, h: { land: 2400, port: 4000 }, name: 'night' }); veil.skin?.remove(); veil.el.style.background = 'linear-gradient(#0b1f5c94 0,#0f2d6f80 50%,#0d2a5a78)';
    const glow = (at, w, z = 0) => { const a = new Actor(lamps, '', { ...at, w, h: w, z, name: 'lamp-glow' }); a.skin?.remove(); a.el.style.background = 'radial-gradient(closest-side,#ffe28a4d,#ffcf5a22 45%,#ffc64500)'; return a; };
    for (const [name, id] of Object.entries(LIT)) { const a = at(name); if (!art.has(id)) continue; glow({ land: a.opts.land, port: a.opts.port }, a.size.w * .9); new Actor(lamps, id, { land: a.opts.land, port: a.opts.port, w: a.opts.w, z: 2, name: 'night-lit' }); }
    for (const h of Object.values(houses)) if (h.data?.stars) glow({ land: h.opts.land, port: h.opts.port }, 150);
    for (const [plate, x, y, kind, w] of PLANTS) if (kind === 'lamp') { const l = stand(lamps, 'island/plants#lamp-lit', [plate, x, y], [w, w * .94], { name: 'night-lamp', z: 3 }); glow({ land: l.opts.land, port: l.opts.port }, 190); }
    void art.load(['island/animal-firefly'], stage.owner).then(() => { if (stage.dead || !art.has('island/animal-firefly')) return; for (const [i, [plate, x, y]] of [['station', 1080, 470], ['station', 470, 230], ['airport', 560, 470], ['airport', 900, 390], ['harbor', 420, 440], ['harbor', 1060, 380]].entries()) { const f = stand(lamps, 'island/animal-firefly#firefly-0', [plate, x, y], [36, 34], { name: 'firefly', live: true, z: 5 }); f.clip('firefly', { fps: 7 }); f.float(26, 1900, i * 400); } });
  }
  const lights = () => {
    at('station').lit?.set({ alpha: 1 }); for (const [n, l] of [['cake', 'cake'], ['booth', 'shapes']]) at(n).lit?.set({ alpha: world.lessons.includes(l) && on(`lesson:${l}`) ? 1 : 0 });
    at('garage').lit?.set({ alpha: world.doors ? 1 : 0 }); at('lighthouse').lit?.set({ alpha: world.lighthouse && on('lighthouse') ? 1 : 0 }); at('carpark').lit?.set({ alpha: progress.stars().car ? 1 : 0 }); at('airport').lit?.set({ alpha: progress.stars().flight ? 1 : 0 });
    if (art.has('island/rewards#signal-green') && world.safety && on('safety:1')) at('signal').art('island/rewards#signal-green');
  }; lights();
  if (art.has('island/rewards#master-0') && world.safety >= 2) { const m = stand(life, 'island/rewards#master-0', ['station', 1130, 352], [92, 92], { name: 'master', live: true }); m.clip('island/rewards#master', { fps: 5 }); input.tap(m, () => sfx.play('whistle-short'), LOW); }
  if (art.has('island/rewards#guard-0') && world.lessons.includes('crossing')) { const g = stand(life, 'island/rewards#guard-0', ['station', 1360, 500], [92, 92], { name: 'guard', live: true }, [1300, 556]); g.clip('island/rewards#guard', { fps: 5 }); input.tap(g, () => sfx.play('bell'), LOW); }
  if (art.has('island/rewards#booth-flag-0') && world.lessons.includes('shapes')) { const b = new Actor(life, 'island/rewards#booth-flag-0', { w: 80, name: 'booth-flag', live: true }); at('booth').add(b); b.set({ x: 0, y: -112 }); b.clip('island/rewards#booth-flag', { fps: 7 }); }
  if (art.has('island/acts#windsock-0')) { const w = stand(land, 'island/acts#windsock-0', ['airport', 830, 215], [92, 88], { name: 'windsock' }); w.clip('island/acts#windsock', { fps: 5 }); input.tap(w, () => { sfx.play('wind'); void w.wiggle(); }, LOW); }
  for (const [plate, x, y, kind, w] of PLANTS) { const a = stand(['lamp', 'flower'].includes(kind) && plate === 'station' ? front : land, `island/plants#${kind}`, [plate, x, y], [w, w * .94], { name: kind }); input.tap(a, () => { void a.wiggle(2, kind === 'lamp' ? 2 : 5); if (kind === 'lamp') { a.art('island/plants#lamp-lit'); stage.after(1600, () => a.art('island/plants#lamp')); sfx.play('lamp'); } else if (['rock', 'bench', 'fence'].includes(kind)) sfx.play('knock'); else { sfx.play('leaf'); fx.burst('leaf', a, 9); } }, { ...LOW, sound: null }); }

  // ---------------------------------------------------------------- 數學小火車：開一圈、鑽山洞、回小月台等人
  const cars = [], carW = () => (isLand() ? 118 : 108), GAP = () => carW() * .86; let trip = 0, waiting = false;
  const makeCar = (kind, i) => { const a = new Actor(life, `island/train-toy#${kind}-0`, { land: [-900, 0], port: [-900, 0], w: { land: 118, port: 108 }, z: 5000 - i, name: i ? `wagon-${i}` : 'loco', live: true, label: '數學小火車' }); input.tap(a, () => visit('stop'), { sound: 'whistle-short', down: () => void preload('mathtrain') }); cars.push(a); return a; };
  if (art.has('island/train-toy')) { makeCar('loco', 0); WAGONS.slice(0, world.wagons).forEach((kind, i) => { if (on(`wagon:${i + 1}`)) makeCar(kind, i + 1); }); }
  const lineOf = g => { const p = samplePath(RAILS[g].map(([x, y]) => { const q = onPlate(g, x, y, isLand()); return [q.x, q.y - carW() * .3]; }).reverse(), 80); return { p, total: p.total }; };
  const cut = ({ p, total }, a, b) => { const n = 24, out = []; for (let i = 0; i <= n; i++) { const s = Math.min(total, Math.max(0, a + (b - a) * i / n)), k = Math.min(p.length - 2, Math.floor(s / total * (p.length - 1))), t = s / total * (p.length - 1) - k; out.push({ x: p[k].x + (p[k + 1].x - p[k].x) * t, y: p[k].y + (p[k + 1].y - p[k].y) * t, rot: wrap(p[k].rot - 180) }); } return out; };
  const wrap = d => ((d + 540) % 360) - 180, roll = on => cars.forEach((c, i) => { if (on) c.clip(`island/train-toy#${i ? WAGONS[i - 1] : 'loco'}`, { fps: 9 }); else { c.clipTimer?.(); c.clipTimer = null; c.clipName = ''; } });
  const leg = (line, a, b, v, ease = 'linear') => Promise.all(cars.map((c, i) => { const s0 = Math.max(0, a - i * GAP()), s1 = Math.max(0, b - i * GAP()), late = Math.max(0, i * GAP() - a) / v * 1000; return c.path(cut(line, s0, s1), Math.max(60, (s1 - s0) / v * 1000), { delay: late, ease }); }));
  const stopAt = line => { const p = at('stop').goal(), k = line.p.reduce((b, q, i) => (Math.abs(q.x - p.x) < Math.abs(line.p[b].x - p.x) ? i : b), 0); return line.total * k / (line.p.length - 1) - 10; };
  async function schedule(first = true) {
    const mine = ++trip, ok = () => mine === trip && !stage.dead; if (!cars.length) return;
    for (;;) {
      const line = lineOf('station'), S = stopAt(line), end = line.total + GAP() * cars.length;
      if (first) { cars.forEach((c, i) => { const q = cut(line, S - i * GAP(), S - i * GAP())[0]; c.running?.cancel(); c.running = null; c.set({ x: q.x, y: q.y, rot: q.rot }); }); first = false; }
      else { roll(true); await leg(line, 0, S, 170, 'out'); if (!ok()) return; roll(false); if (onScreen(cars[0])) { sfx.play('steam', { volume: .4 }); puff(); } }
      waiting = true; await stage.wait(today.spot === 'math' ? 1e9 : 15000); if (!ok()) return; waiting = false; if (onScreen(cars[0])) { sfx.play('whistle-short', { volume: .5 }); puff(); }
      roll(true); await leg(line, S, end, 170, 'in'); if (!ok()) return;
      for (const g of ['airport', 'harbor']) { const l = lineOf(g); await leg(l, 0, l.total + GAP() * cars.length, 190); if (!ok()) return; }
    }
  }
  const puff = () => { const p = cars[0]?.point(); if (p) fx.burst('smoke', p.x - 34, p.y - 42, 4, { spread: 1 }); };

  // ---------------------------------------------------------------- 阿路、背包、點了就去
  const home = BESIDE[params.at || today.spot] || BESIDE.station, aluW = 208, aluAt = (spot, isL) => { const b = BESIDE[spot] || home, p = onPlate(b[0], isL ? b[1] : b[3] ?? b[1], isL ? b[2] : b[4] ?? b[2], isL); return [p.x, p.y - aluW * .599]; };
  const alu = coach.stand({ layer: near, land: aluAt(today.spot, true), port: aluAt(today.spot, false), w: aluW, z: 9000 });
  const pack = at('backpack'); if (art.has('island/backpack#open')) input.tap(pack, () => visit('backpack'), { sound: 'paper', down: a => { a.art('island/backpack#open'); void preload('backpack'); } });
  let leaving = false;
  /** 點下去：房子先有反應，再換場。 */
  async function visit(name) {
    if (leaving) return; const scene = GO[name], a = at(name === 'ferry' ? 'pier' : name), spot = name === 'stop' ? 'math' : name === 'ferry' ? 'pier' : name; if (!scene) return;
    leaving = true; undim(); coach.quiet(); progress.place(spot); act(name, a); const p = scene === today.scene ? today.params : {}; await stage.wait(260);
    if (await go(scene, p) === false) { leaving = false; stage.after(1800, guide); }
  }
  function act(name, a) {
    void a?.pop(1.02); const boom = { station: () => { sfx.play('bell'); fx.burst('spark', a, 12); }, carpark: () => { sfx.play('horn-car'); void at('car').nod(26); }, car: () => { sfx.play('horn-car'); }, airport: () => { sfx.play('prop-start'); void at('plane').nod(40); fx.burst('dust', at('plane'), 8); }, stop: () => { sfx.play('whistle-long'); puff(); void cars[0]?.nod(18); }, garage: () => { sfx.play('door-open'); if (art.has('island/garage-open')) a.art('island/garage-open'); }, cake: () => { sfx.play('boing'); void a.wiggle(2, 3); }, booth: () => { sfx.play('coin'); if (art.has('island/acts#ticket-circle')) for (const [i, s] of ['circle', 'triangle', 'square'].entries()) { const t = new Actor(front, `island/acts#ticket-${s}`, { land: a.opts.land, port: a.opts.port, w: 70, z: 9100 }); const g = a.goal(); t.set({ x: g.x, y: g.y }); void t.to({ x: g.x + (i - 1) * 100, y: g.y + 110, rot: (i - 1) * 14 }, 300, 'back'); } }, pier: () => { sfx.play('whistle-long', { rate: .6 }); void at('ferry').wiggle(2, 4); fx.burst('splash', at('ferry'), 12); }, signal: () => blink(a), zebra: () => { sfx.play('bell'); ducks(); } }; (boom[name === 'ferry' ? 'pier' : name] || (() => {}))();
  }
  function blink(a) { sfx.play('bell'); if (!art.has('island/rewards#signal-red')) return; ['red', 'yellow', 'green'].forEach((c, i) => stage.after(i * 90, () => a.art(`island/rewards#signal-${c}`))); }
  function ducks() { if (!art.has('island/acts#duck-0')) return; const z = at('zebra').goal(); for (let i = 0; i < 3; i++) { const d = new Actor(front, 'island/acts#duck-0', { land: [z.x, z.y], port: [z.x, z.y], w: 62, z: 9100 }); d.set({ x: z.x + 90 + i * 56, y: z.y - 14 }); d.clip('island/acts#duck', { fps: 9 }); void d.to({ x: z.x - 60 + i * 56 }, 900, 'linear').then(() => d.to({ alpha: 0 }, 200)).then(() => d.remove()); } }
  for (const name of Object.keys(GO)) if (at(name) && name !== 'backpack') input.tap(at(name), () => visit(name), { sound: 'tap', down: () => void preload(GO[name], GO[name] === today.scene ? today.params : {}) });
  input.tap(at('car'), () => visit('carpark'), { down: () => void preload('hub/car') }); input.tap(at('plane'), () => visit('airport'), { down: () => void preload('hub/flight') });
  input.tap(at('lighthouse'), a => { sfx.play('bell'); const l = a.lit; if (l) { const was = l.state.alpha; l.set({ alpha: 1 }); stage.after(1300, () => l.set({ alpha: was })); } fx.burst('spark', a, 14); });
  input.ground(p => { undim(); const y = p.y + stage.cam.y, x = p.x + stage.cam.x, wet = isWet(x, y); sfx.play(wet ? 'splash' : 'leaf', { volume: .6 }); fx.burst(wet ? 'splash' : 'leaf', p.x, p.y, 8, { spread: 1.6 }); return true; });
  /** 點的地方是不是海：不在任何一塊地裡面。 */
  const isWet = (x, y) => !ORDER.some(g => { const f = art.lookup(`island/ground-${g}`), b = plateBox(g, [f.w, f.h], isLand()); return ((x - b.x) / (b.w * .47)) ** 2 + ((y - b.y - b.h * .02) / (b.h * .42)) ** 2 < 1; });

  // ---------------------------------------------------------------- 固定在角落的：星星罐、大人鎖牌
  const jar = hud.stars(progress.stars().total, { land: ['L', 'T', 88, 88], port: ['L', 'T', 88, 88] }); input.tap(jar, () => { sfx.play('star-2'); fx.burst('star', jar, 8); void voice.say('home/stars', { n: jar.count() }, { force: true }); });
  const en = getLanguage() === 'en';
  const team = hud.layer.actor('common/hud#sign', {
    land:['C','T',-100,72], port:['C','T',0,78], w:348, h:140,
    name:'team',label:en?'Island crew':'小小車隊', z:4,
  });
  team.text(en?'Island crew':'小小車隊',{size:en?33:41,color:'#552804'});
  team.words.style.paddingLeft='26%';
  team.add(hud.layer.actor('routes/fire',{x:-130,y:2,w:111,z:5}));
  input.tap(team,()=>{
    if (leaving) return;
    leaving=true;coach.quiet();void go('team').then(ok=>{if (!ok) leaving=false;});
  },{sound:'bell',priority:.45,down:()=>void preload('team')});
  const lock = new Actor(hud.layer, art.has('common/hud#lock-tag') ? 'common/hud#lock-tag' : 'common/hud#sign', { land: ['R', 'T', -88, 88], port: ['R', 'T', -88, 88], w: 140, name: 'grownups', label: '大人' }); input.tap(lock, () => { if (leaving) return; leaving = true; coach.quiet(); void go('grownups').then(ok => { if (ok === false) leaving = false; }); }, { sound: 'clunk', priority: .3, down: () => void preload('grownups') });

  // ---------------------------------------------------------------- 鏡頭
  const box = () => { const v = stage.view, [W, H] = PLATES[v.land ? 'land' : 'port'].world, fit = (size, view, pull) => (view >= size ? [(size - view) * pull, (size - view) * pull] : [0, size - view]); return { x: fit(W, v.w, .5), y: v.land ? [Math.min(40, (H - v.h) * .3), Math.min(40, (H - v.h) * .3)] : fit(H, v.h, .4) }; };
  const clampTo = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v)), aim = spot => { const b = box(), v = stage.view, a = at(spot === 'math' ? 'stop' : spot) || at('station'), g = a.goal(), who = onPlate(...(BESIDE[spot] || home).slice(0, 3), v.land), mid = (b.x[0] + b.x[1]) / 2, want = (g.x + who.x) / 2 - v.w / 2; return { x: clampTo(v.land ? want : mid + (want - mid) * .3, b.x), y: clampTo((g.y + who.y - 100) / 2 - v.h * .46, b.y) }; };
  const face = (spot, ms = 0) => { const c = aim(spot); return stage.look(c.x, c.y, ms); };
  input.pan(land, { bounds: box, onMove: undim, onEnd: () => coach.moved() }); for (const l of [life, front, lamps, near, sea, waves, hills, sky]) l.el.classList.add('moving');
  let center = params.from ? spotOf(params.from) || today.spot : params.at || today.spot; await face(center);
  stage.onLayout(() => { void face(center); alu.opts.land = aluAt(aluSpot, true); alu.opts.port = aluAt(aluSpot, false); alu.place(); alu.write(); void schedule(true); });
  let aluSpot = today.spot;
  /** 阿路跳過去站在那個地方旁邊。 */
  function hop(spot) { if (aluSpot === spot) return; aluSpot = spot; alu.opts.land = aluAt(spot, true); alu.opts.port = aluAt(spot, false); alu.place(); alu.write(); void alu.nod(40); }

  // ---------------------------------------------------------------- 第一眼只有今天的地方是全亮的
  let shade = null; const goal = () => at(today.spot === 'math' ? 'stop' : today.spot) || at('station');
  function dim() {
    const v = stage.view, g = goal().goal(), R = Math.max(v.w, v.h) * 1.25, u = v.unit, r = Math.max(goal().size.w, 260) * .8; shade = document.createElement('i'); shade.className = 'spot'; shade.style.cssText = `position:absolute;left:${(g.x - R) * u}px;top:${(g.y - R) * u}px;width:${R * 2 * u}px;height:${R * 2 * u}px;z-index:-1;background:radial-gradient(circle,#0b2f5700 ${r * u}px,#0b2f57${night ? '78' : '88'} ${r * 1.7 * u}px)`; near.el.prepend(shade);
    stage.animate(shade, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); stage.after(4000, undim);
  }
  function undim() { if (!shade) return; const s = shade; shade = null; s.style.opacity = 0; const an = stage.animate(s, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 }); an.onfinish = () => s.remove(); }

  function guide() {
    if (stage.dead || leaving) return; const a = goal(), say = today.why === 'first' ? 'home/hello' : today.why === 'held' ? 'home/held' : SAY[today.spot] || 'home/today-other';
    coach.guide({ say, look: a, demo: () => hand.tap(a), help: 'home/idle' });
    coach.stuck(() => {
      if (onScreen(a, -40)) return visit(today.spot === 'math' ? 'stop' : today.spot);
      return face(today.spot, 700);
    });
  }

  // ---------------------------------------------------------------- 新拿到的當面亮起來
  const WHERE = { house: id => houses[id], flower: id => houses[id], animal: id => animals[id], sticker: id => decor[id], wagon: () => cars[0] || at('stop'), safety: () => at('signal'), lesson: id => at({ cake: 'cake', crossing: 'zebra', shapes: 'booth' }[id]), boat: () => at('ferry'), lighthouse: () => at('lighthouse'), door: () => at('garage') };
  const LINE = { house: 'home/new-light', flower: 'home/new-light', animal: 'home/new-animal', wagon: 'home/new-wagon' };
  function reveal(id, quiet = false) {
    hidden.delete(id); const [kind, key] = id.split(':'), a = WHERE[kind]?.(key); if (kind === 'house' || kind === 'flower') { const h = world.houses.find(x => x.id === key); a?.art(houseArt(h)); } if (kind === 'wagon' && art.has('island/train-toy') && !cars[Number(key)]) { makeCar(WAGONS[Number(key) - 1], Number(key)); void schedule(true); }
    if (kind === 'animal' && !a) moveIn(key); a?.show(); lights(); if (a && !quiet) { void a.nod(34); fx.burst('star', a, 10); fx.burst('confetti', a, 14); } else if (a) fx.burst('spark', a, 6); return a;
  }
  async function showNew() {
    const list = [...hidden]; if (!list.length) return false; let skip = false; const off = bus.on('touch', () => { skip = true; });
    try {
      if (list.length > 5) {                                    // 從舊版升上來：鏡頭掃過整座島，一盞一盞亮
        void voice.say('home/new-all', {}, { force: true }); const b = box(), end = stage.view.land ? { x: b.x[1], y: b.y[0] } : { x: aim('station').x, y: b.y[1] }; stage.look(stage.view.land ? b.x[0] : end.x, b.y[0]); void stage.look(end.x, end.y, 2700, 'linear');
        const key = id => { const a = WHERE[id.split(':')[0]]?.(id.split(':')[1]), g = a?.goal?.(); return g ? (stage.view.land ? g.x : g.y) : 0; }; list.sort((a, b) => key(a) - key(b)); const step = Math.min(160, 2700 / list.length); let n = 0;
        for (const id of list) {
          reveal(id, true);
          const house = id.startsWith('house:');
          if (house) sfx.play('lamp', { volume: .7 });
          else if (n++ % 3 === 0) sfx.play(`star-${1 + n % 3}`, { volume: .5 });
          if (!skip) await stage.wait(house ? Math.max(120, step) : step);
        }
      } else for (const id of list) {
        const [kind, key] = id.split(':'), a = WHERE[kind]?.(key); if (a && !skip) { const g = a.goal(), b = box(), v = stage.view; await stage.look(clampTo(g.x - v.w / 2, b.x), clampTo(g.y - v.h / 2, b.y), 460); }
        reveal(id); sfx.play(kind === 'house' ? 'lamp' : 'star-3'); if (!skip) { void voice.say(LINE[kind] || 'home/new-thing', {}, { force: true }); await stage.wait(1200); }
      }
    } finally { off(); progress.seen(list); }
    return true;
  }
  /** 沒事的時候島上自己會有動靜。 */
  async function breathe() { for (;;) { await stage.wait(4200 + Math.random() * 3800); const list = [...everything.values(), ...Object.values(houses)].filter(a => ['plane', 'car', 'ferry'].includes(a.name) && onScreen(a)); const a = list[Math.floor(Math.random() * list.length)]; if (a) void a.nod(12); } }
  const offs = [bus.on('language', () => { for (const [n, s] of Object.entries(SIGNS)) at(n).sign?.text(s[getLanguage() === 'en' ? 1 : 0], { size: getLanguage() === 'en' ? 27 : 33, color: '#4a2a0c' }); })];
  void schedule(true);

  return {
    async enter() {
      void breathe(); const broken = params.broken; if (broken) { void voice.say('home/broken', {}, { force: true }); await voice.done(); }
      const back = !!params.from, shown = await showNew(); if (stage.dead || leaving) return;
      if (back || shown) { center = today.spot; await face(today.spot, 760); hop(today.spot); } else dim();
      guide();
      if (params.from === 'ride/train' && !progress.shown('gate-age') && progress.level() === 'small') { progress.shown('gate-age', true); await stage.wait(5200); if (!stage.dead && !leaving) { void lock.wiggle(3, 8); lock.glow(true); void voice.say('gate/age', {}, { force: true }); stage.after(3200, () => lock.glow(false)); } }
      stage.after(2500, () => warm?.(today.scene, today.params));
    },
    bye() { undim(); void alu.nod(30); alu.act('come', { ms: 1800 }); },
    leave() { trip++; for (const off of offs) off(); },
    debug: () => ({ today, world, hidden: [...hidden], waiting, cars: cars.length, cam: stage.cam, box: box(), leaving }),
  };
}

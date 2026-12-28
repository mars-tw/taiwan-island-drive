// 排車廂：把側線上的車廂從小到大接到車頭後面。規則在 room-play.js。
import { playGame } from '../../toys/round.js';
import { createLine } from '../../toys/couple.js';
import { matched } from '../../toys/judge.js';
import { number } from '../../toys/number.js';
import { scenery } from '../../toys/scenery.js';

export const packs = ['game-order', 'island/rail', 'coach'];
export const via = 'train';

const PROPS = 'game-order/props';
const COLORS = ['red', 'orange', 'green', 'blue', 'purple'];
// 小小孩三節，車畫大一點；五節的畫小一點才排得下。圖裡輪子最下面在格子的哪裡，車才會站在鐵軌上。
const SIZE = { three: { car: 208, loco: 372 }, five: { car: 172, loco: 326 } };
const WHEEL = 148 / 304, LOCO_WHEEL = 186 / 512, ON_RAIL = 13, RAIL = 60;
// 每一條鐵軌的中線在哪裡：主線離畫面中間多少，側線離下緣多少。
// 橫向主線一直線、側線在下面；直向車頭在上面，軌道從左邊彎下來再彎回去。
const LINES = {
  three: { land: { main: 62, side: [-66] }, port: { top: -248, one: 28, side: [-320, -84] } },
  five: { land: { main: 62, side: [-66] }, port: { top: -270, one: -48, two: 150, side: [-278, -76] } },
};

const L_COUNT = { three: 3, five: 5 };

export const create = ctx => playGame(ctx, 'order', t => {
  const { stage, input, fx, sfx, coach, hand, level } = t;
  const small = t.hands.checkEach, kind = small ? 'three' : 'five', { car: CAR, loco: ENGINE } = SIZE[kind], L = LINES[kind];
  const lift = ON_RAIL - CAR * WHEEL, engineLift = ON_RAIL - ENGINE * LOCO_WHEEL;      // 鐵軌中線到車子中心
  // 主線上第 i 節。直向第一排由左到右三節，第二排往回兩節。
  const first = -(ENGINE + CAR * L_COUNT[kind]) / 2 + ENGINE + CAR / 2;
  const spot = i => ({
    land: ['C', 'C', first + i * CAR, L.land.main + lift],
    port: i < 3 ? ['C', 'C', (i - 1) * CAR + (small ? 0 : 22), L.port.one + lift] : ['C', 'C', 150 - (i - 3) * CAR, L.port.two + lift],
  });
  const siding = (i, n) => (n <= 3
    ? { land: ['C', 'B', -30 + (i - 1) * 250, L.land.side[0] + lift], port: i < 2 ? ['C', 'B', -30 + i * 240, L.port.side[1] + lift] : ['C', 'B', 110, L.port.side[0] + lift] }
    : { land: ['C', 'B', -46 + (i - 2) * 182, L.land.side[0] + lift], port: i < 3 ? ['C', 'B', 90 + (i - 1) * 176, L.port.side[0] + lift] : ['C', 'B', 90 + (i - 3.5) * 176, L.port.side[1] + lift] });
  const LOCO = { land: ['C', 'C', first - CAR / 2 - ENGINE / 2 + 6, L.land.main + engineLift], port: ['C', 'C', -6, L.port.top + engineLift] };

  const { front } = scenery(stage, 'game-order', { line: .27, far: .8, land: v => ({ up: (v.h - v.safe.t - v.safe.b) / 2 - L.land.main - 6 }), port: v => ({ up: (v.h - v.safe.t - v.safe.b) / 2 - L.port.top, seam: -L.port.side[0] }) });
  coach.stand({ land: ['R', 'B', -88, -178], port: ['L', 'B', 94, -264], w: { land: 262, port: 316 } });

  // ---------------------------------------------------------------- 軌道
  /** 從最後一節的後面，一路到車頭開出去的地方。 */
  function route() {
    const { w, h, land, safe } = stage.view, c = (safe.l + w - safe.r) / 2, y = n => (safe.t + h - safe.b) / 2 + n;
    if (land) { const m = y(L.land.main); return [[w + 220, m], [c, m], [-220, m]]; }
    const { top, one, two } = L.port, bend = (x, up, r, from, to) => Array.from({ length: 7 }, (_, i) => { const a = (from + (to - from) * i / 6) * Math.PI / 180; return [x + Math.cos(a) * r, y(up) + Math.sin(a) * r]; });
    const r1 = (one - top) / 2, home = [...bend(c - 226, top + r1, r1, 90, 270), [c, y(top)], [w + 260, y(top)]];
    if (two === undefined) return [[w + 220, y(one)], [c, y(one)], ...home];
    const r2 = (two - one) / 2; return [[-220, y(two)], [c - 120, y(two)], ...bend(c + 236, one + r2, r2, 90, -90), [c, y(one)], ...home];
  }
  let rails = [];
  function layRails() {
    rails.forEach(r => r.remove());
    const { w, h, land, safe } = stage.view, c = (safe.l + w - safe.r) / 2, b = h - safe.b;
    rails = [fx.rail(front, route(), { width: RAIL, z: 1 })];
    const from = c - (land ? 560 : small ? 170 : 200);
    for (const up of L[land ? 'land' : 'port'].side) rails.push(fx.rail(front, [[from, b + up], [w + 90, b + up]], { width: RAIL, z: 1 }));
  }
  layRails(); stage.onLayout(layRails);

  const loco = front.actor(`${PROPS}#loco-0`, { ...LOCO, w: ENGINE, z: 6, live: true, name: 'loco' });
  const face = () => loco.set({ flip: !stage.view.land }); face(); stage.onLayout(face);
  t.fun(loco, 'whistle-short', () => smoke(3));
  const chimney = () => { const p = loco.point(), s = stage.view.land ? -1 : 1; return { x: p.x + s * ENGINE * .26, y: p.y - ENGINE * .15 }; };
  function smoke(n) { const p = chimney(); fx.burst('smoke', p.x, p.y, n); }

  /** 放在主線附近哪裡都算接到車尾。 */
  const zone = () => { const a = stage.resolve(spot(0)[stage.view.land ? 'land' : 'port']); if (stage.view.land) return { x: a.x + CAR * (small ? 1 : 2), y: a.y, w: CAR * (small ? 3 : 5), h: 210 }; const c = stage.resolve(['C', 'C', 0, 0]); return { x: c.x, y: c.y + ((L.port.two ?? L.port.one) + L.port.top) / 2, w: 640, h: (L.port.two ?? L.port.one) - L.port.top }; };
  const line = createLine(t, front, { spot, route, ghost: `${PROPS}#slot`, ghostW: CAR * .94 });
  let cars = [];

  function makeCar(value, i, n, color) {
    const car = front.actor(`${PROPS}#car-${color}-0`, { ...siding(i, n), w: CAR, z: 5, live: true, name: `car-${value}`, label: t.voice.text('thing/car', { n: value }) });
    car.value = value; car.joined = false; car.hit(-14);                 // 圖的四周有留白，摸得到的範圍小一點，兩節之間才隔得開
    const h = CAR * (value > 9 ? .3 : .38); number(car, value, { style: 'wood', h, y: -CAR * .043 });
    // 小小孩：車頂再放一樣多的圓球，不認得數字也比得出來。
    if (small) for (let k = 0; k < value; k++) car.add(front.actor(`${PROPS}#dot`, { x: (k - (value - 1) / 2) * 31, y: -CAR * .385 - 13, w: 30, z: -1, name: 'ball' }));
    car.off = input.drag(car, {
      targets: () => [car.joined ? back(car) : zone()],
      onStart() { t.touched(); car.glow(false); car.sway(false); },
      onDrop: target => { if (target) (car.joined ? unhook : hookUp)(car); else if (car.joined) sfx.play('clunk'); },
    });
    return car;
  }
  const back = car => { const p = stage.resolve(stage.view.land ? car.opts.land : car.opts.port); return { x: p.x, y: p.y, w: 420, h: 200 }; };

  /** 接到車尾。3～4 歲放一節看一節，不對就不接。 */
  async function hookUp(car) {
    car.glow(false); car.sway(false);
    if (t.locked || line.full) return void car.home();
    if (small && car.value !== t.q.answer[t.round.order.length]) {
      void car.home(260); t.miss(line.next(), 'order/help'); return;
    }
    t.act('order', car.value);
    await line.join(car, loco);
    if (small || !line.full) t.say(`num/${car.value}`);
    if (small) { car.off(); car.off = input.tap(car, () => t.say(`num/${car.value}`)); }
    t.check();
  }
  function unhook(car) {
    const at = line.lose(car); if (at >= 0) t.act('remove-order', at);
    void car.home(280); t.check();
  }
  /** 全部接完了，一起看。前面接對的留著，後面的掛勾鬆開。 */
  function look() {
    if (t.pass('order-submit')) return;
    const keep = matched(t.round.order, t.q.answer);
    for (let i = t.round.order.length - 1; i >= keep; i--) t.act('remove-order', i);
    void t.hold(() => line.loosen(keep)).then(() => t.miss(line.next(), 'order/help'));
  }
  const wanted = () => cars.find(c => !c.joined && c.value === t.q.answer[line.cars.length]);

  return {
    async ask(q, { first, resume }) {
      const n = q.answer.length, colors = COLORS.map((c, i) => COLORS[(i + t.round.index * 2) % 5]);
      cars.forEach(c => c.remove()); line.reset(n);
      cars = q.numbers.map((value, i) => makeCar(value, i, n, colors[i]));
      if (resume) t.round.order.forEach(value => { void line.join(cars.find(c => c.value === value), null); });
      if (!first) {
        loco.set({ x: stage.view.land ? -300 : stage.view.w + 300, rot: 0 }); loco.clip('loco', { fps: 8 });
        cars.forEach((car, i) => { car.set({ x: car.goal().x + stage.view.w * .8 }); void stage.wait(i * 70).then(() => car.home(520, 'out')); });
        sfx.play('steam'); await loco.to({ at: LOCO }, 620);
      }
      loco.art(`${PROPS}#loco-0`); sfx.play('whistle-short'); smoke(3);
      return { say: 'order/ask', look: wanted() || cars[0], demo: () => hand.drag(wanted() || cars[0], line.next()), help: 'order/help' };
    },
    judge: () => (line.full ? { right: look, ms: small ? 600 : 0 } : {}),
    hint(step) {
      cars.forEach(c => c.glow(false));
      if (step >= 4) wanted()?.glow();
      else if (step >= 2) cars.filter(c => !c.joined).forEach(c => c.nod());
    },
    async help(q) {
      const keep = matched(t.round.order, q.answer);
      if (keep < t.round.order.length) { for (let i = t.round.order.length - 1; i >= keep; i--) t.act('remove-order', i); await line.loosen(keep); }
      const car = wanted(); if (car && !t.locked) { car.pop(); await hookUp(car); }
    },
    async win() {
      cars.forEach(c => { c.off(); c.glow(false); });
      t.say('order/done');
      for (const [i, car] of line.cars.entries()) { car.pop(.84); sfx.play('snap', { rate: 1 + i * .12 }); await stage.wait(130); }
      const tail = line.cars.at(-1), flag = front.actor(`${PROPS}#flag`, { x: CAR * .2, y: -CAR * .6, w: CAR * .42, z: -1, scale: .2, name: 'flag' });
      tail.add(flag); void flag.to({ scale: 1 }, 260, 'back');
      sfx.play('whistle-long'); smoke(8); const p = chimney(); fx.burst('confetti', p.x, p.y, 18);
      loco.clip('loco', { fps: 10 }); line.cars.forEach((c, i) => c.clip(c.id.split('#')[1].replace(/-\d$/, ''), { fps: 10 + i % 2 }));
      const puff = stage.every(() => { if (Math.random() < .3) smoke(1); });
      await line.depart(loco, 1500); puff();
    },
    debug: () => ({ need: t.q?.answer, joined: line.cars.map(c => c.value), cars: cars.map(c => c.name) }),
  };
});

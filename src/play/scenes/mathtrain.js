// 數學小火車：剖開來像娃娃屋的車廂，一節一個畫面，玩具就是遊戲。左右拖換節。
import { currentToy, fits, readyGames, WAGONS } from '../toys/wagons.js';
import { GAP } from '../stage/math.js';

export const packs = ['ride-flight/controls', 'mathtrain', 'island/stickers-s', 'island/sky', 'island/far', 'coach'];
export const via = 'train';

const TOYS = 'mathtrain/toys-1';
// 玩具在一節車廂裡的位置：橫向上下兩層，直向三排（規格附錄一）。離畫面上緣中間多少 su。
// shelves 是哪幾排底下要釘架子（最下面那排站在地板上）；deco 是這一節的擺設。
const SPOTS = {
  land: { 5: [[-290, 262], [20, 262], [330, 262], [-190, 520], [140, 520]], 4: [[-210, 262], [150, 262], [-190, 520], [140, 520]], shelves: [[20, 262, 1080]], deco: { 5: null, 4: null } },
  port: { 5: [[-165, 330], [165, 330], [-165, 610], [165, 610], [-165, 890]], 4: [[-165, 330], [165, 330], [-165, 610], [165, 610]], shelves: [[0, 330, 664], [0, 610, 664]], deco: { 5: [165, 890], 4: [0, 890] } },
};
const FLOOR = .69, SHELF = 128 / 1536;                 // 下半節的地板在圖高的幾成；架子的高寬比

export async function create({ stage, input, fx, sfx, voice, coach, hand, progress, go, preload, params = {} }) {
  const level = params.level || progress.level(), stamps = progress.stamps(), ready = readyGames(params.ready);
  // 第一次只停在今天的車廂。碰過一個玩具就能逛，不必先拿到整輪貼紙。
  const newcomer = !params.done && !Object.keys(stamps).length && !progress.shown?.('toy-visited');
  const pick = currentToy({ level, ready, done: params.done || null, want: params.game || progress.today().params?.game || null, stamps, next: progress.nextGame });
  let at = pick.wagon, target = pick.game, leaving = false;

  // ---------------------------------------------------------------- 窗外慢慢往後跑的風景
  const out = stage.layer('out', { z: 0, parallax: 0 });
  stage.sky('#8fd8f7'); out.actor('island/sky', { fill: 'cover' });
  const hills = [0, 1].map(i => out.actor('island/far', { x: 0, y: 0, w: 1500, live: true, name: `hill-${i}` }));
  function drift() {
    const y = stage.view.land ? 262 : 430;                  // 山要露在窗戶下半
    hills.forEach((hill, i) => { hill.running?.cancel(); hill.set({ x: stage.view.w / 2 + i * 1490, y }); void hill.path([[stage.view.w / 2 + i * 1490, y], [stage.view.w / 2 + (i - 1) * 1490, y]], 46000, { loop: true, turn: false }); });
  }
  drift(); stage.onLayout(drift);

  // ---------------------------------------------------------------- 六節車廂
  const train = stage.layer('train', { z: 1, parallax: 1 });
  const span = () => stage.view.w + 60;
  const cars = WAGONS.map((wagon, i) => {
    const car = train.actor('', { w: 10, h: 10, x: 0, y: 0, name: `wagon-${wagon.id}` }); car.el.style.overflow = 'hidden'; car.kidsBuilt = false; car.index = i; car.toys = []; return car;
  });
  /** 用到才搭：畫面上最多三節，圖層才不會太大。 */
  function build(car) {
    if (car.kidsBuilt) return; car.kidsBuilt = true;
    const wagon = WAGONS[car.index], kid = (id, opts) => { const a = train.actor(id, { x: 0, y: 0, ...opts }); car.add(a); return a; };
    car.upper = kid('mathtrain/car-upper', { z: 0, name: 'upper' }); car.lower = kid('mathtrain/car-lower', { z: 1, name: 'lower' });
    car.deco = kid(`mathtrain/deco#${wagon.deco}`, { z: 3, w: 250, name: 'deco' });
    car.shelves = [0, 1].map(k => kid('mathtrain/shelf', { z: 2, w: 1200, name: `shelf-${k}` }));
    car.toys = wagon.games.map(id => toy(car, id, kid));
  }
  function toy(car, id, kid) {
    const old = fits(id, level), open = ready.includes(id) && old;
    const a = kid(open ? `${TOYS}#${id}` : `${TOYS}#cloth-0`, { z: 5, w: { land: 210, port: 235 }, name: `toy-${id}`, label: voice.text(`name/${id}`) });
    a.game = id; a.open = open;
    if (open && stamps[id]) { a.stamp = train.actor(`island/stickers-s#${id}`, { x: 84, y: -70, w: 84, z: 6, rot: 9, name: `stamp-${id}` }); a.add(a.stamp); }
    if (open && half(id)) a.add(train.actor('mathtrain/bits#hat', { x: -80, y: -84, w: 92, z: 6, rot: -10, name: `hat-${id}` }));
    input.tap(a, () => (open ? enter(a) : peek(a, old)), { sound: open ? 'tap' : 'leaf' });
    return a;
  }
  /** 做到一半的，阿路把帽子掛在上面。 */
  const half = id => { const r = progress.heldRound(id); return !!r && (r.index > 0 || r.attempts > 0 || r.cargo > 0 || r.order?.length > 0); };
  /** 蓋著布的：小貓探頭出來，說再大一點或還在修。 */
  function peek(a, old) {
    a.art(`${TOYS}#cloth-1`); void a.wiggle(2, 4); sfx.play('leaf');
    void voice.say(old ? 'math/soon' : 'math/later', {}, { force: true });
    stage.after(1500, () => { if (!a.gone) a.art(`${TOYS}#cloth-0`); });
  }
  async function enter(a) {
    if (leaving) return; leaving = true;
    if (newcomer) progress.shown?.('toy-visited', true);
    preload(`game/${a.game}`); coach.quiet(); sfx.play('bell'); fx.burst('star', a, 8);
    void a.to({ scale: 1.22 }, 220, 'back'); void coach.alu?.nod?.(30); await stage.wait(260);
    if (await go(`game/${a.game}`, {}) === false) { leaving = false; void a.to({ scale: 1 }, 200); }
  }

  // ---------------------------------------------------------------- 排版
  function arrange(from = at) {                      // from：從哪一節開過來，中間經過的都要看得到
    const { w, h, land, safe } = stage.view, top = safe.t - h / 2;
    cars.forEach((car, i) => {
      car.resize(w + 8, h); car.opts.x = w / 2 + i * span(); car.opts.y = h / 2; car.set({ x: car.opts.x, y: car.opts.y }); car.loose = false;
      const near = newcomer ? i === at : i >= Math.min(at, from) - 1 && i <= Math.max(at, from) + 1; if (near) { build(car); car.show(); } else car.hide();
      if (!car.kidsBuilt) return;
      const put = (a, x, y, width, height) => { a.opts.x = x; a.opts.y = y; if (width) a.resize(width, height); a.set({ x, y }); a.loose = false; };
      // 下半節：地板對到最下面那排玩具的腳，輪子露一點點。上半節：窗戶在最上面，牆往下接到下半節的欄杆後面。
      const S = SPOTS[land ? 'land' : 'port'], wide = Math.max(land ? 1340 : 1250, w + 60), tall = wide * 2 / 3, foot = land ? top + 618 : h / 2 - safe.b - 150, low = foot - tall * FLOOR, lowH = Math.max(tall, (h / 2 + 1 - foot) / (1 - FLOOR));
      const over = Math.max(wide, (low + tall * .42 + h / 2 + (land ? 150 : 0)) * 1.5), high = over * 2 / 3;
      put(car.lower, 0, foot + lowH * (.5 - FLOOR), wide, lowH); put(car.upper, 0, -h / 2 - (land ? 150 : 0) + high / 2, over);
      const spots = S[car.toys.length], size = land ? 215 : 240;
      car.toys.forEach((a, k) => put(a, spots[k][0], top + spots[k][1], size));
      car.shelves.forEach((a, k) => { const row = S.shelves[k]; a.set({ alpha: row ? 1 : 0 }); if (row) put(a, row[0], top + row[1] + size * .44 + row[2] * SHELF / 2 - 14, row[2]); });
      const deco = S.deco[car.toys.length]; put(car.deco, deco ? deco[0] : w / 2 - safe.r - 150, deco ? top + deco[1] : top + 250, land ? 230 : 290);
    });
  }
  arrange(); stage.look(at * span(), 0);
  stage.onLayout(() => { arrange(); stage.look(at * span(), 0); });
  const alu = coach.stand({ land: ['R', 'B', -129, -168], port: ['R', 'B', -150, -318], w: { land: 250, port: 272 } });

  /** 拖到哪一節：放開時往手指的方向換一節，車廂接頭喀噠一下。 */
  async function ride(to) {
    to = Math.min(cars.length - 1, Math.max(0, to)); const old = at, moved = to !== at; at = to; edges(); arrange(old);
    if (moved) { sfx.play('clunk'); hand.stop(); }
    await stage.look(at * span(), 0, 340 + Math.abs(at - old) * 60, 'inOut');
    if (moved) { stage.after(180, () => arrange()); invite(); }
  }
  // 玩過一個玩具後，左右箭頭和拖曳共用邊界。
  const tabs = stage.layer('tabs', { z: 290, parallax: 0 });
  const arrows = newcomer ? [] : [-1, 1].map(d => {
    const a = tabs.actor('ride-flight/controls#arrow', {
      land: d < 0 ? ['L', 'C', 88, 0] : ['R', 'T', -88, 87], port: d < 0 ? ['L', 'T', 244, 88] : ['R', 'T', -88, 88],
      w: 116, h: 116, rot: d * 90, name: d < 0 ? 'prev-wagon' : 'next-wagon',
      label: d < 0 ? '上一節車廂' : '下一節車廂',
    });
    input.tap(a, () => { if (!leaving) void ride(at + d); }, { sound: null, priority: .4 });
    return a;
  });
  const page = newcomer ? null : tabs.actor('common/hud#sign', {
    land: ['C','T',0,70], port: ['C','B',0,-70], w:186, h:83, name:'wagon-page',
  });
  function edges() {
    page?.text(`${at+1} / ${cars.length}`, {size:36,color:'#542708'});
    if (newcomer) return;
    // 左上角是回家的房子，上一節靠左側中段。
    arrows[0].set({ alpha: at > 0 ? 1 : 0 });
    arrows[1].set({ alpha: at < cars.length - 1 ? 1 : 0 });
  }
  edges();
  if (!newcomer) {
    const limit = () => ({ x: [0, (cars.length - 1) * span()], y: [0, 0] });
    input.pan(train, { bounds: limit, inertia: false, onEnd(cam) { const d = cam.x / span() - at; void ride(at + (d > .1 ? 1 : d < -.1 ? -1 : 0)); } });
  }

  /** 這一節要玩哪個：今天的那一節指今天的，別節指還沒貼過貼紙的。 */
  function invite(say = null) {
    const list = cars[at].toys.filter(a => a.open), a = list.find(x => x.game === target) || list.find(x => !stamps[x.game]) || list[0];
    cars.forEach(car => car.toys.forEach(x => x.sway(false)));
    if (!a) { const back = cars.findIndex(car => WAGONS[car.index].games.includes(target)); coach.guide({ look: null, demo: newcomer || back === at ? null : () => hand.drag({ x: stage.view.w * (back < at ? .35 : .65), y: stage.view.h * .5 }, { x: stage.view.w * (back < at ? .65 : .35), y: stage.view.h * .5 }) }); return; }
    a.sway(true); coach.guide({ say: say || (params.done ? 'math/back' : 'math/pick'), look: a, demo: () => hand.tap(a) });
    coach.stuck(() => { if (!leaving) void enter(a); });
  }

  return {
    async enter() {
      const done = params.done && cars[at].toys.find(a => a.game === params.done);
      if (done?.stamp) { done.stamp.set({ scale: .1, alpha: 0 }); sfx.play('stamp'); void done.stamp.to({ scale: 1, alpha: 1 }, 420, 'back'); fx.burst('spark', done, 12); await stage.wait(500); }
      const next = WAGONS.findIndex(w => w.games.includes(target));
      if (params.done && next !== at && next >= 0) { await stage.wait(500); await ride(next); return; }
      invite();
    },
    leave() {},
    debug: () => ({ wagon: WAGONS[at].id, at, target, newcomer, gap: GAP, open: cars[at].toys.filter(a => a.open).map(a => a.game), alu: alu?.mood }),
  };
}

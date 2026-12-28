// 貨物裝箱：箱子拖進台車，剛剛好車頭就來接走。規則在 room-play.js，這裡只有畫面和手。
import { playGame } from '../../toys/round.js';
import { createBin, createPile } from '../../toys/drop-in.js';
import { overflow, stack } from '../../toys/judge.js';
import { number } from '../../toys/number.js';
import { scenery } from '../../toys/scenery.js';

export const packs = ['game-cargo', 'coach'];
export const via = 'train';

const KINDS = 6;                                   // 木箱、鳳梨、郵包、花盆、魚、橘子
const PROPS = 'game-cargo/props';
// 一箱多大、每排隔多遠。大小孩最多二十箱，疊成四排，一排五箱，看得出五個一數。
const SIZE = {
  small: { w: 124, dx: 126, dy: 0 },
  medium: { w: 118, dx: 122, dy: 92 },
  large: { w: 98, dx: 106, dy: 74 },
};
const RIM = -61;                                   // 前板上緣離台車中心多高；箱子露出六成，最下面一排也數得到
// 箱子堆：旁邊有五箱一綁的時候，往上挪一點、墊低一點。
const PILE = {
  alone: { at: { land: ['L', 'B', 175, -218], port: ['C', 'B', 82, -262] }, pad: 46, backdrop: [[-76, 116], [76, 116]] },
  shared: { at: { land: ['L', 'B', 175, -262], port: ['C', 'B', 82, -330] }, pad: 0, backdrop: [[-72, 92], [72, 92]] },
};
const BUNDLE = { land: ['L', 'B', 175, -74], port: ['C', 'B', 82, -100] };

export const create = ctx => playGame(ctx, 'cargo', t => {
  const { stage, input, fx, sfx, coach, hand, level } = t;
  const size = SIZE[level], { front } = scenery(stage, 'game-cargo', {
    line: .228, land: { up: 150, w: 1600 }, port: { up: 602, w: 1640 },
  });
  coach.stand({ land: ['R', 'B', -110, -145], port: ['L', 'B', 112, -205], w: { land: 204, port: 265 } });

  // 台車是一整組：裡面的牆、箱子、前板、木牌，開走時一起走。
  const WAGON = { land: ['C', 'B', 65, -228], port: ['C', 'B', 0, -680] };
  const wagon = front.actor('', { ...WAGON, w: { land: 700, port: 670 }, h: { land: 160, port: 153 }, z: 4, live: true, name: 'wagon', label: t.voice.text('thing/wagon') });
  // 寬螢幕才放大。以前板下緣為基準，車輪仍在軌道上，左右留給貨堆和阿路。
  const fit = v => {
    const sw = v.w - v.safe.l - v.safe.r;
    const scale = v.land ? Math.max(1, Math.min(1.29, sw * .55 / 700, (sw - 580) / 700)) : 1;
    WAGON.land[3] = -228 - 80 * (scale - 1);
    wagon.set({ scale });
    if (!wagon.where || wagon.where === WAGON) wagon.set({ at: WAGON });
  };
  fit(stage.view);
  stage.onLayout(fit);
  const wide = { land: 700, port: 670 };
  wagon.add(front.actor('game-cargo/wagon#wagon-back', { x: 0, y: -88, w: wide, z: 1, name: 'wagon-back' }));
  wagon.add(front.actor('game-cargo/wagon#wagon-front', { x: 0, y: 0, w: wide, z: 60, name: 'wagon-front' }));
  const board = front.actor('common/hud#sign', { x: 0, y: 14, w: 244, z: 69, name: 'board' }); wagon.add(board);
  const sign = number(wagon, null, { style: 'white', h: 92, y: 27, z: 70 });
  const loco = front.actor(`${PROPS}#loco-0`, { ...WAGON, w: 330, z: 3, live: true, name: 'loco' });
  loco.hide();

  const crane = t.fun(front.actor(`${PROPS}#crane`, { land: ['L', 'B', 226, -412], port: ['R', 'B', -190, -496], w: { land: 250, port: 230 }, z: 2, name: 'crane' }), 'clunk');
  const idleHook = front.actor(`${PROPS}#crane-hook`, { x: 110, y: 104, w: 78, z: 1, name: 'hook-idle' }); crane.add(idleHook);
  t.fun(loco, 'whistle-short');

  const slot = (i, need) => { const p = stack(i, { per: 5, dx: size.dx, dy: size.dy, n: need }); return { x: p.x, y: RIM - size.w * .12 + p.y, w: size.w }; };
  const bin = createBin(t, wagon, { slot, ghost: `${PROPS}#slot`, z: 10 });
  const rows = () => Math.max(1, Math.ceil(Math.max(bin.count, t.q?.answer || 1) / 5));
  const mouth = () => { const p = wagon.point(), scale = wagon.state.scale, up = (size.dy * (rows() - 1) + 90) * scale; return { x: p.x, y: p.y - up / 2, w: 640 * scale, h: 150 * scale + up }; };

  const seen = t.progress.shown('game/cargo') > 0;
  let kind = 1, tugged = -1, helped = 0, lifting = false, queue = Promise.resolve();

  const pile = createPile(t, front, {
    ...PILE.alone, w: { land: 150, port: 188 }, art: '', name: 'crate', label: t.voice.text('thing/crate'), targets: () => [mouth()],
    onDrop: item => load(item, 1),
  });
  const bundles = !t.hands.bundle ? null : createPile(t, front, {
    at: BUNDLE, w: { land: 330, port: 420 }, z: 8, art: '', name: 'bundle', label: t.voice.text('thing/bundle'), targets: () => [mouth()],
    onDrop: item => load(item, 5),
  });

  /** 放進去。吊車在忙的時候，後面的排隊等它放下來。 */
  function load(item, amount) { queue = queue.then(() => put(item, amount)); return queue; }
  /** 規則先算，畫面跟著演。 */
  async function put(item, amount) {
    const heap = amount === 5 ? bundles : pile;
    if (t.locked) return heap.back(item);
    helped = 0;
    const held = t.round.cargo, need = t.q.answer, took = t.act('load', amount) !== 'noop';
    const plan = overflow({ level, held, need, adding: amount });
    if (!took || plan.bounce) return spill(item, heap, plan);
    if (amount === 5) { lifting = true; await hoist(item); lifting = false; settled(); } else void bin.add(item).then(settled);
  }
  function settled() {
    if (t.locked) return;
    t.say(`num/${bin.count}`); t.check();
    if (level === 'small' && t.round.cargo < t.q.answer) pile.top?.sway(true);      // 小小孩：還要再放，下一箱繼續晃
  }
  /** 多了：手上這次的彈回去，5 歲以上連同最後幾箱一起滑出來。 */
  function spill(item, heap, plan) {
    for (let n = t.round.cargo - plan.keep; n > 0; n--) t.act('unload');
    heap.back(item, 420);
    bin.pull(plan.out).forEach((crate, i) => { crate.z(300); void stage.wait(i * 60).then(() => pile.back(crate, 460)); });
    wagon.wiggle(1, 2);
    t.miss(wagon, 'cargo/over');
    t.check();
  }
  /** 五箱一綁用吊車吊進去，落下來就變成五箱。 */
  async function hoist(item) {
    void crane.wiggle(1, 2); idleHook.set({ alpha: 0 });
    const hook = front.actor(`${PROPS}#crane-hook`, { x: item.goal().x, y: -160, w: 78, z: 420, live: true, name: 'hook' });
    const top = mouth(), y = top.y - top.h / 2 - 30, x = wagon.goal().x;
    item.z(410);
    void hook.to({ x, y: y - 98 }, 240);
    await item.to({ x, y, rot: 0, scale: 1 }, 240);
    sfx.play('clunk');
    const landing = wagon.goal().y + slot(Math.min(bin.count + 2, 19), t.q.answer).y * wagon.state.scale - 20;
    void hook.to({ y: landing - 98 }, 260, 'inOut');
    await item.to({ y: landing }, 260, 'inOut');
    void hook.to({ y: -200 }, 360, 'in').then(() => { hook.remove(); void idleHook.to({ alpha: 1 }, 200); });
    const five = Array.from({ length: 5 }, (_, i) => front.actor(`${PROPS}#crate-${kind}`, { x: x + (i - 2) * 58, y: landing, w: size.w, z: 400, name: 'crate-out' }));
    item.remove(); sfx.play('thud');
    await Promise.all(five.map((crate, i) => bin.add(crate, { ms: 130 + i * 24, quiet: i < 4 })));
  }

  /** 台車的位置往左右挪一點。直向的台車幾乎滿版，車頭來的時候往右讓一點，才看得到車頭。 */
  const offset = dx => Object.fromEntries(Object.entries(WAGON).map(([way, [h, v, x, y]]) => [way, [h, v, x + dx, y]]));
  const room = () => (stage.view.land ? 0 : 170);
  /** 車頭來拉，拉不走：讓他看到還有空位。 */
  function tooFew() {
    tugged = t.round.cargo;
    return t.hold(async () => {
      await fetchLoco(); const at = room(), hooked = loco.goal().x;
      sfx.play('knock');
      for (const [dx, ms] of [[-26, 180], [8, 160], [-16, 150], [4, 140]]) {
        void loco.to({ x: hooked + dx }, ms);
        await wagon.to({ at: offset(at + dx) }, ms);
      }
      void loco.to({ x: -300 }, 700, 'in').then(() => loco.hide()); await wagon.to({ at: WAGON }, 420, 'inOut');
    }).then(() => { t.miss(wagon, 'cargo/few'); void bin.blink(); });
  }
  async function fetchLoco() {
    const p = stage.resolve(offset(room())[stage.view.land ? 'land' : 'port']), x = p.x - wagon.size.w * wagon.state.scale / 2 - loco.size.w / 2 + 16;
    loco.show(); loco.set({ x: -260, y: p.y + 80 * (wagon.state.scale - 1) - 28 }); loco.clip('loco', { fps: 8 });
    sfx.play('whistle-short');
    void wagon.to({ at: offset(room()) }, 520, 'inOut'); await loco.to({ x }, 520, 'out');
    sfx.play('couple'); fx.burst('smoke', Math.max(60, x - 60), p.y - 150, 5);
  }
  /** 數一數台車裡有幾箱。大小孩五個五個數。 */
  function countUp() {
    if (t.locked || !bin.count) { sfx.play('knock'); return; }
    t.touched();
    void bin.countAloud(n => t.say(`num/${n}`), { by: level === 'large' ? 5 : 1 }).then(t.check);
  }
  bin.grab({ area: () => { const m = mouth(); return { ...m, h: m.h + 60 }; }, onTap: countUp, onTake: () => t.act('unload'), onAway(item) { void pile.back(item); t.check(); }, onPut: item => load(item, 1) });

  return {
    async ask(q, { first, resume }) {
      kind = 1 + (t.round.index + t.round.questions[0].answer) % KINDS; tugged = -1; helped = 0;
      bin.reset(q.answer, { show: level !== 'large' });
      sign.set(q.answer);
      wagon.kids.forEach(k => { if (k.name === 'tarp') k.remove(); });
      const art = `${PROPS}#crate-${kind}`;
      // 五箱一綁只有大小孩有；第一次玩先只給一箱一箱的，第二題才多出來。
      const tied = !!bundles && (seen || t.round.index > 0 || q.answer > 10);
      pile.put(art, tied ? PILE.shared : PILE.alone); if (tied) bundles.put(`${PROPS}#bundle-${kind}`);
      if (resume && t.round.cargo) {
        await Promise.all(Array.from({ length: t.round.cargo }, () => bin.add(front.actor(art, { x: wagon.goal().x, y: wagon.goal().y - 200, w: size.w, z: 400, name: 'crate-out' }), { ms: 1, quiet: true })));
      }
      if (!first) { wagon.set({ x: stage.view.w + 460 * wagon.state.scale }); sfx.play('steam'); await wagon.to({ at: WAGON }, 620); sfx.play('clunk'); }
      return { say: 'cargo/ask', params: { n: q.answer }, look: pile.top, demo: () => hand.drag(pile.top, mouth()), help: 'cargo/help' };
    },
    /** 剛好就過；少了等五秒，讓他看到拉不走。同一個數量只拉一次。 */
    judge(q) {
      const have = t.round.cargo;
      if (lifting) return {};
      if (have === q.answer) return { right: () => t.pass('cargo-submit') };
      return have && have !== tugged ? { short: tooFew } : {};
    },
    hint(step) {
      if (step >= 2 && level === 'large' && bin.count) countUp();
      if (step >= 4) { bin.reveal(); pile.glow(); }
    },
    /** 阿路先幫忙放一箱；還是沒動，就一路放到剛好。 */
    async help(q) {
      const more = helped++ ? q.answer - t.round.cargo : 1;
      for (let i = 0; i < more && !t.locked && t.round.cargo < q.answer; i++) { const item = pile.take(); if (!item) return; await load(item, 1); helped = Math.max(helped, 1); await stage.wait(260); }
    },
    async win(q) {
      pile.close(); bundles?.close();
      t.say('cargo/done', { n: q.answer }); sign.pop(); sfx.play('snap');
      // 布蓋在最上面那一排，有幾箱就蓋多寬；海鷗站在布上一起走。
      const top = bin.count - 1 - (bin.count - 1) % 5, from = slot(top, q.answer), to = slot(bin.count - 1, q.answer), mid = (from.x + to.x) / 2;
      const w = bin.count <= 5 ? wide : to.x - from.x + size.w + 44, y = bin.count <= 5 ? from.y + 14 : from.y - size.w * .16;
      const tarp = front.actor('game-cargo/wagon#tarp', { x: bin.count <= 5 ? 0 : mid, y: y - 26, w, z: 55, alpha: 0, name: 'tarp' }); wagon.add(tarp);
      void tarp.to({ y, alpha: 1 }, 260, 'back');
      const gull = front.actor(`${PROPS}#gull-0`, { x: stage.view.w + 120, y: 90, w: 120, z: 430, live: true, name: 'gull' }), seat = stage.resolve(offset(room())[stage.view.land ? 'land' : 'port']);
      gull.clip('gull', { fps: 9 });
      void gull.to({ x: seat.x + mid * wagon.state.scale + 40, y: seat.y + (y - tarp.size.h * .42) * wagon.state.scale - 50 }, 760, 'inOut').then(() => { gull.clip(`${PROPS}#gull-stand`); sfx.play('gull'); });
      await fetchLoco();
      fx.burst('star', seat.x, seat.y - 120, 10);
      await stage.wait(420);
      sfx.play('whistle-long');
      const away = -(wagon.goal().x + 460 * wagon.state.scale);
      void loco.to({ x: loco.goal().x + away }, 900, 'in'); void gull.to({ x: gull.goal().x + away }, 900, 'in').then(() => gull.remove());
      await wagon.to({ x: wagon.goal().x + away }, 900, 'in');
      loco.hide(); tarp.remove();
    },
    debug: () => ({ need: t.q?.answer, held: bin.count, kind, lifting }),
  };
});

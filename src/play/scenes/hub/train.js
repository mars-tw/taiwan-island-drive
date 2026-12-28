// 月台：調車場中間一座轉車台，山壁上四個山洞（規格 4.1）。點山洞，轉車台自己轉過去，列車開進去。
// 用手轉轉車台，對準一個山洞會卡住，0.8 秒後自己開進去。這段時間立體場景在背後載。
import { createDepot } from '../../controls/depot.js';
import { pilot } from '../../controls/pro.js';
import { getLanguage } from '../../../shared/i18n.js';
import { LESSONS, VEHICLES } from '../../../games/train/config.js';

export const packs = ['hub-train', 'coach/coach-idle', 'coach/coach-talk', 'coach/coach-point', 'common/hud'];
export const via = 'train';
// 四個山洞：橫向一排在山壁上，直向兩排。洞底剛好被地面的草蓋住。
const HOLES = [0, 1, 2, 3].map(i => ({ land: ['C', 'T', -290 + i * 256, 206], port: ['C', 'T', i % 2 ? 165 : -165, i < 2 ? 330 : 640] }));
const TABLE = { land: ['L', 'B', 330, -150], port: ['C', 'T', 0, 980] };
const ROUTES = [['coast', '海岸', 'Coast'], ['city', '城市', 'City'], ['forest', '森林', 'Forest']];
const LESSON_NAMES = ['Starting and stopping', 'Stopping accurately', 'Signals and limits'];

export async function create(ctx) {
  const { stage, input, fx, sfx, voice, coach, hand, buzz } = ctx;
  const back = stage.layer('back', { z: 0 }), wall = stage.layer('wall', { z: 5 }), yard = stage.layer('yard', { z: 10 });
  // 地面圖上那個圓坑，要剛好在轉車台底下
  back.actor('hub-train/back', { land: ['C', 'T', 0, 380], port: ['C', 'T', 0, 520], w: { land: 1640, port: 1560 } });
  yard.actor('hub-train/front', { land: ['L', 'B', 330 + 361, -150 + 226], port: ['C', 'T', 361, 980 + 226], w: 1770, z: 0 });
  let lesson = 'lesson1', vehicle = 'commuter';
  const en = getLanguage() === 'en';
  const depot = createDepot({ ...ctx, kind: 'train', options: trip => ({
    route: trip.route, lesson: trip.lesson, real: !!trip.real, vehicle: trip.vehicle || 'commuter',
  }) });

  const holes = depot.trips.map((trip, i) => {
    const hole = wall.actor(`hub-train/tunnels#tunnel-${i + 1}`, { ...HOLES[i], w: { land: 216, port: 204 }, z: 1, name: `tunnel-${i + 1}`, label: '山洞' });
    hole.lamp = wall.actor('common/hud#glow', { land: ['C', 'C', 0, 44], w: { land: 140, port: 132 }, alpha: 0, name: 'tunnel-lamp' }); hole.add(hole.lamp);
    hole.lamp.add(wall.actor('hub-train/props#tunnel-glow', { land: ['C', 'C', 0, 0], w: 170, name: 'tunnel-warm' }));
    hole.trip = trip; hole.index = i; if (!depot.shown.includes(trip)) hole.hide(); return hole;
  });
  const lit = holes[depot.trips.indexOf(depot.next)];
  const table = yard.actor('hub-train/props#table', { ...TABLE, w: { land: 430, port: 450 }, z: 3, live: true, name: 'table', label: '轉車台' });
  const engine = yard.actor('hub-train/props#train-1', { land: ['L', 'B', 330, -222], port: ['C', 'T', 0, 906], w: { land: 330, port: 350 }, z: 4, live: true, name: 'engine' });
  const alu = coach.stand({ layer: yard, land: ['C', 'B', 130, -172], port: ['L', 'B', 130, -160], w: { land: 262, port: 250 }, z: 6 });
  const cap = pilot(ctx, 'train', changeMode);
  const boards = ROUTES.map((_, i) => {
    const id = 'lesson' + (i + 1);
    const title = en ? LESSON_NAMES[i] : LESSONS[id].short;
    const board = yard.actor('hub-train/props#lesson-' + (i + 1), {
      land: ['L', 'T', 260 + 164 * i, 86], port: ['C', 'T', (i - 1) * 180, 230],
      w: 136, z: 7, name: id, label: title,
    });
    input.tap(board, () => {
      lesson = id;
      boards.forEach((item, k) => item.glow(k === i));
      void voice.read(title);
    });
    return board;
  });
  const other = yard.actor('hub-train/props#train-2', {
    land: ['R','B',-146,-124], port: ['R','B',-154,-154], w: 215, z: 6, name: 'other-train', label: en ? 'Change train' : '換列車',
  });
  input.tap(other, () => {
    vehicle = vehicle === 'commuter' ? 'regional' : 'commuter';
    engines();
    void voice.read(en ? (vehicle === 'commuter' ? 'Commuter train' : 'Regional train') : VEHICLES[vehicle].name);
  });
  const signs = ROUTES.map(([,zh,english],i) => ctx.hud.sign(holes[i], en ? english : zh, { w: 148, y: 66, size: en ? 25 : 34 }));

  function engines() {
    const regional = cap.real && vehicle === 'regional';
    engine.art('hub-train/props#train-' + (regional ? 2 : 1));
    other.art('hub-train/props#train-' + (regional ? 1 : 2));
  }
  function changeMode(real) {
    turning = null;
    coach.quiet();
    engines();
    boards.forEach((a, i) => { real ? a.show() : a.hide(); a.glow(real && lesson === 'lesson' + (i + 1)); });
    real ? other.show() : other.hide();
    for (const [i,hole] of holes.entries()) {
      const show = real ? i < ROUTES.length : depot.shown.includes(hole.trip);
      hole.glow(false);
      hole.lamp.set({ alpha: !real && hole === lit ? 1 : 0 });
      if (signs[i]) real ? signs[i].show() : signs[i].hide();
      if (!show) { hole.hide(); continue; }
      hole.show();
      hole.set({ at: real ? {
        land: ['C','T',(i - 1) * 306,273],
        port: ['C','T',i === 2 ? 0 : i ? 165 : -165,i === 2 ? 660 : 410],
      } : HOLES[i] });
    }
    if (real) {
      coach.stuck(null);
      coach.guide({ text: en ? 'Pick a lesson and a tunnel.' : '選一堂課，再點山洞出發。', demo: () => hand.tap(holes[0]) });
    } else {
      coach.guide({ say: 'train/turn', look: lit, demo: () => hand.tap(lit) });
      coach.stuck(() => depart(lit));
    }
  }
  const selection = hole => cap.real ? { real: true, lesson, vehicle, route: ROUTES[hole.index][0], open: true } : hole.trip;

  const place = () => ({ x: engine.state.x, y: engine.state.y }), aim = hole => { const p = hole.goal(), q = place(); return Math.atan2(p.y - q.y, p.x - q.x) * 180 / Math.PI; };
  let turning = null;
  /** 轉車台轉到對準第幾個山洞。列車是斜看的側面圖，只轉一點點角度，朝左的山洞就翻過來。 */
  function face(hole, ms = 520) { const deg = aim(hole), left = Math.abs(deg) > 90; void table.to({ rot: (left ? deg + 180 : deg) * 0.35 }, ms, 'inOut'); return engine.to({ rot: (left ? (deg > 0 ? deg - 180 : deg + 180) : deg) * 0.3, flip: left }, ms, 'inOut'); }

  function depart(hole) {
    if (depot.gone) return; turning = null; sfx.play('clunk'); buzz('snap'); hole.glow(true); void hole.lamp.to({ alpha: 1 }, 200);
    const selected = selection(hole);
    void depot.launch(selected, {
      params: cap.real ? { real: true, route: selected.route, lesson, vehicle } : { real: false },
      async show() { await face(hole); sfx.play('whistle-short'); fx.burst('smoke', engine, 8); await stage.wait(160); sfx.play('steam'); const p = hole.goal(); await engine.to({ x: p.x, y: p.y + 24, scale: 0.34 }, 900, 'in'); await engine.to({ alpha: 0 }, 140); fx.burst('smoke', p.x, p.y, 10); },
      // 還沒載好：山洞裡一直冒煙、亮燈，像火車在裡面等
      async busy() { fx.burst('smoke', hole, 5); sfx.play('steam', { volume: 0.4 }); await hole.pop(1.05); },
    });
  }
  for (const hole of holes) input.tap(hole, () => depart(hole), { sound: 'tap' });
  // 用手轉：手指繞著轉車台走，放開時對準最近的山洞，0.8 秒沒再碰就開進去
  input.turn(table, { move: false, tap: 45, sound: 'clunk', area: () => { const r = table.rect(); return { ...r, h: Math.max(r.h, 290) }; }, onTurn(deg) { engine.set({ rot: ((deg % 60) + 60) % 60 - 30 }); table.set({ rot: deg * 0.35 % 18 }); }, onEnd(deg) {
    const open = holes.filter(h => h.visible), pick = open[((Math.round(deg / 45) % open.length) + open.length) % open.length]; void face(pick, 260); sfx.play('click-latch'); buzz('snap'); pick.glow(true);
    const mine = turning = {}; void stage.wait(800).then(() => { if (turning === mine) depart(pick); else pick.glow(false); });
  } });

  return {
    enter() {
      changeMode(cap.real); engine.float(5, 900);
      void stage.wait(350).then(() => { if (!depot.gone) depot.warm(cap.real ? selection(holes[0]) : depot.next); }); void alu;
    },
    leave() { depot.leave(); },
    debug: () => ({ next: depot.next.id, real: cap.real, vehicle, lesson, shown: cap.real ? ROUTES.map(t => t[0]) : depot.shown.map(t => t.id), gone: depot.gone, broken: depot.broken?.message || null }),
  };
}

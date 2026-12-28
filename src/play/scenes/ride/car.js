// 簡單與進階共用三種操控器（規格 4.2、4.5）。後方視角的立體公路，路上有星星，盡頭有一座旗門。
import { journeyById, journeysFor } from '../../../shared/journeys.js';
import { starRating } from '../../../shared/rewards.js';
import { VEHICLES, COLORS } from '../../../games/car/config.js';
import { laneSteer, railSteer, childThrottle, wheelToStar, parkAt } from '../../controls/assist.js';
import { mountRide, peekingCoach, starToJar, calm } from '../../controls/cab.js';
import { createWheel } from '../../controls/wheel.js';
import { createPedal } from '../../controls/pedal.js';
import { consolePanel } from '../../controls/pro.js';
import { createCarPanel, driveKeys, driveMode } from '../../controls/pro-car.js';
import { progressStorage } from '../../../shared/student-save.js';

export const packs = (params = {}) => ['ride-car', 'coach/coach-drive', 'coach/coach-cheer', ...(params.real ? ['backpack/props', 'hub-car/props'] : [])];
export const via = 'train';
const VIEW = { land: { t: 0, b: 100 }, port: { t: 0, b: 296 } };
/** 儀表台擺在哪裡、上緣的弧線（圖上 17 個位置），被它蓋住的立體畫面不畫。 */
const DASH = { land: { w: 1640, y: 20 }, port: { w: 1300, y: -120 }, top: [161, 118, 83, 58, 39, 25, 16, 11, 10, 12, 18, 27, 40, 57, 81, 114, 160] };

export async function create(ctx) {
  const { stage, input, fx, sfx, buzz, voice, coach, hand, hud, progress, celebrate, go, params = {} } = ctx;
  const trip = journeyById(params.journey)?.mode === 'car' ? journeyById(params.journey) : journeysFor('car')[0], last = progress.ride('car');
  const vehicle = VEHICLES.some(v => v.id === (params.vehicle || last.vehicle)) ? params.vehicle || last.vehicle : 'coupe', paint = COLORS.includes(params.paint || last.paint) ? params.paint || last.paint : COLORS[0];
  // 還沒輪到的路是同一張地圖的自由兜風：星星照算，不算那一關
  const { distance, real, timed, mode, journey } = driveMode(progress, params, trip);
  const small = progress.level() === 'small';
  const cab = await mountRide({ stage, kind: 'car', options: { map: trip.map, vehicle, paint, distance }, view: VIEW, lift: { land: 0.115, port: 0 }, dash: DASH, go }), { ride } = cab;

  /* ---------------------------------------------------- 儀表台 */
  const behind = stage.layer('behind', { z: 8 }), dash = stage.layer('dash', { z: 10 }), desk = stage.layer('desk', { z: 20 });
  dash.actor('ride-car/dash', { land: ['C', 'B', 0, DASH.land.y], port: ['C', 'B', 0, DASH.port.y], w: { land: DASH.land.w, port: DASH.port.w }, name: 'dash' });
  const wheel = createWheel({ layer: desk, input, small, land: ['L', 'B', real ? 181 : 225, -195], port: ['L', 'B', 190, real ? -174 : -200], w: real ? { land: 324, port: 319 } : { land: 410, port: 375 }, onTouch: () => { idle = 0; } });
  const brake = createPedal({ layer: desk, input, id: 'brake', land: ['R', 'B', real ? -256 : -370, -135], port: ['R', 'B', -266, -150], w: { land: real ? 149 : 190, port: 158 }, small, label: '煞車', onDown: () => { idle = 0; gas.release(); if (!real && game().running && left() < 95) { parking = true; plan(true); } } });
  const gas = createPedal({ layer: desk, input, id: 'gas', land: ['R', 'B', real ? -88 : -150, -165], port: ['R', 'B', -92, -175], w: { land: real ? 169 : 235, port: 190 }, small, latch: true, label: '油門', onDown: () => { idle = 0; plan(true); } });
  const alu = real ? null : peekingCoach({ stage, coach, voice }, { layer: behind, land: ['L', 'B', 540, -262], port: ['L', 'B', 140, -400], w: { land: 270, port: 230 }, sink: 290 });
  const jar = hud.stars(0, { small: true });
  const pro = real ? createCarPanel(ctx, consolePanel(ctx, 'car'), ride, wheel) : null;
  const keys = driveKeys({ enabled: () => input.enabled && !stage.frozen && !stage.dead && !over, camera: pro?.mirror });
  // 螢幕閱讀器可隨時查詢目前行駛距離。每整公尺才更新一次。
  const road = stage.canvas3d;
  if (road && distance) {
    road.setAttribute('aria-hidden','false');
    road.setAttribute('role','progressbar');
    road.setAttribute('aria-label', document.documentElement.lang?.startsWith('en') ? 'Route (metres)' : '已行駛公尺');
    road.setAttribute('aria-valuemin','0');
    road.setAttribute('aria-valuemax',String(distance));
  }
  let metres = -1;
  const signals = () => desk.actor('ride-car/lamps#signal-red', { land: ['C', 'T', 0, 190], port: ['C', 'T', 0, 330], w: { land: 200, port: 230 }, z: 5, live: true, name: 'signal' });

  let lamps = signals();
  let step = '', idle = 0, over = false, got = 0, edge = 0, turned = 0, helping = 0, parking = false;
  const game = () => ride.game, left = () => (distance || 2400) - game().physics.distance, kmh = () => game().physics.speed * 3.6;
  const nextStar = () => game().starLayout.find(s => s.z > game().physics.distance + 4 && !game().collected.has(s.id));

  function collect({ id }) {
    got++; progress.addStars('car', 1); buzz?.('snap');
    void starToJar({ fx, sfx, jar }, cab.spot(ride.where(id)) || { x: stage.view.w / 2, y: stage.view.h * 0.4 }, got);
    if (got === 1) void voice.say('car/star');
  }

  /* ------------------------------------------------ 現在該做什麼 */
  function plan(force = false) {
    if (over || real) return; const phase = game().phase; let next = 'roll';
    if (phase === 'countdown') next = 'wait';
    else if (parking) next = 'park';
    else if (!gas.down && !brake.down && !keys.gas && !keys.brake && kmh() < 14) next = 'go';
    else if (left() < 95) next = 'near';
    else if (turned < 2 && gas.down) { const s = nextStar(), off = s ? s.lateral - game().physics.lateral : 0; if (s && s.z - game().physics.distance < 60 && Math.abs(off) > 1.5) next = off > 0 ? 'left' : 'right'; else if (step === 'left' || step === 'right') next = 'roll'; }
    if (next === step && !force) return; const same = next === step; step = next; if (same) return;
    if (next === 'go') coach.guide({ say: 'car/go', look: gas.actor, demo: () => hand.hold(gas.actor, 700), quick: true });
    else if (next === 'left' || next === 'right') { turned++; const sign = next === 'left' ? -1 : 1; coach.guide({ say: 'car/turn', look: wheel.actor, quick: true, demo: () => (small ? hand.hold(() => ({ x: wheel.actor.point().x + sign * 105, y: wheel.actor.point().y }), 900) : hand.turn(wheel.actor, sign * 110, 120)) }); }
    else if (next === 'near') { coach.guide({ say: 'car/near', look: brake.actor, demo: () => hand.hold(brake.actor, 700), quick: true }); }
    else coach.quiet();
  }

  /* ------------------------------------------------------ 每一格 */
  function frame(dt) {
    const g = game(), s = g.physics; brake.update(dt); gas.update(dt);
    if (real) wheel.help(keys.steer || pro.steer || null);
    const way = wheel.update(dt), turn = keys.steer || way, run = g.phase === 'running';
    const steer = real ? turn : small ? laneSteer(turn, s) : railSteer(turn, s);
    if (!small && !real) wheel.feel(run ? steer - turn : 0);
    const braking = brake.down || keys.brake;
    g.input.steer = run ? steer : 0;
    g.input.throttle = run && (gas.down || keys.gas) && !braking ? real ? 1 : childThrottle(kmh()) : 0;
    g.input.brake = braking ? 1 : 0;
    g.input.boost = !!(pro?.boost(dt, keys.turbo) && g.input.throttle && s.boost > .02);
    if (run && parking) Object.assign(g.input, parkAt(left(), s.speed));
    ride.tick(dt);
    pro?.update(dt);
    if (road && distance && metres !== Math.floor(g.physics.distance)) {
      metres = Math.floor(g.physics.distance);
      road.setAttribute('aria-valuenow',String(Math.min(distance,metres)));
    }
    if (g.phase === 'countdown') { const n = Math.ceil(g.countdownRemaining), id = n >= 2 ? 'signal-red' : 'signal-yellow'; if (lamps.sign !== id) { lamps.sign = id; lamps.art(`ride-car/lamps#${id}`); sfx.play('click-latch'); } }
    else if (lamps.sign !== 'signal-green') {
      const green = lamps; green.sign = 'signal-green'; green.art('ride-car/lamps#signal-green');
      sfx.play('bell'); void green.pop(1.1);
      void stage.wait(1300).then(() => { if (!green.gone) return green.to({ y: -260 }, 420, 'in'); }).then(() => green.remove());
    }
    if (over || real) return;
    // 5 歲以上轉太多，壓到路邊：車身顛一下、灰塵、方向盤自己帶回來
    const near = Math.abs(s.lateral) > 4.3; edge = Math.max(0, edge - dt); if (run && near && !edge && s.speed > 4) { edge = 5; sfx.play('thud'); buzz?.('bump'); const p = cab.spot({ x: 0.5 + Math.sign(-s.lateral) * 0.08, y: 0.86 }); fx.burst('dust', p.x, p.y, 14); if (!calm()) stage.canvas3d.animate([{ translate: '0 0' }, { translate: '0 5px' }, { translate: '0 -4px' }, { translate: '0 0' }], { duration: 260 }); void voice.say('car/off'); }
    // 停在路上不動 12 秒，阿路幫忙踩油門；一直不碰方向盤也沒關係，路是直的
    idle = run && kmh() < 3 && !braking ? idle + dt : 0; if (idle > 12) { idle = 0; void voice.say('any/help'); gas.press(); helping = 6; }
    helping = Math.max(0, helping - dt); wheel.help(helping > 0 ? wheelToStar(s, g.starLayout, g.collected) : null);
    plan();
  }

  /* ------------------------------------------------------ 到了 */
  async function finish(result) {
    if (over) return;
    over = true; coach.quiet(); gas.release(); brake.release(); keys.clear();
    const record = [trip.map, vehicle, mode, ...(journey ? [trip.id] : [])].join(':');
    const previous = last.records?.[record];
    // 時間到只保留沿途拿到的星星，不蓋章、不登錄未跑完的時間。
    if (!result.completed) {
      sfx.play('bell');
      await pro?.finish(result, previous);
      if (!stage.dead) void go('hub/car', { real, timed });
      return;
    }
    sfx.play('horn-car'); alu?.clap();
    const rating = starRating(got, result.starTotal);
    progress.best('car:' + (journey ? trip.id : trip.map), rating);
    keepRecord(record, result);
    const done = journey ? progress.finishJourney(trip.id, rating) : { counted: false };
    if (timed) progress.log('car:timeattack');
    if (pro) await pro.finish(result, previous); else await stage.wait(1500);
    if (stage.dead) return;
    await celebrate({ mode: 'car', journeyId: trip.id, rating, stars: got, academy: done, say: timed || done.counted ? 'car/done' : 'ride/not-yet' });
    go('island', { from: 'hub/car', journey: trip.id }, { via: 'cloud' });
  }
  /** 每條路、每台車的最快時間，照舊存 island-drive:records。 */
  function keepRecord(key, { elapsed, score }) {
    if (progress.keepRecord) return progress.keepRecord('car', key, { elapsed, score });
    try { const all = JSON.parse(progressStorage.getItem('island-drive:records')) || {}; if (!all[key] || elapsed < all[key].elapsed) { all[key] = { elapsed, score }; progressStorage.setItem('island-drive:records', JSON.stringify(all)); } } catch { /* 存不進去也照玩 */ }
    return undefined;
  }

  ride.begin({ distance, mode, collect, finish });
  return {
    third: real ? 'windmill' : null,
    onThird() {
      if (!real || over) return;
      lamps.remove(); lamps = signals();
      gas.release(); brake.release(); keys.clear(); wheel.help(null); pro.reset();
      got = 0; jar.setCount(0); metres = -1;
      ride.begin({ distance, mode, collect, finish }); void voice.say('car/ready');
    },
    enter() { ride.sound(); pro?.enter(); stage.every(frame); void voice.say('car/ready'); },
    freeze(on) { if (on) keys.clear(); pro?.freeze(on); cab.freeze(on); },
    leave() {
      keys.remove(); pro?.remove();
      if (road) {
        for (const name of ['role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow']) road.removeAttribute?.(name);
        road.setAttribute('aria-hidden','true');
      }
      cab.leave();
    },
    debug: () => ({ trip: trip.id, free: !!params.free, real, timed, state: game()?.getState(), step, gas: gas.down, brake: brake.down, wheel: wheel.value, over, got, ...ride.stats() }),
  };
}

// 七種手動練習共用同一部 FlightGame。這裡只接手指、鍵盤和駕駛台，沒有第二套物理。
import { readSettings } from '../../shared/settings.js';
import FlightWords from '../../shared/i18n/en-flight.js';
import { addTranslations, localized, translateText } from '../../shared/i18n.js';
import { progressStorage } from '../../shared/student-save.js';
import { LESSONS } from '../../games/flight/config.js';
import { wrap } from '../../games/flight/physics.js';
import { rewardForEvent } from '../../games/flight/rewards.js';
import { flightGauges, returnFlight } from '../../games/flight/ride.js';
import { createLever } from './lever.js';
import { createYoke } from './yoke.js';
import { createClouds } from './clouds.js';
import { mountRide, starToJar } from './cab.js';
addTranslations('en', FlightWords, 'flight');

const say = localized;
export const canFlyManually = (progress, params) => !!params.real && progress.level() !== 'small' && progress.pilot() !== 'simple';

const axes = new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE',
  'ShiftLeft','ShiftRight','ControlLeft','ControlRight','Space']);
export function flightKeys(enabled, commands, host = globalThis) {
  const keys = new Set();
  function down(e) {
    if (!enabled() || e.metaKey || e.altKey || (e.ctrlKey && !axes.has(e.code))
      || /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName)) return;
    if (axes.has(e.code)) keys.add(e.code);
    else if (!Object.hasOwn(commands, e.code)) return;
    e.preventDefault();
    if (!e.repeat) commands[e.code]?.();
  }
  const up = e => keys.delete(e.code), clear = () => keys.clear();
  const handlers = { keydown: down, keyup: up, blur: clear };
  for (const [name, fn] of Object.entries(handlers)) host.addEventListener?.(name, fn);
  return {
    keys, clear,
    stick() {
      const hit = (a,b) => Number(keys.has(a) || keys.has(b));
      const pitch = hit('KeyW','ArrowUp') - hit('KeyS','ArrowDown');
      const roll = hit('KeyD','ArrowRight') - hit('KeyA','ArrowLeft');
      return pitch || roll ? { pitch, roll } : null;
    },
    remove() { clear(); for (const [name, fn] of Object.entries(handlers)) host.removeEventListener?.(name, fn); },
  };
}

function coaching(p) {
  const { state, pilot, mission } = p;
  if (pilot.returning) return say('正在返航，再按一次取消', 'Returning. Tap again to cancel.');
  if (state.stall) return say('輕輕壓低機頭', 'Lower the nose gently.');
  if (state.grounded) {
    if (state.everAirborne) return say('收油門，踩煞車', 'Throttle off and brake.');
    if (state.airspeed >= 29) return say('握把往上推', 'Push the grips up.');
    return say('推高油門，沿跑道前進', 'Throttle up and keep straight.');
  }
  if (mission.mode === 'mail' && mission.requestDrop) return say('靠近郵箱，保持平穩', 'Fly level over the mailbox.');
  return translateText(mission.message || LESSONS[mission.mode].goal);
}

function keepScore(progress, lesson, score) {
  if (progress.keepRecord) return progress.keepRecord('flight', lesson, score);
  try {
    const key = 'island-flight-school-record';
    const records = JSON.parse(progressStorage.getItem(key)) || {};
    records[lesson] = Math.max(records[lesson] || 0, score);
    progressStorage.setItem(key, JSON.stringify(records));
  } catch { /* 儲存空間不足，仍可完成本次練習。 */ }
}

export async function manualCockpit(ctx, trip, consolePanel) {
  const { stage, input, sfx, coach, hand, voice, progress, hud, params, go, celebrate, fx, buzz } = ctx;
  const lesson = Object.hasOwn(LESSONS, params.lesson) ? params.lesson : trip.lesson;
  const plane = params.plane === 'touring' ? 'touring' : 'trainer';
  const view = { land: { t: 0, b: 80 }, port: { t: 0, get b() { return stage.view.h * .36; } } };
  const cab = await mountRide({ stage, kind: 'flight', options: { map: trip.map, plane }, view,
    lift: { land: .08, port: .06 }, go });
  const { ride } = cab;
  const desk = stage.layer('manual-flight', { z: 20 });
  const clouds = createClouds(ctx);
  desk.actor('ride-flight/dash', { land: ['C','B',0,16], port: ['C','B',0,-204], w: { land: 1820, port: 1680 }, z: 1 });
  const ui = consolePanel(ctx, 'flight'), jar = hud.stars(0, { small: true });
  const arrow = desk.actor('ride-flight/controls#arrow', { name: 'course-arrow', land: ['C','T',0,116],
    port: ['C','T',0,132], w: 104, z: 4, live: true });
  arrow.hide();
  let current, busy = false, gone = false, earned = 0, event = 0, idle = 0, refresh = 0;
  let rudderL = false, rudderR = false, braking = false;
  const allowed = () => !busy && !gone && !stage.frozen && input.enabled;
  const stick = createYoke({ layer: desk, input,
    bar: { land: ['C','B',0,-106], port: ['C','B',0,-120], w: { land: 900, port: 460 } },
    left: { land: ['L','B',185,-158], port: ['L','B',125,-151], w: { land: 196, port: 190 } },
    right: { land: ['R','B',-185,-158], port: ['R','B',-125,-151], w: { land: 196, port: 190 } },
  });
  const thrust = createLever({ layer: desk, input, base: 'ride-flight/controls#thrust-base',
    ball: 'ride-flight/controls#thrust-knob', name: 'thrust', label: say('油門','Throttle'),
    land: ['R','C',-106,-96], port: ['R','T',-99,362], w: 116, ballWidth: 119,
    travel: 155, z: 24, stops: Array.from({ length: 11 }, (_, i) => i / 10), start: 10,
    onMove(v) { if (allowed() && !current.pilot.returning) current.game.controls.throttle = 1 - v; },
  });
  const clear = () => {
    keys.clear(); rudderL = rudderR = braking = false;
    Object.assign(current.game.controls, { roll: 0, pitch: 0, brake: 0, rudder: 0 });
  };
  const flap = () => {
    const c = current.game.controls;
    if (allowed() && !current.pilot.returning) { c.flaps = (c.flaps + 1) % 3; sfx.play('click-latch'); }
  };
  const mail = () => {
    if (allowed() && !current.pilot.returning && lesson === 'mail') { current.game.dropMail(); sfx.play('snap'); }
  };
  const home = () => {
    if (!allowed()) return;
    if (current.state.grounded && !current.pilot.returning) {
      if (current.state.touchdown?.onRunway && current.state.airspeed < 1.5) { current.home = true; void finish(); }
      else void voice.read(coaching(current));
      return;
    }
    clear();
    const active = returnFlight(current);
    if (active) void voice.read(say('正在返航，再按一次就能自己飛。', 'Returning home. Tap again to fly manually.'));
    else voice.stop();
    sfx.play('click-latch');
  };
  const mirror = () => {
    if (allowed()) current.game.setView(ride.world.view === 'cockpit' ? 'chase' : 'cockpit');
  };
  const keys = flightKeys(allowed, { KeyF: flap, KeyP: mail, KeyH: home, KeyC: mirror, KeyR: () => void retry() });
  ui.button('left','left',say('左舵','Left rudder'), () => { rudderL = allowed(); }, () => { rudderL = false; });
  ui.button('right','right',say('右舵','Right rudder'), () => { rudderR = allowed(); }, () => { rudderR = false; });
  ui.button('brake','brake',say('煞車','Brake'), () => { braking = allowed(); }, () => { braking = false; });
  ui.button('flaps','flaps',say('襟翼','Flaps'), flap);
  const drop = ui.button('drop','drop',say('投遞','Drop mail'), mail);
  drop.disabled = lesson !== 'mail';
  ui.button('return','return',say('返航','Return'), home);
  ui.button('mirror','mirror',say('換視角','View'), mirror);

  function start() {
    current = ride.manual(lesson, trip.map, readSettings().flightAssist);
    current.game.keys = keys.keys;
    event = idle = refresh = 0;
    clear();
    thrust.go(Math.round((1 - current.state.throttle) * 10), 0);
    gauges();
  }
  function guide() {
    if (current.state.grounded) coach.guide({ text: say('把油門往上推。', 'Push the throttle up.'),
      demo: () => hand.pull(thrust.actor, 0, -148), look: thrust.actor });
    else coach.guide({ text: say('推握把，往上飛。左右移動可以轉彎。', 'Move the grips to climb or turn.'),
      demo: () => hand.pull(stick.grips[0], 0, -78) });
  }
  function gauges() {
    const { state: s, pilot, mission } = current;
    const goal = pilot.returning ? pilot.returnRoute[pilot.returnIndex] : mission.targets[mission.passed];
    if (goal) {
      const bearing = wrap(Math.atan2(s.position.x - goal.x, goal.z - s.position.z) - s.heading);
      arrow.show().set({ rot: bearing * 180 / Math.PI });
    } else arrow.hide();
    for (const data of flightGauges(s)) ui.read(...data);
    ui.active('left', rudderL || keys.keys.has('KeyQ'));
    ui.active('right', rudderR || keys.keys.has('KeyE'));
    ui.active('brake', !!s.brake);
    ui.active('flaps', s.flaps > 0);
    ui.active('drop', mission.requestDrop || !!mission.activeParcel);
    ui.active('return', pilot.returning);
    ui.active('mirror', ride.world.view === 'cockpit');
    ui.hint(say('襟翼','Flaps') + ' ' + s.flaps + '  ·  ' + Math.round(s.throttle * 100) + '%  ·  ' + coaching(current));
    const index = Math.round((1 - s.throttle) * 10);
    if (!thrust.touched && Math.abs(thrust.value - index / 10) > .045) thrust.go(index, 70);
  }
  function award() {
    for (const e of current.mission.events) {
      if (e.id <= event) continue;
      event = e.id;
      if (e.type === 'mail-drop') sfx.play('paper');
      const reward = rewardForEvent(e);
      if (!reward) continue;
      earned += reward.stars;
      progress.addStars('flight', reward.stars); buzz('win');
      void starToJar({ fx, sfx, jar }, { x: stage.view.w / 2, y: stage.view.h * .3 }, earned);
    }
  }
  async function retry() {
    if (!allowed()) return;
    busy = true; clear(); coach.quiet();
    ui.hint(say('再試一次', 'Try again'));
    await clouds.through(() => { if (!gone) start(); });
    if (!gone) { busy = false; guide(); }
  }
  async function finish() {
    if (busy || gone) return;
    busy = true; clear(); coach.quiet(); ride.freeze(true);
    if (current.home) {
      await ui.result(say('回到機場', 'Back at the airport'));
    } else {
      const score = current.mission.score;
      const rating = score >= 85 ? 3 : score >= 60 ? 2 : 1;
      progress.addStars('flight', 2); progress.best('flight:' + lesson, rating);
      keepScore(progress, lesson, score);
      const academy = !params.free && lesson === trip.lesson ? progress.finishJourney(trip.id, rating) : null;
      await ui.result(score + ' / 100');
      if (gone) return;
      await celebrate({ mode: 'flight', rating, stars: 2, journeyId: academy ? trip.id : null, academy,
        say: lesson === 'treasure' ? 'fly/done' : lesson === 'landing' ? 'fly/home' : 'win/done' });
    }
    if (!gone) await go('island', { from: 'hub/flight' }, { via: 'cloud' });
  }
  function run(dt) {
    if (gone || busy || stage.frozen) return;
    const { game, state, mission } = current;
    const handInput = stick.update(dt);
    Object.assign(game.controls, { pitch: handInput?.pitch || 0, roll: handInput?.roll || 0,
      rudder: Number(rudderR) - Number(rudderL), brake: Number(braking) });
    ride.tick(dt);
    award();
    if (!state.grounded || state.airspeed > 1) ui.started();
    if (!idle && (handInput || keys.keys.size || thrust.touched || state.grounded && state.airspeed > 1)) {
      coach.quiet(); idle = 1;
    }
    if (mission.retry) { void retry(); return; }
    if (mission.complete || current.home) { void finish(); return; }
    refresh += dt;
    if (refresh >= .085) { refresh = 0; gauges(); }
  }
  start();
  return {
    enter() { ride.sound(); stage.every(run); guide(); },
    freeze(on) { if (on) clear(); ui.freeze(on); cab.freeze(on); },
    leave() { gone = true; keys.remove(); stick.off(); thrust.off(); ui.remove(); cab.leave(); },
    debug: () => ({ real: true, lesson, map: trip.map, plane, earned, busy, ...current.game.getState() }),
  };
}

// 進階火車。操作只交給 TrainGame，位置、氣壓、牽引力和成績都讀同一個模擬結果。
import { appUrl } from '../../shared/paths.js';
import { getLanguage } from '../../shared/i18n.js';
import { readSettings } from '../../shared/settings.js';
import { readRewards } from '../../shared/rewards.js';
import { LESSONS, ROUTES, VEHICLES } from '../../games/train/config.js';
import { LESSON_BONUS, lessonRating, stationReward } from '../../games/train/rewards.js';
import { mountRide, calm } from './cab.js';
import { createLever } from './lever.js';
import { createRope } from './rope.js';
import { createSideView } from './side-view.js';

export function trainCourse(params) {
  return {
    real: true,
    route: Object.hasOwn(ROUTES, params.route) ? params.route : 'coast',
    lesson: /^lesson[123]$/.test(params.lesson) && Object.hasOwn(LESSONS, params.lesson) ? params.lesson : 'lesson1',
    vehicle: Object.hasOwn(VEHICLES, params.vehicle) ? params.vehicle : 'commuter',
  };
}

const KEYS = {
  arrowup: 'accelerate', w: 'accelerate', arrowdown: 'coast', s: 'coast',
  arrowleft: 'release', a: 'release', arrowright: 'brake', b: 'brake',
  p: 'power', d: 'doors', f: 'forward', n: 'neutral', r: 'reverse',
  ' ': 'emergency', h: 'horn', v: 'mirror',
};

// 共用暫停處理 Escape。切到背景、載入中、輸入文字和離開時都不收鍵盤。
export function trainKeys({ stage, input, sfx }, send) {
  const keydown = event => {
    if (stage.frozen || stage.dead || !input.enabled || event.defaultPrevented ||
      event.ctrlKey || event.metaKey || event.altKey || event.isComposing ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName) || event.target?.isContentEditable) return;
    const action = KEYS[event.key?.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    if (event.repeat && !['accelerate', 'coast', 'release', 'brake'].includes(action)) return;
    sfx.wake();
    send(action);
  };
  globalThis.addEventListener?.('keydown', keydown);
  return () => globalThis.removeEventListener?.('keydown', keydown);
}

export function driveTrain(game, action, value) {
  if (game.completed || game.paused) return;
  const c = game.controls;
  if (action === 'emergency') {
    if (!c.emergency) return game.emergency();
    // 越過紅燈後，原有保護要站穩四秒。提早解除會立刻被同一盞燈再罰一次。
    if (!game.protection || game.signalCleared) game.releaseEmergency();
    return;
  }
  if (c.emergency) return;
  switch (action) {
    case 'power': return game.togglePower();
    case 'doors':
      // 開門後要等朋友都上車。起點或站外誤開門，仍要能直接關門。
      if (c.doors && !game.serviced && Math.abs(game.distanceToStop()) <= 12) return;
      return game.toggleDoors();
    case 'forward': return game.direction(1);
    case 'reverse': return game.direction(-1);
    case 'neutral': return game.direction(0);
    case 'throttle': return game.throttle(value);
    case 'accelerate': return game.throttle(c.throttle + 1);
    case 'coast': return game.throttle(c.throttle - 1);
    case 'brake': return game.brake(value ?? c.brake + 1);
    case 'release': return game.brake(c.brake - 1);
  }
}

export const trainClock = seconds => [Math.floor(seconds / 60), Math.floor(seconds % 60)]
  .map(n => String(n).padStart(2, '0')).join(':');

export function trainCue(game) {
  const c = game.controls, v = Math.abs(game.physics.v), d = game.distanceToStop();
  const red = game.nextSignal();
  if (game.completed) return ['到站了！', 'All aboard!'];
  if (c.emergency) return game.protection && !game.signalCleared || v > .15
    ? ['緊急煞車，等停穩。', 'Emergency stop. Wait.']
    : ['再按紅鈕解除。', 'Press red to release.'];
  if (!c.power) return ['轉鑰匙，開電源。', 'Turn the key.'];
  if (game.serviced) return ['大家上車了，關門吧。', 'All aboard. Close the doors.'];
  if (c.doors) return Math.abs(d) <= 12
    ? ['等朋友上車。', 'Wait for everyone.']
    : ['按車門鈕關門。', 'Close the doors.'];
  if (red && game.signalAspect(red) === 'red') {
    const left = red.at - game.physics.s;
    if (left > 2 && left < 70 && v < .15) return ['停穩，等綠燈。', 'Wait for green.'];
    if (left <= 2 && v < .15 && c.direction !== -1) return ['停太近了，掛倒檔。', 'Too close. Reverse.'];
    if (v > .15 && c.direction === 1 && left < game.getState().stoppingDistance + 42)
      return ['紅燈！拉下煞車。', 'Red light! Brake now.'];
  }
  if (Math.abs(d) <= 12 && v < .15) return c.brake < 3
    ? ['煞車拉到第三格。', 'Set the brake to 3.']
    : ['停好了，開門吧！', 'Open the doors!'];
  if (d < -12 && c.direction !== -1) return v > .15
    ? ['過站了，先停好。', 'Past the stop. Brake.']
    : ['掛倒檔，慢慢退。', 'Select reverse.'];
  if (c.direction === 0 || (c.direction === -1 && d > 12 && !(red && game.signalAspect(red) === 'red' && red.at - game.physics.s <= 2)))
    return v > .15 ? ['先停好再換方向。','Stop before shifting.'] : ['選向前的箭頭。', 'Select forward.'];
  if (v < .15 && c.brake) return ['煞車推到零。', 'Set the brake to zero.'];
  if (v < .15 && !c.throttle) return ['動力推到第一格。', 'Set power to 1.'];
  if (v * 3.6 > game.limit()) return ['超速了，慢下來。', 'Slow down.'];
  if (v > .15 && Math.abs(d) < game.getState().stoppingDistance + 30)
    return ['快到站了，慢慢煞車。','Almost there. Brake gently.'];
  return ['看號誌，留意限速。', 'Watch signals and speed.'];
}

const angle = fraction => -115 + 230 * Math.max(0, Math.min(1, fraction));
const stops = n => Array.from({ length: n + 1 }, (_, i) => i / n);
const PANEL = 'ride-train/controls#';

export async function proTrain(ctx, consolePanel) {
  const { params, stage, input, sfx, voice, progress, go, celebrate, hud, fx } = ctx;
  const en = getLanguage() === 'en', words = (zh, english) => en ? english : zh;
  const course = trainCourse(params);
  const cab = await mountRide({ stage, kind: 'train', options: course,
    view: { land: { b: 176 }, port: { b: 500 } }, go });
  const { ride } = cab, game = ride.game;
  ride.calm(calm());
  ride.begin({ child: false, assisted: readSettings().trainAssist });
  const ui = consolePanel(ctx, 'train'), desk = stage.layer('desk', { z: 20 });
  const side = createSideView({ stage, z: 7 });
  const sill = desk.actor('ride-train/cab-dash', { w: 1600, name: 'sill' });
  const setDesk = () => {
    const v = stage.view;
    const h = Math.max(v.w / 2 + 24, v.h * (v.land ? .84 : 1.24));
    sill.resize(h * 2, h);
    sill.set({ x: v.w / 2, y: v.h * (v.land ? .66 : .482) - h * .06 });
    side.root.set({ x: v.w / 2, y: v.h * (v.land ? .52 : .40) });
  };
  setDesk(); stage.onLayout(setDesk);
  desk.actor('hub-train/props#lesson-' + course.lesson.at(-1), {
    land: ['L','T',252,88], port: ['L','T',242,88], w: 134, name: 'course',
  });
  const jar = hud.stars(0, { land: ['L','T',400,86], port: ['L','T',388,86], small: true });
  const lamp = document.createElement('img');
  lamp.alt = '';
  lamp.style.cssText = 'height:1.75em;width:1.35em;object-fit:contain;margin-right:2px';
  let over = false, outside = false, served = 0, lastHint = '', elapsed = 0, started = false;
  const buttons = [
    ['power','key','電源','Power'], ['doors','door','車門','Doors'],
    ['reverse','left','後退','Reverse'], ['neutral','dial','空檔','Neutral'], ['forward','right','前進','Forward'],
    ['emergency','stop','緊急煞車與解除','Emergency / release'], ['mirror','mirror','切換視角','Camera'],
  ];
  for (const [id, icon, zh, english] of buttons) ui.button(id, icon, words(zh, english), () => send(id));

  const makeLever = (brake, count) => {
    const edge = brake ? 'R' : 'L', sign = brake ? -1 : 1;
    const name = brake ? 'brake' : 'throttle', label = brake ? words('煞車','Brake') : words('動力','Power');
    const value = i => brake ? i : count - i;
    const control = createLever({
      layer: desk, input, base: PANEL + 'lever-base', ball: PANEL + 'lever-ball',
      land: [edge,'B',sign * 160,-174], port: [edge,'B',sign * 145,-176],
      w: 158, ballWidth: 124, travel: 204, stops: stops(count), start: count, name, label,
      onMove: v => send(name, value(Math.round(v * count))),
      onRest: i => { send(name, value(i)); syncLevers(); },
    });
    const plate = desk.actor('common/hud#sign', {
      land: [edge,'B',sign * 160,-390], port: [edge,'B',sign * 291,-156],
      w: 135, h: 93, name: name + '-value', z: 25,
    });
    let previous = -1;
    return { actor: control.actor, sync() {
      const n = game.controls[name];
      if (!control.touched && Math.round(control.value * count) !== value(n)) control.go(value(n), 100);
      if (previous !== n) {
        plate.text((brake ? 'B' : 'P') + n, { size: 42, color: '#4a2a0c' });
        previous = n;
      }
    } };
  };
  const power = makeLever(false, 5), brakes = makeLever(true, 7);
  function syncLevers() { power.sync(); brakes.sync(); }
  createRope({ layer: desk, input, land: ['R','T',-140,117], port: ['R','T',-109,182], w: 140,
    onPull: v => send('horn',v) });

  function send(action, value) {
    if (over || stage.frozen || stage.dead || !input.enabled) return;
    if (action === 'horn') {
      sfx.play(value > .8 ? 'whistle-long' : 'whistle-short');
      fx.burst('smoke', stage.view.w / 2, 100, 5);
      return;
    }
    if (action === 'mirror') {
      if (!side.shown) outside = ride.outside(!outside);
    } else {
      const wasOpen = game.controls.doors;
      driveTrain(game, action, value);
      if (action === 'doors' && game.controls.doors !== wasOpen) {
        const open = game.controls.doors;
        sfx.play(open ? 'door-open' : 'door-close');
        if (open && Math.abs(game.distanceToStop()) <= 12) {
          side.open({ friends: [0,1,2].map(i => ((game.stopIndex + 1) * 3 + i) % 6 + 1), seconds: 3.7 });
          ride.board(true);
        } else {
          side.close(); ride.board(false);
          const n = stationReward(served, game.stops.length);
          if (n) { served = game.stops.length; progress.addStars('train', n); void jar.fill(n, power.actor); }
        }
      }
    }
    if (game.completed) { void finish(); return; }
    paint();
  }

  function paint() {
    const s = game.getState(), c = s.controls, speed = Math.abs(s.speed);
    if (!started && speed > .6) { started = true; ui.started(); }
    syncLevers();
    ui.active('power', c.power); ui.active('doors', c.doors); ui.active('mirror', outside);
    ui.active('emergency', c.emergency);
    for (const [i,id] of ['reverse','neutral','forward'].entries()) ui.active(id, c.direction === i - 1);
    ui.read('speed', Math.round(speed) + ' km/h', angle(speed / 80));
    ui.read('limit', words('限','Max ') + s.limit);
    ui.read('pressure', Math.round(s.pressure) + ' kPa', angle(s.pressure / 360));
    ui.read('traction', Math.round(s.traction / 1000) + ' kN', angle(s.traction / game.vehicle.maxTraction));
    ui.read('signal', ({ red: words('紅燈','Red'), yellow: words('黃燈','Amber'), green: words('綠燈','Green') })[s.signal]);
    if (lamp.dataset.aspect !== s.signal) {
      lamp.dataset.aspect = s.signal;
      lamp.src = appUrl('art/r54/safety-lamp-' + (s.signal === 'green' ? 'green' : 'red') + '.webp');
      lamp.style.filter = s.signal === 'yellow' ? 'hue-rotate(52deg)' : '';
      ui.panel.querySelector('[data-meter="signal"]')?.prepend(lamp);
    }
    ui.read('distance', Math.round(s.distance) + ' m');
    ui.read('time', trainClock(s.elapsed));
    ui.read('notch', 'P' + c.throttle + ' B' + c.brake);
    const hint = trainCue(game)[en ? 1 : 0];
    if (hint !== lastHint) { lastHint = hint; ui.hint(hint); void voice.read(hint); }
  }
  async function finish() {
    if (over) return;
    over = true;
    const key = 'train:' + course.lesson, rating = lessonRating(game.score);
    progress.best(key, rating);
    progress.addStars('train', LESSON_BONUS);
    progress.log('train:' + course.lesson);
    const error = game.stops.reduce((sum, stop) => sum + stop.error, 0) / game.stops.length;
    const best = Math.max(rating, readRewards().best[key] || 0);
    sfx.play('whistle-long');
    await ui.result([game.score + '/100', trainClock(game.elapsed),
      words('平均誤差 ','Mean error ') + error.toFixed(1) + ' m',
      words('最佳 ','Best ') + best + '/3'].join(' · '));
    if (stage.dead) return;
    await celebrate({ mode:'train', rating, stars: LESSON_BONUS, say:'train/done' });
    if (!stage.dead) void go('island', { from:'hub/train' });
  }
  const unbind = trainKeys(ctx, send);
  return {
    third: 'windmill',
    onThird() { if (!over) void go('ride/train', course); },
    enter() {
      ride.sound(); paint();
      stage.every(dt => {
        if (over) return;
        ride.tick(dt);
        elapsed += dt;
        if (elapsed >= .1) { elapsed = 0; paint(); }
      });
    },
    freeze(on) { ui.freeze(on); cab.freeze(on); },
    leave() { unbind(); ui.remove(); voice.stop(); cab.leave(); },
    debug: () => ({ real:true, state:game.getState(), outside, step:lastHint, served, over, ...ride.stats() }),
  };
}

// 機長帽的汽車操控。車速、里程、渦輪和倒數都讀同一份 Game 狀態，不另跑計時器。
import { TRACK_LENGTH } from '../../games/car/config.js';
import { TiltController } from '../../games/car/tilt.js';
import { getLanguage } from '../../shared/i18n.js';
import { isNative, subscribeNativeMotion } from '../../shared/native.js';
import { readSettings } from '../../shared/settings.js';

const say = (zh, en) => getLanguage() === 'en' ? en : zh;
const clamp = n => Math.max(0, Math.min(1, n));

export function driveMode(progress, params, trip) {
  const real = progress.level() !== 'small' && progress.pilot() !== 'simple' && !!params.real;
  const timed = real && !!params.timed;
  return {
    real, timed, mode: timed ? 'timeattack' : 'cruise',
    distance: timed || params.free ? TRACK_LENGTH : trip.distance,
    journey: !timed && !params.free,
  };
}

export function clock(seconds) {
  const tenths = Math.max(0, Math.floor(seconds * 10));
  return Math.floor(tenths / 600) + ':' + String(Math.floor(tenths / 10) % 60).padStart(2, '0') + '.' + tenths % 10;
}

/** 舊版每 34 km/h 換一檔。引擎模型沒有轉速值，用檔位與輪速估算指針。 */
export function gauges(state) {
  const speed = Math.max(0, state.speed);
  const gear = speed < 1 ? 0 : Math.min(6, 1 + Math.floor(speed / 34));
  const rpm = gear ? Math.min(7500, 800 + speed * 170 / gear) : 800;
  return [
    ['speed', Math.round(speed) + 'km/h', -125 + 250 * clamp(speed / 220)],
    ['rpm', (rpm / 1000).toFixed(1) + 'k', -125 + 250 * clamp(rpm / 8000)],
    ['gear', gear ? 'D' + gear : 'N'],
    ['turbo', Math.round(100 * state.boost) + '%'],
    ['distance', (state.distance / 1000).toFixed(2) + 'km'],
    ['time', clock(state.timeLeft ?? state.elapsed)],
  ];
}

/** 鍵盤放開就歸零。按暫停、失去焦點或離場時也一併清掉。 */
export function driveKeys({ enabled, camera, host = window }) {
  const keys = new Set();
  const valid = new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','shift','c']);
  const active = (a, b) => keys.has(a) || keys.has(b);
  function keydown(e) {
    const k = e.key.toLowerCase();
    if (!enabled() || !valid.has(k) || e.ctrlKey || e.altKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName)) return;
    e.preventDefault();
    if (k === 'c') { if (!e.repeat) camera?.(); }
    else if (!e.repeat) keys.add(k);
  }
  const keyup = e => keys.delete(e.key.toLowerCase());
  const clear = () => keys.clear();
  const events = { keydown, keyup, blur: clear };
  for (const [name, fn] of Object.entries(events)) host.addEventListener(name, fn);
  return {
    get gas() { return active('w', 'arrowup'); },
    get brake() { return active('s', 'arrowdown') || keys.has(' '); },
    get steer() { return Number(active('d','arrowright')) - Number(active('a','arrowleft')); },
    get turbo() { return keys.has('shift'); },
    clear,
    remove() { clear(); for (const [name, fn] of Object.entries(events)) host.removeEventListener(name, fn); },
  };
}

export function receipt(result, previous) {
  const best = previous?.elapsed;
  const fastest = result.completed && (best == null || result.elapsed < best);
  const title = !result.completed ? say('時間到', 'Time up')
    : fastest ? say('最快一趟', 'New best') : say('到終點了', 'Finished');
  const score = Math.round(result.score) + say(' 分', ' pts');
  return [title, clock(result.elapsed) + ' · ' + score,
    !fastest && best != null ? say('最快 ', 'Best ') + clock(best) : ''].filter(Boolean).join('\n');
}

export function createCarPanel(ctx, ui, ride, wheel) {
  const { stage, input, sfx } = ctx;
  let held = false, pulse = 0, refresh = 0, rolling = false, lastStop = -1;
  let disabled = false, motion = null, center = null, currentHint = '';
  const hint = text => { if (text !== currentHint) { currentHint = text; ui.hint(text); } };
  const usable = () => !disabled && input.enabled && !stage.frozen && !stage.dead;
  const layer = stage.layer('car-route', { z: 29, parallax: 0 });
  // 與背包上同一張地圖。印章沿著四個站點標示目前里程。
  const route = layer.actor('backpack/props#map', { land:['L','T',313,94], port:['C','T',0,90], w:242, name:'route-map' });
  const stamp = layer.actor('backpack/props#stamp-car', { w:58, z:1, name:'route-position' });
  route.add(stamp);
  const positions = [[-66,12],[-25,-5],[28,17],[69,-11]];
  function mirror() {
    if (!usable()) return;
    const hood = ride.game.setCamera() === 'hood';
    ui.active('camera', hood);
  }
  ui.button('camera', 'mirror', say('換視角', 'Change view'), mirror);
  ui.button('boost', 'turbo', say('渦輪加速', 'Turbo'), () => {
    if (!usable()) return;
    held = true; pulse = .75;
  }, () => { held = false; });
  // 方向感測的授權只能由大人辦公室觸發。這裡只訂閱已經得到許可的感測器。
  if (readSettings().tilt && (isNative() || !window.DeviceOrientationEvent?.requestPermission)) {
    center = layer.actor('common/hud#lamp-off', { at: wheel.actor, w:78, name:'tilt-reset', label:say('握好手機，方向盤回正','Recenter tilt') });
    motion = new TiltController({
      nativeMotionBridge: { request: async () => ({ granted: readSettings().tilt }), subscribe: subscribeNativeMotion },
      onStatus: state => {
        if (stage.dead) return;
        center.art('common/hud#lamp-' + (state.ready ? 'on' : 'off'));
        center.el.setAttribute('aria-disabled',String(!state.ready));
      },
    });
    input.tap(center, () => { if (motion.calibrate()) { sfx.play('click-latch'); ctx.buzz?.('snap'); } }, { priority:1, sound:null });
  }
  function reset() {
    held = false; pulse = 0;
    motion?.setActive(false);
    ui.active('boost', false);
  }
  return {
    mirror,
    enter() { void motion?.enable(); },
    get steer() { return motion?.steer || 0; },
    boost(dt, keyboard) { pulse = Math.max(0, pulse - dt); return held || pulse > 0 || keyboard; },
    update(dt) {
      const g = ride.game;
      if (disabled) return;
      motion?.setActive(g.running);
      if (!rolling && g.physics.distance > .2) { ui.started(); rolling = true; }
      refresh -= dt; if (refresh > 0 && g.phase !== 'finished') return;
      refresh = .1;
      const state = g.getState();
      for (const args of gauges(state)) ui.read(...args);
      ui.active('boost', !!(g.input.boost && state.boost > .02));
      const stop = state.progress >= .998 ? 3 : Math.floor(clamp(state.progress) * 3);
      if (stop !== lastStop) {
        lastStop = stop;
        const [x,y] = positions[stop]; stamp.set({ x,y });
      }
      if (state.offRoad) hint(say('轉回路上','Back to the road'));
      else if (state.phase === 'countdown') hint(say('等綠燈','Wait for green'));
      else if (state.speed < 2) hint(say('踩油門','Press the gas'));
      else if (state.timeLeft != null && state.timeLeft < 20) hint(say('快到時間囉','Watch the clock'));
      else hint(Math.round(clamp(state.progress)*100) + '%');
    },
    freeze(on) { ui.freeze(on); if (on) reset(); },
    async finish(result, previous) {
      for (const args of gauges(ride.game.getState())) ui.read(...args);
      if (result.completed) stamp.set({ x:positions[3][0], y:positions[3][1] });
      disabled = true; reset();
      await ui.result(receipt(result, previous));
    },
    reset, remove() { disabled = true; motion?.dispose(); ui.remove(); },
  };
}

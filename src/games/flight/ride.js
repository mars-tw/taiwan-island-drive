// 開飛機的立體場景，給 src/play/gl.js 用。飛的是哪一段（起飛、任務、降落）由外面的場景換，這裡只管載入和一步一步往前。
import { FlightWorld } from './world.js';
import { FlightAudio } from './audio.js';
import { warmDraw, createLid } from '../../shared/storybook/paint.js';
import { AIRCRAFT } from './config.js';
import { stepPhysics, FEET, KNOTS, clamp } from './physics.js';
import { FlightGame } from './game.js';
import { newMission, updateMission, missionView } from './mission.js';
import { createFlightInitialState, createChildPilot, startChildPilot, updateChildPilot } from './child-pilot.js';
import { steerChild } from './touch-pilot.js';

const STILL = Object.freeze({ pitch: 0, roll: 0, rudder: 0, throttle: 0, flaps: 1, brake: 1 });

/** 沿用 FlightGame 的鍵盤、手動控制和完整的返航航線。立體世界已由機棚載好。 */
export function manualFlight(world, lesson, options) {
  const game = new FlightGame(world, { childMode: false });
  game.start(lesson, { ...options, preschool: false });
  return { game, state: game.state, pilot: game.guidance.pilot, mission: game.mission, controls: game.controls };
}

export function returnFlight(part) {
  const { game, pilot, state } = part;
  if (pilot.returning) {
    game.childControl(); // 清掉返航航線，切回手動時不再維持助飛。
    pilot.active = false;
    game.controls.brake = 0;
  } else if (!state.grounded) {
    pilot.throttle = state.throttle;
    game.returnHome();
  }
  return pilot.returning;
}

export function stepManual(part, dt) {
  const { game, state, pilot, mission } = part;
  const returning = pilot.returning;
  const controls = game.input(dt);
  part.controls = game.effectiveControls = controls;
  stepPhysics(state, controls, AIRCRAFT[game.plane], dt, {
    assist: game.useStabilization(), onRunway: game.world.onRunway(state.position),
  });
  // 最後一次煞車會解除 returning，仍然不能把這一步算成手動落地的成績。
  updateMission(mission, state, dt, { progressPaused: returning });
  if (returning && pilot.stage === 'parked') {
    if (state.touchdown?.onRunway && !state.hardLanding) part.home = true;
    else mission.retry = true;
  }
}

/** 與 Instruments 同一套單位和刻度。姿態由俯仰與滾轉兩個讀數控制。 */
export function flightGauges(s) {
  const kt = s.airspeed * KNOTS, ft = s.position.y * FEET, fpm = s.velocity.y * FEET * 60;
  const heading = (s.heading * 180 / Math.PI % 360 + 360) % 360;
  const angle = ratio => -135 + clamp(ratio, 0, 1) * 270;
  return [
    ['KT', Math.round(kt) + ' KT', angle(kt / 130)],
    ['ATT', Math.round(s.pitch * 180 / Math.PI) + '°', -s.bank * 180 / Math.PI, s.pitch * 180 / Math.PI],
    ['FT', Math.round(ft) + ' FT', angle((ft % 1000) / 1000)],
    ['HDG', String(Math.round(heading) % 360).padStart(3, '0') + '°', angle(heading / 360)],
    ['FPM', Math.round(fpm) + ' FPM', angle((fpm + 1500) / 3000)],
    ['RPM', Math.round(s.rpm) + ' RPM', angle(s.rpm / 3000)],
  ];
}

export function createRide({ canvas, renderer, slice, World = FlightWorld }) {
  const audio = new FlightAudio(), lid = createLid(); let world = null, loaded = '', gone = false, left = 0, plane = 'trainer';
  /** 正在飛的那一段：{ state, pilot, mission }。 */
  let part = null;
  const ride = {
    /** blind：只算不畫（實跑檢查快轉用）。 */
    kind: 'flight', blind: false, audio, get world() { return world; }, get part() { return part; }, spec: AIRCRAFT.trainer,
    /** 選項：map、plane、quality。 */
    async load({ map = 'coast', plane: wanted = 'trainer', quality = 'high' } = {}) {
      const key = [map, wanted, quality].join(); if (loaded === key) return ride; loaded = '';
      if (world && world.quality !== quality) { world.dispose(); world = null; }
      if (!world) { world = new World(canvas, { renderer, slice, quality }); world.plane = wanted; await world.open(map); if (!gone) world.scene?.add?.(lid); }
      else { await world.changeMap(map); if (!gone) world.setPlane(wanted); }
      if (gone) return ride;
      plane = wanted; ride.spec = AIRCRAFT[plane] || AIRCRAFT.trainer;
      const warm = createFlightInitialState('treasure', true); world.resize();
      world.render(warm, missionView(newMission('treasure', map), warm, null), 0.016, false, STILL, false); await renderer.compileAsync(world.scene, world.camera); if (gone) return ride;
      await warmDraw(renderer, world.scene, world.camera, world.scenery?.root.children.slice() || [], slice); if (gone) return ride;
      loaded = key; return ride;
    },
    /** 換一段來飛。鏡頭直接跳到新的位置，所以要在雲蓋滿的時候換。 */
    play(next) { part = next; left = 0; world.cameraNeedsSnap = true; world.markerSignature = ''; ride.resize(); ride.still(); },
    manual(lesson, map, assist) {
      const session = manualFlight(world, lesson, { map, plane, assist });
      ride.play(session);
      return session;
    },
    /** 現有的四關任務，從它原本的起點開始。 */
    mission(lesson, map, targets) {
      const state = createFlightInitialState(lesson, true), pilot = createChildPilot(state), mission = newMission(lesson, map, { targets });
      mission.autoDrop = lesson === 'mail'; startChildPilot(pilot, state, lesson); return { state, pilot, mission };
    },
    /** 物理一律每步 1/120 秒。stick：{ roll, pitch } 或 null；after(part, 步長) 在每一步之後叫。 */
    tick(dt, stick, after) {
      left = Math.min(left + dt, 0.1);
      const { state, pilot, mission } = part; let c = part.controls || STILL;
      while (left >= 1 / 120) {
        if (part.game) {
          stepManual(part, 1 / 120);
          c = part.controls;
          left -= 1 / 120;
          if (part.home || mission.complete || mission.retry) break;
          continue;
        }
        const s = state, ahead = [600, 1200, 2200].map(d => world.terrainHeight(s.position.x - Math.sin(s.heading) * d, s.position.z + Math.cos(s.heading) * d));
        c = updateChildPilot(pilot, s, ride.spec, mission, 1 / 120, { terrainAhead: part.low ? 0 : Math.max(0, ...ahead) }) || (part.parked || STILL);
        const hand = typeof stick === 'function' ? stick(1 / 120) : stick; if (hand) steerChild(pilot, s, c, hand, 1 / 120);
        stepPhysics(s, c, ride.spec, 1 / 120, { assist: true, onRunway: world.onRunway(s.position) }); updateMission(mission, s, 1 / 120);
        left -= 1 / 120; if (after?.(part, 1 / 120) === false) break;
      }
      part.controls = c; if (!ride.blind) ride.draw(dt); audio.update(state, true);
    },
    draw(dt = 0) { const view = missionView(part.mission, part.state, part.pilot); if (part.quiet) { view.targets = []; view.mode = 'free'; } world.render(part.state, view, dt, false, part.controls || STILL); },
    still() { if (part) ride.draw(0); },
    /** 畫面往上抬多少（畫布高度的比例），讓飛機露在儀表台上面。 */
    lift(v) { if (world) world.lift = v; },
    /** 儀表台蓋住的地方不用畫：一排高度（0 上緣、1 下緣），null 就是都要畫。 */
    cover(top) { lid.cover(top); },
    resize() { if (world) { world.viewport = { width: 1, height: 1 }; world.resize(); } },
    freeze(stop) { audio.freeze(stop); },
    mute(muted) { audio.setMuted(muted); },
    sound() { void audio.start().catch(() => {}); },
    dispose() { gone = true; lid.dispose(); audio.dispose(); world?.dispose(); world = null; },
    stats: () => ({ draws: renderer.info.render.calls, triangles: renderer.info.render.triangles, bytes: world?.paintBytes() || 0 }),
  };
  return ride;
}

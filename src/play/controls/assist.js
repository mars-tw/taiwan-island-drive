// 三種駕駛的「簡單模式」幫手。只決定要送什麼進現有的物理和任務，不改規則本身，也不碰畫面，

import { clamp } from '../../games/train/config.js';
import { startChildPilot, createChildPilot, createFlightInitialState } from '../../games/flight/child-pilot.js';
import { createState } from '../../games/flight/physics.js';
import { newMission } from '../../games/flight/mission.js';

/* ------------------------------------------------------------- 開車 */
/** 方向盤轉到底時，車子離路中間多遠（公尺）。路面半寬 6，扣掉車身剛好不會壓到路邊。 */
export const LANE_REACH = 3.6;
/** 3～4 歲：wheel −1～1 決定車子靠路的哪一邊，不是車頭角度，怎麼轉都在路上。 */
export const laneSteer = (wheel, s) => clamp((s.lateral + wheel * LANE_REACH) * 0.42 - s.yaw * 1.2, -1, 1);
/** 5 歲以上：真的用轉的，靠近路邊時輕輕頂回來。看的是半秒後會到哪裡，車頭已經朝外就早一點頂。 */
export function railSteer(wheel, s) {
  const soon = s.lateral + Math.sin(s.yaw) * s.speed * 0.3, over = Math.abs(soon) - LANE_REACH, side = Math.sign(soon);
  if (over > 0 && Math.sign(-wheel) === side) wheel *= Math.max(0, 1 - over / 1.2);
  return over > 0.9 ? clamp(wheel + side * 0.35, -1, 1) : wheel;
}
/** 方向盤轉幾度算幾分：前後 4 度不算，70 度就是打滿。 */
export function wheelInput(deg) {
  const free = Math.max(0, Math.abs(deg) - 4);
  return free ? clamp(Math.sign(deg) * free / 66, -1, 1) : 0;
}
/** 幼兒的油門自己收放，速度停在 65 公里上下，來得及看風景。 */
export const childThrottle = speedKmh => clamp(0.2 + (65 - speedKmh) / 18, 0, 1);
/** 看到旗門踩了煞車：越近越慢，剛好滑到旗門底下，不會停在前面差一點點。回傳 { throttle, brake }。 */
export function parkAt(left, speed) {
  const want = Math.max(3, Math.sqrt(3.2 * Math.max(0, left)));
  return speed > want ? { throttle: 0, brake: clamp((speed - want) * 0.22 + 0.08, 0, 0.6) } : { throttle: speed < want - 1.5 ? 0.45 : 0, brake: 0 };
}
/** 卡住了阿路幫忙開：看著下一顆星星轉方向盤。 */
export function wheelToStar(state, stars, collected) {
  const next = (stars || []).find(star => star.z > state.distance + 3 && !collected.has(star.id));
  return next && next.z - state.distance < 60 ? clamp(-next.lateral / LANE_REACH, -1, 1) : 0;
}

/* ----------------------------------------------------------- 開火車 */
/** 離該停的地方多遠（公尺）：ask 開始請孩子拉、coach 還沒拉就由阿路接手。 */
const STATION = { ask: 150, coach: 90 }, RED = { ask: 105, coach: 75 };
const HINT = { 'child-prepare': 'up', 'child-go': 'up', 'child-help-stop': 'down', 'child-doors': 'door' };
/**
 * 一根拉桿、一顆門鈕。原本六顆按鈕的意思都收在這裡（規格 4.3 的對照表）。
 * lever：1 走、0 滑行、−1 停，是拉桿該在的位置；coach：現在是不是阿路在拉。
 * 每個動作回傳發生了什麼，讓場景決定聲音和台詞：'go' 'coast' 'stop' 'slow' 'open' 'close' 'locked' 'knock' 'coach' ''。
 */
export class DriverSeat {
  constructor(game) { this.game = game; this.lever = -1; this.coach = false; this.idle = 0; this.bottom = 0; this.pressing = false; }

  get still() { return Math.abs(this.game.physics.v) < 0.15; }
  get here() { return Math.abs(this.game.distanceToStop()) <= 12; }
  get boarding() { const g = this.game; return g.controls.doors && !g.serviced && this.here && g.boarding > 0; }
  /** 離下一個該停的地方多遠：紅燈前，或月台。 */
  need() {
    const g = this.game, light = g.nextSignal(), red = light && g.signalAspect(light) === 'red' ? light.at - 22 - g.physics.s : Infinity;
    return Math.min(red, g.distanceToStop());
  }
  /** 紅燈前面停著等。 */
  get waitingLight() { const g = this.game, light = g.nextSignal(); return !!light && g.signalAspect(light) === 'red' && this.still && light.at - g.physics.s < 70 && light.at - g.physics.s > 2; }
  get redAhead() { const g = this.game, light = g.nextSignal(); return !!light && g.signalAspect(light) === 'red' && light.at - 22 - g.physics.s <= g.distanceToStop(); }
  /** 下一個要碰的東西：'up' 'down' 'door' 或 ''（等一下，看就好）。 */
  next() {
    const g = this.game; if (g.completed || this.coach || this.boarding || this.waitingLight) return '';
    const c = g.controls;
    // 開著的時候：看得到月台就請他拉，留六秒鐘給小手，最後阿路才接手
    if (c.power && !c.doors && !c.emergency && !g.serviced && !(this.here && this.still)) {
      if (g.stopAssist) return '';
      if (Math.abs(g.physics.v) < 0.6) return c.throttle > 0 ? '' : 'up';
      return this.need() < (this.redAhead ? RED.ask : STATION.ask) ? 'down' : '';
    }
    return HINT[g.childHint().action] || '';
  }

  up() {
    const g = this.game;
    if (g.completed) return '';
    if (this.coach) return 'coach';
    if (this.boarding) return 'locked';
    if (this.waitingLight) return 'red';
    // 停好了還沒接人就推：先開門，朋友才不會被丟在月台上。
    if (this.here && !g.serviced && this.still && !g.controls.doors) return this.door();
    if (g.controls.emergency) return 'wait';
    const closing = g.serviced && g.controls.doors;
    g.prepare(); this.idle = 0;
    if (g.completed) { this.lever = -1; return 'close'; }
    g.childGo(); this.lever = 1;
    return closing ? 'close-go' : 'go';
  }
  /** 中間那一格。小手常常只推一半：正要他推就當作推上去，正要他拉就當作拉下來。 */
  middle() {
    const g = this.game, want = this.next();
    if (this.coach) return 'coach';
    if (want === 'up' && this.lever < 0) return this.up();
    if (want === 'down' && this.lever > 0) return this.down();
    if (g.completed || g.controls.doors || g.controls.emergency) return '';
    g.throttle(0); g.stopAssist = false; this.lever = 0; this.idle = 0; return 'coast';
  }
  down() {
    const g = this.game, need = this.need();
    if (this.coach) return 'coach';
    this.lever = -1;
    if (g.completed || g.controls.doors || !g.controls.power || g.controls.emergency || this.still && Math.abs(need) >= 160) return '';
    this.idle = 0;
    if (Math.abs(need) < 160) { g.helpStop(); return 'stop'; }
    g.gentleStop(); return 'slow';
  }
  door() {
    const g = this.game;
    if (g.completed) return '';
    if (!this.still || !g.controls.doors && !this.here) return 'knock';
    if (g.controls.doors && !g.serviced) return this.here ? 'locked' : 'knock';
    if (g.controls.brake < 3) g.brake(7);
    this.coach = false; this.idle = 0; g.stopAssist = false; g.toggleDoors(); this.lever = -1;
    return g.controls.doors ? 'open' : 'close';
  }
  /** 拉桿壓在最底下沒放：1.5 秒是安全煞車，停穩了自己解除。 */
  hold(on) { this.pressing = on; if (!on) this.bottom = 0; }

  /** 跟 game.update 一起每一步呼叫。回傳這一步阿路做了什麼：'help-stop' 'help-up' 'help-door' 'emergency' 'released' 或 ''。 */
  tick(dt) {
    const g = this.game;
    if (g.paused || g.completed) return '';
    if (g.controls.emergency) {
      if (this.still && (!g.protection || g.signalCleared)) { g.releaseEmergency(); this.lever = -1; return 'released'; }
      return '';
    }
    if (this.pressing && !this.coach && !this.still && !g.controls.doors) {
      this.bottom += dt;
      if (this.bottom >= 1.5) { this.bottom = 0; g.emergency(); this.lever = -1; return 'emergency'; }
    }
    const need = this.need();
    // 剩 90 公尺還沒拉：阿路伸手，拉桿交給他，直到停好。
    const take = this.redAhead ? RED.coach : STATION.coach;
    if (!g.stopAssist && !g.controls.doors && g.controls.power && need < take && Math.abs(need) > 12 && Math.abs(g.physics.v) > 0.5) {
      g.helpStop(); this.coach = true; this.lever = -1; this.idle = 0; return 'help-stop';
    }
    if (g.stopAssist && need < take && !this.coach) this.coach = true;     // 孩子自己拉的，也由阿路停準
    if (this.coach && (!g.stopAssist || this.still && (Math.abs(need) < 8.5 || this.waitingLight))) this.coach = false;
    const want = this.next();
    this.idle = this.still && want ? this.idle + dt : 0;
    if (this.idle > 12) { this.idle = 0; this[want](); return `help-${want}`; }
    return '';
  }
}

/* ----------------------------------------------------------- 開飛機 */
/** 3 秒沒有更靠近，下一顆星星（或郵箱）自己飛到飛機正前方；看風景那關改成看得到的範圍變大。 */
export function createCatchUp(onMove = () => {}) {
  let best = 1e9, wait = 0, shift = 0, index = 0;
  return (m, s, dt) => {
    const goal = m.targets[m.passed];
    if (!goal || m.activeParcel) return false;
    if (m.passed !== index) { index = m.passed; best = 1e9; wait = 0; shift = 0; }
    const d = Math.hypot(s.position.x - goal.x, s.position.z - goal.z);
    if (d < best - 1) { best = d; wait = 0; return false; }
    wait += dt; if (wait < 3) return false;
    best = 1e9; wait = 0;
    if (m.mode === 'tour') { goal.radius += 250; return false; }
    const from = { x: goal.x, y: goal.y, z: goal.z }, ahead = Math.max(120, 320 - 90 * shift++);
    goal.x = s.position.x - Math.sin(s.heading) * ahead; goal.z = s.position.z + Math.cos(s.heading) * ahead;
    if (goal.flightAltitude === undefined) goal.y = clamp(s.position.y, 110, 400);
    onMove(goal, from); return true;
  };
}
/** 手一直往同一邊轉超過 6 秒，轉的力道降到四成五。 */
export function createStickEase() {
  let side = 0, held = 0;
  return (stick, dt) => {
    if (!stick || Math.abs(stick.roll) <= 0.3) { side = 0; held = 0; return stick; }
    held = Math.sign(stick.roll) === side ? held + dt : 0; side = Math.sign(stick.roll);
    return held > 6 ? { ...stick, roll: stick.roll * 0.45 } : stick;
  };
}
/** 起飛那一小段：推力桿推到底時給一點起跑速度，不然要跑很久才離地。只演，不計分。 */
export function createTakeoff() {
  const state = createFlightInitialState('takeoff', true), pilot = createChildPilot(state);
  return { state, pilot, mission: newMission('takeoff'),
    go() { state.velocity.z = state.airspeed = 22; state.throttle = 0.6; startChildPilot(pilot, state, 'takeoff'); } };
}
/** 降落那一小段：跑道就在前面 90 公尺，自己下降、煞停。只演，不計分。 */
export function createLanding() {
  const state = createState('landing'), pilot = createChildPilot(state);
  state.position.y = 8; state.position.z = -90; state.velocity.y = -1.4; startChildPilot(pilot, state, 'landing');
  return { state, pilot, mission: newMission('landing') };
}
/** 停好以後飛機坐著不動用的操縱。 */
export const PARKED = Object.freeze({ pitch: 0, roll: 0, rudder: 0, throttle: 0, flaps: 2, brake: 1 });

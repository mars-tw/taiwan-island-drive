// 開飛機（簡單）：一支雙手操縱桿，起飛時多一支推力桿（規格 4.4）。飛機後方視角，看得到自己的黃色飛機。
// 三段用雲接起來：起飛（只演）→ 現有的任務（規則一個字不動）→ 降落（只演）。
import { journeyById, journeysFor } from '../../../shared/journeys.js';
import { rewardForEvent } from '../../../games/flight/rewards.js';
import { wrap } from '../../../games/flight/physics.js';
import { createTakeoff, createLanding, createCatchUp, createStickEase, PARKED } from '../../controls/assist.js';
import { mountRide, peekingCoach, starToJar, calm } from '../../controls/cab.js';
import { createYoke } from '../../controls/yoke.js';
import { createLever } from '../../controls/lever.js';
import { createClouds } from '../../controls/clouds.js';
import { consolePanel } from '../../controls/pro.js';
import { canFlyManually, flightKeys, manualCockpit } from '../../controls/pro-flight.js';
import { progressStorage } from '../../../shared/student-save.js';

export const packs = ['ride-flight', 'coach/coach-drive', 'coach/coach-cheer', 'common/cloud-l', 'hub-flight/props'];
export const via = 'train';
const VIEW = { land: { t: 0, b: 20 }, port: { t: 0, b: 260 } };
/** 儀表台擺在哪裡、上緣的弧線（圖上 17 個位置），被它蓋住的立體畫面不畫。 */
const DASH = { land: { w: 1640, y: 13 }, port: { w: 1400, y: -130 }, top: [243, 175, 125, 87, 59, 38, 23, 14, 11, 13, 22, 37, 58, 87, 124, 175, 242] };
const ASK = { treasure: null, mail: 'fly/mail', tour: 'fly/look' };

export async function create(ctx) {
  const { stage, input, fx, sfx, buzz, voice, coach, hand, hud, progress, celebrate, go, curtain, params } = ctx;
  const trip = journeyById(params.journey)?.mode === 'flight' ? journeyById(params.journey) : journeysFor('flight')[0];
  if (canFlyManually(progress, params)) return manualCockpit(ctx, trip, consolePanel);
  const cab = await mountRide({ stage, kind: 'flight', options: { map: trip.map, plane: params.plane || 'trainer' }, view: VIEW, lift: { land: 0.06, port: 0 }, dash: DASH, go }), { ride } = cab;

  /* ---------------------------------------------------- 儀表台 */
  const behind = stage.layer('behind', { z: 8 }), dash = stage.layer('dash', { z: 10 }), desk = stage.layer('desk', { z: 20 });
  dash.actor('ride-flight/dash', { land: ['C', 'B', 0, DASH.land.y], port: ['C', 'B', 0, DASH.port.y], w: { land: DASH.land.w, port: DASH.port.w }, name: 'dash' });
  const yoke = createYoke({ layer: desk, input,
    bar: { land: ['C', 'B', 0, -108], port: ['C', 'B', 0, -130], w: { land: 900, port: 460 } },
    left: { land: ['L', 'B', 200, -190], port: ['L', 'B', 125, -200], w: { land: 222, port: 206 } },
    right: { land: ['R', 'B', -200, -190], port: ['R', 'B', -125, -200], w: { land: 222, port: 206 } }, onTouch: () => { touched = true; } });
  const thrust = createLever({ layer: desk, input, base: 'ride-flight/controls#thrust-base', ball: 'ride-flight/controls#thrust-knob', name: 'thrust', label: '推力桿', land: ['R', 'C', -110, -72], port: ['R', 'B', -105, -520], w: { land: 112, port: 130 }, ballWidth: 128, travel: { land: 112, port: 130 }, stops: [0, 1], start: 1, z: 24, onRest(i) { if (i === 0) takeOff(); } });
  const alu = peekingCoach({ stage, coach, voice }, { layer: behind, land: ['C', 'B', -168, -262], port: ['C', 'B', -60, -440], w: { land: 270, port: 230 }, sink: 290 });
  const jar = hud.stars(0, { small: true }), clouds = createClouds({ stage, curtain });
  // 羅盤蓋在操縱桿正中間，指針一直指著下一顆星星
  const compass = desk.actor('ride-flight/controls#compass', { land: ['C', 'B', 0, -112], port: ['C', 'B', 0, -134], w: { land: 190, port: 170 }, z: 21, name: 'compass' }), needle = desk.actor('ride-flight/controls#compass-needle', { land: ['C', 'B', 0, -102], port: ['C', 'B', 0, -125], w: { land: 56, port: 50 }, z: 22, live: true, name: 'compass-needle' }); void compass;
  const arrow = desk.actor('ride-flight/controls#arrow', { land: ['C', 'C', 0, -60], port: ['C', 'C', 0, -140], w: 130, z: 2, live: true, alpha: 0, name: 'arrow' }); arrow.hide();

  let part = 'wait', step = '', idle = 0, over = false, got = 0, event = 0, touched = false, catchUp = null, ease = null, came = 0, pushed = 0, asked = 0, hinted = false;
  const start = createTakeoff(); start.quiet = start.low = true; start.parked = { ...PARKED, flaps: 1 };
  ride.play(start);
  const keys = flightKeys(() => input.enabled && !stage.frozen && !over, {
    Space: takeOff, Enter: takeOff, ArrowUp: takeOff, KeyW: takeOff,
    KeyP: () => { if (part === 'mission' && trip.lesson === 'mail') ride.part.mission.requestDrop = true; },
    KeyC: () => ride.world.setView?.(ride.world.view === 'cockpit' ? 'chase' : 'cockpit'),
    KeyH: () => void toLanding('home'),
    KeyR: () => { if (part === 'mission') { part = 'takeoff'; void toMission(); } },
  });

  /* -------------------------------------------------- 三段 */
  function takeOff() {
    if (part !== 'wait') return; part = 'takeoff'; step = ''; pushed = 0; coach.quiet(); sfx.play('prop-start'); buzz?.('snap'); start.go();
    void stage.wait(700).then(() => { void thrust.actor.to({ alpha: 0, scale: 0.6 }, 420); void thrust.base.to({ alpha: 0, scale: 0.6 }, 420).then(() => { thrust.actor.hide(); thrust.base.hide(); }); });
  }
  async function toMission() {
    if (part !== 'takeoff') return; part = 'cloud';
    await clouds.through(() => { const m = ride.mission(trip.lesson, trip.map, trip.targets); event = 0; catchUp = createCatchUp((goal, from) => comeCloser(goal, from)); ease = createStickEase(); ride.play(m); });
    part = 'mission'; step = ''; asked = 0; touched = false; if (ASK[trip.lesson]) void voice.say(ASK[trip.lesson]);
  }
  async function toLanding(why = '') {
    if (part === 'cloud' || part === 'landing' || over) return; part = 'cloud'; coach.quiet(); arrow.hide();
    await clouds.through(() => { const down = createLanding(); down.quiet = down.low = true; down.parked = PARKED; ride.play(down); });
    part = 'landing'; void voice.say('fly/land'); if (why === 'home') over = false;
  }

  /* ------------------------------------------------ 任務裡的事 */
  /** 星星自己飛過來：拖著亮光、咻一聲。 */
  function comeCloser() { came++; sfx.play('wind'); const p = cab.spot(ride.world.whereGoal()); if (p) fx.burst('spark', p.x, p.y, 14); if (came === 1 || came % 3 === 0) void voice.say('fly/come'); }
  function rewards() {
    const last = ride.part.mission.events.at(-1); if (!last || last.id <= event) return; event = last.id;
    if (last.type === 'mail-drop') { sfx.play('paper'); return; }
    const reward = rewardForEvent(last); if (!reward) return;
    got += reward.stars; progress.addStars('flight', reward.stars); buzz?.('win');
    void starToJar({ fx, sfx, jar }, { x: stage.view.w / 2, y: stage.view.h * 0.3 }, got * 3); fx.burst('star', stage.view.w / 2, stage.view.h * 0.32, 9);
    if (last.type === 'mail') void voice.say('fly/mail-done');
    else if (last.type === 'landmark') { sfx.play('snap'); if (!calm()) stage.dim(0.001, 1).animate([{ opacity: 0.85, background: '#fff' }, { opacity: 0, background: '#fff' }], { duration: 420 }); }
    else if (!ride.part.mission.complete) void voice.say('fly/star');
  }
  /** 下一顆在左邊還是右邊，差多少度（右邊是正的）。 */
  function bearing() { const { mission: m, state: s } = ride.part, goal = m.targets[m.passed]; return goal ? wrap(Math.atan2(-(goal.x - s.position.x), goal.z - s.position.z) - s.heading) : 0; }

  /* ------------------------------------------------ 現在該做什麼 */
  function plan() {
    if (over) return;
    if (part === 'wait') { if (step === 'go') return; step = 'go'; coach.guide({ say: 'fly/go', look: thrust.actor, demo: () => hand.pull(thrust.actor, 0, -150), quick: true }); return; }
    if (part !== 'mission') return;
    const turn = bearing(); needle.set({ rot: turn * 180 / Math.PI }); const far = Math.abs(turn) > 0.3; arrow[far ? 'show' : 'hide'](); if (far) { const v = stage.view, side = Math.sign(turn); arrow.set({ alpha: 1, x: v.w / 2 + side * (v.land ? 330 : 270), y: v.land ? v.h * 0.4 : v.h * 0.42, rot: side * 82 }); }
    if (hinted) { if (touched) { touched = false; coach.quiet(); } return; }
    // 第一次進任務：示範轉握把，之後讓他自己玩，助飛本來就會往星星飛
    hinted = true; const left = turn <= 0, grip = yoke.grips[left ? 0 : 1];
    coach.guide({ say: trip.lesson === 'treasure' ? 'fly/up' : ASK[trip.lesson], look: yoke.grips, demo: () => (asked++ % 2 ? hand.pull(yoke.grips[1], 0, -90) : hand.pull(grip, left ? -90 : 90, 0)), quick: true });
  }

  /* ------------------------------------------------------ 每一格 */
  function frame(dt) {
    const keyStick = keys.stick();
    if (keyStick) touched = true;
    yoke.help(keyStick);
    const stick = yoke.update(dt), now = ride.part;
    if (part === 'takeoff') { pushed += dt; if (now.state.position.y > 14 || pushed > 17) void toMission(); }
    ride.tick(dt, part === 'mission' && stick ? h => ease(stick, h) : null, (p, h) => { if (part === 'mission' && !p.mission.complete) catchUp(p.mission, p.state, h); });
    if (part === 'mission') {
      rewards();
      if (now.mission.retry) { part = 'takeoff'; void toMission(); return; }                     // 飛出地圖之類：雲合起來，從這一段開頭再來
      if (now.mission.complete) { void stage.wait(900).then(() => toLanding()); part = 'done-flying'; coach.quiet(); return; }
    }
    if (part === 'landing' && (now.mission.complete || now.mission.retry)) { part = 'parked'; void finish(); }
    if (part === 'wait') { idle += dt; if (touched) { touched = false; idle = Math.max(0, idle - 4); } if (idle > 20) { idle = 0; void voice.say('any/help'); thrust.go(0, 500); void stage.wait(520).then(takeOff); } }
    plan();
  }

  /* ------------------------------------------------------ 停好了 */
  let flown = false;
  const run = dt => { if (part === 'done-flying') flown = true; frame(dt); };
  async function finish() {
    if (over) return; over = true; coach.quiet(); sfx.play('door-open'); alu.clap();
    if (!flown) { await stage.wait(900); go('island', { from: 'hub/flight' }, { via: 'cloud' }); return; }
    const score = 100, rating = score >= 85 ? 3 : score >= 60 ? 2 : 1;                          // 現有規則：任務完成就是 100 分
    progress.addStars('flight', 2); progress.best(`flight:${trip.lesson}`, 3); keepRecord(trip.lesson, score);
    const done = progress.finishJourney(trip.id, rating); await stage.wait(700);
    await celebrate({ mode: 'flight', journeyId: trip.id, rating, stars: 2, academy: done, say: !done.counted ? 'ride/not-yet' : trip.lesson === 'treasure' ? 'fly/done' : 'fly/home' });
    go('island', { from: 'hub/flight', journey: trip.id }, { via: 'cloud' });
  }
  function keepRecord(lesson, score) {
    if (progress.keepRecord) return progress.keepRecord('flight', lesson, score);
    try { const all = JSON.parse(progressStorage.getItem('island-flight-school-record')) || {}; all[lesson] = Math.max(all[lesson] || 0, score); progressStorage.setItem('island-flight-school-record', JSON.stringify(all)); } catch { /* 存不進去也照玩 */ }
    return undefined;
  }

  return {
    enter() { ride.sound(); stage.every(run); plan(); },
    /** 檢查用：同一段裡快轉幾秒，只算不畫。 */
    skip(seconds) { const now = part; ride.blind = true; for (let t = 0; t < seconds && part === now; t += 1 / 30) run(1 / 30); ride.blind = false; },
    freeze(on) { if (on) keys.clear(); cab.freeze(on); },
    leave() { keys.remove(); cab.leave(); },
    /** 停一下時多一條小跑道：點了直接飛最後一段進場。 */
    third: 'runway', onThird: () => toLanding('home'),
    debug: () => ({ trip: trip.id, part, step, over, got, came, bearing: ride.part ? bearing() : 0, mission: ride.part?.mission && { passed: ride.part.mission.passed, total: ride.part.mission.total, complete: ride.part.mission.complete, retry: ride.part.mission.retry }, height: ride.part?.state.position.y, speed: ride.part?.state.airspeed, ...ride.stats() }),
  };
}

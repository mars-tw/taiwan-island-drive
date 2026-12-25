// 怎麼飛都飛得完：讓機器人亂推、亂點、一直往同一邊推、按返航又取消，四張地圖、兩台飛機、每一種任務都要走到結束。
// 2.54.0 飛偏了就永遠碰不到星星；按返航要繞五分半鐘。這裡用真的物理、真的地形、真的 input() 跑，不是假的飛機。
import test from 'node:test';
import assert from 'node:assert/strict';
import { FlightGame } from '../../src/games/flight/game.js';
import { FlightScenery } from '../../src/games/flight/scenery.js';
import { AIRCRAFT, MAPS } from '../../src/games/flight/config.js';
import { stepPhysics } from '../../src/games/flight/physics.js';
import { newMission, updateMission } from '../../src/games/flight/mission.js';
import { createFlightInitialState, createChildPilot } from '../../src/games/flight/child-pilot.js';
import { JOURNEYS } from '../../src/shared/journeys.js';

const STEP = 1 / 120;
const lands = Object.fromEntries(Object.keys(MAPS).map(id => [id, new FlightScenery(id, 'high', {})]));
function trip(lesson, { map = 'coast', plane = 'trainer', targets, child = true } = {}) {
  const game = Object.create(FlightGame.prototype), land = lands[map];
  game.state = createFlightInitialState(lesson, child);
  Object.assign(game, {
    lesson, map, plane, preschool: child, assist: child, mode: 'playing', keys: new Set(), childStick: null, helpers: null,
    controls: { pitch: 0, roll: 0, rudder: 0, throttle: game.state.throttle, flaps: game.state.flaps, brake: 0 },
    guidance: { pilot: createChildPilot(game.state) }, mission: newMission(lesson, map, { targets }), audio: { start() {}, update() {} },
    world: { loaded: true, view: 'chase', terrainHeight: (x, z) => land.terrainHeight(x, z), onRunway: p => Math.abs(p.x) < 24 && p.z >= 0 && p.z <= 1800 },
  });
  if (child) game.childControl();
  return game;
}
function step(game) {
  const c = game.input(STEP);
  stepPhysics(game.state, c, AIRCRAFT[game.plane], STEP, { assist: game.useStabilization(), onRunway: game.world.onRunway(game.state.position) });
  updateMission(game.mission, game.state, STEP, { progressPaused: game.guidance.pilot.returning });
}
const ended = game => (game.mission.complete || game.mission.retry || game.mission.home) && !game.guidance.pilot.returning;
function fly(game, kid, limit) {
  let steps = 0;
  while (!ended(game) && steps < limit / STEP) { if (steps % 12 === 0) kid?.(game, steps * STEP); step(game); steps++; }
  return steps * STEP;
}
const random = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** 亂玩的孩子：推一下、放一下、點左右、點中間、偶爾按返航又取消。 */
function wildKid(seed, home = true) {
  const r = random(seed), bias = r() < .3 ? (r() < .5 ? -1 : 1) : 0; let next = 0;
  return (game, t) => {
    if (t < next) return;
    next = t + .3 + r() * 4;
    const what = r();
    if (what < .55) { const roll = Math.max(-1, Math.min(1, r() * 2 - 1 + bias * .8)); game.childStick = { roll, pitch: r() * 2 - 1 }; return; }
    game.childStick = null;
    if (what < .75) game.childTurn(r() < .5 ? -1 : 1);
    else if (what < .8 && t < 60 && home) game.returnHome();
    else if (what < .9) game.childControl();
  };
}
const steady = stick => game => { game.childStick = stick; };
const LONGEST = 330; // 三個景點排到九公里外，直直飛也要將近四分鐘

test('亂飛 210 趟，每一趟都飛得完', () => {
  const lessons = ['treasure', 'mail', 'tour', 'navigation', 'takeoff', 'landing', 'treasure'], maps = Object.keys(MAPS), planes = Object.keys(AIRCRAFT);
  const slow = [], stuck = [];
  for (let i = 0; i < 210; i++) {
    const lesson = lessons[i % lessons.length], game = trip(lesson, { map: maps[i % 4], plane: planes[i % 2] });
    const seconds = fly(game, wildKid(1000 + i * 7919, i % 2 === 0), LONGEST);
    if (!ended(game)) stuck.push(`${i} ${lesson} ${maps[i % 4]} ${game.mission.passed}/${game.mission.total}`);
    else if (game.mission.retry) stuck.push(`${i} ${lesson} 變成再試一次：${game.mission.message}`);
    if (i % 2 && !game.mission.complete) stuck.push(`${i} ${lesson} 沒按返航卻沒完成任務`);
    slow.push(Math.round(seconds));
  }
  assert.deepEqual(stuck, []);
  assert.ok(Math.max(...slow) < LONGEST, `最久 ${Math.max(...slow)} 秒`);
});

test('一直往同一邊推、推到最高、推到最低、轉五秒就放手：四關任務都飛得完', () => {
  const kids = {
    一直往左: steady({ roll: -1, pitch: 0 }), 一直往右下: steady({ roll: 1, pitch: -1 }), 一直往左上: steady({ roll: -1, pitch: 1 }), 一直往上: steady({ roll: 0, pitch: 1 }),
    左轉五秒放手: (game, t) => { game.childStick = t < 5 ? { roll: -1, pitch: 0 } : null; },
  };
  for (const journey of JOURNEYS.filter(j => j.mode === 'flight')) for (const [name, kid] of Object.entries(kids)) {
    const game = trip(journey.lesson, { map: journey.map, targets: journey.targets }), seconds = fly(game, kid, 200);
    assert.equal(game.mission.complete, true, `${journey.id} ${name} ${seconds.toFixed(0)} 秒 ${game.mission.passed}/${game.mission.total}`);
    assert.ok(seconds < 150, `${journey.id} ${name} 花了 ${seconds.toFixed(0)} 秒`);
  }
});

test('不碰螢幕照樣飛完，而且星星留在原來的地方，不會自己跑來', () => {
  const game = trip('treasure'), before = game.mission.targets.map(t => [t.x, t.z]);
  fly(game, null, 200);
  assert.equal(game.mission.complete, true);
  assert.deepEqual(game.mission.targets.map(t => [t.x, t.z]), before);
  assert.equal(game.mission.events.some(e => e.type === 'came'), false);
});

test('從任何地方按返航，一分鐘內停好，這一趟就結束', () => {
  for (const map of Object.keys(MAPS)) for (const plane of Object.keys(AIRCRAFT)) for (const [x, y, z, heading] of [[0, 160, 600, 0], [900, 600, 9000, 2], [-16000, 1400, 12000, -1], [0, 25, 1700, 3], [6000, 300, -15000, 1.5]]) {
    const game = trip('free', { map, plane });
    Object.assign(game.state, { position: { x, y, z }, velocity: { x: -Math.sin(heading) * 38, y: 0, z: Math.cos(heading) * 38 }, heading, airspeed: 38, grounded: false, everAirborne: true });
    game.guidance.pilot.stage = 'cruise';
    game.returnHome();
    const seconds = fly(game, null, 90);
    assert.equal(game.mission.home, true, `${map} ${plane} ${x},${z}`);
    assert.ok(seconds < 60, `返航花了 ${seconds.toFixed(0)} 秒`);
    assert.equal(game.state.touchdown.onRunway, true);
    assert.ok(Math.abs(game.state.touchdown.verticalSpeed) < 2, '輕輕落地');
  }
});

test('換到跑道前面的那一刻，畫面上的雲已經蓋住了；取消返航就不會換', () => {
  const game = trip('treasure'); fly(game, null, 5); game.returnHome();
  let jumped = false;
  for (let i = 0; i < 6 / STEP; i++) {
    const before = { ...game.state.position }; step(game);
    const moved = Math.hypot(game.state.position.x - before.x, game.state.position.z - before.z);
    if (moved > 5) { jumped = true; assert.equal(game.guidance.pilot.cloud, true, '雲要先蓋住'); }
  }
  assert.equal(jumped, true);
  assert.equal(game.guidance.pilot.cloud, false, '雲要散開');
  const stay = trip('treasure'); fly(stay, null, 5); stay.returnHome(); fly(stay, null, 1); stay.childControl();
  const at = { ...stay.state.position }; for (let i = 0; i < 4 / STEP; i++) step(stay);
  assert.ok(Math.hypot(stay.state.position.x - at.x, stay.state.position.z - at.z) < 200);
  assert.equal(stay.guidance.pilot.returning, false);
});

test('自由飛行飛到很遠，機頭會自己慢慢轉回來，不會撞到地圖邊緣', () => {
  const game = trip('free');
  Object.assign(game.state, { position: { x: 12800, y: 300, z: 900 }, velocity: { x: 38, y: 0, z: 0 }, heading: -Math.PI / 2, airspeed: 38, grounded: false, everAirborne: true });
  Object.assign(game.guidance.pilot, { stage: 'cruise', targetHeading: -Math.PI / 2 });
  let far = 0;
  for (let i = 0; i < 200 / STEP; i++) { if (i % 12 === 0) game.childStick = { roll: .1, pitch: 0 }; step(game); far = Math.max(far, Math.abs(game.state.position.x)); }
  assert.equal(game.mission.retry, false);
  assert.ok(far < 15500, `最遠 ${far.toFixed(0)}`);
  assert.ok(game.state.position.x < 13500, '已經往回飛');
});

test('自己開（手動）找不到圓圈時，十五秒後圓圈也會過來', () => {
  const game = trip('navigation', { child: false }); game.assist = true;
  let came = 0;
  for (let i = 0; i < 90 / STEP && !came; i++) { game.controls.roll = 0; game.state.position.x = 900; step(game); if (game.mission.events.some(e => e.type === 'came')) came = i * STEP; }
  assert.ok(came >= 15 && came < 60, `第 ${came.toFixed(0)} 秒`);
});

test('飛完的時候前面剛好有山，結算卡還是寫完成，不會變成「先往上飛」', () => {
  const game = trip('treasure'); fly(game, null, 200); assert.equal(game.mission.complete, true);
  game.guidance.pilot.terrainClearance = true;
  assert.equal(game.getMissionView().message, game.mission.message); assert.doesNotMatch(game.getMissionView().message, /山/);
  const flying = trip('treasure'); fly(flying, null, 2); flying.guidance.pilot.terrainClearance = true;
  assert.match(flying.getMissionView().message, /山在前面/, '還在飛的時候照樣提醒');
});

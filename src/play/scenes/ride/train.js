// 開火車（簡單）：一根拉桿、一顆門鈕、一條汽笛繩（規格 4.3）。
// 坐在駕駛室看前面的鐵道；停好開門時，窗戶裡換成月台側面，看得到朋友走進車廂。
import { journeyById, journeysFor } from '../../../shared/journeys.js';
import { lessonRating, stationReward, LESSON_BONUS } from '../../../games/train/rewards.js';
import { DriverSeat } from '../../controls/assist.js';
import { mountRide, seatedCoach, calm } from '../../controls/cab.js';
import { createLever } from '../../controls/lever.js';
import { createKnob } from '../../controls/knob.js';
import { createRope } from '../../controls/rope.js';
import { createSideView } from '../../controls/side-view.js';
import { art } from '../../stage/art.js';
import { consolePanel } from '../../controls/pro.js';
import { proTrain, trainKeys } from '../../controls/pro-train.js';

export const packs = ['ride-train', 'coach/coach-drive', 'coach/coach-cheer', 'hub-train/props'];
export const via = 'train';
/** 台面上緣離畫面下緣多少；立體畫面只畫到台面後面一點點。 */
const DESK = { land: 262, port: 470 };
const VIEW = { land: { t: 40, b: 236 }, port: { t: 60, b: 450 } };
const NOTCH = { '1': 0, '0': 1, '-1': 2 };                    // 拉桿在 走／滑行／停 的第幾格

export async function create(ctx) {
  const { stage, input, fx, sfx, voice, coach, hand, hud, progress, celebrate, go, params } = ctx;
  if (params.real && progress.level() !== 'small' && progress.pilot() !== 'simple') return proTrain(ctx, consolePanel);
  const trip = journeyById(params.journey)?.mode === 'train' ? journeyById(params.journey) : journeysFor('train')[0];
  const cab = await mountRide({ stage, kind: 'train', options: { route: trip.route, lesson: trip.lesson, vehicle: params.vehicle }, view: VIEW, go });
  const { ride } = cab, game = ride.game; ride.calm(calm()); ride.begin({ child: true });
  const seat = new DriverSeat(game);

  /* ---------------------------------------------------- 駕駛室 */
  const front = stage.layer('cab', { z: 10 }), desk = stage.layer('desk', { z: 20 });
  const side = createSideView({ stage, z: 5, view: VIEW });
  // 窗框照畫面寬度放大縮小：橫向看得到整個車頭窗，直向取中間、兩側另外貼窗柱
  const roof = front.actor('ride-train/cab-top', { land: ['C', 'T', 0, 0], z: 2, name: 'roof' }), sill = front.actor('ride-train/cab-dash', { land: ['C', 'B', 0, 0], z: 3, name: 'sill' });
  const pillars = [['L', 1], ['R', -1]].map(([edge, sign]) => front.actor('ride-train/pillar', { land: [edge, 'C', sign * -200, 0], port: [edge, 'C', sign * 34, -100], w: 118, h: { land: 720, port: 1700 }, z: 1, flip: sign < 0, name: 'pillar' }));
  function fitCab() {
    const v = stage.view, wide = v.land ? Math.max(1400, v.w + 60) : 1250, low = v.land ? wide : 2230;
    roof.resize(wide); roof.set({ x: v.w / 2, y: (v.land ? 66 : 96) + wide / 1536 * 114 });
    sill.resize(low); sill.set({ x: v.w / 2, y: v.h - DESK[v.land ? 'land' : 'port'] - low / 1536 * 768 * 0.07 });
    for (const p of pillars) v.land ? p.hide() : p.show();
  }
  fitCab(); stage.onLayout(fitCab);

  // 指針的轉軸在圖的哪裡由清單決定，轉軸要剛好落在錶的正中心
  const pin = (w, y) => y - ((art.lookup('ride-train/controls#needle')?.pivot?.[1] ?? 0.5) - 0.5) * w * 5;
  const gauge = desk.actor('ride-train/controls#gauge', { land: ['C', 'B', -90, -112], port: ['C', 'B', -55, -120], w: { land: 172, port: 160 }, z: 1, name: 'gauge' });
  const needle = desk.actor('ride-train/controls#needle', { land: ['C', 'B', -90, pin(32, -112)], port: ['C', 'B', -55, pin(30, -120)], w: { land: 32, port: 30 }, z: 2, live: true, rot: -115, name: 'needle' });
  const lever = createLever({ layer: desk, input, base: 'ride-train/controls#lever-base', ball: 'ride-train/controls#lever-ball', land: ['L', 'B', 170, -225], port: ['L', 'B', 120, -270], w: { land: 190, port: 190 }, ballWidth: 150, travel: { land: 220, port: 230 }, start: 2, onMove: watchLever, onRest: restLever, onTouch: () => hand.stop() });
  const knob = createKnob({ layer: desk, input, land: ['R', 'B', -190, -180], port: ['R', 'B', -150, -190], w: { land: 270, port: 245 }, onTurn: () => react(seat.door(), 'door') });
  const rope = createRope({ layer: desk, input, land: ['R', 'T', -170, 190], port: ['R', 'T', -110, 215], w: 150, onPull(v) { blown++; sfx.play(v > 0.8 ? 'whistle-long' : 'whistle-short'); fx.burst('smoke', stage.view.w * 0.5, stage.view.land ? 90 : 120, 6); rope.actor.glow(false); } });
  const alu = seatedCoach(coach, { layer: desk, land: ['C', 'B', 176, -181], port: ['C', 'B', -40, -340], w: { land: 262, port: 230 }, z: 1 });
  const jar = hud.stars(0, { land: ['L', 'T', 250, 80], port: ['L', 'T', 250, 80], small: true });
  lever.go(NOTCH[seat.lever], 0);

  let notch = 2, step = '', said = {}, served = 0, over = false, moving = false, blown = 0, shownNeedle = -115, since = 0, ropeShown = false;
  const speed = () => Math.abs(game.physics.v) * 3.6;

  /* ------------------------------------------------------ 拉桿 */
  /** 拖著走的時候，球一進到新的一格就有反應，不等放手。 */
  function watchLever(v) { const i = v < 0.28 ? 0 : v > 0.72 ? 2 : 1; if (i !== notch) { notch = i; act(i); } }
  function restLever(i) { if (i !== notch) { notch = i; act(i); } const want = NOTCH[seat.lever]; if (want !== i) lever.go(want); notch = want; }
  function act(i) { react(i === 0 ? seat.up() : i === 1 ? seat.middle() : seat.down(), 'lever'); }

  /** 規則回話之後，讓孩子看到、聽到發生了什麼。 */
  function react(result, from) {
    since = 0;
    if (result === 'go' || result === 'close-go') { if (result === 'close-go') shut(); moving = true; sfx.play('steam'); if (!said.first) { said.first = 1; sfx.play('whistle-short'); } }
    else if (result === 'coast') sfx.play('click-latch');
    else if (result === 'stop') { sfx.play('clunk'); point('left'); }
    else if (result === 'slow') { sfx.play('clunk'); said.slow = 1; }
    else if (result === 'locked') { sfx.play('knock'); (from === 'door' ? knob.actor : lever.actor).wiggle(); void voice.say('train/wait'); }
    else if (result === 'knock') { sfx.play('knock'); knob.actor.wiggle(1); void stage.wait(130).then(() => sfx.play('knock')); void voice.say('train/first-stop'); }
    else if (result === 'red') { lever.actor.wiggle(1); void voice.say('train/red'); }
    else if (result === 'open') open();
    else if (result === 'close') shut();
    else if (result === 'coach' && from === 'lever') lever.actor.wiggle(1, 3);
    if (from !== 'lever') { const want = NOTCH[seat.lever]; if (want !== notch) { notch = want; lever.go(want); } }
    plan(true);
  }

  /* ---------------------------------------------- 月台、朋友上車 */
  function open() {
    sfx.play('door-open'); knob.show(true); knob.actor.glow(false);
    if (Math.abs(game.distanceToStop()) > 12) return;
    // 停好的這一站是第幾站，前面看到的就是同樣那三位朋友
    side.open({ friends: [0, 1, 2].map(k => ((game.stopIndex + 1) * 3 + k) % 6 + 1), seconds: 3.7, onIn: n => { sfx.play(`star-${n}`, { volume: 0.5 }); } });
    ride.board(true); void stage.wait(700).then(() => voice.say('train/count-3'));
  }
  function shut() {
    sfx.play('door-close'); knob.show(false); side.close(); void stage.wait(420).then(() => ride.board(false));
    const earned = stationReward(served, game.stops.length); served = game.stops.length;
    if (earned) { progress.addStars('train', earned); void jar.fill(earned, knob.actor); }
    if (game.completed) void finish();
  }

  /* -------------------------------------------- 現在該做什麼 */
  const point = way => { if (!over) alu.lean(way); };
  /** 每換一件事才重新安排一次：哪個東西發光、阿路說什麼、小手怎麼示範。 */
  function plan(force = false) {
    if (over) return;
    const want = seat.next(), doors = game.controls.doors, light = game.nextSignal(), red = light && game.signalAspect(light) === 'red' && light.at - game.physics.s < 170;
    const next = want === 'door' ? (doors ? 'close' : 'open') : want === 'down' ? (red ? 'red' : 'stop') : want === 'up' ? (moving && !said.served ? 'again' : doors ? 'close-up' : 'go') : seat.boarding ? 'boarding' : seat.waitingLight ? 'light' : 'roll';
    if (next === step && !force) return; if (next === step) return; step = next;
    const up = () => hand.pull(lever.actor, 0, -200), down = () => hand.pull(lever.actor, 0, 190), turn = () => hand.turn(knob.actor, 150, 70);
    if (want === 'up') { const key = said.slow ? 'train/slow' : said.light ? 'train/green' : 'train/go'; said.slow = said.light = 0; coach.guide({ say: key, look: lever.actor, demo: up }); }
    else if (want === 'down') { coach.guide({ say: red ? 'train/red' : 'train/wave', look: lever.actor, demo: down, quick: true }); }
    else if (want === 'door') { coach.guide({ say: doors ? 'train/close' : 'train/open', look: knob.actor, demo: turn, quick: true }); }
    else { coach.quiet(); if (next === 'light') { said.light = 1; void voice.say('train/red'); } }
  }
  /** 剛開出去、還看不到月台的那幾秒，給他拉汽笛。 */
  function offerRope() { if (ropeShown || blown || step !== 'roll') return; ropeShown = true; rope.actor.glow(true); void voice.say('train/whistle'); void hand.pull(rope.actor, 0, 90); void stage.wait(5200).then(() => rope.actor.glow(false)); }

  /* ------------------------------------------------------ 每一格 */
  function frame(dt) {
    if (over && !game.completed) return;
    seat.hold(lever.touched && lever.value > 0.93);
    ride.tick(dt, h => { const auto = seat.tick(h); if (auto) helped(auto); });
    const angle = -115 + Math.min(230, speed() / 45 * 230); if (Math.abs(angle - shownNeedle) > 0.6) { shownNeedle = angle; needle.set({ rot: angle }); }
    if (over) return;
    const want = NOTCH[seat.lever]; if (!lever.touched && want !== notch) { notch = want; lever.go(want); }
    if (rope.pulled && Math.random() < dt * 9) fx.burst('smoke', stage.view.w * (0.3 + Math.random() * 0.4), 70, 1);
    since += dt; if (moving && step === 'roll' && since > 3.4) offerRope();
    if (said.slow && seat.still && step !== 'slow') plan(true);
    plan();
  }
  /** 阿路自己動手的時候。 */
  function helped(what) {
    if (what === 'help-stop') { point('left'); sfx.play('clunk'); void voice.say('any/help'); }
    else if (what === 'emergency') { sfx.play('boing'); void voice.say('train/brake'); if (!calm()) front.stage.root.animate([{ translate: '0 0' }, { translate: '0 9px' }, { translate: '0 -5px' }, { translate: '0 0' }], { duration: 320 }); }
    else if (what === 'released') { said.slow = 1; }
    else if (what === 'help-up') { void voice.say('any/help'); react(game.controls.doors ? 'locked' : 'go', 'coach'); }
    else if (what === 'help-door') { void voice.say('any/help'); void knob.actor.to({ rot: 180 }, 380, 'inOut').then(() => knob.actor.set({ rot: 0 })); game.controls.doors ? open() : shut(); }
    plan(true);
  }

  /* ------------------------------------------------------ 到站 */
  async function finish() {
    if (over) return; over = true; coach.quiet();
    const rating = lessonRating(game.score);
    progress.addStars('train', LESSON_BONUS); progress.best(`train:${trip.lesson}`, rating);
    const result = progress.finishJourney(trip.id, rating);
    sfx.play('whistle-long'); alu.clap(); await stage.wait(900);
    await celebrate({ mode: 'train', journeyId: trip.id, rating, stars: LESSON_BONUS, academy: result, say: result.counted ? 'train/done' : 'ride/not-yet' });
    go('island', { from: 'hub/train', journey: trip.id }, { via: 'cloud' });
  }

  const unbind = trainKeys(ctx, key => {
    if (over) return;
    switch (key) {
      case 'accelerate': case 'forward': case 'power': case 'release': act(0); break;
      case 'neutral': act(1); break;
      case 'coast': case 'brake': act(2); break;
      case 'doors': react(seat.door(), 'door'); break;
      case 'horn': blown++; rope.actor.glow(false); sfx.play('whistle-short'); break;
      case 'emergency':
        if (!game.controls.doors && !seat.still) {
          game.stopAssist = false;
          game.emergency(); seat.lever = -1; helped('emergency');
        }
        break;
    }
    const want = NOTCH[seat.lever];
    if (want !== notch) { notch = want; lever.go(want); }
  });
  return {
    enter() { ride.sound(); stage.every(frame); plan(); },
    freeze(on) { cab.freeze(on); },
    leave() { unbind(); cab.leave(); },
    debug: () => ({ trip: trip.id, state: game.getState(), next: seat.next(), lever: seat.lever, coach: seat.coach, step, notch, served, over, side: side.shown, ...ride.stats() }),
  };
}

// 每個小遊戲共同的骨架（規格 5.2）：
//   進場 → 阿路說一句、小手示範 → 玩 → 對了自動下一題（燈亮一盞）→ 三或五題 → 慶祝 → 回車廂
// 出題、算對錯、蓋章都用現有的規則檔；這裡只管「什麼時候做什麼」。
// 怎麼加一個新的小遊戲，看同資料夾的 README.md。
import { act, createRound, currentQuestion } from '../../games/math/room-play.js';
import { readRoom } from '../../games/math/room-store.js';
import { createSettle, hands, seeded, SETTLE } from './judge.js';

/** 接回做到一半的那一輪；沒有、或年齡改過了，就開新的一輪。 */
export function takeRound(game, level, held, seed) {
  if (held && held.game === game && held.level === level && !held.finished && !held.solved) return held;
  return createRound({
    game, level, recentQuestions: readRoom().recentQuestions, ...(seed ? { rng: seeded(seed) } : {}),
  });
}

/**
 * 一個小遊戲場景。ctx 是 create() 收到的那一包，build(table) 擺場景、回傳這個遊戲自己的動作：
 *   ask(q, { first, resume })  擺這一題，回傳 { say, params, look, demo, help }，給阿路和小手用
 *   judge(q)                   手停下來時現在算什麼：{ right } 對了，1.2 秒後叫它；{ short } 還做得完，5 秒後叫它；
 *                              都沒有就等下一個動作。ms 可以改等多久。
 *   win(q, { last })           做對的演出（車開走、窗簾拉開…），回傳 Promise
 *   help(q)                    卡住 20 秒：阿路幫他做一步
 *   hint(step, q)              做錯第 2、3、4 次時，場景要多亮什麼（可以不寫）
 *   debug()                    給測試看的（可以不寫）
 */
export function playGame(ctx, game, build) {
  const { stage, input, sfx, voice, coach, hud, progress, celebrate, go, params = {} } = ctx;
  const level = params.level || progress.level();
  const held = progress.heldRound(game);
  const round = takeRound(game, level, held, params.seed);
  const resumed = round === held;
  const settle = createSettle(ms => stage.wait(ms));
  const lamps = hud.lamps(round.questions.length);
  lamps.set(round.index);

  let q = currentQuestion(round), locked = true, step = 0, solved = 0;

  // 只是好玩的東西（吊車、海鷗、旗子）：點了有反應，但不搶正事的觸控範圍。
  const fun = [];
  input.ground(({ x, y }) => {
    const hit = fun.findLast(({ actor }) => { if (!actor.visible) return false; const r = actor.rect(); return Math.abs(x - r.x) < r.w / 2 && Math.abs(y - r.y) < r.h / 2; });
    if (!hit) return false;
    sfx.play(hit.sound); void hit.actor.wiggle(1, 4); hit.act?.(); return true;
  });

  const table = {
    ...ctx, game, level, round, hands: hands(level),
    /** 現在這一題。演出途中還是剛剛那一題，演完才換。 */
    get q() { return q; },
    /** 演出中，手指碰了也不算。 */
    get locked() { return locked; },
    /** 送一個動作進規則，回傳規則說的 kind。 */
    act: (type, value) => act(round, { type, value }).kind,
    say: (key, values, options) => voice.say(key, values, options),

    /** 登記一樣只是好玩的東西。 */
    fun(actor, sound = 'tap', react = null) { fun.push({ actor, sound, act: react }); return actor; },
    /** 手剛碰了東西：前面在等的不算。就算場景忘了再叫 check()，隔一下也會自己看一次，不會停在那裡。 */
    touched() { settle.after(SETTLE.again, check); },
    /** 手停了：問 toy.judge() 現在算什麼，開始等。每動一次叫一次。 */
    check,
    /** 做錯一次：回傳第幾段提示（1～4）。東西要自己彈回去，這裡只管阿路和提示。 */
    miss(target, line, values) {
      if (locked) return step;
      settle.after(SETTLE.again, check);
      step = coach.miss(target);
      if (line && step === 1) voice.say(line, values);      // 第二次起由阿路說方法、小手示範
      toy.hint?.(step, q);
      return step;
    },
    /** 演一段的時候先不收手指，演完再開。 */
    async hold(run) {
      if (locked) return;
      locked = true; coach.moved?.();
      try { await run(); } finally { locked = false; coach.moved?.(); }
    },
    complete() { if (!locked && round.solved) void next(); },
    /** 送出答案。對了就自己往下走，回傳 true；不對回傳 false，由場景演。 */
    pass(type, value) {
      if (locked || act(round, { type, value }).kind !== 'correct') return false;
      void next();
      return true;
    },
  };
  const toy = build(table);
  function check() {
    if (locked) return;
    const { right = null, short = null, ms = 0 } = toy.judge?.(q) || {};
    if (right) settle.after(ms || SETTLE.right, () => { if (!locked) right(); });
    else if (short) settle.after(ms || SETTLE.doable, () => { if (!locked) short(); });
    else settle.cancel();
  }

  /** 把這一題擺上去。第一題在蓋子掀開以前就擺好，掀開時不會空空的。 */
  function lay(extra) { q = currentQuestion(round); step = 0; locked = true; return toy.ask(q, extra); }
  async function open(laid) {
    const guide = await laid;
    locked = false;
    coach.guide(guide);
    [guide?.look].flat().forEach(a => a?.sway?.(true));               // 第一個要碰的東西輕輕晃
    coach.stuck(() => { if (!locked) { settle.cancel(); return toy.help(q); } });
    check();
  }
  const opening = lay({ first: true, resume: resumed });

  async function next() {
    locked = true;
    settle.cancel();
    coach.quiet();
    const at = round.index, done = q;
    // 規則先往下一題走、章先蓋好，演出途中離開也不會少一顆。
    const last = act(round, { type: 'next' }).kind === 'finished';
    const reward = last ? progress.finishRound(game, round.questions) : null;
    progress.keepRound(round);
    solved++;
    lamps.light(at);
    if (!last) coach.alu?.cheer(1080);
    await toy.win(done, { last });
    if (!last) return open(lay({ first: false, resume: false }));
    await celebrate({ game, stamps: reward.stamps });
    return go('mathtrain', { done: game });
  }

  return {
    enter() { void open(opening); },
    leave() { settle.cancel(); if (!round.finished) progress.keepRound(round); toy.leave?.(); },
    debug: () => ({
      game, level, index: round.index, total: round.questions.length, finished: round.finished, locked, step, solved,
      question: q, order: [...round.order], cargo: round.cargo, ...toy.debug?.(),
    }),
  };
}

// 阿路和提示的時間表（規格 2.4、2.5）：什麼時候說話、什麼時候小手示範、做錯四段、卡住代勞。
// 每個場景一份。場景每換一步叫一次 guide()，其他自己跑。
import { Actor } from './stage/actor.js';
import { art } from './stage/art.js';
import { bus } from './bus.js';

const SAY_AT = 1200, FIRST = 2500, AGAIN = 6000, STUCK = 20000;
const FILE = { idle: 'coach/coach-idle#idle', blink: 'coach/coach-idle#blink', ear: 'coach/coach-idle#ear', talk: 'coach/coach-talk#talk', side: 'coach/coach-talk#side', right: 'coach/coach-point#right', up: 'coach/coach-point#up', cheer: 'coach/coach-cheer#cheer', land: 'coach/coach-cheer#land', think: 'coach/coach-think#think', come: 'coach/coach-think#come', nap: 'coach/coach-sleep#nap', wake: 'coach/coach-sleep#wake', carry: 'coach/coach-carry#carry' };

/** 站在場景裡的阿路。say 的時候嘴巴會動，其他時候呼吸、眨眼、動耳朵。 */
export function createAlu(layer, { land, port, at, w = 290, h, z = 50, flip = false, name = 'alu', drive = false } = {}, voice) {
  const stage = layer.stage, base = drive ? 'coach/coach-drive#ahead' : FILE.idle, has = art.has('coach/coach-idle'), a = new Actor(layer, has || art.has('coach/coach-drive') ? `${base}-0` : 'coach/coach-idle', { land, port, at, w, h, z, flip, live: true, name, label: '阿路' });
  let mood = 'idle', busy = 0;
  const play = (key, opt) => { a.el.dataset.pose = key; return a.clip(FILE[key] || key, opt); };
  const rest = () => { if (a.gone) return; mood = 'idle'; if (drive) return play(base, { fps: 3 }); play('idle', { fps: 5 }); };
  const loop = () => { if (a.gone) return; if (mood === 'idle' && !drive && has) { const mine = busy; play(Math.random() < .7 ? 'blink' : 'ear', { fps: 9, loop: false, then: () => { if (mine === busy && mood === 'idle') rest(); } }); } stage.after(2600 + Math.random() * 3200, loop); };
  rest(); stage.after(1800, loop);
  Object.defineProperty(a, 'mood', {get:()=>mood});
  Object.assign(a, {
    rest,
    act(key, { ms = 0, fps = 9, loop: again = true } = {}) { busy++; const mine = busy; mood = key;
      // 同一手勢再做一次，從頭播放並更新收尾回呼。
      if (a.clipName === (FILE[key] || key)) { a.clipTimer?.(); a.clipTimer = null; }
      play(key, { fps, loop: again, then: () => { if (mine === busy) rest(); } }); if (ms) stage.after(ms, () => { if (mine === busy) rest(); }); return a; },
    /** 指著一樣東西：在左邊就翻過來。 */
    point_to(target, ms = 2600) { const p = a.point(), q = target?.point ? target.point() : target; if (!q) return a; const dx = q.x - p.x, dy = q.y - p.y; a.set({ flip: dx < 0 }); return a.act(dy < -Math.abs(dx) * 1.3 ? 'up' : 'right', { ms, fps: 8 }); },
    cheer(ms = 1500) { if (drive) return a.act('coach/coach-drive#clap',{ms,fps:6});
      const mine=++busy;
      a.clipTimer?.(); a.clipTimer=null;
      mood='cheer';
      play('cheer',{fps:9,loop:false,then:()=>{
        if (mine!==busy) return;
        play('land',{fps:5,loop:false,then:()=>{
          if (mine===busy) { mood='happy'; stage.after(Math.max(50,ms-1067),()=>{if (mine===busy) rest();}); }
        }});
      }});
      return a; }, think: (ms = 1500) => a.act('think', { ms, fps: 7 }), sleep: () => a.act('nap', { fps: 3 }), wake: () => a.act('wake', { fps: 7, loop: false }),
  });
  const off = voice?.onChange(on => { if (a.gone || stage.frozen) return; if (on && (mood === 'idle' || mood === 'talk') && !drive) { busy++; mood = 'talk'; play('talk', { fps: 9 }); } else if (!on && mood === 'talk') rest(); }); if (off) (a.onRemove ||= []).push(off);
  return a;
}

export function createCoach({ stage, input, voice, hand, progress, sfx, id = '' }) {
  let alu = null, plan = null, misses = 0, solve = null, timers = [], said = 0, demos = 0, mute = false, first = true, since = 0, touched = 0;
  const seenBefore = progress ? progress.shown(id) : 0, first1 = seenBefore >= 3 ? AGAIN : FIRST;
  const clear = () => { for (const off of timers.splice(0)) off(); };
  const later = (ms, fn) => timers.push(stage.after(ms, fn));
  function say(force, hint = false) {
    const step = plan, key = (hint && step?.help) || step?.say;
    if ((!key && !step?.text) || mute || (!force && said >= 2)) return;
    said++;
    const options = { force, demo: () => { if (step === plan && !stage.dead) demo(); } };
    if (key) void voice.say(key, step.params, options);
    else void voice.read(step.text, options);
  }
  const demo = () => { if (!plan?.demo || mute || stage.frozen) return; if (hand.busy) return;
    demos++;
    if (demos===2 && alu?.mood==='idle') alu.act('come',{ms:1300,fps:6});
    void plan.demo(); };
  function mark(on) { const list = [plan?.look].flat().filter(a => a?.glow && !a.gone); for (const a of list) a.glow(on); }
  function idle() {
    clear(); if (!plan || mute) return;
    const tick = n => () => { demo(); if (n === 1 && !voice.busy()) say(); later(AGAIN, tick(n + 1)); };
    later(demos ? AGAIN : first1, tick(0)); watch();
  }
  // 20 秒沒進展、示範也看過兩次才代勞；一直亂點、小手沒機會演的，最多等 45 秒。手指還按著就再等一下。
  function watch() {
    if (!solve) return; const left = Math.max(1000, STUCK - (performance.now() - since));
    later(left, function check() { const idleFor = performance.now() - touched, long = performance.now() - since > 45000; if ((demos < 2 && !long) || idleFor < 1500) return later(1500, check); help(); });
  }
  function help() { if (!solve || mute || stage.dead) return; const fn = solve; since = performance.now(); clear(); void voice.say('any/help', {}, { force: true }); alu?.act?.('come', { ms: 1400 }); stage.after(900, () => { if (stage.dead || mute) return; Promise.resolve(fn()).catch(error => console.error(error)); }); later(6000, () => { if (solve === fn) { since = performance.now(); idle(); } }); }
  const coach = {
    get alu() { return alu; },
    /** 把阿路放進場景。點他就把剛剛那句再說一次，順便示範。 */
    stand(opts = {}) { const layer = opts.layer || stage.layer('alu', { z: 300, parallax: opts.parallax ?? 0 }); alu = createAlu(layer, opts, voice); input.tap(alu, () => coach.repeat(), { sound: 'tap' }); return alu; },
    use(actor) { alu = actor; return actor; },
    repeat() { if (!plan) { void voice.say('home/idle'); return; } said = 0; alu?.point_to?.([plan.look].flat()[0]); say(true); stage.after(500, demo); idle(); },
    /** 換一步：say 台詞、look 亮起來的東西、demo 小手示範、help 第二次做錯時念的。 */
    guide({ say: line = null, text = null, params = {}, look = null, demo: show = null, help: tip = null, quick = false } = {}) {
      mark(false); hand.stop(); const step = plan = { say: line, text, params, look, demo: show, help: tip }; misses = 0; said = 0; demos = 0; mute = false; since = performance.now(); mark(true); clear();
      const wait = first && !quick ? SAY_AT : 260; if (first && progress && id) progress.shown(id, true); first = false;
      stage.after(wait, () => { if (plan === step && !mute) { say(); const a = [look].flat()[0]; if (a && alu?.point_to && !alu.gone) alu.point_to(a); } }); idle(); return coach;
    },
    /** 做錯一次。回傳第幾段（1～4），東西彈回去由場景自己做。 */
    miss(target) {
      misses++; const step = Math.min(4, misses); hand.stop(); sfx.play('boing'); if (step === 1) alu?.think?.(1400); else alu?.act?.('come',{ms:1400,fps:6}); progress?.miss?.(id);
      if (step === 2) { const step = plan; stage.after(350, () => { if (step === plan) say(true, true); }); if (target?.glow) { target.glow(true); stage.after(2600, () => { if (target !== plan?.look) target.glow(false); }); } }
      if (step >= 3) stage.after(900, demo); idle(); return step;
    },
    get misses() { return misses; },
    next() { misses = 0; since = performance.now(); idle(); },
    /** 20 秒沒進展、示範也看過兩次：叫 fn 把這一步做完。 */
    stuck(fn) { solve = fn; since = performance.now(); idle(); return coach; },
    /** 演出中：先不要念、不要示範。下一次 guide() 會自己打開。 */
    quiet() { mute = true; mark(false); clear(); hand.stop(); return coach; },
    /** 有進展了：重新算 20 秒。 */
    moved() { since = performance.now(); idle(); },
    say: (key, params, opt) => voice.say(key, params, opt),
    debug: () => ({ misses, said, demos, mute, plan: plan?.say || plan?.text || null, waiting: timers.length }),
    destroy() { off(); clear(); },
  };
  // 手指一碰就重新算「多久沒動」；真的碰到東西才算有進展。
  const off = bus.on('touch', ({ box, hit }) => { if (box?.stage !== stage) return; touched = performance.now(); if (hit) since = touched; idle(); });
  return coach;
}

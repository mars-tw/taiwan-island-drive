// 停一下：畫面凍在原地、暗一點，正前方立起一扇開著的大木門。點門回小島，點別的地方接著玩。
import { Actor } from './stage/actor.js';
import { createFx } from './stage/fx.js';
import { createInput } from './stage/input.js';
import { createStage } from './stage/stage.js';
import { createAlu } from './coach.js';
import { sfx } from './sound/sfx.js';

export function createRest(root, { voice, onOpen, onClose }) {
  let now = null;
  function build({ third, door, sleepy }) {
    const stage = createStage(root, { name: 'rest', index: 8500 }), input = createInput(stage); createFx(stage); stage.dim(.5, 220);
    const layer = stage.layer('rest', { z: 8100, parallax: 0 }); let finish = null; const done = new Promise(ok => { finish = ok; });
    const choose = async (what, a) => { if (!finish) return; const end = finish; finish = null; input.enable(false); voice.stop(); void a?.pop?.(); if (what === 'home') await stage.wait(160); else await stage.wait(260); end(what); };
    let gate = null, extra = null;
    if (door) { gate = new Actor(layer, 'common/rest#gate', { land: ['C', 'C', -230, 10], port: ['C', 'C', -150, -130], w: 320, h: 440, name: 'gate', label: '回小島', scale: .3, alpha: 0 }); void gate.to({ scale: 1, alpha: 1 }, 320, 'back'); gate.sway(true, { deg: 1.2, ms: 1100 }); input.tap(gate, a => choose('home', a), { sound: 'door-open' }); }
    if (door && third) { extra = new Actor(layer, `common/rest#${third}`, { land: ['C', 'C', 400, 80], port: ['C', 'C', 0, 280], w: 220, h: third === 'windmill' ? 308 : 198, name: third, label: third === 'windmill' ? '從頭開' : '飛回去降落', scale: .3, alpha: 0 }); void extra.to({ scale: 1, alpha: 1 }, 320, 'back'); if (third === 'windmill') extra.sway(true, { deg: 5, ms: 1300 }); input.tap(extra, a => choose('third', a)); }
    const alu = createAlu(layer, { land: door ? ['C', 'C', 110, 50] : ['C', 'C', 0, 40], port: door ? ['C', 'C', 180, -90] : ['C', 'C', 0, -20], w: 330, z: 5 }, voice); if (door && !sleepy) alu.set({ flip: true });
    const go = () => { if (!finish) return; if (sleepy) { alu.wake(); sfx.play('tap'); void voice.say('home/wake', {}, { force: true }); void choose('go'); } else void choose('go', alu); };
    input.tap(alu, go); input.ground(() => { go(); return true; });
    if (sleepy) { alu.sleep(); sfx.play('sleep'); } else { stage.after(260, () => { alu.act('come', { ms: 2200 }); void voice.say('rest/ask', {}, { force: true }); }); }
    input.enable(true); return { stage, done, choose, gate, extra, alu };
  }
  return {
    /** 回傳 'home' | 'go' | 'third'。sleepy 是從背景回來：阿路在打瞌睡，點一下就醒。 */
    async open({ third = null, door = true, sleepy = false } = {}) {
      if (now) return now.done; onOpen?.(); now = build({ third, door, sleepy }); const what = await now.done, stage = now.stage; now = null;
      if (what !== 'home') { stage.dim(0, 200); stage.destroy(); } else stage.after(900, () => stage.destroy()); onClose?.(what); return what;
    },
    get isOpen() { return !!now; }, get stage() { return now?.stage || null; },
    /** 停一下時再按一次返回鍵，就是點大門。沒有門的時候就是接著玩。 */
    back() { if (now) void now.choose(now.gate ? 'home' : 'go', now.gate); },
    freeze(on) { now?.stage.freeze(on); },
  };
}

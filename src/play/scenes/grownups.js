// 大人的門和辦公室。門：按住大銅鎖三秒，再用木頭轉輪轉出一題乘法的答案。每次進來都要重新開。
// 門後面是一面木板公布欄（../office.js），語言、聲音、年齡、駕駛、隱私、支援、授權都在那裡。
import { TEST } from '../flags.js';
import { Actor } from '../stage/actor.js';
import { art } from '../stage/art.js';
import { digits } from '../hud.js';

export const packs = ['grownups'], via = 'door', nap = false;
const HOLD = 3000, IDLE = 30000;
/** 兩位數乘一位數（12～19 乘 6～9）。random 給測試用。 */
export function makeQuestion(random = Math.random) { const a = 12 + Math.floor(random() * 8), b = 6 + Math.floor(random() * 4); return { a, b, answer: a * b }; }

export async function create({ stage, input, sfx, voice, hand, coach, go, troubles, params }) {
  const back = stage.layer('back', { z: 0, parallax: 0 }), front = stage.layer('front', { z: 5, parallax: 0 }), locked = !(TEST && params.open && params.open === globalThis.__playOpen);
  back.actor('grownups/door-bg', { fill: 'cover' });
  const lock = front.actor(art.has('grownups/lock') ? 'grownups/lock#closed' : '', { land: ['C', 'C', -250, 0], port: ['C', 'C', 0, -230], w: 360, h: 360, name: 'lock', label: '按住三秒', z: 4 });
  // 每按滿一秒亮一盞燈，鬆手就歸零。與題目沿用同一組燈。
  const lamps = [-1, 0, 1].map(i => lock.add(new Actor(front, 'common/hud#lamp-off', {
    name: 'hold-lamp', w: 92, h: 92, x: i * 105, y: 214, z: 5,
  })));
  const cancelFill = () => {
    for (const stop of filling || []) stop();
    filling = null;
    for (const lamp of lamps) lamp.art('common/hud#lamp-off');
  };
  const parts = []; let q = null, wheels = [], wrong = 0, turnId = 0, done = false, filling = null, opened = false, stopIdle = null;
  const rest = () => { stopIdle?.(); stopIdle = stage.after(IDLE, () => { if (!opened) void go('island', { at: params.at }); }); }; rest(); input.ground(() => { rest(); return false; });

  const hold = input.hold(lock, {
    sound: 'clunk',
    onDown() {
      rest();
      if (done || filling) return;
      hand.stop();
      filling = lamps.map((lamp, i) => stage.after(HOLD * (i + 1) / lamps.length, () => {
        lamp.art('common/hud#lamp-on');
        if (i === lamps.length - 1) unlock();
      }));
    },
    onUp() { if (done || !filling) return; cancelFill(); sfx.play('click-latch'); },
  });
  function unlock() {
    done = true; filling = null; hold(); sfx.play('door-open'); if (art.has('grownups/lock')) lock.art('grownups/lock#open'); void lock.wiggle(2, 6); stage.fx.burst('spark', lock, 20); coach.quiet(); ask();
  }
  // ---- 題目和三個轉輪
  function ask() {
    for (const p of parts.splice(0)) p.remove(); q = makeQuestion(); wrong = 0;
    const board = front.actor(art.has('common/hud#sign') ? '' : '', { land: ['C', 'C', 230, -150], port: ['C', 'C', 0, 66], w: 480, h: 120, name: 'question', z: 3 }); parts.push(board); board.skin?.remove(); board.el.setAttribute('aria-label', `${q.a} 乘 ${q.b}`);
    const text = [...`${q.a}`, '×', `${q.b}`]; let x = -150; for (const c of text) { if (c === '×') { const t = new Actor(front, '', { w: 70, h: 100, name: 'times' }); t.skin?.remove(); board.add(t); t.set({ x, y: 0 }); t.text('×', { size: 76, color: '#fff3d0' }); x += 80; } else { for (const d of digits(board, Number(c), { set: 'white', size: 104, x, y: 0 })) parts.push(d); x += 74; } }
    const eq = new Actor(front, '', { w: 60, h: 100, name: 'equals' }); eq.skin?.remove(); board.add(eq); eq.set({ x: x + 6, y: 0 }); eq.text('＝', { size: 64, color: '#fff' }); eq.words.style.textShadow = '0 3px 0 #16375f, 0 0 7px #16375f';
    wheels = [0, 1, 2].map(i => wheel(i)); for (const p of parts) { if (p.parent) continue; p.set({ alpha: 0 }); void p.to({ alpha: 1 }, 260); } hand.stop(); stage.after(1200, () => { if (!opened) void hand.drag(() => { const p = wheels[2].drum.point(); return { x: p.x, y: p.y + 60 }; }, () => { const p = wheels[2].drum.point(); return { x: p.x, y: p.y - 60 }; }); });
  }
  function wheel(i) {
    const pos = { land: ['C', 'C', 70 + i * 176, 70], port: ['C', 'C', -180 + i * 180, 270] }, has = art.has('grownups/dial'), drum = front.actor(has ? 'grownups/dial#drum' : 'grownups/dial', { ...pos, w: 154, h: 231, z: 2, name: `dial-${i}`, label: `轉輪 ${i + 1}` }), frame = has ? front.actor('grownups/dial#frame', { ...pos, w: 154, h: 231, z: 6, name: 'dial-frame' }) : null; parts.push(drum); if (frame) parts.push(frame);
    const w = { drum, value: 0, touched: false, faces: [] }; const show = dir => { for (const f of w.faces.splice(0)) f.remove(); w.faces = digits(drum, w.value, { set: 'wood', size: 112, y: 0 }); if (dir) for (const f of w.faces) { const to = f.state.y; f.set({ y: to + dir * 90 }); void f.to({ y: to }, 130, 'out'); } }; show(0);
    input.swipe(drum, { axis: 'y', far: 34, onSwipe(dir) { if (!dir || opened) return; rest(); w.touched = true; w.value = (w.value + (dir > 0 ? 1 : 9)) % 10; sfx.play('click-latch'); show(dir); check(); } }); return w;
  }
  /** 轉對自動開門；停三秒還不對算一次，三次換一題。 */
  function check() {
    const mine = ++turnId, value = () => wheels[0].value * 100 + wheels[1].value * 10 + wheels[2].value;
    if (value() === q.answer) { stage.after(420, () => { if (mine === turnId && value() === q.answer) void enterOffice(); }); return; }
    stage.after(3200, () => { if (mine !== turnId || opened || value() < 60) return; wrong++; sfx.play('boing'); for (const w of wheels) void w.drum.wiggle(1, 4); if (wrong >= 3) stage.after(500, ask); });
  }
  let office = null;
  async function enterOffice() {
    if (opened) return; opened = true; stopIdle?.(); hand.stop(); sfx.play('door-open'); input.only([]); for (const p of parts) if (!p.parent) void p.to({ alpha: 0 }, 180); void lock.to({ alpha: 0 }, 180);
    const { openOffice } = await import('../office.js'); if (stage.dead) return; back.actor('grownups/office', { fill: 'cover', z: 5, name: 'office' }); office = await openOffice({ stage, sfx, go, troubles }); input.only(null); front.el.style.zIndex = 1;
  }
  if (!locked) { done = true; lock.hide(); }
  return {
    enter() { if (!locked) return void enterOffice(); void voice.say('gate/kid', {}, { force: true }); stage.after(2600, () => { if (!done && !filling) void hand.hold(lock, HOLD); }); },
    back() { return office?.back() || false; },
    leave() { office?.close(); },
    debug: () => ({ question: q, done, opened, wrong, values: wheels.map(w => w.value) }),
  };
}

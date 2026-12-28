// 圓形車庫。收藏和看過的車沿用舊版識別碼，門上、車上、放大時看的是同一份插圖。
import { Actor } from '../stage/actor.js';
import { getLanguage } from '../../shared/i18n.js';
import { appUrl } from '../../shared/paths.js';
import { DOORS, cardPath, describe, titleOf, trainsIn } from '../train-cards.js';

export { titleOf, trainsIn };
export const packs = ['roundhouse', 'coach', 'ride-flight/controls'];
export const via = 'door', needs = ['roundhouse/back', 'roundhouse/props'];
const P = 'roundhouse/props#', STEP = 360 / DOORS.length;

// 相框留在車廂上，只解碼附近的圖。門牌與放大圖也使用同一個離線路徑。
function picture(frame, id) {
  if (!frame.image) {
    const image = document.createElement('img');
    image.alt = '';
    image.draggable = false;
    image.style.cssText = 'position:absolute;left:4%;top:5%;width:92%;height:90%;object-fit:cover';
    frame.el.prepend(image);
    frame.image = image;
  }
  if (frame.showing !== id) {
    frame.image.src = appUrl(cardPath(id));
    frame.showing = id;
  }
}

export function layoutFor({ w, h, land, safe }) {
  const width = w - safe.l - safe.r, height = h - safe.t - safe.b;
  const mid = safe.l + width / 2;
  const rail = safe.t + (land ? height * .79 : Math.min(height - 280, height * .755));
  const scale = Math.min(land ? 1.18 : 1.44, (rail - safe.t - (land ? 202 : 588)) / 390);
  const stride = land ? Math.min(160, (width - 172) / 8) : Math.min(206, width / 4);
  return {
    rail, scale, mid, gap: scale * 436,
    door(i) {
      return land ? { x: mid + 76 + (i - 3.5) * stride, y: safe.t + 94 }
        : { x: mid + (i % 4 - 1.5) * stride, y: safe.t + (i < 4 ? 256 : 462) };
    },
  };
}

export async function create({ stage, input, sfx, fx, voice, coach, hand, hud, progress }) {
  const back = stage.layer('back', { z: 0, parallax: 0 });
  const row = stage.layer('row', { z: 3, parallax: 0 });
  const front = stage.layer('front', { z: 8, parallax: 0 });
  const top = stage.layer('top', { z: 8100, parallax: 0 });
  const en = getLanguage() === 'en', nameOf = x => titleOf(x, getLanguage());
  const wall = back.actor('roundhouse/back', { w: 1600, name: 'wall' });
  let layout = layoutFor(stage.view), at = -1, cars = [], index = 0, big = null, turning = false;
  coach.stand({ land: ['R', 'B', -112, -116], port: ['R', 'B', -112, -155], w: { land: 206, port: 256 } });

  const pit = front.actor('', { land: ['C', 'B', 0, -78], port: ['C', 'B', -100, -146],
    w: 420, h: 420, name: 'pit' });
  pit.set({ sy: .5 });
  const table = pit.add(new Actor(front, P + 'table', {
    w: { land: 342, port: 476 }, h: { land: 342, port: 476 },
    name: 'table', label: en ? 'Turntable' : '轉車台', live: true,
  }));
  const doors = DOORS.map(([id, zh, english, sample], i) => {
    const label = en ? english : zh;
    const a = back.actor(P + 'door', { w: 136, name: `door-${id}`, label, z: 2 });
    input.tap(a, () => turnTo(i));
    const preview = a.add(new Actor(back, P + 'frame', { w: 102, h: 78, z: 3, y: -1 }));
    picture(preview, sample);
    hud.sign(a, label, { y: 66, w: 122, size: en ? 24 : 32 });
    return a;
  });

  function layoutRoom() {
    const v = stage.view;
    layout = layoutFor(v);
    // 背景圖的鋼軌在 y=62%，先把它對到車輪，再放大到不會露出邊界。
    const h = Math.max(v.h + 24, (v.w + 24) / 1.5, (layout.rail + 12) / .62, (v.h - layout.rail + 12) / .38);
    wall.resize(h * 1.5, h);
    wall.set({ x: v.w / 2, y: layout.rail - .12 * h });
    doors.forEach((a, i) => a.set(layout.door(i)));
    place();
  }
  const turn = input.turn(table, {
    step: STEP, start: 0, tap: -STEP,
    onEnd(deg) {
      const i = (Math.round(-deg / STEP) % DOORS.length + DOORS.length) % DOORS.length;
      if (!turning) void openDoor(i);
      else turn.set(-at * STEP, 160);
    },
  });
  function turnTo(i) {
    if (turning || big) return;
    turn.set(-i * STEP, 320);
    void openDoor(i);
  }
  function guide() {
    const c = cars[index];
    if (!c?.train) {
      coach.guide({ say: 'shed/none', look: doors[0], demo: () => hand.tap(doors[0]) });
      coach.stuck(() => turnTo(0));
      return;
    }
    coach.guide({ text: en ? 'Tap a train to see it up close.' : '點一下火車，放大看看。', look: c.frame, demo: () => hand.tap(c.frame) });
    coach.stuck(() => zoom(c));
  }
  async function openDoor(i, initial = false) {
    if (turning || big) return;
    if (i === at) { guide(); return; }
    turning = true;
    at = i;
    coach.quiet();
    doors.forEach((d, k) => d.art(k === i ? P + 'door-open' : P + 'door'));
    if (!initial) { sfx.play('clunk'); void doors[i].pop(1.03); }
    const old = cars;
    cars = [];
    for (const c of old) {
      if (!c.visible || initial) { c.remove(); continue; }
      c.enabled = false;
      void c.to({ x: c.state.x - stage.view.w }, 270, 'in').then(() => c.remove());
    }
    if (old.length) { sfx.play('steam'); await stage.wait(210); }
    if (stage.dead) return;
    const stars = progress.album().stars;
    const list = trainsIn(DOORS[i][0], stars);
    index = 0;
    cars = (list.length ? list : [null]).map((x, k) => makeCar(x, k, stars));
    place(initial ? 0 : 420, initial ? 0 : stage.view.w);
    turning = false;
    if (initial) {
      coach.guide({ say: 'shed/turn', look: table, demo: () => hand.turn(table, 90, 124) });
      coach.stuck(() => zoom(cars[0]));
    } else {
      sfx.play('whistle-short');
      guide();
    }
  }

  function makeCar(x, k, stars) {
    const a = row.actor(P + 'flatcar', { w: 420, name: x ? `train-${x.id}` : 'empty',
      label: x ? nameOf(x) : en ? 'Find a favourite' : '去挑一台', live: true });
    a.train = x;
    a.index = k;
    a.frame = a.add(new Actor(row, P + 'frame', { w: 340, h: 268, z: 3, y: -190 }));
    a.lamp = a.add(new Actor(row, P + (x && stars.includes(x.id) ? 'lamp-on' : 'lamp-off'),
      { w: 76, z: 5, x: 128, y: -52 }));
    const tag = a.add(new Actor(row, 'common/hud#sign', { w: 250, h: 74, z: 4, x: -26, y: -44 }));
    const label = x ? nameOf(x) : en ? 'Pick one' : '去挑一台';
    tag.text(label, { size: label.length > 6 ? 28 : 34, color: '#4a2a0c' });
    if (x?.inside) a.add(new Actor(row, P + 'seat', { w: 66, z: 5, x: -140, y: -282 }));

    // 圖片本身和車架都能點、能滑。以前只有車輪那條窄帶能打開介紹。
    input.swipe(a, {
      area() {
        const r = a.rect(), p = a.frame.rect();
        const y1 = p.y - p.h / 2, y2 = r.y + r.h / 2;
        return { x: r.x, y: (y1 + y2) / 2, w: r.w, h: y2 - y1 };
      },
      onMove(dx) { if (!big && !turning) place(0, Math.max(-layout.gap, Math.min(layout.gap, dx))); },
      onSwipe(d, how) {
        if (big || turning || a.gone || !a.enabled) return;
        if (how.tapped) {
          place();
          if (x) zoom(a);
          else turnTo(0);
        } else {
          const next = Math.max(0, Math.min(cars.length - 1, index + d));
          if (index !== next) { index = next; sfx.play('couple'); guide(); }
          place(220);
        }
      },
    });
    return a;
  }

  function place(ms = 0, offset = 0) {
    const { mid, rail, scale, gap } = layout;
    const base = mid - (cars.length > 1 && stage.view.land ? gap / 2 : 0);
    for (const c of cars) {
      const x = base + (c.index - index) * gap, y = rail - 68 * scale;
      const near = Math.abs(x - mid) <= stage.view.w / 2 + gap * 1.6;
      const wasHidden = !c.visible;
      c.el.style.visibility = near ? '' : 'hidden';
      if (!near) {
        if (c.frame.image) { c.frame.image.remove(); c.frame.image = null; c.frame.showing = undefined; }
        continue;
      }
      picture(c.frame, c.train?.id || null);
      if (wasHidden || (ms && offset)) c.set({ x: x + offset, y, scale });
      if (ms) void c.to({ x, y, scale }, ms, 'out');
      else c.set({ x: x + offset, y, scale });
    }
  }

  function zoom(c) {
    if (big || !c?.train || c.gone || turning) return;
    coach.quiet();
    index = c.index;
    place(160);
    const x = c.train;
    progress.albumSeen(x.id);
    stage.dim(.54, 180);
    const f = top.actor(P + 'frame', { land: ['C', 'C', 0, -66], port: ['C', 'C', 0, -64],
      w: 654, h: 512, z: 2, name: 'big-frame', label: nameOf(x), scale: .8 });
    picture(f, x.id);
    const tag = f.add(new Actor(top, 'common/hud#sign', { w: 380, h: 108, z: 4, x: -90, y: 286 }));
    tag.text(nameOf(x), { size: nameOf(x).length > 6 ? 39 : 48, color: '#4a2a0c' });
    const lamp = f.add(new Actor(top, P + (progress.album().stars.includes(x.id) ? 'lamp-on' : 'lamp-off'),
      { w: 148, z: 5, name: 'star-lamp', label: en ? 'Favourite' : '喜歡', x: 194, y: 286 }));
    if (!progress.album().stars.length) lamp.glow();
    const tell = () => void voice.read(describe(x, getLanguage()), {
      demo() { if (big?.c === c) void lamp.pop(1.12); },
    });
    function step(d) {
      const next = cars[c.index + d];
      if (!d || !next || big?.c !== c) return;
      closeBig(false);
      zoom(next);
    }
    const offs = [
      input.tap(lamp, () => {
        if (big?.c !== c) return;
        const on = progress.albumStar(x.id), id = P + (on ? 'lamp-on' : 'lamp-off');
        lamp.glow(false); lamp.art(id); c.lamp.art(id);
        if (on) { sfx.play('star-3'); fx.burst('star', lamp, 10); }
        else sfx.play('click-latch');
      }, { priority: .4 }),
      input.swipe(f, { onSwipe(d, how) { if (how.tapped) tell(); else step(d); } }),
      input.ground(() => { closeBig(); return true; }),
    ];
    const buttons = [f, lamp];
    for (const d of [-1, 1]) {
      if (!cars[c.index + d]) continue;
      const a = f.add(new Actor(top, 'ride-flight/controls#arrow', {
        name: d < 0 ? 'prev-train' : 'next-train', w: 146, rot: d * 90, z: 4,
        label: d < 0 ? en ? 'Previous' : '上一台' : en ? 'Next' : '下一台',
        land: [0, 0, d * 436, 30], port: [0, 0, d * 210, 464],
      }));
      buttons.push(a);
      offs.push(input.tap(a, () => step(d)));
    }
    big = { f, offs, c };
    input.only([...buttons, ...[...stage.actors].filter(a => a.name === 'house')]);
    void f.to({ scale: 1 }, 220, 'back');
    tell();
  }

  function closeBig(refresh = true) {
    if (!big) return false;
    const { f, offs } = big;
    big = null;
    for (const off of offs) off();
    voice.stop();
    input.only(null);
    if (refresh) {
      stage.dim(0, 160);
      void f.to({ scale: .8, alpha: 0 }, 150).then(() => f.remove());
      if (DOORS[at][0] === 'stars') {
        const stars = progress.album().stars;
        if (cars.some(c => !stars.includes(c.train?.id))) {
          const current = at;
          at = -1;
          void openDoor(current);
        }
      }
    } else f.remove();
    return true;
  }
  layoutRoom();
  stage.onLayout(layoutRoom);
  return {
    enter() { void openDoor(0, true); },
    back: closeBig,
    debug: () => ({ at, cars: cars.length, big: big?.c.train.id || null, shift: -index * layout.gap }),
  };
}

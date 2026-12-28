// 阿路的背包：攤在草地上，學生證、山海地圖、貼紙簿、舊鐵盒，點了就放大在眼前。
import { Actor } from '../stage/actor.js';
import { art } from '../stage/art.js';
import { digits } from '../hud.js';
import { fits, WAGONS } from '../toys/wagons.js';
import { ALL_GAMES } from '../progress.js';

export const packs = ['ride-flight/controls', 'backpack', 'coach', 'island/backpack', 'island/stickers', 'island/vehicles'], via = 'door', needs = ['backpack/back', 'backpack/props', 'backpack/tall'];
const MODES = ['train', 'car', 'flight'], VEHICLE = { train: 'island/vehicles#train', car: 'island/vehicles#car', flight: 'island/vehicles#plane' }, P = 'backpack/props#', TALL = 'backpack/tall#';
const CHAPTER = { math: { scene: 'mathtrain', params: { game: 'dispatch', academy: true }, art: 'island/stickers#dispatch' }, 'train-1': { scene: 'hub/train', art: VEHICLE.train }, 'car-1': { scene: 'hub/car', art: VEHICLE.car }, 'flight-1': { scene: 'hub/flight', art: VEHICLE.flight } };

export async function create({ stage, input, sfx, fx, voice, coach, hand, progress, go, params }) {
  const ground = stage.layer('ground', { z: 0, parallax: 0 }), things = stage.layer('things', { z: 2, parallax: 0 }), top = stage.layer('top', { z: 40, parallax: 0 });
  ground.actor('backpack/back', { fill: 'cover' }); const legacy = progress.legacy(), stamps = progress.stamps(), empty = !Object.keys(stamps).length;
  things.actor('island/backpack#open', { land: ['C', 'C', -420, -30], port: ['C', 'T', -158, 352], w: { land: 330, port: 332 }, z: 1 });
  coach.stand({ land: ['R', 'B', -141, -176], port: ['R', 'B', -120, -170], w: 280, z: 5 });
  const LAY = { card: [[-140, 60, 230], [155, -275, 288], -7], book: [[110, 40, 220], [-157, 28, 312], 5], map: [[330, 0, 240], [151, 148, 311], -4], tin: [[90, 250, 170], [-158, 379, 265], 3] }, items = {};
  for (const [name, [l, p, rot]] of Object.entries(LAY)) { if (name === 'tin' && !legacy.any) continue; const a = items[name] = things.actor(P + name, { land: ['C', 'C', l[0], l[1]], port: ['C', 'C', p[0], p[1]], w: { land: l[2], port: p[2] }, rot, z: 3, name, label: name }); input.tap(a, () => show(name), { sound: 'paper' }); }

  // 票夾正面直接放三個交通工具，讓孩子看得出是交通工具的集章卡。
  for (const [i, mode] of MODES.entries()) {
    const badge = new Actor(things, VEHICLE[mode], { w: 61, h: 58 });
    items.card.add(badge); badge.set({ x: (i - 1) * 62, y: 2 });
  }
  // 沒有舊鐵盒時，草地上放三張可直接拿起來玩的貼紙。橫向和鐵盒存檔維持原位。
  if (!legacy.any) {
    const picks = [...new Set([...Object.keys(stamps).filter(g=>ALL_GAMES.includes(g) && fits(g,progress.level())), 'count','cargo','order'])].slice(0,3);
    picks.forEach((game,i)=>{
      const a=things.actor('island/stickers#'+game, {
        land:['C','B',-400+i*140,-145],port:['L','B',97+146*i,-228+(i===1?-42:0)],
        w:134,h:146,name:'play-'+game,label:voice.text('name/'+game),z:4,rot:[-12,5,-8][i],
      });
      input.tap(a,()=>void go('mathtrain',{game}),{sound:'paper'});
    });
  }
  let open = null; const view = { parts: [], offs: [] };
  const add = (id, o) => { const a = top.actor(id, o); view.parts.push(a); return a; }, on = off => { view.offs.push(off); return off; };
  function shut() { if (!open) return false; open = null; for (const off of view.offs.splice(0)) off(); for (const a of view.parts.splice(0)) void a.to({ alpha: 0, scale: a.state.scale * .8 }, 160).then(() => a.remove()); stage.dim(0, 180); input.only(null); sfx.play('paper'); guide(); return true; }
  function show(name) { if (open) shut(); open = name; coach.quiet(); voice.stop(); stage.dim(.45, 200); top.el.style.zIndex = 8100; ({ card, map, book, tin })[name](); for (const a of view.parts) { if (a.parent) continue; const to = a.state.scale; a.set({ scale: to * .7 }); void a.to({ scale: to }, 260, 'back'); } }
  const only = (...list) => { input.only([...list.flat(), ...[...stage.actors].filter(a => a.name === 'house')]); view.offs.push(input.ground(() => { shut(); return true; })); };

  // ---- 學生證：三面，左右撥就翻面。每面四個停靠點
  let face = Math.max(0, MODES.indexOf(params.mode));
  function card() {
    const mode = MODES[face], list = progress.journeys(mode), land = stage.view.land, W = land ? 1000 : 680, H = land ? 625 : 850, c = add((land ? P : TALL) + 'card', { land: ['C', 'C', 20, 10], port: ['C', 'C', 0, 40], w: W, h: H, z: 1, name: 'big-card' });
    const v = new Actor(top, VEHICLE[mode], { w: 230, h: 230 }); c.add(v); v.set(land ? { x: -W * .33, y: -H * .13 } : { x: 0, y: -H * .28 }); const pin = [];
    list.forEach((j, i) => {
      const s = new Actor(top, j.rating ? `${P}stamp-${mode}` : `${P}dent`, { w: 150, name: `stop-${i + 1}`, label: j.name }); c.add(s); s.set(land ? { x: -W * .3 + i * 200, y: [150, 118, 10, -40][i] } : { x: i % 2 ? 130 : -130, y: 30 + Math.floor(i / 2) * 210 });
      for (let k = 0; k < 3; k++) { const st = new Actor(top, k < j.rating ? 'common/hud#star' : 'common/hud#star-off', { w: 50 }); s.add(st); st.set({ x: (k - 1) * 46, y: 84 }); }
      if (j.open) { pin.push(s); on(input.tap(s, () => { sfx.play('stamp'); void go(`hub/${mode}`, { journey: j.id }); }, { priority: .3 })); if (!j.rating) s.glow(true); } else s.set({ alpha: .55 });
    });
    on(input.swipe(c, { onSwipe(d) { if (!d) return; face = (face + d + 3) % 3; for (const off of view.offs.splice(0)) off(); for (const a of view.parts.splice(0)) a.remove(); sfx.play('paper'); card(); } })); only(c, pin); void voice.say('bag/card');
  }
  // ---- 山海地圖：四章連成一條路，走過的有腳印，下一站在發光
  function map() {
    const land = stage.view.land, W = land ? 1080 : 690, H = land ? 619 : 862, m = add((land ? P : TALL) + 'map', { land: ['C', 'C', 10, 10], port: ['C', 'C', 0, 10], w: W, h: H, z: 1, name: 'big-map' }), spots = land ? [[-.274, .088], [-.104, -.035], [.115, .126], [.285, -.078]] : [[-.21, .195], [.08, .1], [-.207, -.11], [.19, -.26]], hot = [];
    progress.chapters().forEach((c, i) => {
      const [x, y] = spots[i], s = new Actor(top, CHAPTER[c.id].art, { w: 116, h: 116 * (c.id === 'math' ? 1.17 : 1), name: `chapter-${i + 1}`, label: c.id }); m.add(s); s.set({ x: x * W, y: y * H, alpha: c.done || c.next ? 1 : .45 }); if (c.next) s.glow(true);
      if (i && (c.done || c.next)) for (let k = 1; k <= 3; k++) { const f = new Actor(top, `${P}foot`, { w: 30 }); m.add(f); const [px, py] = spots[i - 1]; f.set({ x: (px + (x - px) * k / 4) * W, y: (py + (y - py) * k / 4) * H, rot: Math.atan2((y - py) * H, (x - px) * W) * 180 / Math.PI + 90 }); }
      hot.push(s); on(input.tap(s, () => { const q = CHAPTER[c.id]; if (!c.done && !c.next) { void s.wiggle(1); return; } void go(q.scene, q.params || { journey: c.id, academy: true }); }, { priority: .3 }));
    }); only(hot); void voice.say('bag/map');
  }
  // 一次看兩節車廂。三頁各九張，沒拿到的貼紙也能點進去玩。
  let leaf = 0;
  function book() {
    const land = stage.view.land, W = land ? 1040 : 690, H = land ? 628 : 862;
    const b = add((land ? P : TALL) + 'page', { land: ['C', 'C', 0, 10], port: ['C', 'C', 0, 20], w: W, h: H, z: 1, name: 'big-book' });
    const buttons = [], pages = Math.ceil(WAGONS.length / 2);
    function turn(d) {
      if (!d) return;
      leaf = (leaf + d + pages) % pages;
      for (const off of view.offs.splice(0)) off();
      for (const item of view.parts.splice(0)) item.remove();
      sfx.play('paper');
      book();
    }
    const pair = WAGONS.slice(leaf * 2, leaf * 2 + 2);
    let index = 0;
    pair.forEach(({ games }, side) => games.forEach((game, j) => {
      const n = stamps[game] || 0, allowed = fits(game, progress.level());
      const sticker = b.add(new Actor(top, 'island/stickers#' + game, {
        w: land ? 143 : 162, name: 'sticker-' + game, label: voice.text('name/' + game),
        alpha: n ? 1 : allowed ? .54 : .22,
      }));
      const five = games.length === 5;
      const dx = j === 4 ? 0 : (j % 2 ? 111 : -111);
      const dy = j === 4 ? 0 : (j < 2 ? -1 : 1) * (five ? 140 : 120);
      sticker.set(land ? { x: (side ? 250 : -250) + dx, y: dy } :
        { x: (index % 3 - 1) * 188, y: (Math.floor(index / 3) - 1) * 221 });
      index++;
      if (n) digits(sticker, Math.min(99, n), { set: 'tag', size: 58, x: 50, y: 58 });
      buttons.push(sticker);
      on(input.swipe(sticker, { priority: .3, sound: null, onSwipe(d, how) {
        if (!how.tapped) return turn(d);
        if (!n && allowed) return void go('game/' + game);
        void sticker.nod(30);
        if (n) { sfx.play('stamp'); fx.burst('spark', sticker, 8); }
        void voice.say('name/' + game, {}, { force: true });
      } }));
    }));
    for (const d of [-1, 1]) {
      const arrow = b.add(new Actor(top, 'ride-flight/controls#arrow', {
        name: d < 0 ? 'prev-leaf' : 'next-leaf', label: d < 0 ? '上一頁' : '下一頁',
        w: 120, h: 120, rot: d * 90, z: 6, land: [0, 0, 550 * d, 0], port: [0, 0, 162 * d, 512],
      }));
      buttons.push(arrow);
      on(input.tap(arrow, () => turn(d), { sound: null, priority: .4 }));
    }
    on(input.swipe(b, { onSwipe: turn, sound: null }));
    only(b, buttons);
  }
  // ---- 舊鐵盒：搖一搖，小小列車長的紀念品滾出來
  function tin() {
    const t = add(P + 'tin', { land: ['C', 'C', 0, 60], port: ['C', 'C', 0, 120], w: 340, z: 3, name: 'big-tin' }); let out = 0; const list = [...Array(Math.min(legacy.souvenirs.length, 12)).keys()], land = stage.view.land;
    const shake = () => { void t.wiggle(3, 7); sfx.play('coin'); if (art.has(P + 'tin-open')) t.art(P + 'tin-open'); for (let k = 0; k < 3 && out < list.length; k++, out++) { const i = out, a = Math.PI * (1.1 + .8 * (i + .5) / Math.max(1, list.length)), r = land ? 330 : 290, p = t.goal(), s = add(i % 3 === 0 ? 'party/star#badge' : i % 3 === 1 ? 'party/star#medal' : 'party/star#ribbon', { x: p.x, y: p.y, w: 104, z: 4, name: 'souvenir' }); s.set({ x: p.x, y: p.y, scale: .3 }); void s.to({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * .8, scale: 1, rot: (i % 5 - 2) * 9 }, 420, 'back'); on(input.tap(s, () => { void s.nod(30); sfx.play('bell'); }, { priority: .3 })); } input.only([t, ...view.parts, ...[...stage.actors].filter(a => a.name === 'house')]); };
    on(input.tap(t, shake)); void voice.say('bag/tin'); digits(t, legacy.trips, { set: 'wood', size: 70, y: 150 }); only(t);
  }
  function guide() { const look = empty ? items.map : items.book; coach.guide({ say: empty ? 'bag/empty' : 'bag/open', look, demo: () => hand.tap(look) }); coach.stuck(() => show(empty ? 'map' : 'book')); }
  stage.onLayout(() => { if (open) { const name = open; shut(); show(name); } });
  return { enter() { if (params.page && LAY[params.page]) return show(params.page); guide(); }, back: shut, debug: () => ({ open, face, leaf, empty }) };
}

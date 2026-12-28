// 小火車工坊。桌上接車，作品簿秀出孩子選的路和車，兩邊互不覆蓋。
import { getLanguage } from '../../shared/i18n.js';
import { appUrl } from '../../shared/paths.js';
import { scenery } from '../toys/scenery.js';
import { BADGES, COLORS, PLACES, CAPACITY, workshop, fileTrain, buildTrack } from '../toys/studio.js';

export const packs = [
  'game-order', 'coach', 'coach/coach-cheer', 'backpack/props', 'island/stickers-s',
  'island/acts', 'island/rail', 'island/rail-bits', 'island/plants', 'island/animal-gull',
];
export const via = 'train';

const P = 'game-order/props#';
const FLAG = P + 'flag', BOOK = 'backpack/props#book';
const PARTS = {
  stop: 'island/rail-bits#stop', bridge: 'island/rail-bits#bridge',
  tunnel: 'island/rail-bits#tunnel', cherry: 'island/plants#cherry',
  duck: 'island/acts#duck-0', butterfly: 'island/acts#butterfly-0',
  flower: 'island/acts#bloom-3', star: 'common/hud#star',
};
const LABELS = {
  stop: ['月台', 'Station'], bridge: ['木橋', 'Bridge'], tunnel: ['山洞', 'Tunnel'], cherry: ['櫻花樹', 'Cherry tree'],
  duck: ['小鴨', 'Duck'], butterfly: ['蝴蝶', 'Butterfly'], flower: ['小花', 'Flower'], star: ['星星', 'Star'],
  red: ['紅色', 'Red'], orange: ['橘色', 'Orange'], green: ['綠色', 'Green'], blue: ['藍色', 'Blue'], purple: ['紫色', 'Purple'],
};
const TOOLS = [
  ['track', 'tracks', '鋪路', 'Track'], ['cars', 'order', '接車', 'Cars'], ['paint', 'mosaic', '塗色', 'Paint'],
];
const trainArt = color => P + 'car-' + color + '-0';
const template = i => ({ badge: BADGES[i], color: COLORS[(i + 1) % COLORS.length] });

export function create({ stage, input, fx, voice, coach, hand, sfx, progress, params = {} }) {
  const en = getLanguage() === 'en', say = (zh, english) => en ? english : zh;
  const label = name => say(...LABELS[name]);
  const raw = progress.studio();
  const writable = !(raw?.v > 1);
  let book = workshop(raw);
  const draft = book.draft;
  let mode = 'track', selected = 0, railSlot = 0, page = book.latest;
  let screen = params.show && book.gallery.length ? 'show' : 'edit', replace = null;
  let entered = false, offRide, offGuide, notice, playTime = 0, fresh = false, error = false;
  const tried = new Set();
  const { front } = scenery(stage, 'game-order', {
    line: .23, far: .68,
    land: v => ({ up: (v.h - v.safe.t - v.safe.b) * .46 }),
    port: v => ({ up: (v.h - v.safe.t - v.safe.b) * .64 }),
  });
  const desk = stage.layer('workshop', { z: 20, parallax: 0 });
  const alu = coach.stand({ land: ['L', 'T', 110, 290], port: ['L', 'T', 254, 100], w: { land: 164, port: 130 } });
  let parts = [], pos, guide, tools, choices, targets;
  const put = (id, opts, layer = desk) => {
    const actor = layer.actor(id, opts);
    parts.push(actor);
    return actor;
  };
  const rail = (path, width) => parts.push(fx.rail(front, path, { width, z: 3 }));
  const attach = (base, art, x, y, w) => base.add(put(art, { x, y, w, z: 8 }));
  const plank = (name, x, y, w, text, onTap, icon, lit = false) => {
    const a = put('', { name, x, y, w, h: 102, z: 15 });
    a.el.style.background = 'center / 100% 100% no-repeat url("' + appUrl('play/places/plank' + (lit ? '-on' : '') + '.webp') + '")';
    a.el.style.filter = 'drop-shadow(0 3px 2px #102e4a40)';
    if (icon) attach(a, icon, -w / 2 + 38, 0, 83);
    a.text(text, { size: Math.min(38, (w - (icon ? 94 : 48)) / (text.length * (en ? .58 : 1))), color: '#45270c' });
    if (icon) a.words.style.paddingLeft = '30%';
    if (onTap) { a.label(text); input.tap(a, onTap); }
    return a;
  };

  function layout() {
    const { w, h, safe, land } = stage.view;
    const sw = w - safe.l - safe.r, sh = h - safe.t - safe.b;
    const mid = safe.l + sw / 2, center = safe.t + sh / 2, floor = safe.t + sh;
    const x = mid + (land ? 72 : 0);
    const trackY = land ? floor - 300 - (sh - 720) * .44 : floor - 620 - (sh - 1280) * .45;
    return { w, land, mid, x, sw, sh, center, floor, top: safe.t, right: safe.l + sw, trackY,
      spacing: land ? Math.min(380, (sw - 280) / 3) : Math.min(310, (sw - 40) / 3) };
  }
  function message(text) {
    notice?.remove();
    const { mid, top, land, right, floor } = pos;
    const a = notice = plank('studio-note', land ? right - 300 : mid, land ? floor - 240 : top + 247, 486, text);
    stage.after(2200, () => a.remove());
  }
  function suggest(target, text, to) {
    guide = { text, look: target, demo: () => to ? hand.drag(target, to) : hand.tap(target) };
  }
  function update(teach = false) {
    render();
    if (!entered || screen !== 'edit' || !guide) return;
    if (teach) coach.guide(guide);
    else {
      // 不在孩子每次換顏色時重複念。停下來一會兒，再示範下一個動作。
      const step = guide;
      offGuide = stage.after(9500, () => { if (step === guide) coach.guide(step); });
    }
  }
  function store(state) {
    const ok = writable && progress.saveStudio(state);
    error = !ok;
    if (!ok) {
      message(writable ? say('還沒存好，請大人幫忙', 'Not saved. Ask a grown-up.') : say('請大人更新遊戲', 'Please update the game.'));
    }
    return ok;
  }
  function edited(sound, effect) {
    sfx.play(sound, { volume: .65 });
    tried.add(mode);
    update();
    store(book);
    const target = targets[effect];
    if (target) {
      target.pop(); fx.burst('star', target, 4);
      if (mode === 'paint' || mode === 'cars' && draft.cars.length === CAPACITY) alu.act('cheer', { loop: false });
    }
  }
  function edit(next = mode) {
    screen = 'edit'; mode = next; fresh = false; replace = null;
    if (mode === 'paint' && !draft.cars.length) mode = 'cars';
    update(true);
  }
  function pages(swapping = false) {
    if (!book.gallery.length) {
      message(say('先存一列小火車', 'Save your first train.'));
      void hand.tap(tools.save);
      return;
    }
    screen = swapping ? 'choose' : 'pages'; replace = null;
    render();
  }
  function save(index) {
    const { next, status } = fileTrain(book, index);
    if (status === 'empty') return edit('cars');
    if (status === 'full') return pages(true);
    if (!store(next)) return;
    book = next;
    if (status === 'saved') progress.log('studio');
    sfx.play('stamp');
    show(book.latest, true);
  }
  function show(index, justSaved = false) {
    page = index; screen = 'show'; fresh = justSaved; playTime = 0;
    render();
    sfx.play('whistle-short', { volume: .5 });
  }

  function render() {
    offRide?.(); offGuide?.(); coach.quiet();
    parts.forEach(a => a.remove());
    parts = []; choices = []; targets = []; tools = {}; guide = null;
    pos = layout();
    if (screen === 'edit') {
      alu.set({ alpha: 1 }).show();
      editor();
    } else {
      // 系統暫停視窗會在返回時還原 visibility；作品簿仍然不要出現阿路。
      alu.set({ alpha: 0 }).hide();
      if (entered) voice.stop();
      if (screen === 'show') ride(book.gallery[page]);
      else album();
    }
  }
  function sticker(car, badge, w) {
    const icon = attach(car, PARTS[badge], 0, -.04 * w, w * (badge === 'duck' ? .55 : .38));
    if (badge === 'butterfly' || badge === 'duck') icon.clip(badge, { fps: 5 });
  }
  function editor() {
    const { mid, top, right, land, floor, sw } = pos;
    const step = land ? Math.min(239, (sw - 583) / 3) : Math.min(240, (sw - 56) / 3);
    TOOLS.forEach(([id, icon, zh, english], i) => {
      const x = mid + (land ? -120 : 0) + (i - 1) * step;
      tools[id] = plank('tab-' + id, x, land ? top + 88 : floor - 92, step - 30,
        say(zh, english), () => edit(id), 'island/stickers-s#' + icon, mode === id);
    });
    const journal = put(BOOK, { name: 'studio-book', x: right - 300, y: top + 88, w: 130,
      label: say('作品簿', 'My trains') });
    input.tap(journal, () => pages(), { sound: 'paper' });
    tools.save = plank('studio-save', right - 115, top + 88, 194, say('存起來', 'Save'), () => save(), FLAG);
    if (mode === 'track') tracks();
    else cars();
  }

  function choiceSpot(i, n) {
    const { mid, floor, land, sw } = pos;
    const twoRows = !land && n > 4, first = twoRows ? 3 : n;
    const row = i < first ? 0 : 1, col = i - row * first, count = row ? n - first : first;
    return { x: mid + (col - (count - 1) / 2) * Math.min(216, (sw - 32) / count),
      y: floor - (land ? 102 : twoRows ? 445 - row * 176 : 343) };
  }
  function pickUp(a, action) {
    choices.push(a);
    input.drag(a, { targets: () => targets, back: 0, snap: 92,
      tap: () => action(), onDrop: target => { if (target) action(targets.indexOf(target)); else void a.home(); } });
  }
  function mark(actor) {
    const w = actor.size.w;
    attach(actor, FLAG, w * .41, -.48 * w, Math.min(78, w * .46));
  }
  function landmark(site, width, index, editing) {
    const { id, x, y } = site;
    const w = id === 'bridge' ? width * 1.05 : width;
    const item = put(PARTS[id], { name: 'site-' + index, x, y: y - w * ({ bridge: .11, tunnel: .34, stop: .51, cherry: .47 }[id]),
      z: id === 'tunnel' && !editing ? 8 : 1, w, label: editing ? label(id) : null }, front);
    if (editing) {
      item.hit(-16);
      if (railSlot === index) mark(item);
      targets.push(item);
      input.drag(item, {
        targets: () => targets, back: 0,
        tap: () => { railSlot = index; update(); },
        onDrop(destination) {
          const j = targets.indexOf(destination);
          if (j < 0 || j === index) { void item.home(); return; }
          [draft.route[j], draft.route[index]] = [draft.route[index], draft.route[j]];
          railSlot = j;
          edited('snap', j);
        },
      });
    }
    return item;
  }
  function tracks() {
    const { x, trackY, spacing, w } = pos;
    const { points, sites } = buildTrack(draft.route, { cx: x, spacing, baseline: trackY, width: w });
    rail(points, 47);
    sites.forEach((site, i) => landmark(site, Math.min(215, spacing * .81), i, true));
    PLACES.forEach((key, i) => {
      const a = put(PARTS[key], { ...choiceSpot(i, PLACES.length), name: 'piece-' + key, w: 151, label: label(key) });
      // 零件本身也帶著軌道，拖曳時整段一起走。
      attach(a, 'island/rail', 0, key === 'bridge' ? 17 : key === 'tunnel' ? 55 : 69, 154);
      a.hit(-10);
      pickUp(a, (index = railSlot) => {
        draft.route[index] = key;
        railSlot = (index + 1) % sites.length;
        edited('snap', index);
      });
    });
    if (tried.has('track')) suggest(tools.cars, say('來接車廂吧！', 'Now add some cars!'));
    else suggest(choices[2], say('把山洞放到鐵軌上。', 'Put the tunnel on the track.'), targets[railSlot]);
  }

  function cars() {
    const { x, w, sw, land, trackY } = pos;
    const width = land ? Math.min(202, (sw - 250) / 4.65) : Math.min(182, (sw - 16) / 4.39);
    const loco = width * (land ? 1.58 : 1.38);
    const start = x - (loco + CAPACITY * width) / 2;
    rail([[-140, trackY], [w + 140, trackY]], 51);
    const engine = put(P + 'loco-0', { x: start + loco / 2, y: trackY - .364 * loco + 9, w: loco, name: 'studio-engine', label: say('鳴笛', 'Whistle') });
    engine.hit(-20);
    input.tap(engine, () => {
      sfx.play('whistle-short', { volume: .6 });
      fx.burst('smoke', engine.state.x - loco * .22, engine.state.y - loco * .24, 3);
    }, { sound: null });
    selected = Math.max(0, Math.min(draft.cars.length - 1, selected));
    const fitting = mode === 'cars';
    const attachCar = (item, i) => {
      const a = put(item ? trainArt(item.color) : P + 'slot', {
        x: start + loco + (i + .5) * width, y: trackY - .486 * width + 9, w: width, z: 6,
        name: 'wagon-' + i, label: item ? label(item.badge) : say('接在這裡', 'Add here'),
      });
      a.hit(-18);
      targets.push(a);
      if (!item) { input.tap(a, () => hand.drag(choices[0], a)); return; }
      sticker(a, item.badge, width);
      if (!fitting) {
        if (selected === i) mark(a);
        input.tap(a, () => { selected = i; update(); });
        return;
      }
      input.drag(a, { targets: () => targets, back: 0,
        tap: () => { draft.cars.splice(i, 1); edited('clunk'); },
        onDrop(b) {
          const j = targets.indexOf(b);
          if (j < 0 || j === i) { void a.home(); return; }
          draft.cars.splice(j, 0, ...draft.cars.splice(i, 1));
          selected = Math.min(j, draft.cars.length - 1);
          edited('couple', selected);
        },
      });
    };
    draft.cars.forEach(attachCar);
    if (fitting && draft.cars.length < CAPACITY) attachCar(null, draft.cars.length);
    const options = fitting ? BADGES : COLORS;
    options.forEach((key, i) => {
      const entry = template(i);
      const a = put(trainArt(fitting ? entry.color : key), {
        ...choiceSpot(i, options.length), w: 146, name: (fitting ? 'add-' : 'paint-') + key,
        label: label(key), z: 8,
      });
      a.hit(-8);
      if (fitting) sticker(a, entry.badge, 146);
      pickUp(a, (index = fitting ? draft.cars.length : selected) => {
        if (index >= CAPACITY) {
          void a.home(); void hand.tap(tools.paint);
          message(say('點一下車廂就能拆下來', 'Tap a car to take it off.'));
          return;
        }
        selected = index;
        if (fitting) draft.cars[index] = entry;
        else draft.cars[index].color = key;
        edited(fitting ? 'couple' : 'stamp', index);
      });
    });
    if (!fitting && tried.has('paint')) suggest(tools.save, say('存起來，給爸媽看吧！', 'Save it to show your family!'));
    else if (fitting && draft.cars.length < CAPACITY) suggest(choices[2], say('選一節車廂，接上去。', 'Pick a car and add it.'), targets.at(-1));
    else if (fitting) suggest(tools.paint, say('換個顏色吧！', 'Time to paint!'));
    else suggest(choices[4], say('把顏色拖到車廂上。', 'Drag a color onto a car.'), targets[selected]);
  }

  // 三張車票各自預覽軌道和車廂，未經第二次確認不會換掉原有作品。
  function album() {
    const { mid, top, center, floor, sw, land } = pos;
    const prompt = screen === 'choose' ? say('要換掉哪一列？', 'Which train to replace?') :
      replace !== null ? say('換掉這一列嗎？', 'Replace this train?') : say('我的作品', 'My trains');
    plank('album-title', mid + (land ? 0 : 55), top + 89, 435, prompt);
    const replacing = replace !== null;
    const cards = replacing ? [book.gallery[replace]] : book.gallery;
    const width = replacing ? 500 : land ? Math.min(430, (sw - 120) / 3) : 448;
    const step = land ? width + 34 : width * .63 + 26;
    cards.forEach((value, i) => {
      const shift = (i - (cards.length - 1) / 2) * step;
      const card = put('backpack/props#card', {
        x: mid + (land ? shift : 0), y: center + (land ? 0 : shift),
        w: width, name: 'page-' + i, label: replacing ? null : say('第' + (i + 1) + '列火車', 'Train ' + (i + 1)),
      });
      value.route.forEach((key, k) => attach(card, PARTS[key], (k - 1) * width * .22, -width * .063, width * .17));
      const size = width * .175, start = -.5 * (1.56 + value.cars.length) * size;
      attach(card, P + 'loco-0', start + .78 * size, width * .12, size * 1.56);
      value.cars.forEach(({ color, badge }, k) => {
        const a = attach(card, trainArt(color), start + (2.06 + k) * size, width * .136, size);
        sticker(a, badge, size);
      });
      if (!replacing) input.tap(card, () => {
        if (screen === 'pages') show(i);
        else { replace = i; screen = 'confirm'; render(); }
      }, { sound: 'paper' });
    });
    if (replacing) {
      plank('keep-old', mid - 152, floor - 90, 236, say('先不要', 'Keep it'), () => pages(true));
      plank('replace-train', mid + 152, floor - 90, 236, say('換這列', 'Replace'), () => save(replace), null, true);
    } else plank('to-desk', mid, floor - 90, 289, say('回工坊', 'Workshop'), () => edit());
  }

  // 用已經貼好鐵軌的同一條曲線，按車鉤的間距逐節取樣，車輪兩格交替。
  function ride(model) {
    const { mid, land, w, sw, sh, top, floor, right } = pos;
    const spacing = Math.min(land ? 456 : 335, sw * .32), baseline = top + sh * .58;
    const { points, sites } = buildTrack(model.route, { cx: mid, spacing, baseline, width: w });
    const path = fx.path(points, 360);
    rail(points, 43);
    const scenery = sites.map((site, i) => landmark(site, spacing * .75, i, false));
    const heading = fresh ? say('存好了，給爸媽看！', 'Saved! Show your family!') : say('我的小火車', 'My train');
    plank('show-title', mid, top + 89, Math.min(380, sw - 360), heading);
    const journal = put(BOOK, { name: 'studio-book', x: right - 86, y: top + 88, w: 128, label: say('作品簿', 'My trains') });
    input.tap(journal, () => pages(), { sound: 'paper' });
    plank('to-desk', mid - 156, floor - 94, 255, say('回工坊', 'Workshop'), () => edit());
    plank('replay', mid + 156, floor - 94, 255, say('再開一次', 'Replay'), () => show(page), null, true);

    const gull = put('island/animal-gull#gull-0', { x: w, y: top + sh * .32, w: 132, z: 2 });
    gull.clip('gull', { fps: 8 });
    const carW = Math.min(156, spacing * .40), engineW = carW * 1.58;
    const train = [put(P + 'loco-0', { x: w + engineW, y: baseline, w: engineW, z: 5, live: true, name: 'run-engine' }, front)];
    model.cars.forEach(({ badge, color }, i) => {
      const car = put(trainArt(color), { x: w + engineW, y: baseline, w: carW, z: 5, live: true, name: 'run-wagon-' + i }, front);
      sticker(car, badge, carW);
      train.push(car);
    });
    const start = path.find(p => p.x >= w + engineW / 2).at;
    const end = path.find(p => p.x >= mid - sw * .36).at;
    const duration = 10;
    let smoke = 0, last = w + engineW;
    function move(t) {
      const ease = t * (1.4 - .4 * t);
      const at = start + (end - start) * ease;
      gull.set({ x: (w + 150) * (1 - t) - 75 });
      train.forEach((a, i) => {
        const d = at + (i ? engineW / 2 + (i - .5) * carW : 0);
        const k = Math.min(path.length - 1.001, d / path.total * (path.length - 1));
        const left = path[Math.floor(k)], right = path[Math.ceil(k)], f = k % 1;
        const rot = left.rot + (right.rot - left.rot) * f;
        const lift = (i ? carW * .486 : engineW * .364) - 7, angle = rot * Math.PI / 180;
        a.set({ x: left.x + (right.x - left.x) * f + lift * Math.sin(angle),
          y: left.y + (right.y - left.y) * f - lift * Math.cos(angle), rot });
      });
      if (smoke >= .48) {
        smoke = 0;
        const { x, y } = train[0].state;
        fx.burst('smoke', x - engineW * .25, y - engineW * .28, 2, { power: .55 });
      }
      for (const [i, item] of sites.entries()) {
        // 車頭從洞口探出時轉到前面，停車後整列車的塗裝都看得見。
        if (item.id === 'tunnel') scenery[i].z(train[0].state.x > item.x ? 8 : 1);
        if (item.x < last && item.x >= train[0].state.x) {
          if (item.id === 'stop') sfx.play('bell', { volume: .47 });
          if (item.id === 'tunnel') sfx.play('whistle-short', { volume: .35 });
          if (item.id === 'bridge') sfx.play('clunk', { volume: .25 });
          if (item.id === 'cherry') fx.burst('star', item.x, item.y - 80, 5);
        }
      }
      last = train[0].state.x;
    }
    move(playTime / duration);
    if (playTime >= duration) return;
    train.forEach((item, i) => item.clip(i ? 'car-' + model.cars[i - 1].color : 'loco', { fps: 8 }));
    offRide = stage.every(dt => {
      playTime = Math.min(duration, playTime + dt);
      smoke += dt;
      move(playTime / duration);
      if (playTime < duration) return;
      offRide();
      train.forEach((item, i) => item.art(i ? trainArt(model.cars[i - 1].color) : P + 'loco-0'));
      sfx.play('bell', { volume: .45 });
    });
  }
  render();
  stage.onLayout(() => update());
  return {
    enter() {
      entered = true;
      if (guide) coach.guide(guide);
    },
    back() {
      if (screen === 'confirm') { pages(true); return true; }
      if (screen === 'edit' || params.show && screen === 'show') return false;
      edit(); return true;
    },
    leave() { offRide?.(); offGuide?.(); voice.stop(); },
    debug: () => ({ screen, mode, draft, saved: book.gallery.length, page, playTime, error }),
  };
}

// 大人的辦公室：一面木板公布欄，釘著牛皮紙。這裡是給大人看的，字可以多，可以上下捲。
import './office.css';
import { TEAMS, JOURNALS } from './toys/routes.js';
import { workshop } from './toys/studio.js';
import { LANGUAGES, LANGUAGE_NAMES, getLanguage, getLanguageChoice, localized, loadEnglish, setLanguage } from '../shared/i18n.js';
import { readSettings, updateSettings } from '../shared/settings.js';
import { importTrainBackup } from '../shared/academy.js';
import { isNative, isNativeBuild, nativePlugin, requestNativeMotion } from '../shared/native.js';
import { version as projectVersion } from '../../package.json';
import { appUrl } from '../shared/paths.js';
import { syncLegacy } from '../games/math/room-store.js';
import { mathGame } from '../games/math/room-registry.js';
import { RAIL_CATALOG } from '../games/puzzles/catalog.js';
import { t } from '../shared/i18n.js';
import { journeyById } from '../shared/journeys.js';
import { progress } from './progress.js';
import { buzz } from './sound/haptics.js';
import { bus } from './bus.js';
import { art } from './stage/art.js';

const en = () => getLanguage() === 'en', say = localized;
const make = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 玩過的東西叫什麼名字。 */
export function nameOf(id) {
  const [kind, key = ''] = id.split(':'), journey = journeyById(key); if (journey) return t(journey.name);
  if (kind === 'studio') return say('自由玩','Workshop');
  if (kind === 'crew' && Object.hasOwn(JOURNALS,key)) return say(...TEAMS[key]);
  if (kind === 'math') { if (key === 'dispatch') return say('拆合車廂', 'Split the Train'); const game = mathGame(key) || RAIL_CATALOG.find(g => g.id === key); return game ? t(game.name) : key; }
  return { album: say('火車圖鑑', 'Train album'), trip: say('小島旅程', 'Island trip'), safety: say('安全課', 'Safety class'), cake: say('送蛋糕', 'Cake delivery'), crossing: say('過馬路', 'Crossing the road'), shapes: say('形狀車票', 'Shape tickets') }[kind] || id;
}

/** 從圖集裡把一格裁下來（去掉四周的透明），給樣式當底圖用。 */
async function cut(id, owner) {
  const f = art.lookup(id); if (!f?.ready) return null; const item = await art.use(f.src, owner).ready; if (!item.ok) return null; const [x, y, w, h] = f.box, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(item.img, x, y, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data; let l = w, t = h, r = 0, b = 0; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 24) { const px = i % w, py = (i / w) | 0; if (px < l) l = px; if (px > r) r = px; if (py < t) t = py; if (py > b) b = py; } if (r <= l) return null;
  const o = document.createElement('canvas'); o.width = r - l + 1; o.height = b - t + 1; o.getContext('2d').drawImage(c, -l, -t); return `url("${o.toDataURL('image/png')}")`;
}

export async function openOffice({ stage, sfx, go, troubles = [] }) {
  await loadEnglish(); const pieces = await Promise.all(['paper', 'pin', 'plank', 'plank-on', 'switch-off', 'switch-on'].map(async n => [n, await cut(`grownups/props#${n}`, stage.owner)]));
  const offsLayout = [], root = make('div', 'office'), wall = make('div', 'wall'); for (const [n, url] of pieces) if (url) stage.root.style.setProperty(`--${n}`, url); root.dataset.paper = ''; root.append(wall); stage.root.append(root);
  // 房子疊在紙上面：那一角留一個洞，手指才碰得到房子。
  const hole = make('div', 'hole'), place = () => { const v = stage.view, u = v.unit; root.style.setProperty('--house', `${(v.safe.l + 176) * u}px`); root.style.setProperty('--house-top', `${(v.safe.t + 166) * u}px`); hole.style.cssText = `left:${(v.safe.l + 10) * u}px;top:${(v.safe.t + 10) * u}px;width:${156 * u}px;height:${156 * u}px`; }; place(); stage.root.append(hole); offsLayout.push(stage.onLayout(place)); let sheet = null; const offs = offsLayout;
  const versionLabel = make('p','');
  let buildLabel = projectVersion;
  const showVersion = () => { versionLabel.textContent = say('版本','Version') + ' ' + buildLabel; };
  // 版本來自已安裝的 App。讓橋接在背景查詢，家長開啟介面不需等待。
  if (isNative()) void nativePlugin('App').then(({ plugin }) => plugin.getInfo()).then(info => {
    if (!info?.version) return;
    buildLabel = String(info.version) + (info.build ? '（'+info.build+'）' : '');
    showVersion();
  }).catch(() => { /* 離線或原生橋接不可用時，保留本次編譯版本。 */ });
  const tick = () => { sfx.play('knock'); buzz('snap'); };
  const note = (title, ...body) => { const slot = make('div', 'slot'), n = make('section', 'note'); n.append(make('h2', '', title), ...body.filter(Boolean)); slot.append(n); wall.append(slot); return n; };
  const plank = (label, sub, on, fn, cls = '') => { const b = make('button', `plank ${cls}${on ? ' on' : ''}`, label); b.type = 'button'; b.setAttribute('aria-pressed', String(!!on)); if (sub) b.append(make('small', '', sub)); b.onclick = () => { tick(); fn(); }; return b; };
  const lever = (label, sub, on, fn) => { const b = make('button', `pull${on ? ' on' : ''}`), l = make('b', '', label); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!on)); if (sub) l.append(make('small', '', sub)); b.append(l, make('i')); b.onclick = () => { tick(); fn(!b.classList.contains('on'), b); }; return b; };
  const row = (...list) => { const d = make('div', `planks${list.length > 2 ? ' tall' : ''}`); d.append(...list); return d; };
  const open = (label, fn) => plank(label, '', false, fn, 'open ');

  function draw() {
    const top = root.scrollTop, s = readSettings(), level = progress.level(), pilot = progress.pilot(); wall.replaceChildren();
    const languages = make('div','planks languages');
    for (const id of ['auto', ...LANGUAGES]) {
      const key = plank(id === 'auto' ? say('跟隨手機','Device') : LANGUAGE_NAMES[id], '', getLanguageChoice() === id, () => setLanguage(id));
      key.dataset.language = id;
      if (id !== 'auto') key.lang = id;
      languages.append(key);
    }
    note(say('語言','Language'), languages);
    const ages = make('div', 'heights'); ages.append(...[['small', '3～4', say('5 以內', 'up to 5')], ['medium', '5～6', say('10 以內', 'up to 10')], ['large', '7～8', say('20 以內', 'up to 20')]].map(([id, age, range]) => plank(age + say(' 歲',''), range, level === id, () => { progress.setLevel(id); draw(); })));
    note(say('孩子幾歲', 'How old is your child'), ages, make('small', '', say('題目的數字、按鈕多少、火車和飛機幫多少，都跟著年齡走。', 'Numbers, controls and helpers all follow the age.')));
    note(say('聲音', 'Sound'),
      lever(say('全部聲音', 'All sound'), '', !s.muted, on => { updateSettings({ muted: !on }); draw(); }),
      lever(say('阿路說話', "Alu's voice"), say('關掉也玩得下去，小手會示範', 'The game still works without it'), s.voice, on => { updateSettings({ voice: on }); draw(); }), lever(say('震動', 'Vibration'), '', s.haptics, on => { updateSettings({ haptics: on }); if (on) buzz('win'); draw(); }));
    if (level !== 'small') note(say('駕駛台', 'Driving controls'),
      row(plank(say('簡單', 'Simple'), say('一根拉桿、一個方向盤', 'One lever, one wheel'), pilot === 'simple', () => { progress.setPilot('simple'); draw(); }), plank(say('孩子選', 'Child picks'), say('黃帽子或機長帽', 'Yellow cap or captain hat'), pilot === 'kid', () => { progress.setPilot('kid'); draw(); }), plank(say('真的', 'Real'), say('儀表、檔位、油門分段', 'Gauges and notches'), pilot === 'real', () => { progress.setPilot('real'); draw(); })),
      lever(say('火車輔助', 'Train helper'), say('開太快會自己收油門', 'Eases off when too fast'), s.trainAssist, on => { updateSettings({ trainAssist: on }); draw(); }), lever(say('飛機穩定輔助', 'Flight helper'), say('放手就會回正', 'Levels out when you let go'), s.flightAssist, on => { updateSettings({ flightAssist: on }); draw(); }),
      lever(say('拿手機當方向盤', 'Tilt to steer'), tiltText, s.tilt, turnTilt));
    const screen = note(say('畫面', 'Picture'), row(plank(say('精緻', 'Best'), '', s.quality !== 'low', () => { updateSettings({ quality: 'high' }); draw(); }), plank(say('省電', 'Battery saver'), say('手機發燙就選這個', 'If the phone gets hot'), s.quality === 'low', () => { updateSettings({ quality: 'low' }); draw(); })));
    const recent=progress.report(), lessons=make('div');
    const last = progress.lastCrew();
    if (last) {
      const task = JOURNALS[last.team][last.stop];
      lessons.append(make('p','',say('上次到站','Last stop')+' · '+say(...TEAMS[last.team])+' · '+say(task.name,task.en)));
    }
    for (const id of Object.keys(TEAMS)) {
      const done=JOURNALS[id].filter((_,i)=>recent.some(row=>row.id===`crew:${id}:${i}`));
      if (!done.length) continue;
      lessons.append(make('p','',say(...TEAMS[id])+' · '+done.map(d=>say(d.learned,d.skill)).join(en()?', ':'、')));
    }
    if (recent.some(row=>row.id==='studio')) lessons.append(make('p','',say('自由玩 · 鋪軌道、排車廂、搭配顏色','Workshop · Planning tracks, ordering cars and combining colors')));
    const works = workshop(progress.studio()).gallery.length;
    const replay=works?open(say('看孩子的作品','Show the train'),()=>void go('studio',{show:true})):null;
    if (replay) replay.dataset.gallery='';
    note(say('這星期練了什麼','This week’s practice'),lessons.childElementCount ? lessons :
      make('p','',say('和孩子一起到小小車隊，選輛車出發吧。','Pick a ride together in Island crew.')),replay);
    const list = make('ul', 'rows'); for (const r of recent.filter(r=>!r.id.startsWith('crew:')).slice(0, 8)) { const li = make('li'); li.append(make('span', '', nameOf(r.id)), make('b', '', `${say(`${r.times} 次`, `${r.times}×`)}${r.misses >= r.times * 3 && r.misses > 4 ? say('・常想很久', ' · thinks hard') : ''}`)); list.append(li); }
    note(say('這星期玩了什麼', 'Played this week'), list.childElementCount ? list : make('p', '', say('還沒有紀錄。', 'Nothing yet.')), make('small', '', say('只存在這台手機，不會傳出去。', 'Stays on this device. Never sent anywhere.')));
    note(say('隱私和支援', 'Privacy and support'), make('p', '', say('沒有廣告、沒有內購、沒有追蹤。', 'No ads. No purchases. No tracking.')), open(say('隱私說明', 'Privacy policy'), () => page('privacy.html')), open(say('支援與聯絡', 'Support'), () => page('support.html')));
    note(say('火車資料', 'Train facts'), make('p', '', say('和孩子一起看 59 張圖，找找車頭、車窗和輪子有什麼不同。', 'Explore 59 pictures together. What is different about the noses, windows and wheels?')), open(say('打開火車資料', 'Open train facts'), trains));
    const file = make('input'); file.type = 'file'; file.accept = '.json,application/json'; file.style.display = 'none'; const status = make('p', '', importText); file.onchange = async () => { const f = file.files?.[0]; if (!f) return; try { importTrainBackup(await f.text()); syncLegacy(); importText = say('接回來了！背包裡多了一個鐵盒。', 'Done! There is a tin box in the backpack.'); bus.emit('progress'); } catch (error) { importText = t(error.message); } draw(); };
    note(say('小小列車長的舊紀錄', 'Old Taiwan Train Math save'), make('p', '', say('有玩過「小小列車長」的話，選你存下來的備份檔。不用上網，也不會動到舊遊戲。', 'Choose the backup file you saved. No internet needed.')), file, open(say('選備份檔', 'Choose file'), () => file.click()), status);
    note(say('製作名單', 'Credits'), make('p', '', say('查看插圖、音效和程式的來源。部分數學題和火車資料來自「小小列車長」。', 'See the sources for the art, audio and code. Some activities and train data come from Taiwan Train Math.')), open(say('看完整的說明', 'Licences'), licences));
    showVersion();
    const wrong = troubles; note(say('狀態', 'Status'), versionLabel, make('p', '', progress.saved() ? say('存檔正常。', 'Saving works.') : say('現在存不進去，可能是手機空間滿了。關掉遊戲後，新的進度會不見。', 'Cannot save right now. The phone may be full; new progress will be lost when the game closes.')), wrong.length ? make('p', '', `${say('出過狀況：', 'Problems: ')}${wrong.slice(-3).map(w => `${w.id} ${w.text}`).join('；')}`) : null);
    root.scrollTop = top;
  }
  let tiltText = say('開車時左右傾斜轉彎', 'Lean the phone to turn'), importText = '';
  async function turnTilt(on) {
    if (!on) { updateSettings({ tilt: false }); tiltText = say('關著', 'Off'); return draw(); }
    // 權限一定要在手指點下去的那一刻要，不能等。
    const ask = globalThis.DeviceOrientationEvent?.requestPermission, wait = isNativeBuild() ? requestNativeMotion() : ask ? ask.call(DeviceOrientationEvent).then(r => ({ granted: r === 'granted', status: r })) : Promise.resolve({ granted: !!globalThis.DeviceOrientationEvent, status: globalThis.DeviceOrientationEvent ? 'granted' : 'unsupported' });
    const r = await wait.catch(() => ({ granted: false, status: 'denied' })); updateSettings({ tilt: r.granted }); tiltText = r.granted ? say('開好了，戴機長帽開車時會用', 'Ready. Works with the captain hat') : r.status === 'unsupported' ? say('這台手機感覺不到傾斜', 'No tilt sensor on this device') : say('沒有拿到權限，照樣用方向盤開', 'Permission not given. The wheel still works'); draw();
  }

  // ---- 大張的紙：直接看全文，不跳網頁
  function paper(...nodes) { closeSheet(); sheet = make('div', 'sheet'); for (const k of ['--house', '--house-top']) sheet.style.setProperty(k, root.style.getPropertyValue(k)); sheet.dataset.paper = ''; const n = make('div', 'note'); n.append(...nodes); sheet.append(n); stage.root.append(sheet); sfx.play('paper'); sheet.onclick = event => { if (event.target === sheet) closeSheet(); }; return n; }
  function closeSheet() { if (!sheet) return false; sheet.remove(); sheet = null; sfx.play('paper'); return true; }
  async function page(name) {
    const n = paper(make('p', '', say('打開中', 'Opening'))); try {
      const doc = new DOMParser().parseFromString(await (await fetch(appUrl(name))).text(), 'text/html'), main = doc.querySelector('main') || doc.body; main.querySelectorAll('nav,script,style,button').forEach(e => e.remove());
      main.querySelectorAll('a').forEach(a => a.replaceWith(make('span', '', a.textContent))); main.querySelectorAll('*').forEach(e => { for (const { name: attr } of [...e.attributes]) if (/^on|^style$|^href$/.test(attr)) e.removeAttribute(attr); });
      n.replaceChildren(make('p', '', say('沒有廣告、沒有內購、沒有追蹤。', 'No ads. No purchases. No tracking.')), ...[...main.childNodes].map(c => document.importNode(c, true))); if (en()) n.querySelector('#english')?.scrollIntoView();
    } catch { n.replaceChildren(make('p', '', say('這張紙沒有打開，關掉遊戲再開一次試試。', 'Could not open this page. Please restart the game.'))); }
  }
  async function trains() {
    const n = paper(make('p', '', say('打開中', 'Opening')));
    const { cards, cardPath, titleOf, DOORS } = await import('./train-cards.js');
    const out = [
      make('h1', '', say('火車資料', 'Train facts')),
      make('p', '', say('插圖呈現不同車型的特色，配色和比例跟實車會有些差異。部分觀光車用了暱稱，方便孩子記住。', 'These illustrations highlight different trains. Colours and proportions vary from real vehicles. Some sightseeing trains have nicknames.')),
    ];
    for (const x of cards) {
      const [, zh, english] = DOORS.find(([id]) => id === x.category);
      const image = make('img');
      image.loading = 'lazy';
      image.alt = titleOf(x, getLanguage());
      image.width = 176;
      image.height = 132;
      image.src = appUrl(cardPath(x.id));
      out.push(make('h3', '', `${say(zh, english)} · ${image.alt}`), image, make('p', '', say(...x.hint)));
    }
    n.replaceChildren(...out);
  }
  async function licences() {
    const n = paper(make('p', '', say('打開中', 'Opening')));
    const paths = ['THIRD_PARTY_NOTICES.txt', 'licenses/counting/credits.txt', 'licenses/taiwan-train-math/NOTICE.txt', 'licenses/taiwan-train-math/LICENSE.txt'];
    const texts = await Promise.all(paths.map(async file => {
      try {
        const response = await fetch(appUrl(file));
        if (response.ok) return await response.text();
      } catch { /* 讓大人知道哪一份沒有打開。 */ }
      return say('無法開啟 ', 'Could not load ') + file;
    }));
    n.replaceChildren(
      make('h1', '', say('製作名單與使用許可', 'Credits and licences')),
      make('p', '', say('車庫的列車插圖由 AI 生成。火車資料參考「小小列車長」，這一版使用插圖，沒有收錄實車照片。', 'The train illustrations were generated with AI. Train data is based on Taiwan Train Math. This edition includes no train photos.')),
      make('p', '', say('阿路的台詞由裝置朗讀，數字另有錄音。詳細來源請看下方的第三方聲明。', 'Your device reads Alu’s lines. Numbers also have recordings. See the notices below for sources.')),
      make('h2', '', say('第三方聲明', 'Third-party notices')),
      ...texts.map(text => {
        const d = make('div', '', text);
        d.style.cssText = 'white-space:pre-wrap;word-break:break-word;font-size:13px;margin:0 0 18px';
        return d;
      }),
    );
  }
  draw(); offs.push(bus.on('language', () => { closeSheet(); draw(); })); stage.animate(root, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  return { back: closeSheet, close() { for (const off of offs) off(); closeSheet(); root.remove(); hole.remove(); }, root };
}

// 進度的唯一入口。場景不直接碰存檔；規則、存檔鍵、換算全部照現有的。
import { progressStorage, readStudent, saveStudent, studentSaved, subscribeStudent, updateStudentSection } from '../shared/student-save.js';
import { addStars, readRewards, recordBest, totalStars } from '../shared/rewards.js';
import { JOURNEYS, completeJourney, isJourneyOpen, journeyById, journeysFor, readPassport } from '../shared/journeys.js';
import { normalizeSafety } from '../shared/safety-lesson.js';
import { ACADEMY_CHAPTERS, academySummary, performDispatch, readAcademy } from '../shared/academy.js';
import { readSettings, updateSettings } from '../shared/settings.js';
import { legacySummary, readRoom, recordRound, roomLevel, setAgeBand, syncLegacy } from '../games/math/room-store.js';
import { nextMathGame, quickMathGames, ROUND_GAMES } from '../games/math/room-registry.js';
import { hasNumberRound, keepNumberRound, readNumberRound } from '../games/math/number-resume.js';
import { NUMBER_TRIPS } from '../games/math/number-trips.js';
import { normalizeDispatch } from '../games/math/dispatch.js';
import { validTrip } from '../games/math/island-route.js';
import { recordClear, readProgress as readRail, unlockedLevel } from '../games/puzzles/progress.js';
import { bus } from './bus.js';

export const RAIL_GAMES = Object.freeze(['switch-platform', 'shunting-yard', 'single-line-meet', 'boarding-count', 'platform-timetable']);
/** 二十七種小遊戲：二十一種題目、拆合車廂、五種鐵道題。 */
export const ALL_GAMES = Object.freeze([...ROUND_GAMES, ...RAIL_GAMES, 'dispatch']);
export const ANIMALS = Object.freeze([[5, 'goat'], [15, 'egret'], [30, 'macaque'], [50, 'turtle'], [80, 'cat'], [120, 'bear'], [170, 'deer'], [230, 'pangolin'], [300, 'whale']]);
export const WAGONS = Object.freeze([3, 8, 15, 25, 40, 60]);
export const ALBUM_DOORS = Object.freeze([10, 25, 40, 59]);
export const LESSONS = Object.freeze(['cake', 'crossing', 'shapes']);
const LESSON_KEY = Object.freeze({ cake: 'cake', crossing: 'crossing', shapes: 'tickets' });   // 場景的名字 → 存檔 contentR1 裡的名字
const LOG_MAX = 200;
const held = new Map();        // 'cargo:small' → 做到一半的那一輪，只留在記憶體
const dayOf = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const plain = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const count = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);

/** 新的一區：看過哪些、哪個示範出現過幾次、最近玩了什麼。壞掉的內容當作沒有。 */
export function normalizePlay(raw) {
  const r = plain(raw), flags = {}, shown = {};
  for (const [k, v] of Object.entries(plain(r.seen))) if (k.length < 60 && v) flags[k] = 1;
  for (const [k, v] of Object.entries(plain(r.shown))) if (k.length < 60 && count(v)) shown[k] = Math.min(999, count(v));
  const log = (Array.isArray(r.log) ? r.log : []).filter(e => e && typeof e.d === 'string' && typeof e.id === 'string' && e.id.length < 60).slice(-LOG_MAX).map(e => ({ d: e.d.slice(0, 10), id: e.id, ...(count(e.m) ? { m: Math.min(99, count(e.m)) } : {}) }));
  return { v: 1, seen: flags, shown, lastDay: typeof r.lastDay === 'string' ? r.lastDay.slice(0, 10) : '', log, ...(typeof r.lastPlace === 'string' ? { lastPlace: r.lastPlace.slice(0, 40) } : {}) };
}
const readPlay = (record = readStudent()) => normalizePlay(record.sections.play);
const writePlay = play => updateStudentSection('play', normalizePlay(play));

/** 全新玩家：什麼都還沒玩過。 */
export function isNewPlayer(record = readStudent()) {
  const s = record.sections, room = readRoom(record);
  return !Object.keys(plain(s.passport?.ratings)).length && !totalStars(plain(s.rewards)) && !room.rounds && !room.legacy.sources.length && !count(s.academy?.dispatch?.completed) && !Object.keys(plain(s.play?.seen)).length;
}
export function pilotOf(settings = readSettings(), level = 'small') { return settings.pilot || (!settings.childMode ? 'real' : level === 'small' ? 'simple' : 'kid'); }

const SPOTS = { math: ['math', 'mathtrain'], 'train-1': ['station', 'hub/train'], 'car-1': ['carpark', 'hub/car'], 'flight-1': ['airport', 'hub/flight'] };
const ROUND_TRIP = [['station', 'hub/train', 'train'], ['carpark', 'hub/car', 'car'], ['airport', 'hub/flight', 'flight'], ['math', 'mathtrain', 'math'], ['garage', 'roundhouse', 'album'], ['cake', 'lesson/cake', 'cake'], ['signal', 'safety', 'safety'], ['booth', 'lesson/shapes', 'shapes'], ['zebra', 'lesson/crossing', 'crossing'], ['pier', 'trip', 'trip']];
/** 今天去哪裡。同一天、同一份進度，結果一定一樣。 */
export function todayFor({ record = readStudent(), day = dayOf(), level = roomLevel(readRoom(record)), last = null } = {}) {
  const s = record.sections, dispatch = normalizeDispatch(s.academy?.dispatch);
  const half = Object.keys(plain(s.numberPractice)).find(k => k.startsWith(`${level}:`));
  if (half) return { spot: 'math', scene: 'mathtrain', params: { game: half.split(':')[1] }, why: 'held' };
  if (dispatch.active && dispatch.active.phase !== 'done') return { spot: 'math', scene: 'mathtrain', params: { game: 'dispatch' }, why: 'held' };
  if (validTrip(s.islandTrip) && s.islandTrip.stage < 3 && (s.islandTrip.stage > 0 || s.islandTrip.tickets.length > (s.islandTrip.done ? 0 : 1))) return { spot: 'pier', scene: 'trip', params: {}, why: 'held' };
  if (isNewPlayer(record)) return { spot: 'station', scene: 'hub/train', params: { journey: 'train-1' }, why: 'first' };
  const next = academySummary(record).next;
  if (next) { const [spot, scene] = SPOTS[next.id]; return { spot, scene, params: next.id === 'math' ? { game: 'dispatch', academy: true } : { journey: next.id, academy: true }, why: 'chapter' }; }
  const log = readPlay(record).log, age = id => { const i = log.findLastIndex(e => e.id === id || e.id.startsWith(`${id}:`)); return i < 0 ? -1 : i; };
  let turn = 0; for (const c of day) turn = (turn * 31 + c.charCodeAt(0)) >>> 0;
  const list = ROUND_TRIP.filter(r => r[0] !== last).map((r, i) => ({ r, age: age(r[2]), tie: (i + turn) % ROUND_TRIP.length })).sort((a, b) => a.age - b.age || a.tie - b.tie), [spot, scene] = list[0].r;
  return { spot, scene, params: {}, why: 'turn' };
}

/** 3.2 那張表：現有存檔 → 小島長什麼樣子。 */
export function worldFor(record = readStudent()) {
  const s = record.sections, room = readRoom(record), ratings = readPassportOf(record), stars = totalStars(plain(s.rewards)), dispatch = count(s.academy?.dispatch?.completed);
  const houses = JOURNEYS.map(j => ({ id: j.id, mode: j.mode, stars: ratings[j.id] || 0 }));
  const stickers = ALL_GAMES.filter(g => (g === 'dispatch' ? dispatch : room.stamps[g])).map(g => ({ game: g, count: g === 'dispatch' ? dispatch : room.stamps[g] }));
  const lessons = LESSONS.filter(id => plain(s.contentR1)[LESSON_KEY[id]]?.completed === true), safety = normalizeSafety(s.safety).completed, seen = new Set(Array.isArray(s.railAlbum?.seen) ? s.railAlbum.seen : []).size;
  return {
    stars, houses, stickers, animals: ANIMALS.filter(([n]) => stars >= n).map(([, id]) => id), wagons: WAGONS.filter(n => room.rounds + dispatch >= n).length,
    safety, lessons, boats: Math.min(5, count(s.islandTrip?.done)), lighthouse: academySummary(record).badge, doors: ALBUM_DOORS.filter(n => seen >= n).length, album: seen,
  };
}
const readPassportOf = record => { const out = {}; for (const j of JOURNEYS) { const n = record.sections.passport?.ratings?.[j.id]; if (Number.isInteger(n) && n >= 1 && n <= 3) out[j.id] = n; } return out; };

/** 島上每一樣拿到的東西一個代號，跟 play.seen 比，就知道哪些還沒當面亮過。 */
export function earned(world = worldFor()) {
  return [
    ...world.houses.filter(h => h.stars).flatMap(h => (h.stars >= 3 ? [`house:${h.id}`, `flower:${h.id}`] : [`house:${h.id}`])),
    ...world.animals.map(a => `animal:${a}`), ...world.stickers.map(x => `sticker:${x.game}`), ...Array.from({ length: world.wagons }, (_, i) => `wagon:${i + 1}`),
    ...Array.from({ length: world.safety }, (_, i) => `safety:${i + 1}`), ...world.lessons.map(l => `lesson:${l}`), ...Array.from({ length: world.boats }, (_, i) => `boat:${i + 1}`), ...(world.lighthouse ? ['lighthouse'] : []), ...Array.from({ length: world.doors }, (_, i) => `door:${i + 1}`),
  ];
}

const saveAlbum = value => { try { progressStorage.setItem('island-transport:rail-album:v1', JSON.stringify(value)); } catch { /* 存不進去，這次玩還是記得 */ } };

export const progress = {
  studio: () => readStudent().sections.studio,
  saveStudio: value => updateStudentSection('studio',value),
  decal: team => plain(readStudent().sections.crewStickers)[team],
  applyDecal(team, sticker) {
    const old = plain(readStudent().sections.crewStickers);
    return updateStudentSection('crewStickers', { ...old, [team]: sticker });
  },
  routes: () => plain(readStudent().sections.routes),
  lastCrew() {
    const last = readPlay().log.at(-1)?.id;
    const match = /^crew:(metro|bus|fire|airport|recycle|medic):([0-4])$/.exec(last || '');
    return match ? { team:match[1], stop:Number(match[2]) } : null;
  },
  // 補接只添一位朋友，不向前跳站、重複記一趟課程或更改別台車。
  collectFriend(team, stop) {
    const routes = progress.routes();
    if (!Number.isInteger(stop) || stop < 0 || stop > 4 || !Object.hasOwn(routes,team)) return false;
    const entry = plain(routes[team]);
    if (!Number.isSafeInteger(entry.count) || entry.count < 5) return false;
    const prior = Number.isInteger(entry.friends) && entry.friends>=0 && entry.friends<32 ? entry.friends : 0;
    const friends = prior | (1 << stop);
    if (friends === prior) return true;
    return updateStudentSection('routes', { ...routes, [team]: { ...entry, friends } });
  },
  stopDone(team, stop, count, misses, friends = 0) {
    const old = progress.routes();
    const route = { ...plain(old[team]), count };
    if (Number.isInteger(friends) && friends > 0 && friends < 32) route.friends = friends;
    const saved = updateStudentSection('routes', { ...old, [team]:route });
    progress.log(`crew:${team}:${stop}`, misses);
    return saved;
  },
  init() { try { syncLegacy(); } catch (error) { console.warn('舊紀錄接不回來', error); } subscribeStudent(() => bus.emit('progress')); },
  level: () => roomLevel(), setLevel(level) { setAgeBand(level); bus.emit('progress'); }, pilot: () => pilotOf(readSettings(), roomLevel()), setPilot: pilot => updateSettings({ pilot }),
  stars() { const r = readRewards(); return { car: r.car, train: r.train, flight: r.flight, total: totalStars(r) }; },
  addStars(mode, n = 1) { addStars(mode, n); return progress.stars(); },
  best: (key, rating) => recordBest(key, rating),
  /** 駕駛完成一關。還沒輪到的路回傳 counted:false，星星照拿，那一關不算。 */
  finishJourney(id, rating) {
    const journey = journeyById(id); if (!journey) return { counted: false };
    const open = isJourneyOpen(id), before = readPassport().ratings[id] || 0, improved = completeJourney(id, rating);
    progress.log(`${journey.mode}:${id}`); return { counted: open, improved, first: open && !before, rating, before, next: academySummary().next?.id || null };
  },
  finishRound(game, questions = []) { const out = recordRound(game, questions), level = roomLevel(); held.delete(`${game}:${level}`); if (NUMBER_TRIPS[game]) keepNumberRound({ game, level, finished: true }); progress.log(`math:${game}`); return out; },
  dispatch(action, level = roomLevel(), opt) { const before = readAcademy().dispatch.completed, out = performDispatch(action, level, opt); if (out.state.completed > before) progress.log('math:dispatch'); return out; },
  railClear(game, level) { const age = roomLevel(), saved = recordClear(game, age, level), out = recordRound(game, []); progress.log(`math:${game}`); return { ...out, saved, stamps: out.stamps }; },
  rail: game => { const p = readRail(), age = roomLevel(); return { cleared: p.games[game]?.[age]?.cleared || 0, unlocked: unlockedLevel(p, game, age) }; },
  keepRound(round) { if (!round?.game) return; const key = `${round.game}:${round.level}`; if (round.finished) held.delete(key); else held.set(key, round); if (NUMBER_TRIPS[round.game]) keepNumberRound(round); },
  heldRound(game) { const level = roomLevel(); return held.get(`${game}:${level}`) || (NUMBER_TRIPS[game] && hasNumberRound(game, level) ? readNumberRound(game, level) : null); },
  stamps() { const room = readRoom(), n = readAcademy().dispatch.completed; return { ...room.stamps, ...(n ? { dispatch: n } : {}) }; },
  legacy: () => legacySummary(readRoom().legacy),
  /** 火車圖鑑：看過哪些、喜歡哪些。存檔鍵和格式照舊。 */
  album() { const a = plain(readStudent().sections.railAlbum), list = v => (Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string'))] : []); return { seen: list(a.seen), stars: list(a.stars) }; },
  albumSeen(id) { const a = progress.album(); if (a.seen.includes(id)) return false; saveAlbum({ ...a, seen: [...a.seen, id] }); progress.log(`album:${id}`); return true; },
  albumStar(id) { const a = progress.album(), on = !a.stars.includes(id); saveAlbum({ ...a, stars: on ? [...a.stars, id] : a.stars.filter(x => x !== id) }); return on; },
  ride(mode) {
    const s = readStudent().sections; if (mode === 'car') return { ...plain(s.carPreferences), records: plain(s.carRecords) }; if (mode === 'flight') return { records: plain(s.flightRecords) }; return {};
  },
  journeys: mode => { const p = readPassport(); return journeysFor(mode).map(j => ({ ...j, rating: p.ratings[j.id] || 0, open: isJourneyOpen(j.id, p) })); },
  chapters: () => { const s = academySummary(); return ACADEMY_CHAPTERS.map((c, i) => ({ id: c.id, done: s.done[i], next: s.index === i })); },
  academy: academySummary,
  isNew: isNewPlayer,
  today: () => todayFor({ last: readPlay().lastPlace }),
  world: worldFor,
  /** 還沒當面亮過的。舊玩家第一次進來會是一大串。 */
  fresh() { const seen = readPlay().seen; return earned().filter(id => !seen[id]); },
  seen(ids) { if (!ids?.length) return; const p = readPlay(); for (const id of ids) p.seen[id] = 1; writePlay(p); },
  hasSeen: id => !!readPlay().seen[id],
  /** 這個示範出現過幾次；add 就加一。 */
  shown(id, add = false) { const p = readPlay(), n = p.shown[id] || 0; if (add) { p.shown[id] = n + 1; writePlay(p); } return n; },
  log(id, misses = 0) { const p = readPlay(); p.log.push({ d: dayOf(), id, ...(misses ? { m: misses } : {}) }); p.log = p.log.slice(-LOG_MAX); p.lastDay = dayOf(); writePlay(p); },
  place(id) { const p = readPlay(); if (p.lastPlace === id) return; p.lastPlace = id; writePlay(p); },
  /** 大人辦公室的「玩了什麼」：每一種幾次、常卡住幾次。 */
  report(days = 7) {
    const from = dayOf(new Date(Date.now() - (days - 1) * 864e5)), today = dayOf(), map = new Map();
    for (const e of readPlay().log) { if (e.d < from) continue; const row = map.get(e.id) || { id: e.id, times: 0, today: 0, misses: 0 }; row.times++; if (e.d === today) row.today++; row.misses += e.m || 0; map.set(e.id, row); }
    return [...map.values()].sort((a, b) => b.today - a.today || b.times - a.times);
  },
  nextGame: game => nextMathGame(game, roomLevel())?.id || null, games: () => quickMathGames(roomLevel()).map(g => g.id),
  saved: studentSaved,
  on: fn => bus.on('progress', fn),

  load: record => saveStudent(record),
};

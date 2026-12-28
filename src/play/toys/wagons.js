// 數學小火車六節車廂各放哪些玩具（規格 5.1），以及今天要玩哪一個。
import { mathGame, nextMathGame } from '../../games/math/room-registry.js';

export const WAGONS = Object.freeze([
  { id: 'platform', deco: 'platform', games: ['count', 'boarding', 'boarding-count', 'empty-seats', 'dispatch'] },
  { id: 'freight', deco: 'freight', games: ['cargo', 'balance', 'luggage', 'bag-drop'] },
  { id: 'ticket', deco: 'ticket', games: ['ticket-sum', 'tickets', 'compare', 'clock', 'platform-timetable'] },
  { id: 'yard', deco: 'yard', games: ['order', 'pattern', 'missing-car', 'shunting-yard'] },
  { id: 'track', deco: 'track', games: ['tracks', 'maze', 'program', 'switch-platform', 'single-line-meet'] },
  { id: 'picnic', deco: 'picnic', games: ['sharing', 'treasure', 'differences', 'mosaic'] },
].map(w => Object.freeze({ ...w, games: Object.freeze(w.games) })));

/** 五種鐵道題裡，單線會車 5 歲才有；其他鐵道題和拆合車廂三種年齡都有。 */
const RAIL_LEVELS = { 'single-line-meet': ['medium', 'large'] };
export const fits = (game, level) => (mathGame(game)?.levels || RAIL_LEVELS[game] || ['small', 'medium', 'large']).includes(level);

/** 場景寫好的遊戲。放進 scenes/game/ 就會自己出現，不用登記。 */
let built = null;
try { built = Object.keys(import.meta.glob(['../scenes/game/*.js', '!../scenes/game/*.wip.js'])).map(p => p.split('/').pop().slice(0, -3)); } catch { /* 單元測試沒有打包工具，由測試自己給 */ }
export const readyGames = list => (Array.isArray(list) ? list : built || ['cargo', 'order']);

/** 進來時停在哪一節、哪個玩具在動。want 是今天要去的，done 是剛玩完的。 */
export function currentToy({ level, ready, want = null, done = null, stamps = {}, next = game => nextMathGame(game, level)?.id }) {
  const ok = game => ready.includes(game) && fits(game, level), all = WAGONS.flatMap(w => w.games).filter(ok), wagonOf = game => WAGONS.findIndex(w => w.games.includes(game));
  let game = null;
  if (done) { game = done; for (let i = 0; i < 30; i++) { game = next(game); if (!game || game === done) break; if (ok(game)) break; } if (!ok(game) || game === done) game = all.find(g => g !== done) || done; }
  else if (want && ok(want)) game = want;
  else if (want) { const near = WAGONS[wagonOf(want)]?.games.filter(ok) || []; game = near[0] || null; }
  game ||= all.find(g => !stamps[g]) || all[0] || WAGONS[0].games[0];
  return { game, wagon: Math.max(0, wagonOf(done || game)) };
}

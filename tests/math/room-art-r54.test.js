// R54 守門測試：遊戲室和火車謎題的畫面要用手繪圖，不可以再拿表情符號、幾何符號或濾鏡轉色充數。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { LEVELS, SHAPES } from '../../src/games/math/engine.js';
import { createRound } from '../../src/games/math/room-play.js';
import { mathGames, ROUND_GAMES } from '../../src/games/math/room-registry.js';
import { adventureScene } from '../../src/games/math/adventure-ui.js';
import { explorerScene } from '../../src/games/math/explorers.js';
import { workshopScene } from '../../src/games/math/workshop.js';
import { discoveryScene } from '../../src/games/math/discovery.js';
import { ticketsScene } from '../../src/games/math/tickets.js';
import { activityScene } from '../../src/games/math/activities.js';
import { arithmeticScene } from '../../src/games/math/arithmetic-ui.js';
import { numberScene } from '../../src/games/math/number-scenes.js';
import { isNumberTrip } from '../../src/games/math/number-trips.js';
import { KIT_COLUMNS, KIT_NAMES, KIT_ROWS } from '../../src/games/math/room-art-map.js';
import { kit, hedges } from '../../src/games/math/room-art.js';
import { RAIL_COLORS } from '../../src/games/puzzles/common.js';

const read = path => readFileSync(path, 'utf8');
const PICTURE_GLYPH = /[\u{1F000}-\u{1FAFF}▣◆■▲●◷✉⛰⚓✦]/u;
const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const esc = value => String(value);
function scene(q, round) {
  if (isNumberTrip(q.game)) return numberScene(q, round.solved, round);
  if (q.game === 'tickets') return ticketsScene(q, round, { esc });
  if (['program', 'balance'].includes(q.game)) return workshopScene(q, round, { esc });
  if (['luggage', 'maze'].includes(q.game)) return explorerScene(q, round, { esc });
  if (q.game === 'differences') return discoveryScene(q, round, { esc });
  if (['tracks', 'sharing', 'treasure'].includes(q.game)) return adventureScene(q, round);
  if (['pattern', 'cargo', 'clock'].includes(q.game)) return activityScene(q, round, { esc, byId: () => null, image: () => '' });
  if (q.game === 'boarding') return arithmeticScene(q, { solved: round.solved, input: '', touch: true });
  return '';
}

test('R54 no round shows an emoji or a geometric glyph where a picture belongs', () => {
  let seen = 0;
  for (const level of Object.keys(LEVELS)) for (const game of mathGames({ level }).filter(g => g.playable && ROUND_GAMES.includes(g.id))) for (let seed = 1; seed <= 4; seed++) {
    const round = createRound({ game: game.id, level, rng: seeded(seed * 97) });
    for (const q of round.questions) for (const solved of [false, true]) {
      const html = scene(q, { ...round, solved });
      if (!html) continue;
      seen += 1;
      assert.doesNotMatch(html, PICTURE_GLYPH, `${game.id} ${level}`);
    }
  }
  assert.ok(seen > 400, `只檢查到 ${seen} 個畫面`);
  assert.doesNotMatch(read('src/games/math/room-ui.js').replace(/✦ (?:\{n\}|\$\{total\})|完成這一輪 ✦|'✦'/g, ''), /[\u{1F000}-\u{1FAFF}]/u);
});

test('R54 every small picture named in the code is in the atlas, and the CSS points at the right cells', () => {
  for (const shape of Object.keys(SHAPES)) assert.ok(KIT_NAMES.includes(shape) && KIT_NAMES.includes(`ink-${shape}`), shape);
  for (const color of ['red', 'blue', 'green', 'yellow', 'purple', 'orange']) for (const kind of ['bag', 'bin', 'wagon']) assert.ok(KIT_NAMES.includes(`${kind}-${color}`), `${kind}-${color}`);
  assert.throws(() => kit('不存在'));
  const at = name => { const i = KIT_NAMES.indexOf(name); return [(i % KIT_COLUMNS) / (KIT_COLUMNS - 1) * 100, Math.floor(i / KIT_COLUMNS) / (KIT_ROWS - 1) * 100]; };
  const css = read('src/games/math/room-art.css');
  for (const [name, key] of [['wagon-flat', 'flat'], ['bulb', 'bulb'], ['tile-green', 'tile-green'], ['tile-orange', 'tile-orange'], ['tile-blue', 'tile-blue']]) {
    const [x, y] = at(name), found = css.match(new RegExp(`--${key}-x:([\\d.]+)%;--${key}-y:([\\d.]+)%`));
    assert.ok(found, key);
    assert.ok(Math.abs(found[1] - x) < 0.01 && Math.abs(found[2] - y) < 0.01, `${key} 應該是 ${x}% ${y}%`);
  }
  const near = (source, name) => { const [x, y] = at(name); const pair = `${x ? x.toFixed(3) + '%' : '0'} ${y ? y.toFixed(3) + '%' : '0'}`; assert.ok(source.includes(pair), `${name} 應該是 ${pair}`); };
  near(read('src/games/puzzles/rail-play.css'), 'chest');
  near(read('src/games/math/math-home.css'), 'ticket'); near(read('src/games/math/math-home.css'), 'ticket-blue');
});

test('R54 shared maze walls are drawn once and the outer hedge is always closed', () => {
  const count = html => (html.match(/class="hedge /g) || []).length;
  assert.equal(count(hedges(15, 0, 3, 3)), 2, '左上角畫上邊和左邊');
  assert.equal(count(hedges(15, 8, 3, 3)), 4, '右下角四邊都要畫');
  assert.equal(count(hedges(2 | 4, 4, 3, 3)), 0, '中間格的右牆和下牆交給隔壁那一格畫');
});

test('R54 every train colour has its own painted pictures and nothing is recoloured by a filter', () => {
  for (const color of Object.keys(RAIL_COLORS)) for (const view of ['train', 'top', 'car']) assert.ok(existsSync(`public/art/r54/${view}-${color}.webp`), `${view}-${color}`);
  for (const dir of ['src/games/puzzles', 'src/games/math']) for (const name of readdirSync(dir).filter(file => /\.(?:js|css)$/.test(file)))
    assert.doesNotMatch(read(`${dir}/${name}`), /hueRotate|hue-rotate|feColorMatrix/, `${dir}/${name}`);
});

test('R54 the three safety lessons use lesson scenes, never the modelling check pictures', () => {
  for (const file of ['src/shared/safety-ui.js', 'src/shared/safety-scene.js']) assert.doesNotMatch(read(file), /previews\//);
  for (const name of ['road', 'platform', 'runway']) assert.ok(existsSync(`public/art/r54/safety-${name}.webp`));
});

test('R54 all referenced art files exist and the round stays inside its size budget', () => {
  const used = new Set();
  const scan = dir => { for (const entry of readdirSync(dir, { withFileTypes: true })) { const path = `${dir}/${entry.name}`; if (entry.isDirectory()) scan(path); else if (/\.(?:js|css)$/.test(entry.name)) for (const m of read(path).matchAll(/art\/r54\/([\w-]+\.webp)/g)) used.add(m[1]); } };
  scan('src');
  for (const name of used) assert.ok(existsSync(`public/art/r54/${name}`), name);
  const bytes = readdirSync('public/art/r54').reduce((sum, name) => sum + statSync(`public/art/r54/${name}`).size, 0);
  assert.ok(bytes <= 5.2 * 1024 * 1024, `art/r54 共 ${(bytes / 1048576).toFixed(2)} MB`);
});

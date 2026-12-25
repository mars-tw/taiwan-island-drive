// 手機唸不出題目時的示範：每一種玩法都要有，指的東西要在，而且不能洩漏答案。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { ROUND_GAMES } from '../../src/games/math/room-registry.js';
import { ROOM_DEMOS, roomDemo } from '../../src/games/math/room-demo.js';

registerHooks({ load: (url, context, next) => url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context) });
const { demoPoints } = await import('../../src/shared/voice-help.js');
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('遊戲室每一種玩法都有自己的示範', () => {
  assert.deepEqual(Object.keys(ROOM_DEMOS).sort(), [...ROUND_GAMES].sort());
  for (const game of ROUND_GAMES) assert.deepEqual(roomDemo(game, true), [['tap', '[data-room="next"]']]);
});

test('示範選答案時一個一個指過去，不會停在某一個上面按下去', () => {
  for (const [game, steps] of Object.entries(ROOM_DEMOS)) for (const [kind, selector] of steps) {
    if (/answers|data-order|data-digit|data-luggage-bin|data-find|data-difference|data-maze|data-ticket-pay|data-balance-weight|data-program/.test(selector)) assert.equal(kind, 'sweep', `${game} ${selector}`);
  }
});

test('示範指的東西，畫面的程式裡真的有', () => {
  const screens = readdirSync(new URL('../../src/games/math/', import.meta.url)).filter(name => name.endsWith('.js') && name !== 'room-demo.js').map(name => read(`src/games/math/${name}`)).join('\n');
  for (const steps of Object.values(ROOM_DEMOS)) for (const [, selector] of steps) {
    const name = /\[(data-[\w-]+)|#([\w-]+)|\.([\w-]+)/.exec(selector); const wanted = name[1] || name[2] || name[3];
    assert.ok(screens.includes(wanted), `${selector} 找不到`);
  }
});

function thing(x, y, w = 60, h = 60, extra = {}) { return { disabled: false, getBoundingClientRect: () => ({ x, y, width: w, height: h }), closest: () => null, ...extra }; }
const page = map => ({ querySelectorAll: selector => map[selector] || [] });

test('位置換算：看得到的才指，畫面上沒有的步驟跳過，指過去時頭尾都會到', () => {
  const root = page({ '#a': [thing(100, 100, 200, 100)], '.pick': [thing(0, 300), thing(100, 300), thing(200, 300), thing(300, 300), thing(400, 300)], '.gone': [thing(0, 0, 0, 0)], '.off': [thing(10, 10, 60, 60, { disabled: true })] });
  const points = demoPoints([['look', '#a'], ['sweep', '.pick'], ['tap', '.gone'], ['tap', '.off'], ['tap', '.nothing']], root);
  assert.deepEqual(points[0], { kind: 'look', x: 200, y: 150 });
  const sweep = points.slice(1); assert.equal(sweep.length, 4);
  assert.deepEqual([sweep[0].x, sweep.at(-1).x], [30, 430]);
  assert.deepEqual(demoPoints(undefined, root), []);
});

test('每一個唸題目的地方，都告訴示範要怎麼做（或說明為什麼不用）', () => {
  const files = ['src/games/math/room-ui.js', 'src/games/math/island-trip.js', 'src/games/puzzles/rail-shell.js', 'src/games/train/main.js', 'src/games/flight/voice.js', 'src/games/car/main.js', 'src/shared/academy-ui.js', 'src/shared/safety-ui.js', 'src/shared/content-r1-ui.js'];
  for (const file of files) for (const [call] of read(file).matchAll(/void speakNative\([^\n]*/g)) assert.match(call, /help|chime:\s*false/, `${file}: ${call.slice(0, 120)}`);
});

test('小手和紙條用點陣圖，不用線條圖頂替', () => {
  assert.doesNotMatch(read('src/shared/voice-help.js') + read('src/shared/voice-help.css'), /<svg|border-radius:\s*50%|gradient/);
  for (const file of ['helper-hand.webp', 'cloud.webp']) assert.equal(readFileSync(new URL(`../../public/art/r55/${file}`, import.meta.url)).subarray(8, 12).toString(), 'WEBP');
});

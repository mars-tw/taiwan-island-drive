import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, questionSignature, seededRandom } from '../../src/games/math/engine.js';
import { NUMBER_TRIPS, carriageNumbers, spokenNumberQuestion } from '../../src/games/math/number-trips.js';
import { numberScene } from '../../src/games/math/number-scenes.js';
import { quickMathGames, nextMathGame } from '../../src/games/math/room-registry.js';
import { act, createRound, currentQuestion, roundGuide } from '../../src/games/math/room-play.js';
import { readRoom, recordRound } from '../../src/games/math/room-store.js';
import { setLanguage } from '../../src/shared/i18n.js';
import { tx } from '../../src/games/math/room-text.js';

test('three groups of four direct games fit each parent age band, including a full rotation from the last game', () => {
  for (const level of Object.keys(LEVELS)) {
    const games = quickMathGames(level);
    assert.equal(new Set(games.map(g => g.id)).size, 12);
    assert.deepEqual(games.slice(0, 4).map(g => g.id), Object.keys(NUMBER_TRIPS));
    for (const [i, game] of games.entries()) {
      assert.equal(game.kind, 'round');
      assert.ok(game.levels.includes(level));
      assert.equal(nextMathGame(game.id, level), games[(i + 1) % games.length]);
    }
  }
});

test('the picture, choices and actual solution agree across all three number ranges', () => {
  for (const [level, { max, stops }] of Object.entries(LEVELS)) {
    for (const game of Object.keys(NUMBER_TRIPS)) for (let seed = 1; seed <= 30; seed++) {
      const round = createRound({ game, level, rng: seededRandom(seed) });
      assert.equal(round.questions.length, stops);
      assert.equal(new Set(round.questions.map(questionSignature)).size, stops);
      for (const q of round.questions) {
        const [a, b, gap] = q.numbers;
        assert.equal(new Set(q.choices).size, 3);
        assert.ok(q.choices.every(n => Number.isInteger(n) && n >= 0 && n <= max));
        assert.ok(q.choices.includes(q.answer));
        const scene = numberScene(q, false);
        if (game === 'missing-car') {
          const numbers = carriageNumbers(q);
          assert.ok(numbers.every(n => n >= 1 && n <= max));
          assert.equal(q.answer, (numbers[gap - 1] + numbers[gap + 1]) / 2);
          assert.match(scene, /gap">(?:<i [^>]*><\/i>)<b class="wagon-ask">\?<\/b><\/span>/);
          assert.match(numberScene(q, true), new RegExp(`gap">(?:<i [^>]*></i>)<b class="wagon-number">${q.answer}</b></span>`));
        } else if (game === 'ticket-sum') {
          assert.equal(q.answer, a + b);
          assert.equal((scene.match(/<i class="rk [^>]*><\/i>/g) || []).length, q.answer);
        } else {
          assert.ok(a <= max && b <= a);
          assert.equal(q.answer, a - b);
          assert.equal((scene.match(/class="number-(?:bag|seat)"/g) || []).length, q.answer);
        }
      }
    }
  }
});

test('the youngest children can solve the middle gap using the first car alone', () => {
  const round = createRound({ game: 'missing-car', level: 'small', rng: seededRandom(3) });
  for (const q of round.questions) {
    assert.equal(q.numbers[2], 1);
    assert.equal(q.answer, q.numbers[0] + 1);
    assert.match(roundGuide(round).help, /再往下數一個/);
    act(round, { type: 'answer', value: q.answer });
    act(round, { type: 'next' });
  }
  assert.ok(round.finished);
});

test('a miss keeps the same task, feedback is bilingual, and results survive a storage round trip', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    for (const game of Object.keys(NUMBER_TRIPS)) {
      const round = createRound({ game, level: 'medium', rng: seededRandom(91) });
      for (const q of round.questions) {
        assert.equal(currentQuestion(round), q);
        assert.equal(act(round, { type: 'answer', value: '' }).kind, 'noop');
        const wrong = act(round, { type: 'answer', value: q.choices.find(n => n !== q.answer) });
        assert.equal(wrong.kind, 'wrong');
        assert.doesNotMatch(wrong.message, /\d/);
        assert.equal(act(round, { type: 'next' }).kind, 'noop');
        assert.equal(act(round, { type: 'hint' }).message, q.hint);
        assert.equal(currentQuestion(round), q);
        setLanguage('en', { persist: false });
        for (const text of [spokenNumberQuestion(q), wrong.message, q.hint, ...Object.values(roundGuide(round))]) {
          assert.doesNotMatch(tx(text), /[\u3400-\u9fff]/);
        }
        setLanguage('zh-Hant', { persist: false });
        assert.equal(act(round, { type: 'answer', value: String(q.answer) }).kind, 'correct');
        assert.equal(act(round, { type: 'answer', value: String(q.answer) }).kind, 'noop');
        act(round, { type: 'next' });
      }
      assert.ok(round.finished);
      assert.equal(recordRound(game, round.questions).stamps, 1);
      const recentQuestions = readRoom().recentQuestions;
      assert.ok(round.questions.every(q => recentQuestions.includes(questionSignature(q))));
      const again = createRound({ game, level: 'medium', rng: seededRandom(91), recentQuestions });
      assert.ok(again.questions.every(q => !recentQuestions.includes(questionSignature(q))));
    }
    assert.equal(readRoom().rounds, 4);
    assert.equal(Object.keys(readRoom().stamps).length, 4);
  } finally {
    setLanguage('zh-Hant', { persist: false });
    delete globalThis.localStorage;
  }
});

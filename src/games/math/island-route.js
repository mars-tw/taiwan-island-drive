// Store the puzzle, not DOM or timers. A tap advances exactly one station.
export const ageBand = { small: 0, medium: 1, large: 2 };
export function newTrip(level, done = 0, random = Math.random) {
  const rank = ageBand[level] ?? 0;
  const length = 3 + rank + (done % 2);
  const candidates = (target) => {
    const values = [target, target - 1];
    if (rank > 0) values.push(target + 1);
    for (let i = values.length - 1; i; i--) {
      const j = Math.floor(random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  };
  const signal = 3 + rank + (done % 3);
  return { level, done, stage: 0, tickets: done === 0 ? [0] : [], length, signal,
    planks: candidates(length), lanes: candidates(signal), misses: 0, tried: null };
}
export function validTrip(s) {
  if (!s || !Object.hasOwn(ageBand, s.level) || !Number.isSafeInteger(s.done) || s.done < 0 ||
    ![0,1,2,3].includes(s.stage) || s.stage === 3 && s.done === 0) return false;
  const shape = newTrip(s.level, s.done - Number(s.stage === 3), () => 0);
  const count = 2 + ageBand[s.level];
  return ['planks','lanes'].every(k => Array.isArray(s[k]) && s[k].length === shape[k].length &&
    shape[k].every(n => s[k].includes(n))) && s.length === shape.length && s.signal === shape.signal &&
    Array.isArray(s.tickets) && s.tickets.length <= count && new Set(s.tickets).size === s.tickets.length &&
    s.tickets.every(i => Number.isInteger(i) && i >= 0 && i < count) && (s.tickets.length === count) === (s.stage > 0) &&
    Number.isSafeInteger(s.misses) && s.misses >= 0 && (s.tried === null || Number.isInteger(s.tried));
}
export function choose(s, value) {
  if (!validTrip(s) || s.stage === 3 || !Number.isInteger(value)) return 'ignored';
  if (s.stage === 0) {
    const count = 2 + ageBand[s.level];
    if (value < 0 || value >= count) return 'ignored';
    if (s.tickets.includes(value)) { s.misses++; s.tried = value; return 'retry'; }
    s.tickets.push(value);
    s.tried = null; s.misses = 0;
    if (s.tickets.length !== count) return 'ticket';
  } else {
    const bridge = s.stage === 1;
    if (!(bridge ? s.planks : s.lanes).includes(value)) return 'ignored';
    if (value !== (bridge ? s.length : s.signal)) {
      s.misses++; s.tried = value;
      return 'retry';
    }
  }
  s.stage++; s.tried = null; s.misses = 0;
  if (s.stage < 3) return 'next';
  s.done++;
  return 'complete';
}

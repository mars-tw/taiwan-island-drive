// 停車場、月台、機棚共用：該亮哪一條路、在背後先載立體場景、出發、開不起來時「今天在保養」。
import { prepare, mark, drop, troubleOf } from '../gl.js';
import { quality } from './cab.js';

/** 下一條該走的：還沒開過、輪得到的那一條；都開過了，就挑星星最少的。 */
export function nextTrip(trips) {
  return trips.find(t => t.open && !t.rating) || [...trips].sort((a, b) => a.rating - b.rating)[0];
}
/** 第一次來只有一條路，之後四條都在（還沒輪到的也能開，只是不算那一關）。 */
export const tripsShown = (trips, visits) => (visits > 0 || trips.some(t => t.rating) ? trips : [nextTrip(trips)]);

export function createDepot({ stage, progress, voice, coach, go, trouble, sfx, kind, options }) {
  const id = `hub/${kind}`, trips = progress.journeys(kind), next = nextTrip(trips), visits = progress.shown(`${id}:visit`, true), shown = tripsShown(trips, visits);
  let since = 0, off = false, broken = null; const wait = ms => stage.wait(ms);
  /** 載入不能擋手指，所以切小塊、手指碰著就停（gl.js）。 */
  const load = trip => { const p = prepare(kind, { quality: quality(), ...options(trip) }); since = mark(); p.catch(error => { broken = error; }); return p; };
  return {
    trips, next, visits, shown, get gone() { return off; }, get broken() { return broken; },
    warm(trip = next) { void load(trip).catch(() => {}); },
    /**
     * 出發。show 是這裡的動畫（車開出去、列車進山洞），busy 是還沒載好時多演的那一段，會一直重複到好為止。
     * 第二次點沒有用，不會出發兩次。
     */
    async launch(trip, { show, busy, params = {} } = {}) {
      if (off) return; off = true; stage.input.only([]); coach.quiet();
      let ready = false; const loading = load(trip).then(() => { ready = true; }, error => { broken = error; ready = true; });
      await Promise.race([show?.(), wait(2600)]);
      while (!ready) await Promise.all([busy?.(), wait(700)]);
      await loading; if (broken) return this.repair();
      await go(`ride/${kind}`, { journey: trip.id, free: !trip.open, ...params }, { via: 'train' });
    },
    /** 立體畫面開不起來：說在保養，兩秒後回小島，原因寫到大人的辦公室。 */
    async repair() { off = true; trouble?.(id, broken || new Error(troubleOf() || '立體畫面開不起來')); sfx.play('clunk'); void voice.say('ride/broken', {}, { force: true }); await wait(2600); await go('island', { broken: kind }, { via: 'cloud' }); },
    leave() { off = true; drop(since); },
  };
}

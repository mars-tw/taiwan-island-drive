// 小遊戲共用的判斷（規格 2.4）：什麼時候算好、多放了要退幾個、三種年齡差在哪裡。
// 這支不碰畫面，全部是算式，測試直接叫。

/** 手離開以後等多久。對了 1.2 秒就過；還做得完的停 5 秒，小孩想事情比較久。 */
export const SETTLE = Object.freeze({ right: 1200, doable: 5000, again: 2600 });

/** 三種年齡在操作上差在哪裡。題目難度由規則檔決定，這裡只管手。 */
const HANDS = Object.freeze({
  small: Object.freeze({ checkEach: true, spill: 1, bundle: false }),
  medium: Object.freeze({ checkEach: false, spill: 5, bundle: false }),
  large: Object.freeze({ checkEach: false, spill: 5, bundle: true }),
});
export const hands = level => HANDS[level] || HANDS.small;

/** 放了 have 個、要 need 個，現在算哪一種。 */
export function verdict(have, need) {
  if (have === need) return 'right';
  if (have > need) return 'over';
  return have > 0 ? 'short' : 'empty';
}

/**
 * 多放了要退幾個。held 是放進去之前有幾個，adding 是這次放幾個。
 * 3～4 歲只退多的；5 歲以上連同這次放的，最後五個一起滑出來（不到五個就全部），
 * 這樣一直塞塞到過就行不通，要重新想還差幾個。
 * 回傳 { keep 留下幾個, out 從裡面滑出幾個, bounce 手上這次的退幾個 }。
 */
export function overflow({ level, held, need, adding = 1 }) {
  const total = held + adding;
  if (total <= need) return { keep: total, out: 0, bounce: 0 };
  const back = Math.min(total, Math.max(hands(level).spill, total - need, adding));
  return { keep: total - back, out: Math.max(0, back - adding), bounce: adding };
}

/** 照順序排的東西，從頭數起對了幾個；第一個不對的後面全部不算。 */
export function matched(list, answer) {
  let n = 0;
  while (n < list.length && n < answer.length && list[n] === answer[n]) n++;
  return n;
}

/**
 * 「停下來就算好」的計時器。每動一次就重新等，最後一次才算數。
 * wait 傳 stage.wait，暫停時會跟著停。
 */
export function createSettle(wait) {
  let turn = 0;
  return {
    /** ms 之後沒有再被叫到，就執行 fn。 */
    after(ms, fn) {
      const mine = ++turn;
      wait(ms).then(() => { if (mine === turn) { turn++; fn(); } });
    },
    cancel() { turn++; },
  };
}

/** 可以重現的亂數，給測試和 ?seed= 用。 */
export function seeded(seed) {
  let a = (Number(seed) || 1) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 一格一格擺：n 個東西，每排 per 個，回傳第 i 個的位置（中心是 0,0，由下往上疊）。 */
export function stack(i, { per, dx, dy, n = per }) {
  const row = Math.floor(i / per), inRow = Math.min(per, n);
  return { x: (i % per - (inRow - 1) / 2) * dx, y: -row * dy };
}

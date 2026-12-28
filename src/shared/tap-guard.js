// 孩子喜歡連點。第一下把畫面換掉以後，後面幾下不能算在新畫面上（以前會闖進下一頁、開到別的遊戲、換掉車子）。
// 規則只有一條：同一個位置接著點、手指底下的東西已經換了，就不收，一直到手停下來為止。
// 東西沒換就照收，所以數數、裝箱、轉彎、油門這些要快點的不受影響。滑鼠和鍵盤的程式點擊也不擋。
const SAME_PLACE = 32, REST = 620, FRESH_PAGE = 800, BUSY = 5000, MEMORY = 'island-last-tap';
const CONTROL = 'button,a,summary,label,input,select,[data-tap-key],[role="button"]';

/** 這顆按鈕是誰。有些畫面每點一下就整個重畫，所以不能只看是不是同一個節點。 */
export function controlKey(element) {
  if (!element) return '';
  if (element.dataset?.tapKey) return element.dataset.tapKey;
  const data = Object.entries(element.dataset || {}).filter(([name]) => !/^i18n/.test(name)).map(([name, value]) => `${name}=${value}`).join('&');
  const name = element.id || data ? `${element.id}|${data}` : `${element.className}`;
  // 沒有名字的，還有「好了」這種每一步都長在同一個位置的，要連上面的字一起看。
  return element.id || data && element.dataset.dispatch !== 'check' ? name : `${name}|${(element.textContent || '').trim().slice(0, 24)}`;
}

/** 純判斷，方便測試。時間都是毫秒，last 是上一下。 */
export function shouldIgnore(last, tap, { changed, sincePage = Infinity, otherPage = false, painting = false }) {
  if (!last || Math.hypot(tap.x - last.x, tap.y - last.y) > SAME_PLACE) return false;
  if (otherPage && sincePage < FRESH_PAGE && tap.time - last.time < 10000) return true;
  // painting：上一下已經算數，但新畫面還沒真的畫出來，孩子看到的還是舊的。手機忙多久就等多久。
  return changed && tap.time - last.time < (painting ? BUSY : REST);
}

/** 同一顆鍵按一下開、再按一下關的（返航、火車暫停）：連點只算第一下，手停 1.5 秒後再按才算反悔。回傳「還在連點嗎」。 */
export function stillTapping(rest = 1500) {
  let at = -Infinity;
  return (now = performance.now()) => { const again = now - at < rest; at = now; return again; };
}

export function installTapGuard({ stageAt, busy = () => false } = {}) {
  const born = performance.now(), wall = event => performance.timeOrigin + event.timeStamp;
  let last = null, otherPage = false, ignoring = false, painting = 0, turn = 0;
  try { last = JSON.parse(sessionStorage.getItem(MEMORY)); otherPage = !!last; } catch { /* 記不住就只管這一頁 */ }
  function identify(target, x, y) {
    const control = target?.closest?.(CONTROL);
    const stage = stageAt?.(x, y, !!control || !!target?.closest?.('[data-paper]'));
    return { key: control ? 'button:' + controlKey(control) : 'actor:' + (stage?.key || ''), scene: stage?.scene, born: stage?.born };
  }
  const remember = () => { try { sessionStorage.setItem(MEMORY, JSON.stringify(last)); } catch { /* 同上 */ } };
  function swapped(event, tap) {
    if (!last) return false;
    const newScene = !!tap.scene && last.scene !== tap.scene;
    const changed = newScene || tap.key !== last.key;
    const sincePage = event.timeStamp - (newScene ? tap.born : born);
    if (!shouldIgnore(last, tap, { changed, sincePage, otherPage: otherPage || newScene, painting: !!painting })) return false;
    // 旁邊一顆按鈕離得很近，上一顆還在原地時照常收。
    return newScene || otherPage || identify(document.elementFromPoint(last.x, last.y), last.x, last.y).key !== last.key;
  }
  function painted() {
    const mine = painting = ++turn;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (painting !== mine) return;
      painting = 0;
      if (last) { last.time = Math.max(last.time, performance.timeOrigin + performance.now()); remember(); }
    }));
  }
  const read = event => ({ x: event.clientX, y: event.clientY, time: wall(event), ...identify(event.target, event.clientX, event.clientY) });
  function suppress(event) {
    if (last) { last.time = Math.max(last.time, wall(event)); remember(); }
    event.preventDefault(); event.stopImmediatePropagation();
  }
  addEventListener('pointerdown', event => {
    if (event.isPrimary === false || event.button > 0) return;
    const tap = read(event);
    ignoring = busy() || swapped(event, tap);
    if (ignoring) return suppress(event);
    last = tap; otherPage = false; remember();
  }, true);
  // 舞台用 pointerup，iPhone 上不一定跟著 click。保護要從換完畫面開始算。
  addEventListener('pointerup', event => {
    if (event.isPrimary === false || event.button > 0) return;
    if (ignoring) return suppress(event);
    if (last) painted();
  }, true);
  addEventListener('click', event => {
    if (!event.isTrusted || event.detail === 0) return;
    if (ignoring || busy() || swapped(event, read(event))) return suppress(event);
    painted();
  }, true);
}

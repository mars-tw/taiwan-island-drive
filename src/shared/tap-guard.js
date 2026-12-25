// 孩子喜歡連點。第一下把畫面換掉以後，後面幾下不能算在新畫面上（以前會闖進下一頁、開到別的遊戲、換掉車子）。
// 規則只有一條：同一個位置接著點、手指底下的東西已經換了，就不收，一直到手停下來為止。
// 東西沒換就照收，所以數數、裝箱、轉彎、油門這些要快點的不受影響。滑鼠和鍵盤的程式點擊也不擋。
const SAME_PLACE = 32, REST = 620, FRESH_PAGE = 800, BUSY = 5000, MEMORY = 'island-last-tap';
const CONTROL = 'button,a,summary,label,input,select,[role="button"]';

/** 這顆按鈕是誰。有些畫面每點一下就整個重畫，所以不能只看是不是同一個節點。 */
export function controlKey(element) {
  if (!element) return '';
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

export function installTapGuard() {
  const born = performance.now(), wall = event => performance.timeOrigin + event.timeStamp;
  let last = null, otherPage = false, ignoring = false, painting = 0, turn = 0;
  try { last = JSON.parse(sessionStorage.getItem(MEMORY)); otherPage = !!last; } catch { /* 記不住就只管這一頁 */ }
  const control = target => target?.closest?.(CONTROL) || null;
  const remember = () => { try { sessionStorage.setItem(MEMORY, JSON.stringify({ x: last.x, y: last.y, time: last.time, key: last.key })); } catch { /* 同上 */ } };
  /** 這一下落在的東西，是不是在手指底下偷偷換掉的。 */
  function swapped(event, tap) {
    const element = control(event.target);
    const same = !!element && !otherPage && (element === last?.element || controlKey(element) === last?.key);
    // 上一下按的東西還好好地在原地：畫面沒有換，只是點到旁邊另一顆。
    const still = !otherPage && last && controlKey(control(document.elementFromPoint(last.x, last.y))) === last.key;
    return shouldIgnore(last, tap, { changed: !same && !still, sincePage: event.timeStamp - born, otherPage, painting: !!painting });
  }
  addEventListener('pointerdown', event => {
    if (event.isPrimary === false || event.button > 0) return;
    const element = control(event.target), tap = { x: event.clientX, y: event.clientY, time: wall(event) };
    ignoring = swapped(event, tap);
    if (ignoring) { last = { ...last, time: tap.time }; event.stopImmediatePropagation(); }
    else { last = { ...tap, key: controlKey(element), element }; otherPage = false; }
    remember();
  }, true);
  addEventListener('click', event => {
    if (!event.isTrusted || event.detail === 0) return;
    // 手機忙的時候，第二下會在第一下生效之前就碰到螢幕，等它真的算數時畫面才剛換掉，所以這裡要再看一次。
    const tap = { x: event.clientX, y: event.clientY, time: wall(event) };
    if (!ignoring && !swapped(event, tap)) {
      // 換畫面本身可能就要半秒，所以從新畫面真的出現那一刻才開始算。
      const mine = painting = ++turn;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (painting !== mine) return;
        painting = 0;
        if (last) { last.time = Math.max(last.time, performance.timeOrigin + performance.now()); remember(); }
      }));
      return;
    }
    if (last) { last = { ...last, time: Math.max(last.time, tap.time) }; remember(); }
    event.preventDefault(); event.stopImmediatePropagation();
  }, true);
}

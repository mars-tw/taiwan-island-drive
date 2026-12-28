// 三種駕駛共用的立體畫面：從頭到尾只有一張畫布、一個 WebGLRenderer（iPhone 只給幾個，每趟開新的會被系統收走）。
// 這支很小，不直接 import three；真的要載立體場景時才去拿。
//
//   prepare('train', 選項)   出發的地方在背後先載，不會擋到手指
//   take('train', 選項)      進駕駛場景時拿，沒載好就等到好
//   mark() / drop(記號)      離開駕駛：放掉場景、模型、貼圖，畫布縮成一點點，繪圖環境留著。
//                            記號之後又有人來拿（出發的地方 → 駕駛場景），就不放
//
// 每一種駕駛都回傳同一個樣子的東西：{ load(選項), tick(dt), still(), resize(), freeze(on), dispose(), stats() }

/** 測試會把 open 和三個 maker 換成不用顯示卡的版本。 */
export const parts = {
  open: openGl,
  car: () => import('../games/car/ride.js'),
  train: () => import('../games/train/ride.js'),
  flight: () => import('../games/flight/ride.js'),
};

let view = null;            // { canvas, renderer, lost }
let current = null;         // { kind, ride:Promise, value }
let trouble = '', serial = 0;
const lostListeners = new Set();

/* ------------------------------------------------- 切小塊載入 */
const fingers = new Map();
if (typeof window !== 'undefined') {
  const down = e => fingers.set(e.pointerId, performance.now()), up = e => fingers.delete(e.pointerId);
  addEventListener('pointerdown', down, { capture: true, passive: true });
  for (const name of ['pointerup', 'pointercancel']) addEventListener(name, up, { capture: true, passive: true });
}
/** 手指正碰著畫面（壓著一秒半沒放的不算，可能是手掌）。 */
const touching = () => { const now = performance.now(); for (const at of fingers.values()) if (now - at < 1500) return true; return false; };
const rest = ms => new Promise(done => setTimeout(done, ms));
let since = 0;
/**
 * 做完一小塊就叫一次。這一輪還沒超過 6 毫秒就直接繼續；超過就把主執行緒讓出來，
 * 手指碰著的時候整個停下來，等孩子放手再繼續。蓋子已經蓋住畫面（rush）就不讓。
 */
export async function slice() {
  if (slice.rush) return;
  const now = performance.now();
  if (now - since < 6) return;
  await rest(0); while (touching() && !slice.rush) await rest(30);
  since = performance.now();
}
slice.rush = false;

/* --------------------------------------------------- 一張畫布 */
/** 打開（或接回）畫布。這台機器開不起來就丟出錯誤，原因記在 trouble。 */
async function openGl() {
  if (view && !view.lost) return view;
  const { createRenderer } = await import('../shared/storybook/paint.js');
  const canvas = document.createElement('canvas'); canvas.className = 'ride-view'; canvas.setAttribute('aria-hidden', 'true');
  try {
    const renderer = createRenderer(canvas), mine = { canvas, renderer, lost: false };
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); if (mine.lost) return;
      mine.lost = true; trouble = 'webglcontextlost'; const dead = current; current = null; dead?.value?.dispose();
      for (const fn of [...lostListeners]) fn();
    });
    view = mine; return view;
  } catch (error) { trouble = `webgl: ${error?.message || error}`; throw error; }
}
/** 畫面現在多大（點）。還沒放進舞台時先照整個視窗算，載入用不到真的大小。 */
export function viewSize(canvas) {
  const box = canvas.isConnected ? canvas.getBoundingClientRect() : null;
  return box && box.width > 1 && box.height > 1 ? { w: Math.round(box.width), h: Math.round(box.height) } : { w: Math.max(1, innerWidth), h: Math.max(1, innerHeight) };
}

/* ------------------------------------------------- 拿一種駕駛 */
/** 在背後先載。同一種駕駛換了選項（換路、換車）就接著換，不會重開。 */
export function prepare(kind, options = {}) {
  serial++;
  if (current?.kind !== kind) {
    const old = current; old?.value?.dispose(); if (old && !old.value) old.stale = true;
    const mine = current = { kind, value: null, stale: false, queue: Promise.resolve() };
    mine.open = (async () => {
      const gl = view = await parts.open(), maker = await parts[kind](); await slice();
      const ride = maker.createRide({ canvas: gl.canvas, renderer: gl.renderer, slice });
      if (mine.stale) { ride.dispose(); throw new Error('換了別種駕駛'); }
      mine.value = ride; return ride;
    })();
    mine.open.catch(() => {});
  }
  const mine = current;
  mine.queue = mine.queue.catch(() => {}).then(async () => { const ride = await mine.open; await ride.load(options); return ride; });
  mine.queue.catch(error => { if (!mine.stale && current === mine) { trouble ||= String(error?.message || error); console.error('立體場景沒載成', error); } });
  return mine.queue;
}
/** 進場景時用：選項跟背後載的一樣就馬上回來。這時候蓋子已經蓋住畫面，沒載完的就一口氣載完，不用再讓手指。 */
export function take(kind, options) { slice.rush = true; return prepare(kind, options).finally(() => { slice.rush = false; }); }
export const mark = () => serial;
export function drop(since = serial) {
  if (since !== serial) return;
  const old = current; current = null; if (!old) return;
  old.stale = true; old.value?.dispose();
  if (view && !view.lost) { view.canvas.remove(); view.renderer.setPixelRatio(1); view.renderer.setSize(1, 1, false); view.renderer.renderLists.dispose(); }
}
export const canvasOf = () => view?.canvas || null;
/** 上一次開不起來的原因，給大人的辦公室看。沒事就是空字串。 */
export const troubleOf = () => trouble;
/** 繪圖環境被系統收走時叫一聲。回傳取消。 */
export function onLost(fn) { lostListeners.add(fn); return () => lostListeners.delete(fn); }

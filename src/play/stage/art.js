// 圖：照 art-manifest.js 找檔案和切格，先解碼好才放上畫面，離場就放掉。
import { ART, PACKS } from '../art-manifest.js';
import { appUrl } from '../../shared/paths.js';

import { TEST } from '../flags.js';
const loaded = new Map();     // 網址 → { img, ready:Promise, w, h, packs:Set }
let peak = 0;
const missing = new Set();

/** 'island/places-1#garage' → { key, cell } */
export const splitKey = id => { const i = id.indexOf('#'); return i < 0 ? { key: id, cell: '' } : { key: id.slice(0, i), cell: id.slice(i + 1) }; };

/** 找一張圖：回傳 { src, w, h（整張）, box:[x,y,w,h]（這一格）, pivot, whole } 或 null。 */
export function lookup(id) {
  const { key, cell } = splitKey(id), entry = ART[key], box = cell ? entry?.cells?.[cell] : null;
  if (!entry || (cell && !box)) { missing.add(id); return null; }
  return { src: entry.src, w: entry.w, h: entry.h, box: box || [0, 0, entry.w, entry.h], pivot: entry.pivot?.[cell] || null, whole: !box, ready: entry.ready !== false };
}
/** 切格動畫：'talk' → ['talk-0','talk-1',…]；找不到回傳空的。 */
export function frames(key, name) {
  const cells = ART[key]?.ready ? ART[key].cells || {} : {}, out = [];
  for (let i = 0; Object.hasOwn(cells, `${name}-${i}`); i++) out.push(`${key}#${name}-${i}`);
  return out;
}
export const hasArt = id => { const { key, cell } = splitKey(id), e = ART[key]; return !!e?.ready && (!cell || !!e.cells?.[cell]); };

/** 'coach' 整包，或 'coach/coach-talk' 單張 → 要載哪些檔。 */
export function filesOf(packs) {
  const out = new Set();
  for (const pack of packs) {
    const keys = pack.includes('/') ? [splitKey(pack).key] : PACKS[pack] || Object.keys(ART).filter(k => k.startsWith(`${pack}/`));
    for (const key of keys) if (ART[key]?.ready) out.add(ART[key].src);
  }
  return [...out];
}
function fetchImage(src, owner) {
  let item = loaded.get(src);
  if (!item) {
    const img = new Image(); img.decoding = 'async';
    item = { img, w: 0, h: 0, ok: false, owners: new Set() };
    item.ready = new Promise(done => {
      const finish = ok => { item.ok = ok; item.w = img.naturalWidth; item.h = img.naturalHeight; note(); done(item); };
      img.onload = () => (img.decode ? img.decode().then(() => finish(true), () => finish(true)) : finish(true));
      img.onerror = () => { console.warn(`圖沒載到：${src}`); finish(false); };
    });
    img.src = appUrl(src); loaded.set(src, item);
  }
  if (owner) item.owners.add(owner);
  return item;
}
const sizeOf = () => { let n = 0; for (const item of loaded.values()) n += item.w * item.h * 4; return n; };
const note = () => { peak = Math.max(peak, sizeOf()); };

export const art = {
  /** 解碼完才算好。同一張圖好幾包都要用，也只載一次。 */
  load(packs, owner = 'free') { return Promise.all(filesOf(packs).map(src => fetchImage(src, owner).ready)); },
  /** 只抓檔案、不解碼（島上閒著時先把今天要去的地方抓下來）。 */
  warm(packs) { for (const src of filesOf(packs)) if (!loaded.has(src)) void fetch(appUrl(src)).then(r => r.blob()).catch(() => {}); },
  release(packs, owner = 'free') { this.drop(owner, new Set(filesOf(packs))); },
  /** 某個場景離開了：它帶進來、別人沒在用的圖全部放掉。 */
  drop(owner, only = null) {
    for (const [src, item] of loaded) {
      if (only && !only.has(src)) continue;
      item.owners.delete(owner);
      if (!item.owners.size) { item.img.onload = item.img.onerror = null; item.img.src = ''; loaded.delete(src); }
    }
  },
  use: fetchImage, lookup, frames, has: hasArt,
  /** 這幾包的圖是不是都解碼好了。 */
  ready: packs => filesOf(packs).every(src => loaded.get(src)?.ok === true),
  isReady: src => loaded.get(src)?.ok === true,
  bytes() { return { decoded: sizeOf(), peak, files: loaded.size, missing: [...missing] }; },
  debug: TEST,
};

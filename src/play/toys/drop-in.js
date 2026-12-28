// 「裝進去」的共用手法（規格 5.3）：一堆拿不完的東西，和一個會一格一格裝滿的地方。
// 用在裝箱、分行李、分點心、書包、付票、天平、送便當。只管東西怎麼動，對不對由場景問規則。
import { TAP } from '../stage/math.js';

let serial = 0;

/**
 * 一堆東西。最上面那個拿得走，拿走就再冒一個出來。
 * opts: { at:{land,port}, w（一個數字，或 {land,port}）, z, name, label, pad, targets, onDrop(item, target), backdrop:[[往右,往下],…] 墊在下面的 }
 * 回傳 { top, put(圖), glow(on), take() 不用手也拿一個, close() }
 */
export function createPile(t, layer, opts) {
  const { input } = t;
  const { w, z = 6, name = 'pile', label, targets, onDrop } = opts;
  let { at, art, pad = 0, backdrop = [] } = opts, top = null, under = [], open = true;

  // 直向的東西畫得比較大，墊在下面的也要跟著離遠一點。
  const grown = way => (w?.land ? w[way] / w.land : 1);
  const shifted = (dx, dy) => Object.fromEntries(Object.entries(at).map(([way, ref]) => [way, [ref[0], ref[1], ref[2] + dx * grown(way), ref[3] + dy * grown(way)]]));
  function layBase() {
    under.forEach(a => a.remove());
    under = backdrop.map(([dx, dy], i) => layer.actor(art, { ...shifted(dx, dy), w, z: z - 1, name: `${name}-under-${i}` }));
  }
  function grow(ms = 180) {
    if (!open || top) return;
    const item = layer.actor(art, { ...at, w, z, name: `${name}-top`, label, live: true, scale: 1 });
    item.serial = ++serial;
    item.set({ scale: .6, alpha: 0 });
    item.to({ scale: 1, alpha: 1 }, ms, 'back');
    item.hit(pad);
    item.off = input.drag(item, {
      targets, snap: opts.snap,
      onStart() { t.touched(); item.sway(false); },
      onDrop(target) { if (!target) return opts.onMiss?.(item); release(item); onDrop(item, target); },
    });
    top = item;
  }
  function release(item) {
    if (item !== top) return;
    item.off?.(); item.lift(false); item.glow(false); item.sway(false);
    item.name = item.el.dataset.actor = `${name}-out`;
    top = null; grow();
  }
  return {
    get top() { return top; },
    /** 換一種貨，整堆重擺；next 可以順便換位置、墊在下面的。 */
    put(next, place = {}) { art = next; ({ at = at, pad = pad, backdrop = backdrop } = place); open = true; top?.off?.(); top?.remove(); top = null; layBase(); grow(260); },
    /** 沒放進去的，自己回到堆裡。 */
    back(item, ms = 300) {
      item.off?.(); item.lift(false);
      const spot = Object.fromEntries(Object.entries(at).map(([way, ref]) => [way, [...ref]]));
      return item.to({ at: spot, rot: (item.serial % 2 ? -1 : 1) * 200, scale: .7, alpha: .9 }, ms, 'inOut').then(() => item.remove());
    },
    /** 阿路幫忙拿的：跟手拿的一樣，交給場景放。 */
    take() { const item = top; if (item) release(item); return item; },
    glow(on = true) { top?.glow(on); },
    close() { open = false; top?.off?.(); top?.remove(); top = null; under.forEach(a => a.remove()); under = []; },
  };
}

/**
 * 會裝滿的地方。host 是台車、盤子、票盤這種東西，裝進去的會變成它的一部分，host 開走就一起走。
 * opts: { slot(i, need) → {x,y,w}（離 host 中心多遠）, z, ghost:'虛線位子的圖' }
 */
export function createBin(t, host, opts) {
  const { stage, input, sfx, buzz = () => {} } = t;
  const { slot, z = 10, ghost } = opts;
  let items = [], ghosts = [], need = 0, counting = null;

  /** 東西變成 host 的孩子，之後位置是離 host 中心多遠。 */
  function settle(item, i) {
    const p = slot(i, need);
    Object.assign(item.opts, { land: undefined, port: undefined, at: undefined, x: p.x, y: p.y, w: p.w });
    item.state.scale = 1; item.z(z + i);
    host.add(item); item.measure();
  }
  function shade() { ghosts.forEach((g, i) => g.to({ alpha: i < items.length ? 0 : 1 }, 120)); }

  const api = {
    get count() { return items.length; },
    get items() { return items; },
    /** 換一題：需要幾個；show 是要不要把空位畫出來。 */
    reset(count, { show = true } = {}) {
      items.forEach(a => a.remove()); ghosts.forEach(a => a.remove()); items = []; ghosts = []; need = count;
      if (show) this.reveal();
    },
    /** 把空位畫出來。7～8 歲平常看不到，提示到第四段才給看。 */
    reveal() {
      if (ghosts.length || !ghost) return;
      for (let i = 0; i < need; i++) {
        const p = slot(i, need), g = host.layer.actor(ghost, { x: p.x, y: p.y, w: p.w, z: z - 1, name: `slot-${i}`, alpha: i < items.length ? 0 : 1 });
        host.add(g); ghosts.push(g);
      }
    },
    /** 放進下一個空位。from 是手上那個東西；回傳落定以後的 Promise。 */
    async add(item, { ms = 190, quiet = false } = {}) {
      const i = items.length; items.push(item); shade();
      const p = slot(i, need), w = item.size.w || p.w;
      item.z(400);
      // 掛上台車前要從車內座標換算成舞台座標。
      const scale = host.state.scale;
      await item.to({ at: [host, p.x * scale, p.y * scale], scale: item.state.scale * p.w * scale / w }, ms, 'bounce');
      if (item.gone || !items.includes(item)) return;
      settle(item, items.indexOf(item));
      if (!quiet) { sfx.play('thud', { rate: 1 + Math.min(i, 12) * .03 }); buzz('snap'); }
      item.pop(.86);
    },
    /** 從最後面拿 n 個出來，變回場景裡自由的東西。 */
    pull(n = 1) {
      const out = items.splice(Math.max(0, items.length - n), n).reverse();
      out.forEach(item => free(item, host)); shade(); return out;
    },
    /** 拿走指定的一個，後面的往前補。 */
    lose(item) {
      const at = items.indexOf(item); if (at < 0) return;
      items.splice(at, 1); if (item.parent) free(item, host); shade();
      items.slice(at).forEach((a, k) => { const p = slot(at + k, need); Object.assign(a.opts, { x: p.x, y: p.y }); a.z(z + at + k); a.to({ x: p.x, y: p.y }, 200); });
    },
    /**
     * 裡面的東西可以拿出來：從上面拖走就是最後那一個；點一下叫 onTap（數一數）。
     * area() 是摸得到的範圍。onTake() 拿起來的那一刻、onAway(item) 放到外面、onPut(item) 又放回來。
     */
    grab({ area, onTap, onTake, onAway, onPut }) {
      let held = null, from = null;
      return input.press(host, {
        area, sound: 'tap',
        onDown() { held = null; from = host.point(); },
        onMove(p) {
          if (!held) {
            if (Math.hypot(p.dx, p.dy) < TAP.far || !items.length || t.locked) return;
            held = api.pull(1)[0]; held.lift(true); t.touched(); sfx.play('lift'); onTake();
          }
          held.set({ x: from.x + p.x, y: from.y + p.y - 40 });
        },
        onUp(p) {
          if (!held) { if (p.tap) onTap?.(); return; }
          const item = held, box = area(), at = item.point(); held = null; item.lift(false);
          const inside = Math.abs(at.x - box.x) < box.w / 2 && Math.abs(at.y - box.y) < box.h / 2;
          (p.lost || inside ? onPut : onAway)(item);
        },
      });
    },
    /** 空位一格一格亮，看得出少幾個。 */
    async blink() { for (const g of ghosts.slice(items.length)) { g.wiggle(1, 6); await stage.wait(70); } },
    /** 一個一個（或一排一排）數給他看。say(n) 念數字。 */
    countAloud(say, { by = 1, ms = 460 } = {}) {
      if (counting) return counting;
      const batch = items.slice();
      async function count() {
        for (let i = 0; i < batch.length; i++) {
          // 換了題目或箱子已經加減過，就不再接著數舊箱子。
          if (stage.dead || t.locked || batch.length !== items.length || batch.some((a, k) => a !== items[k])) return;
          const row = by > 1 && i + by <= batch.length ? batch.slice(i, i + by) : [batch[i]];
          row.forEach(a => a.pop(.8)); i += row.length - 1;
          t.touched?.();
          // 每段錄音長度不同，等說完才換下一個數字。
          await Promise.all([say(i + 1), stage.wait(ms)]);
        }
      }
      counting = count().finally(() => { counting = null; });
      return counting;
    },
  };
  return api;
}

/** 從 host 身上拆下來，留在畫面上原來的地方。 */
export function free(item, host) {
  const p = item.point(), layer = host.layer;
  host.kids.delete(item); item.parent = null; item.el.classList.remove('kid'); layer.el.append(item.el);
  item.opts.x = p.x; item.opts.y = p.y; item.set({ x: p.x, y: p.y }); return item;
}

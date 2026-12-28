// 用手繪數字圖排出 0～99。style：wood 橘黃、white 白字、chalk 粉筆、tag 圓牌。
// host 是要貼在上面的東西，數字會跟著它一起動。
import { art } from '../stage/art.js';

const INK = { white: '#fff', chalk: '#fff', wood: '#7a4210', tag: '#7a4210' };
const WIDE = .62;          // 一個字實際多寬（格子是正方形，字比較窄）

export function number(host, value, { style = 'white', h = 90, x = 0, y = 0, z = 20 } = {}) {
  let digits = [];
  const api = {
    value: null,
    set(n) {
      if (n === api.value) return api;
      digits.forEach(d => d.remove()); digits = []; api.value = n;
      if (n === null || n === undefined) return api;
      const list = [...String(n)];
      digits = list.map((c, i) => {
        const id = `common/digits#${style}-${c}`, drawn = art.has(id);
        const d = host.layer.actor(drawn ? id : '', { x: x + (i - (list.length - 1) / 2) * h * WIDE, y, w: h, h, z, name: `digit-${c}` });
        if (!drawn) d.text(c, { size: h * .8, color: INK[style] });
        host.add(d); return d;
      });
      return api;
    },
    pop() { digits.forEach(d => d.pop(.8)); },
    glow() { digits.forEach(d => d.wiggle(1, 8)); },
    hide() { digits.forEach(d => d.set({ alpha: 0 })); },
    show() { digits.forEach(d => d.set({ alpha: 1 })); },
  };
  return api.set(value);
}

/** 圓點排成骰子的樣子，不認得數字也比得出來。離中心的比例，n 是 0～9。 */
const DICE = {
  0: [], 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  7: [[-1, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [1, 1]], 8: [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]],
  9: [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]],
};
export function dots(host, n, art, { x = 0, y = 0, gap = 22, w = 18, z = 21 } = {}) {
  return (DICE[n] || []).map(([dx, dy], i) => {
    const d = host.layer.actor(art, { x: x + dx * gap, y: y + dy * gap, w, z, name: `dot-${i}` });
    host.add(d); return d;
  });
}

// R54：遊戲室的手繪小圖（學院新程式，MIT）。圖檔在 public/art/r54/，由 scripts/build-art-r54.py 裝成圖集，
// 出處和提示詞在 docs/content/r54/art/manifest.json。樣式在 room-art.css。
// 這裡只吐 HTML 字串：各玩法的 *Scene 函式在 Node 測試裡也能跑。圖都是裝飾，名稱寫在旁邊的文字或 aria-label。
import { KIT_COLUMNS, KIT_NAMES, KIT_ROWS } from './room-art-map.js';
import { appUrl } from '../../shared/paths.js';

/** 圖集裡的一個小物件，例如 kit('apple')；turn 是轉幾個四分之一圈。 */
export function kit(name, className = '', turn = 0) {
  const at = KIT_NAMES.indexOf(name);
  if (at < 0) throw new Error(`Unknown room picture: ${name}`);
  const x = (at % KIT_COLUMNS) / (KIT_COLUMNS - 1) * 100, y = Math.floor(at / KIT_COLUMNS) / (KIT_ROWS - 1) * 100;
  return `<i class="rk ${className}" style="--kx:${+x.toFixed(3)}%;--ky:${+y.toFixed(3)}%${turn ? `;rotate:${turn * 90}deg` : ''}" aria-hidden="true"></i>`;
}
/** 火車頭，底下自己帶一段軌道。 */
export const engine = className => `<span class="rail-car ${className}">${picture('engine')}</span>`;
/** 單張大圖（火車頭、貨車、天平零件）。 */
export const picture = (name, className = '') => `<img class="${className}" src="${appUrl(`art/r54/${name}.webp`)}" alt="" draggable="false" decoding="async">`;

// 方向鈕：同一支手繪箭頭轉四個方向。
const TURN = { up: 0, right: 1, down: 2, left: 3 };
export const arrow = (name, className = '') => kit('arrow', `rk-arrow ${className}`, TURN[name]);

// 車站迷宮和指令小司機共用的樹籬。每一格只畫上邊和左邊，最右和最下再補一排，兩格共用的牆不會畫兩次。
export function hedges(walls, index, columns, rows) {
  const last = { right: index % columns === columns - 1, down: Math.floor(index / columns) === rows - 1 };
  const kind = (index * 7 + Math.floor(index / columns) * 3) % 3;
  return `${walls & 1 ? `<i class="hedge hedge-up hedge-${kind}"></i>` : ''}${walls & 8 ? `<i class="hedge hedge-left hedge-${(kind + 1) % 3}"></i>` : ''}`
    + `${last.right && walls & 2 ? `<i class="hedge hedge-right hedge-${(kind + 2) % 3}"></i>` : ''}${last.down && walls & 4 ? `<i class="hedge hedge-down hedge-${kind}"></i>` : ''}`;
}

// 題目資料裡的點心是符號，畫面換成手繪圖。
export const SNACK_ART = Object.freeze({ '🍎': 'apple', '🍓': 'strawberry', '🍊': 'orange' });
export const FRIEND_ART = Object.freeze(['bear', 'rabbit', 'redpanda']);
export const WAGON_COLORS = Object.freeze(['blue', 'yellow', 'orange', 'green', 'red', 'purple']);
/** 一節有號碼的小車廂；同一個號碼永遠同一個顏色，搬來搬去才認得出來。 */
export const numberWagon = value => `${kit(`wagon-${WAGON_COLORS[Math.abs(Number(value) || 0) % WAGON_COLORS.length]}`, 'wagon-art')}<b class="wagon-number">${value}</b>`;

// 小火車工坊。作品只記配件代號，重播時照當下的安全區重鋪鐵路。
export const COLORS = ['red', 'orange', 'green', 'blue', 'purple'];
export const PLACES = ['stop', 'bridge', 'tunnel', 'cherry'];
export const BADGES = ['duck', 'butterfly', 'flower', 'star'];
export const SLOTS = 3, CAPACITY = 3;
export const initial = () => ({
  route: ['cherry', 'bridge', 'stop'],
  cars: [{ badge: 'duck', color: 'orange' }],
});

function model(value, emptyAllowed = false) {
  if (!Array.isArray(value?.route) || value.route.length !== 3 || !value.route.every(item => PLACES.includes(item))) return null;
  const cars = value.cars;
  if (!Array.isArray(cars) || (!emptyAllowed && !cars.length) || cars.length > CAPACITY) return null;
  if (!cars.every(c => BADGES.includes(c?.badge) && COLORS.includes(c?.color))) return null;
  return { route: [...value.route], cars: cars.map(({ badge, color }) => ({ badge, color })) };
}

export function workshop(raw) {
  const list = Array.isArray(raw?.gallery) ? raw.gallery.slice(0, SLOTS) : [];
  const last = Number.isInteger(raw?.latest) ? list[raw.latest] : null;
  const gallery = list.map(v => model(v)).filter(Boolean);
  const latest = model(last) ? list.slice(0, raw.latest).filter(v => model(v)).length : Math.max(0, gallery.length - 1);
  const draft = model(raw?.draft, true) || model(gallery[latest]) || initial();
  return { v: 1, draft, gallery, latest };
}

// 作品簿和桌上的零件分開。相同作品可以再開，不耗一格；滿了由孩子指名哪一格可以換掉。
export function fileTrain(state, replace) {
  const page = model(state.draft);
  if (!page) return { status: 'empty' };
  const gallery = state.gallery.slice();
  const same = gallery.findIndex(item => JSON.stringify(item) === JSON.stringify(page));
  if (same !== -1) return { status: 'exists', next: { ...state, latest: same } };
  const latest = gallery.length < SLOTS ? gallery.length : replace;
  if (!Number.isInteger(latest) || latest < 0 || latest >= SLOTS) return { status: 'full' };
  gallery[latest] = page;
  return { status: 'saved', next: { ...state, gallery, latest } };
}

// 車站和橋面要平。兩端延伸出畫面，留給車尾進場和出站。編輯與展示共用同一組坡度。
export function buildTrack(route, { cx, spacing, baseline, width }) {
  if (!(spacing > 0) || ![cx, spacing, baseline, width].every(Number.isFinite)) throw new RangeError('軌道尺寸不正確');
  const height = { bridge: -.23, stop: 0, tunnel: .09, cherry: -.055 };
  const sites = route.map((id, i) => ({
    id, x: cx + spacing * (i - 1), y: baseline + spacing * height[id],
  }));
  const points = [];
  // 洞口外的軌道也分段。若整列車長的引道只用一段，彎道內插會在洞口折回。
  for (let x = sites[0].x - spacing * .5; ; x -= spacing * .5) {
    points.unshift([x, sites[0].y]);
    if (x <= -300) break;
  }
  for (const { x, y } of sites) points.push([x - spacing * .17, y], [x, y], [x + spacing * .17, y]);
  for (let x = sites[2].x + spacing * .5; ; x += spacing * .5) {
    points.push([x, sites[2].y]);
    if (x >= width + 900) break;
  }
  return { sites, points };
}

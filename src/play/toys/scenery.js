// 小遊戲的底圖。後層貼上緣；前層照「地上那條線」對齊，橫向直向同一張圖，
// 站在線上的東西（台車、車頭）兩種方向都踩得到地。
const TALL = 1024 / 1536;

/**
 * line：前層圖裡那條線在圖高的幾成（0 是上緣）。
 * land、port：{ up 那條線離畫面下緣多少 su, w 圖寬 }，也可以是收 view 的函式。
 *   多寫 seam（離下緣多少）的話，圖畫到那裡為止，底下再接一張；接縫要藏在鐵軌這種東西下面。
 * far：橫向時遠景往上推多少（0 貼上緣，1 貼下緣），山被前面擋住的時候用。
 */
export function scenery(stage, pack, { line = 0, land, port, far = null, sky = '#8fd8f7' }) {
  stage.sky(sky);
  const back = stage.layer('back', { z: 0, parallax: 0 }), front = stage.layer('front', { z: 1, parallax: 0 });
  const view = back.actor(`${pack}/back`), anywhere = { land: ['C', 'B', 0, 0], port: ['C', 'B', 0, 0] };
  const ground = front.actor(`${pack}/front`, { ...anywhere, z: 0, w: 1600 }); let more = null;
  const put = (a, y, w) => { a.opts.land = a.opts.port = ['C', 'B', 0, y]; a.resize(w); a.place(); a.write(); };
  const lay = () => {
    const v = stage.view, pick = v.land ? land : port, { up, w = 1600, seam = 0 } = typeof pick === 'function' ? pick(v) : pick;
    // 圖要蓋到接縫（沒有就蓋到最下面），平板比較寬的時候也要蓋到兩邊。
    const wide = Math.max(seam ? 0 : w, ((up - seam) / (1 - line) + (seam ? 0 : 30)) / TALL, v.w + 40), tall = wide * TALL;
    if (far !== null && v.land) view.set({ y: view.opts.h / 2 - (view.opts.h - v.h) * far });
    put(ground, -up + (.5 - line) * tall, wide);
    if (seam) { more ||= front.actor(`${pack}/front`, { ...anywhere, z: -1, flip: true, name: 'front-more' }); more.show(); put(more, -seam + (.5 - .42) * tall - 6, wide); } else more?.hide();
  };
  lay(); stage.onLayout(lay);
  return { back, front, ground };
}

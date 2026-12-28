// 飛機三段中間的雲：從兩邊合起來、換好、再打開。外殼有給 curtain 就用同一套雲，沒有就用場景裡自己的兩片。
export function createClouds({ stage, curtain }) {
  if (curtain) return { through: fn => curtain('cloud', fn) };
  const layer = stage.layer('clouds', { z: 600, parallax: 0 }), size = () => Math.max(stage.view.h * 1.15, stage.view.w * 0.75);
  return {
    async through(fn) {
      const w = size(), v = stage.view, pair = [-1, 1].map(sign => layer.actor('common/cloud-l', { x: sign < 0 ? -w * 0.6 : v.w + w * 0.6, y: v.h / 2, w, h: w, flip: sign > 0, live: true, name: 'cloud' }));
      await Promise.all(pair.map((c, i) => c.to({ x: i ? v.w - w * 0.42 : w * 0.42 }, 360, 'out'))); await fn();
      await stage.wait(60); await Promise.all(pair.map((c, i) => c.to({ x: i ? v.w + w * 0.6 : -w * 0.6 }, 400, 'in'))); for (const c of pair) c.remove();
    },
  };
}

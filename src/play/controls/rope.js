// 汽笛繩：往下拉就鳴笛，拉越長響越久，放手自己縮回去。點一下就是拉一下。
export function createRope({ layer, input, land, port, w, length = 90, z = 22, onPull, onHold }) {
  const handle = layer.actor('ride-train/controls#rope-handle', { land, port, w, z, live: true, name: 'rope', label: '汽笛' });
  // 繩子是把手的一部分，上面多留一段藏在畫面外，拉下來才不會斷
  const cord = layer.actor('ride-train/controls#rope', { w: w * 0.5, z: -1, name: 'cord' }); handle.add(cord); cord.set({ x: 0, y: -(cord.size.h / 2 + w * 0.3) });
  let pulled = false, amount = 0;
  const off = input.pull(handle, {
    axis: 'y', length, spring: true, sound: 'tap',
    onMove(v) { amount = v; if (v > 0.55 && !pulled) { pulled = true; handle.art('ride-train/controls#rope-handle-held'); onPull?.(v); } if (v < 0.2 && pulled) { pulled = false; handle.art('ride-train/controls#rope-handle'); onHold?.(false); } },
  });
  layer.stage.onLayout(() => cord.set({ x: 0, y: -(cord.size.h / 2 + w * 0.3) }));
  return { actor: handle, off, get pulled() { return pulled; }, get amount() { return amount; } };
}

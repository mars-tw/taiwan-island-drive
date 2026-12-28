// 門鈕：轉半圈或點一下就開（關）門，自己彈回來。圖案跟著門是開是關換。
export function createKnob({ layer, input, land, port, w, z = 18, onTurn, onTouch }) {
  const key = open => `ride-train/controls#knob-${open ? 'open' : 'closed'}`;
  const knob = layer.actor(key(false), { land, port, w, z, live: true, name: 'knob', label: '車門' });
  let open = false, fired = false;
  const off = input.turn(knob, {
    min: -190, max: 190, spring: true, tap: 170, sound: 'knock',
    onTurn(deg) { if (Math.abs(deg) < 3) { fired = false; knob.art(key(open)); return; } knob.art(`${key(open)}-down`); onTouch?.(); if (!fired && Math.abs(deg) >= 110) { fired = true; onTurn?.(); } },
    onEnd() { fired = false; knob.art(key(open)); },
  });
  return { actor: knob, off, show(next) { open = next; knob.art(key(open)); }, get open() { return open; } };
}

// 遊戲中固定的東西只有三樣：左上角的房子、星星罐、題號燈。都是畫出來的物件，沒有底板。
import { Actor } from './stage/actor.js';
import { art } from './stage/art.js';
import { sfx } from './sound/sfx.js';

export function createHud(stage, input, { onHouse } = {}) {
  const layer = stage.layer('hud', { z: 800, parallax: 0 }), hud = { layer, house: null, jar: null };
  /** 房子：點一下就走。 */
  hud.showHouse = ({ land = ['L', 'T', 88, 88], port = ['L', 'T', 88, 88] } = {}) => {
    if (hud.house) return hud.house; const a = hud.house = new Actor(layer, 'common/hud#house-0', { land, port, w: 136, h: 136, name: 'house', label: '回小島' });
    input.tap(a, () => { if (art.has('common/hud#house-1')) a.art('common/hud#house-1'); void a.wiggle(1, 6); onHouse?.(); }, { sound: 'door-open', priority: .2 }); return a;
  };
  /** 星星罐。set(n) 直接換，add(n, from) 一顆一顆飛進去。 */
  hud.stars = (n = 0, { land = ['R', 'T', -88, 88], port = ['R', 'T', -88, 88], digits = true, small = false } = {}) => {
    const w = small ? 110 : 136, jar = hud.jar = new Actor(layer, 'common/hud#jar', { land, port, w, h: w, name: 'jar' }); let value = n; const number = [];
    const face = () => {
      jar.art(value <= 0 ? 'common/hud#jar' : `common/hud#jar-${value < 10 ? 1 : value < 60 ? 2 : 3}`); for (const d of number.splice(0)) d.remove(); if (!digits) return;
      const text = String(value), size = 58, wide = text.length * 34; [...text].forEach((c, i) => { const d = new Actor(layer, art.has('common/digits#white-0') ? `common/digits#white-${c}` : '', { x: 0, y: 0, w: size, h: size, name: 'count' }); if (!d.id) d.text(c, { size: 46, color: '#fff' }); jar.add(d); d.set({ x: -wide / 2 + 17 + i * 34, y: w * .5 }); number.push(d); });
    };
    face(); jar.count = () => value; jar.setCount = v => { value = v; face(); };
    jar.fill = async (k, from) => { for (let i = 0; i < k; i++) { sfx.play(`star-${Math.min(3, i + 1)}`); const go = stage.fx.fly('star', from, jar, 560).then(() => { value++; face(); void jar.pop(1.05); stage.fx.burst('spark', jar, 8); }); if (i === k - 1) await go; else await stage.wait(200); } };
    return jar;
  };
  /** 題號燈：只給看，不能點。 */
  hud.lamps = (n, { land = ['C', 'T', 0, 70], port = ['C', 'T', 50, 80] } = {}) => {
    const w = n > 3 ? 78 : 88, gap = w + (n > 3 ? 4 : 10), list = Array.from({ length: n }, (_, i) => { const dx = (i - (n - 1) / 2) * gap, at = r => [r[0], r[1], (r[2] || 0) + dx, r[3]]; return new Actor(layer, 'common/hud#lamp-off', { land: at(land), port: at(port), w, h: w, name: `lamp-${i}` }); });
    return { actors: list, light(i) { const a = list[i]; if (!a) return; a.art('common/hud#lamp-on'); void a.pop(1.1); sfx.play(`star-${Math.min(3, i + 1)}`); stage.fx?.burst('spark', a, 10); }, set(k) { list.forEach((a, i) => a.art(i < k ? 'common/hud#lamp-on' : 'common/hud#lamp-off')); }, hide() { for (const a of list) a.remove(); } };
  };
  /** 木牌加 2～4 個字。 */
  hud.sign = (parent, text, { x = 0, y = 0, w = 170, size = 42, z = 5 } = {}) => { const s = new Actor(parent.layer, 'common/hud#sign', { w, h: w * .62, name: 'sign', z }); parent.add(s); s.opts.land = s.opts.port = [0, 0, x, y]; s.place(); s.write(); s.text(text, { size, color: '#4a2a0c' }); return s; };
  return hud;
}
/** 用畫好的數字排一個數。回傳那一排的東西。 */
export function digits(parent, value, { set = 'white', size = 96, gap = .62, x = 0, y = 0 } = {}) {
  const text = String(value), out = []; [...text].forEach((c, i) => { const id = `common/digits#${set}-${c}`, d = new Actor(parent.layer, art.has(id) ? id : '', { w: size, h: size, name: `digit-${c}` }); d.opts.land = d.opts.port = [0, 0, x + (i - (text.length - 1) / 2) * size * gap, y]; if (!d.id) d.text(c, { size: size * .8, color: set === 'white' ? '#fff' : '#7a4210' }); parent.add(d); out.push(d); }); return out;
}

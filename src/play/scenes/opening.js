// 第一次開 App：標題是海上漂來的木頭招牌，雲散開就能選車。點任何地方直接跳過去。
import { getLanguage } from '../../shared/i18n.js';
import { sfx } from '../sound/sfx.js';

export const packs = ['island/sky', 'island/sea', 'island/far', 'logo'], house = false, nap = false;
export async function create({ stage, input, go, preload, progress }) {
  // 新朋友直接上車。已在小島玩過其他課程的孩子保留原入口。
  const start = progress.isNew() || progress.lastCrew() ? 'team' : 'island';
  const sky = stage.layer('sky', { z: 0, parallax: 0 }), sea = stage.layer('sea', { z: 1, parallax: 0 });
  sky.actor('island/sky'); const far = sky.actor('island/far', { land: ['C', 'C', 60, -60], port: ['C', 'C', 40, 60], w: 1700 }); far.float(4, 2600);
  sea.tile('island/sea', { land: [-200, 430, 2000, 900], port: [-200, 760, 1300, 1200], size: 760 });
  const swell = sea.tile('island/sea', { land: [-200, 434, 2000, 900], port: [-200, 764, 1300, 1200], size: 1010, alpha: .34, live: true }); stage.animate(swell.el, [{ transform: 'translate(-46px,-12px)' }, { transform: 'translate(46px,12px)' }], { duration: 4200, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
  const sign = sea.actor(getLanguage() === 'zh-Hant' ? 'logo/zh' : 'logo/en', { land: ['C', 'C', 0, -20], port: ['C', 'C', 0, -90], w: { land: 640, port: 600 }, z: 5, live: true, label: '出發' });
  let gone = false; const leave = () => { if (gone) return; gone = true; sfx.play('whistle-short'); void sign.pop(); void go(start, { first: true }, { via: 'cloud' }); };
  input.tap(sign, leave); input.ground(leave);
  return { enter() { void preload(start); sign.set({ x: sign.state.x + 260 }); void sign.to({ x: sign.state.x - 260 }, 900, 'out'); sign.float(16, 1300); sfx.play('splash'); stage.fx.burst('splash', stage.view.w / 2, stage.view.h * .66, 18); void stage.wait(1150).then(leave); } };
}

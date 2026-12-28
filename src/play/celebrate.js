// 過關慶祝，全部遊戲共用這一套。2.2 秒，點一下可以跳過。只負責演，不寫存檔。
import { Actor } from './stage/actor.js';
import { art } from './stage/art.js';
import { sfx } from './sound/sfx.js';
import { music } from './sound/music.js';
import { buzz } from './sound/haptics.js';
import { createAlu } from './coach.js';

/**
 * 駕駛給 { mode, journeyId, rating, stars, academy, from }；小遊戲給 { game, stamps, from }。
 * from 是星星從哪裡飛出來（場景裡的東西或座標），不給就從畫面中間。
 */
export function createCelebrate({ stage, hud, voice, coach, progress }) {
  return async function celebrate(result = {}) {
    const { game = '', stamps = 0, rating = 0, stars = 0, from = null, say = null } = result, view = stage.view, mid = { x: view.w / 2, y: view.h * .42 };
    coach?.quiet(); voice.stop(); stage.input.only([]);
    const layer = stage.layer('party', { z: 900, parallax: 0 }), out = []; const add = (id, o) => { const a = new Actor(layer, id, o); out.push(a); return a; };
    let hurry = null; const skip = new Promise(done => { hurry = done; }), tap = () => hurry(); stage.root.ownerDocument.addEventListener('pointerdown', tap, { passive: true });
    const twin = coach?.alu?.el; if (twin) { twin.style.transition = 'opacity .15s'; twin.style.visibility = 'hidden'; }   // 舉旗子的那個就是他，畫面上不要有兩個
    const beat = ms => Promise.race([stage.wait(ms), skip]), start = from?.point ? from.point() : from || mid;
    try {
      // 1. 主角先高興：紙花、喇叭聲、震一下
      const graduation = result.academy?.first && result.academy.next === null
        && progress.chapters?.().some(chapter => chapter.id === result.journeyId);
      if (!music.reward(graduation)) sfx.play('fanfare');
      buzz('win'); stage.fx.burst('confetti', mid.x - 260, view.h * .3, 26); stage.fx.burst('confetti', mid.x + 260, view.h * .3, 26); stage.fx.burst('star', start.x, start.y, 8);
      if (art.has('party/garland')) { const g = add('party/garland', { land: ['C', 'T', 0, -150], port: ['C', 'T', 0, -150], w: Math.max(1100, view.w * 1.05), z: 1 }); void g.to({ at: ['C', 'T', 0, 60] }, 420, 'back'); }
      await beat(300);
      // 2. 阿路舉綠旗跳起來，貼紙或星星蹦出來
      const gift = game ? `island/stickers#${game}` : null, big = add(art.has('party/rays') ? 'party/rays' : 'common/hud#glow', { x: mid.x, y: mid.y, w: 620, z: 2, alpha: 0, scale: .4 });
      void big.to({ alpha: 1, scale: 1 }, 300); if (art.has('party/rays')) stage.animate(big.el, [{ transform: 'rotate(0)' }, { transform: 'rotate(60deg)' }], { duration: 2600 });
      const alu = createAlu(layer, { land: ['L', 'B', 190, 260], port: ['C', 'B', 0, 300], w: 340, z: 6, name: 'alu-party' }, voice); out.push(alu); void alu.to({ at: { land: ['L', 'B', 200, -190], port: ['C', 'B', 0, -200] } }, 360, 'back'); alu.cheer(1900);
      if (gift) {
        const card = add(art.has(gift) ? gift : 'common/hud#star', { x: mid.x, y: mid.y, w: 300, z: 4, scale: .1, rot: -200 }); void card.to({ scale: 1, rot: 0 }, 460, 'back'); sfx.play('stamp'); buzz('snap'); stage.after(460, () => stage.fx.burst('spark', mid.x, mid.y, 16));
        void voice.say(say || 'win/sticker', {}, { force: true }); await beat(1200); void card.to({ scale: .2, y: view.h + 200, rot: 80 }, 380, 'in'); void big.to({ alpha: 0, scale: .6 }, 300);
      } else {
        const n = Math.max(1, Math.min(3, rating || stars || 1)); void voice.say(say || `win/stars-${n}`, {}, { force: true });
        for (let i = 0; i < 3; i++) { const id = i < n ? (art.has('party/star') ? 'party/star#win-2' : 'common/hud#star') : art.has('common/hud#star-off') ? 'common/hud#star-off' : 'common/hud#star', s = add(id, { x: mid.x + (i - 1) * 210, y: mid.y + (i === 1 ? -46 : 10), w: 210, z: 4, scale: .1, alpha: i < n ? 1 : .55 }); await beat(i ? 170 : 0); void s.to({ scale: 1 }, 260, 'back'); if (i < n) { sfx.play(`star-${i + 1}`); buzz('snap'); stage.fx.burst('spark', s.state.x, s.state.y, 12); } }
        await beat(620);
      }
      await beat(280);
    } finally { stage.root.ownerDocument.removeEventListener('pointerdown', tap); }
    stage.input.only(null); return { skipped: false, stamps };
  };
}

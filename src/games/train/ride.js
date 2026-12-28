// 開火車的立體場景，給 src/play/gl.js 用。時間、版面、聲音開關都由外面的場景管，這裡只管載入和一步一步往前。
import { TrainGame } from './game.js';
import { TrainWorld } from './world.js';
import { TrainAudio } from './audio.js';
import { warmDraw } from '../../shared/storybook/paint.js';

export function createRide({ canvas, renderer, slice, World = TrainWorld }) {
  const game = new TrainGame(), audio = new TrainAudio(); let world = null, loaded = '', gone = false, left = 0;
  const ride = {
    kind: 'train', game, audio, get world() { return world; },
    /** 選項：route、lesson、vehicle、quality。 */
    async load({ route = 'coast', lesson = 'outing1', vehicle = 'commuter', quality = 'high', real = false } = {}) {
      const key = [route, lesson, quality, real].join();
      if (loaded === key) { game.vehicleId = vehicle; return ride; }
      loaded = ''; game.start(lesson, { route, vehicle });
      if (!world) { world = new World(canvas, game, { renderer, slice, quality }); await world.open(); }
      else { world.applyQuality(quality); world.rebuild(); }
      if (gone) return ride;
      // 只有進階要看車外。在月台載好列車模型，避免換鏡頭時出現空軌。
      if (real) { await world.bringTrain(); if (gone) return ride; }
      await world.fill(); if (gone) return ride;
      ride.resize(); world.render(false); await renderer.compileAsync(world.scene, world.camera); if (gone) return ride;
      await warmDraw(renderer, world.scene, world.camera, world.landscape?.chunks.map(c => c.group) || [], slice); if (gone) return ride;
      loaded = key; return ride;
    },
    begin({ child = true, assisted = true } = {}) {
      game.start(game.lessonId); game.childMode = child; game.assisted = assisted;
      left = 0; world.aboard = false; world.view = 'seat'; ride.resize(); ride.still();
    },
    outside(on) {
      if (!world || gone || (on && !world.character)) return false;
      world.view = on ? 'outside' : 'seat';
      return on;
    },
    /** 物理一律每步 1/60 秒；step 在每一步之前叫（拉桿的幫手要跟物理同步）。 */
    tick(dt, step) {
      left = Math.min(left + dt, 0.1);
      while (left >= 1 / 60) { step?.(1 / 60); game.update(1 / 60); left -= 1 / 60; }
      world.render(); audio.update(game.physics.v * 3.6, false);
    },
    still() { world.render(); },
    lift() {}, cover() {},
    resize() { world?.resize(); },
    /** 月台上的朋友上車了，前面看不到他們了。 */
    board(on) {
      world.aboard = on;
      // 車外攝影機不會執行駕駛座的乘客動畫。同步隱藏已經上車的朋友。
      if (world.view === 'outside') for (const sprite of world.waiting) {
        const stop = sprite.userData.stop;
        sprite.visible = stop > game.stopIndex || (stop === game.stopIndex && !on);
      }
    },
    calm(on) { world.still = on; },
    freeze(stop) { audio.freeze(stop); },
    mute(muted) { audio.setMuted(muted); },
    sound() { void audio.unlock(); },
    dispose() { gone = true; audio.dispose(); world?.dispose(); world = null; },
    stats: () => ({ draws: renderer.info.render.calls, triangles: renderer.info.render.triangles, bytes: world?.paintBytes() || 0 }),
  };
  return ride;
}

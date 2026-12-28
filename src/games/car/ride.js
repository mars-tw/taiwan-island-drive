// 開車的立體場景，給 src/play/gl.js 用。時間、版面、聲音開關都由外面的場景管，這裡只管載入和一步一步往前。
import * as THREE from 'three';
import { Game } from './game.js';
import { VEHICLES, TRACK_LENGTH } from './config.js';
import { warmDraw, createLid } from '../../shared/storybook/paint.js';

const spot = new THREE.Vector3();

export function createRide({ canvas, renderer, slice, Drive = Game }) {
  let game = null, loaded = '', gone = false, on = {}; const lid = createLid();
  const ride = {
    kind: 'car',
    get game() { return game; },
    /** 選項：map、vehicle、paint、distance（公尺，不給就是整條 2.4 公里）、quality。換了哪一樣就只重做哪一樣。 */
    async load({ map = 'coast', vehicle = 'coupe', paint = VEHICLES[0].color, distance = null, quality = 'high' } = {}) {
      const key = [map, vehicle, distance, quality].join();
      if (loaded === key) { game.setColor(paint); return ride; }
      if (!game) {
        game = new Drive({ canvas, renderer, slice, onCollect: e => on.collect?.(e), onFinish: e => on.finish?.(e), onError: e => { throw e; } });
        Object.assign(game, { mapId: map, vehicleId: vehicle, color: paint, quality, journeyDistance: distance || TRACK_LENGTH });
        await game.init(); game.scene?.add?.(lid);
      } else {
        const longer = (distance || TRACK_LENGTH) > game.journeyDistance; game.journeyDistance = distance || TRACK_LENGTH;
        if (quality !== game.quality) { game.quality = quality; game.library.low = game.world.quality = quality === 'low' ? 'low' : 'high'; await game.setMap(map); }
        else if (map !== game.mapId) await game.setMap(map);
        else if (longer) await game.world.landscape.fill(slice, game.reach);
        if (gone) return ride;
        if (vehicle !== game.vehicleId) await game.setVehicle(vehicle);
        game.setColor(paint);
      }
      if (gone) return ride;
      // 貼圖一張一張送上去、著色器先編好，第一次畫才不會卡
      await game.library.upload(slice); if (gone) return ride;
      game.start('cruise', { distance }); game.advance(0); await renderer.compileAsync(game.scene, game.camera); if (gone) return ride;
      await warmDraw(renderer, game.scene, game.camera, game.world.landscape.chunks?.map(c => c.group) || [], slice); if (gone) return ride;
      loaded = key; return ride;
    },
    /** 停在起點、紅燈。on：{ collect({collected,total,id}), finish(result) }。 */
    begin({ distance = null, mode = 'cruise', ...events } = {}) { on = events; game.start(mode, { distance }); ride.resize(); ride.still(); },
    tick(dt) { game.advance(Math.min(dt, 0.075)); renderer.render(game.scene, game.camera); if (game.running) game.guard?.tick(performance.now()); },
    still() { game.updateCamera(1, true); game.advance(0); renderer.render(game.scene, game.camera); },
    /** 畫面往上抬多少（畫布高度的比例）：儀表台蓋住下面一截，車子要在看得到的那一塊中間。 */
    lift(v) { if (game) game.lift = v; },
    /** 儀表台蓋住的地方不用畫：一排高度（0 上緣、1 下緣），null 就是都要畫。 */
    cover(top) { lid.cover(top); },
    resize() { game?.resize?.(); },
    /** 畫面上的位置（0～1，左上是 0,0）；在鏡頭後面回傳 null。 */
    where(id) {
      const mesh = game.starMeshes[id]; if (!mesh) return null;
      spot.copy(mesh.position).project(game.camera); return spot.z > 1 ? null : { x: spot.x * 0.5 + 0.5, y: 0.5 - spot.y * 0.5 };
    },
    freeze(stop) { game?.audio.freeze(stop); },
    mute(muted) { game?.setMuted(muted); },
    sound() { void game?.audio.unlock().catch(() => {}); },
    dispose() { gone = true; lid.dispose(); game?.dispose(); game = null; },
    stats: () => ({ draws: renderer.info.render.calls, triangles: renderer.info.render.triangles, bytes: game?.paintBytes() || 0 }),
  };
  return ride;
}

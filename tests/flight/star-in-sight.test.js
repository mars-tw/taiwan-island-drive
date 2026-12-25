// 星星的標示：不管星星在前面、旁邊還是後面，都留在畫面裡，大小一樣。以前剛好在正側面時會變成一整個畫面大。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FlightWorld } from '../../src/games/flight/world.js';

test('任何方向的星星都在畫面裡，而且一樣大', () => {
  const camera = new THREE.PerspectiveCamera(55, 390 / 844, 1, 24000);
  camera.position.set(0, 150, 0); camera.lookAt(0, 150, 100); camera.updateMatrixWorld(true);
  const world = Object.create(FlightWorld.prototype); Object.assign(world, { camera, viewport: { width: 390, height: 844 } });
  for (let degrees = 0; degrees < 360; degrees += 5) for (const distance of [40, 130, 320, 2500]) {
    const a = degrees * Math.PI / 180, position = new THREE.Vector3(Math.sin(a) * distance, 160, Math.cos(a) * distance);
    const pixel = world.keepInSight(position, distance), seen = position.clone().project(camera);
    assert.ok(Math.abs(seen.x) <= .61 && seen.y > .1 && seen.y < .7 && seen.z < 1, `${degrees}° ${distance}`);
    const depth = -position.clone().applyMatrix4(camera.matrixWorldInverse).z, tall = 62 * pixel / (2 * depth * Math.tan(55 / 2 * Math.PI / 180)) * 844;
    assert.ok(Math.abs(tall - 62) < 1, `${degrees}° 看起來 ${tall.toFixed(0)} 像素`);
  }
});

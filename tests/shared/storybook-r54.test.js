// R54: the painted driving scenes. Everything here runs without a browser: the landscapes are built
// from the shipped atlases and the shipped Blender kit, so a missing picture or part fails the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Corridor } from '../../src/shared/storybook/corridor.js';
import { FrameGuard, seeded } from '../../src/shared/storybook/paint.js';
import { railScene, PLATFORM } from '../../src/games/train/landscapes.js';
import { roadScene } from '../../src/games/car/landscapes.js';
import { roadPlaces } from '../../src/games/car/world.js';
import { roadCenter, roadHeading, routeAltitude } from '../../src/games/car/physics.js';
import { ROUTES, LESSONS } from '../../src/games/train/config.js';
import { FlightScenery } from '../../src/games/flight/scenery.js';

const kit = (() => {
  const data = readFileSync(new URL('../../public/models/kit.glb', import.meta.url)), length = data.readUInt32LE(12), json = JSON.parse(data.subarray(20, 20 + length)), bin = data.subarray(28 + length), result = {};
  const types = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const read = index => {
    const accessor = json.accessors[index], view = json.bufferViews[accessor.bufferView], Type = types[accessor.componentType], width = sizes[accessor.type], stride = view.byteStride ? view.byteStride / Type.BYTES_PER_ELEMENT : width;
    const source = new Type(bin.buffer.slice(bin.byteOffset + view.byteOffset, bin.byteOffset + view.byteOffset + view.byteLength)), out = new Type(accessor.count * width);
    for (let i = 0; i < accessor.count; i++) for (let k = 0; k < width; k++) out[i * width + k] = source[i * stride + k];
    return new THREE.BufferAttribute(out, width, !!accessor.normalized);
  };
  for (const node of json.nodes) if (node.mesh !== undefined) {
    const part = json.meshes[node.mesh].primitives[0], geometry = new THREE.BufferGeometry();
    for (const [name, key] of [['position', 'POSITION'], ['normal', 'NORMAL'], ['uv', 'TEXCOORD_0'], ['color', 'COLOR_0']]) geometry.setAttribute(name, read(part.attributes[key]));
    geometry.setIndex(read(part.indices)); result[node.name] = geometry;
  }
  return result;
})();
const library = { bind: async () => {} };
const count = root => {
  let triangles = 0, draws = 0;
  root.traverse(object => { if (!object.isMesh || object.parent?.visible === false) return; const g = object.geometry, n = object.isInstancedMesh ? object.count : g.isInstancedBufferGeometry ? g.instanceCount : 1; triangles += (g.index ? g.index.count : g.attributes.position.count) / 3 * n; draws++; });
  return { triangles, draws };
};

test('every railway builds from shipped pictures and stays inside the phone budget', () => {
  for (const route of Object.values(ROUTES)) {
    const at = s => ({ x: Math.sin(s / 200) * route.curve, y: Math.sin(s / 140) * route.grade * 140 + 1, h: Math.atan(Math.cos(s / 200) * route.curve / 200) });
    for (const quality of ['high', 'low']) {
      const scene = new Corridor({ library, kit, quality, at, start: -120, end: 1560, spec: railScene(route.theme, { at, stops: [0, ...LESSONS.lesson2.stops] }) });
      scene.update(300, 0, new THREE.PerspectiveCamera()); const { triangles, draws } = count(scene.root);
      assert.ok(draws <= 70 && triangles < 260000, `${route.id}/${quality}: ${draws} draws, ${Math.round(triangles)} triangles`);
      assert.equal(scene.sky.name, 'PaintedSky'); assert.ok(scene.backdrops.length > 0, `${route.id} has a painted distance`); scene.dispose();
    }
  }
});

test('the stopping zone always lies along the platform', () => {
  assert.ok(PLATFORM.from <= -12 && PLATFORM.to >= 12); assert.ok(PLATFORM.edge > 1.43, 'the train body clears the platform edge');
});

test('all four drives build, and lamps and signs keep the positions the driving rules use', () => {
  for (const map of ['coast', 'alishan', 'taipei', 'kenting']) {
    const places = roadPlaces(map), at = z => ({ x: roadCenter(z, map), y: routeAltitude(z, map), h: roadHeading(z, map) });
    // same rule as before the artwork changed: 24 m in the city on both sides, otherwise 60 m on the right
    const expected = []; for (let start = -360; start < 2760; start += 120) for (let z = start + 12; z < start + 120; z += map === 'taipei' ? 24 : 60) if (z < 20 || z > 50) for (const side of map === 'taipei' ? [-1, 1] : [-1]) expected.push(`${z}:${side * (map === 'taipei' ? 7.8 : 9.1)}`);
    assert.deepEqual(places.filter(p => p.kind === 'lamp').map(p => `${p.z}:${p.lateral}`), expected);
    assert.deepEqual(places.filter(p => p.kind === 'sign').map(p => p.z), Array.from({ length: 12 }, (_, i) => i * 240 + 62));
    const scene = new Corridor({ library, kit, at, start: -360, end: 2760, spec: roadScene(map, { at, places }) }); scene.update(300, 0, new THREE.PerspectiveCamera());
    const { triangles, draws } = count(scene.root); assert.ok(draws <= 80 && triangles < 260000, `${map}: ${draws} draws, ${Math.round(triangles)} triangles`); scene.dispose();
  }
});

test('nothing solid grows on the road or the rails', () => {
  for (const map of ['coast', 'alishan', 'taipei', 'kenting']) {
    const at = z => ({ x: roadCenter(z, map), y: routeAltitude(z, map), h: roadHeading(z, map) }), scene = new Corridor({ library, kit, at, start: 0, end: 600, spec: roadScene(map, { at, places: roadPlaces(map) }) });
    scene.root.traverse(object => { if (object.name !== 'PaintedCutouts') return; const p = object.geometry.attributes.iPos, size = object.geometry.attributes.iSize; for (let i = 0; i < p.count; i++) { const side = Math.abs(p.getX(i) - roadCenter(p.getZ(i), map)); if (size.getX(i) === Math.fround(15.8)) continue; /* lantern gate spans the street */ assert.ok(side > 7.4, `${map}: plant ${side.toFixed(1)} m from the centre line`); } });
    scene.dispose();
  }
});

test('flight land keeps the height rules and gains painted scenery', () => {
  globalThis.document ??= undefined; const had = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }) }) };
  try {
    for (const map of ['coast', 'valley', 'island', 'metro']) {
      const bare = new FlightScenery(map), full = new FlightScenery(map, 'high', { library, kit });
      for (const [x, z] of [[0, 900], [600, 2500], [-700, 5700], [1450, 6000], [-7000, -7000]]) assert.equal(bare.terrainHeight(x, z), full.terrainHeight(x, z));
      assert.ok(Math.abs(full.terrainHeight(0, 900)) < 0.6, 'the runway stays level'); const { triangles, draws } = count(full.root); assert.ok(draws <= 30 && triangles < 220000, `${map}: ${draws} draws, ${Math.round(triangles)} triangles`); full.dispose();
    }
  } finally { globalThis.document = had; }
});

test('scatter repeats exactly and slow phones only ever step down twice', () => {
  const a = seeded(12), b = seeded(12); assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  const steps = [], guard = new FrameGuard(level => steps.push(level)); guard.off = false; let now = 0;
  for (let i = 0; i < 900; i++) guard.tick(now += 40); assert.deepEqual(steps, [1, 2]);
  const smooth = [], fast = new FrameGuard(level => smooth.push(level)); fast.off = false; for (let i = 0; i < 600; i++) fast.tick(now += 16.7); assert.deepEqual(smooth, []);
});

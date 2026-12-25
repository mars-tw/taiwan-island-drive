// Checks the painted atlases and Blender models that the driving scenes load.
// Replaces the older surface check, which described the retired photo-textured vehicles.
import { readFile, stat } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const problems = [], assert = (ok, message) => { if (!ok) problems.push(message); };
const { default: atlas } = await import(pathToFileURL(path.join(root, 'src/shared/storybook/atlas.js')).href);
const MODELS = {
  coupe: ['WheelFL', 'WheelFR', 'WheelRL', 'WheelRR'], rally: ['WheelFL', 'WheelFR', 'WheelRL', 'WheelRR'], suv: ['WheelFL', 'WheelFR', 'WheelRL', 'WheelRR'], van: ['WheelFL', 'WheelFR', 'WheelRL', 'WheelRR'],
  train: ['trainBody'], aircraft: ['PropellerRoot', 'AileronLeft', 'AileronRight', 'FlapLeft', 'FlapRight', 'Elevator', 'Rudder'],
  kit: ['farm', 'cottage', 'timber', 'canopy', 'bench', 'nameboard', 'signal', 'sleeper', 'mast', 'fence', 'guard_blue', 'guard_wood', 'guard_stone', 'lamp', 'roadsign', 'arch', 'tower101', 'n1', 'n8', 'star', 'ring', 'parcel', 'mailbox', 'lighthouse', 'hangar', 'ctower', 'lever', 'yoke'],
};
const PICTURES = [...Object.keys(atlas), 'ground', 'aerial', 'g_a_field', 'sky_day', 'sky_night', 'sky_warm', 'sky_mist', 'coach', 'cab_train', 'cab_plane', 'coupe', 'rally', 'suv', 'van', 'train', 'aircraft', 'aircraft2'];
let triangles = 0, modelBytes = 0, packed = 0, webp = 0, gpu = 0;
for (const [name, nodes] of Object.entries(MODELS)) {
  const data = await readFile(path.join(root, `public/models/${name}.glb`)); modelBytes += data.length;
  assert(data.readUInt32LE(0) === 0x46546c67 && data.readUInt32LE(8) === data.length, `${name}.glb: damaged file`);
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  for (const node of nodes) assert(json.nodes.some(n => new RegExp(`^${node}(?:\\.\\d+)?$`).test(n.name ?? '')), `${name}.glb: missing part ${node}`);
  for (const mesh of json.meshes) for (const part of mesh.primitives) {
    for (const key of ['POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0']) assert(part.attributes[key] !== undefined, `${name}.glb/${mesh.name}: no ${key}`);
    triangles += json.accessors[part.indices].count / 3;
  }
  assert(!/[A-Za-z]:[\\/]+Users/i.test(data.toString('latin1')), `${name}.glb: contains a private path`);
}
for (const name of PICTURES) {
  webp += (await stat(path.join(root, `public/storybook/${name}.webp`))).size;
  const data = await readFile(path.join(root, `public/storybook/${name}.sbt`)); packed += data.length;
  assert(data.toString('latin1', 0, 4) === 'SBT1', `${name}.sbt: wrong header`);
  const width = data.readUInt16LE(4), height = data.readUInt16LE(6), levels = data[8], layers = data[9], block = data[10] ? 16 : 8, body = inflateSync(data.subarray(12));
  let size = 0; for (let i = 0; i < levels; i++) size += Math.ceil(Math.max(1, width >> i) / 4) * Math.ceil(Math.max(1, height >> i) / 4) * block * layers;
  assert(body.length === size, `${name}.sbt: expected ${size} bytes, found ${body.length}`); gpu += size;
  if (atlas[name]) { assert(atlas[name].w === width && atlas[name].h === height, `${name}: atlas.js size does not match the picture`); for (const [key, [x, y, w, h]] of Object.entries(atlas[name].r)) assert(x >= 0 && y >= 0 && x + w <= width && y + h <= height, `${name}/${key}: outside the picture`); }
}
const mb = n => `${(n / 1048576).toFixed(1)} MB`;
if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }
else console.log(`Storybook assets OK: ${Object.keys(MODELS).length} models (${triangles} triangles, ${mb(modelBytes)}), ${PICTURES.length} pictures (webp ${mb(webp)}, packed ${mb(packed)}, ${mb(gpu)} on the GPU if all were loaded).`);

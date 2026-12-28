import * as THREE from 'three';
import { MAPS } from './config.js';
import { roadCenter, roadHeading, routeAltitude } from './physics.js';
import { Corridor } from '../../shared/storybook/corridor.js';
import { t, onLanguageChange } from '../../shared/i18n.js';
import { roadScene } from './landscapes.js';

const CHUNK = 120;

/**
 * Lamps and road signs, in route coordinates. The driving rules treat them as obstacles and
 * the star layout avoids them, so these positions never change with the artwork.
 */
export function roadPlaces(mapId) {
  const places = [], city = mapId === 'taipei', spacing = city ? 24 : 60;
  for (let start = -360; start < 2760; start += CHUNK) {
    if (start >= 0 && start % 240 === 0) places.push({ kind: 'sign', z: start + 62, lateral: -9.2, radius: 0.65 });
    for (let z = start + 12; z < start + CHUNK; z += spacing) {
      if (z >= 20 && z <= 50) continue;
      for (const side of city ? [-1, 1] : [-1]) places.push({ kind: 'lamp', z, lateral: side * (city ? 7.8 : 9.1), radius: 0.22 });
    }
  }
  return places;
}

export class IslandWorld {
  constructor(scene, { library, kit }) {
    this.scene = scene; this.library = library; this.kit = kit; this.root = new THREE.Group(); scene.add(this.root);
    this.obstacles = []; this.mapId = 'coast'; this.quality = 'high'; this.behind = 90;
    this.signs = this.createSigns(); this.finish = this.createFinish(); this.root.add(this.finish);
    this.unsubscribe = onLanguageChange(() => this.paintSigns());
  }

  get mood() { return this.landscape.mood; }

  createSigns() {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 192;
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
    return { canvas, texture, material, geometry: new THREE.PlaneGeometry(2.05, 0.77) };
  }
  paintSigns() {
    const ctx = this.signs.canvas.getContext('2d'); ctx.clearRect(0, 0, 512, 192);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 98px "Noto Sans TC","Microsoft JhengHei",sans-serif';
    ctx.fillText(t(MAPS.find(map => map.id === this.mapId).tag), 256, 104, 480); this.signs.texture.needsUpdate = true;
  }

  /** Bunting and balloons over the last metres, with a chequered banner. */
  createFinish() {
    const group = new THREE.Group(); group.name = 'FinishArch';
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 96; const ctx = canvas.getContext('2d');
    for (let x = 0; x < 16; x++) for (let y = 0; y < 3; y++) { ctx.fillStyle = (x + y) % 2 ? '#fffaf0' : '#1f9d57'; ctx.fillRect(x * 32, y * 32, 32, 32); }
    ctx.lineWidth = 10; ctx.strokeStyle = '#14264a'; ctx.strokeRect(5, 5, 502, 86);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.5), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }));
    banner.position.set(0, 5.35, -0.1); group.add(banner); group.visible = false; return group;
  }

  /** defer: the caller builds the land in small pieces with landscape.fill(). finish: where the trip ends, in metres. */
  build(mapId, { defer = false, finish = 2400 } = {}) {
    this.mapId = mapId; const places = roadPlaces(mapId);
    this.obstacles = places.map(({ z, lateral, radius }) => ({ z, lateral, radius }));
    const at = z => ({ x: roadCenter(z, mapId), y: routeAltitude(z, mapId), h: roadHeading(z, mapId) });
    const old = this.landscape; this.library.begin();
    for (const name of this.keep || []) if (this.library.entries.has(name)) this.library.entries.get(name).used = true;
    this.landscape = new Corridor({ library: this.library, kit: this.kit, quality: this.quality, at, start: -360, end: 2760, defer,
      view: this.quality === 'low' ? 560 : 780, spec: roadScene(mapId, { at, places }) });
    this.root.add(this.landscape.root); old?.dispose();
    this.paintSigns(); if (this.signGroup) this.root.remove(this.signGroup);
    this.signGroup = new THREE.Group();
    for (const place of places) if (place.kind === 'sign') {
      const o = at(place.z), mesh = new THREE.Mesh(this.signs.geometry, this.signs.material);
      mesh.position.set(o.x + place.lateral, o.y + 2.36, place.z);
      mesh.rotation.y = o.h + Math.PI; mesh.translateZ(0.09); this.signGroup.add(mesh);
    }
    this.root.add(this.signGroup);
    if (!this.arch) { this.arch = new THREE.Mesh(this.kit.arch, this.landscape.materials.kit); this.finish.add(this.arch); }
    this.arch.material = this.landscape.materials.kit2 || this.landscape.materials.kit;
    this.setFinish(finish);
    return this.landscape.whenReady();
  }

  /** The chequered arch stands where this trip ends. */
  setFinish(z = 2400) { this.finishAt = z; this.finish.position.set(roadCenter(z, this.mapId), routeAltitude(z, this.mapId), z); this.finish.rotation.y = roadHeading(z, this.mapId); }
  update(distance, time, camera) {
    if (!this.landscape || !camera) return;
    this.landscape.update(distance, time, camera, this.behind); this.finish.visible = distance > this.finishAt - 700 && distance < this.finishAt + 60;
    for (const sign of this.signGroup.children) sign.visible = sign.position.z > distance - 12 && sign.position.z < distance + 160;
  }

  setQuality(quality) {
    if (this.quality === quality) return;
    this.quality = quality; this.library.low = quality === 'low'; if (this.landscape) this.build(this.mapId);
  }

  dispose() {
    this.unsubscribe?.(); this.landscape?.dispose(); this.scene.remove(this.root);
    this.signs.geometry.dispose(); this.signs.material.dispose(); this.signs.texture.dispose();
    this.finish.traverse(object => { if (object.isMesh && object !== this.arch) { object.geometry.dispose(); object.material.map?.dispose(); object.material.dispose(); } });
  }
}

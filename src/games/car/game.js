import * as THREE from 'three';
import { MAPS, VEHICLES, TRACK_LENGTH } from './config.js';
import { IslandWorld } from './world.js';
import { createRenderer, FrameGuard, PaintLibrary, ShadowBatch, shadowMaterial } from '../../shared/storybook/paint.js';
import { loadKit, loadCharacter, characterMaterial, inkMaterial } from '../../shared/storybook/models.js';
import { DriveAudio } from './audio.js';
import { STAR_COUNT, starLayout, touchedStars } from './collectibles.js';
import { createPhysicsState, stepPhysics, roadCenter, roadHeading, routeAltitude, calculateScore, timeAttackLimit, clamp } from './physics.js';

const STAR_SIZE = 1;
const targetPosition = new THREE.Vector3(), targetLook = new THREE.Vector3(), offset = new THREE.Vector3();
// The first paint of the menu keeps each character exactly as it is drawn.
const DEFAULT_PAINT = '#3b9297';
// Where the back window sits on each body (metres above the road) and how large the coach may be behind it.
const BACK_WINDOW = { coupe: [1.41, 0.47], rally: [1.44, 0.6], suv: [1.6, 0.68], van: [1.52, 0.78] };

export class Game {
  constructor({ canvas, onUpdate = () => {}, onFinish = () => {}, onReady = () => {}, onError = () => {}, onCollect = () => {} }) {
    this.canvas = canvas; this.onCollect = onCollect; this.collected = new Set(); this.starMeshes = []; this.onUpdate = onUpdate; this.onFinish = onFinish; this.onReady = onReady; this.onError = onError;
    this.input = { steer: 0, throttle: 0, brake: 0, boost: false };
    this.phase = 'menu'; this.mode = 'cruise'; this.mapId = 'coast'; this.vehicleId = 'coupe';
    this.color = VEHICLES[0].color; this.cameraMode = 'chase'; this.quality = 'high'; this.muted = false;
    this.physics = createPhysicsState(); this.countdownRemaining = 0; this.clockTime = 0;
    this.lastTime = 0; this.accumulator = 0; this.lastUpdate = 0; this.menuTime = 0;
    this.assets = {}; this.disposed = false; this.initialized = false; this.vehicleRequest = 0;
    this.cameraLook = new THREE.Vector3(); this.audio = new DriveAudio(); this.frame = this.frame.bind(this);
  }

  get running() { return this.phase === 'running'; }
  get vehicleSpec() { return VEHICLES.find(v => v.id === this.vehicleId) || VEHICLES[0]; }

  async init() {
    try {
      this.renderer = createRenderer(this.canvas);
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 3200);
      this.scene.add(this.camera);
      this.library = new PaintLibrary(this.renderer, this.quality === 'low');
      this.guard = new FrameGuard(level => { this.pixelCap = 1; if (level > 1) this.world?.landscape?.shorten(); this.resize(); });
      this.kit = await loadKit(); if (this.disposed) return;
      this.world = new IslandWorld(this.scene, { library: this.library, kit: this.kit }); this.world.quality = this.quality;
      const scenery = this.world.build(this.mapId);
      this.vehicleRoot = new THREE.Group(); this.scene.add(this.vehicleRoot);
      // The coach rides in the back seat and is seen through the rear window.
      this.coachMaterial = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
        uniforms: { uMap: { value: null }, uFlip: { value: 1 }, uTint: { value: new THREE.Color('#d3e2f5') } },
        vertexShader: 'varying vec2 vUv;uniform float uFlip;void main(){vUv=vec2(uFlip>0.?uv.x:1.-uv.x,(1.-uv.y)*.60);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);p.z-=.07/p.w;gl_Position=p;}',
        fragmentShader: 'uniform sampler2D uMap;uniform vec3 uTint;varying vec2 vUv;void main(){vec4 t=texture2D(uMap,vUv);if(t.a<.05)discard;gl_FragColor=vec4(t.rgb*uTint*.86,t.a);\n#include <colorspace_fragment>\n}' });
      this.coachSprite = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.6), this.coachMaterial); this.coachSprite.name = 'CoachBehindRearWindow'; this.vehicleRoot.add(this.coachSprite);
      const coachReady = this.library.bind('coach', this.coachMaterial.uniforms.uMap, {});
      this.starGroup = new THREE.Group(); this.starGroup.name = 'RoadStars'; this.scene.add(this.starGroup);
      this.starMaterial = characterMaterial(this.world.mood, { gloss: 0.5 }); this.starInk = inkMaterial(1.5);
      const starReady = this.library.bind('kit', this.starMaterial.uniforms.uMap, {});
      this.buildStars();
      const shade = new ShadowBatch(); shade.add(-0.22, 0.01, -0.05, 2.75, 5.3, { box: 0.55 });
      this.contactShadow = shade.build(shadowMaterial(this.world.mood, 0.62)); this.vehicleRoot.add(this.contactShadow);
      const beams = new ShadowBatch(); beams.add(-0.55, 0.03, 9.5, 5.2, 16, { yaw: 0.03 }); beams.add(0.55, 0.03, 9.5, 5.2, 16, { yaw: -0.03 });
      const beam = shadowMaterial(this.world.mood, 0.42); beam.uniforms.uColor.value.set('#fff0c4').multiplyScalar(2.4); beam.blending = THREE.AdditiveBlending;
      this.headlights = beams.build(beam); this.headlights.renderOrder = 3; this.vehicleRoot.add(this.headlights);
      await Promise.all([scenery, coachReady, starReady]);
      await this.setVehicle(this.vehicleId); this.applyEnvironment();
      this.resize = () => {
        if (this.disposed) return;
        const bounds = this.canvas.getBoundingClientRect();
        const width = Math.max(1, Math.round(bounds.width || window.innerWidth));
        const height = Math.max(1, Math.round(bounds.height || window.innerHeight));
        this.mobile = width < 760; this.viewHeight = height;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelCap || 2, this.quality === 'high' ? (this.mobile ? 1.5 : 1.75) : 1));
        this.renderer.setSize(width, height, false); this.character?.setView(height); if (this.starInk) this.starInk.uniforms.uView.value = height; this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
        if (this.phase === 'menu') this.updateCamera(1, true);
      };
      this.observer = new ResizeObserver(this.resize); this.observer.observe(this.canvas); this.resize();
      this.visibilityHandler = () => { if (document.hidden && ['running', 'countdown'].includes(this.phase)) this.pause(); this.lastTime = 0; };
      document.addEventListener('visibilitychange', this.visibilityHandler);
      this.contextLostHandler = event => { event.preventDefault(); this.pause(); this.onError(new Error('顯示連線中斷，請重新整理遊戲。')); };
      this.canvas.addEventListener('webglcontextlost', this.contextLostHandler);
      this.initialized = true; this.placeVehicle(30, -2.7, 0); this.updateCamera(1, true);
      this.renderer.render(this.scene, this.camera);
      this.onUpdate(this.getState()); this.onReady(); this.raf = requestAnimationFrame(this.frame);
      return this;
    } catch (error) {
      this.onError(error); throw error;
    }
  }

  async setMap(id) {
    if (!MAPS.some(m => m.id === id)) throw new Error(`Unknown map: ${id}`);
    this.mapId = id; this.physics = createPhysicsState(); this.returnToMenu();
    if (!this.world) return;
    const scenery = this.world.build(id); if (this.guard?.level > 1) this.world.landscape.shorten(); this.applyEnvironment(); this.library.release(); this.buildStars();
    this.placeVehicle(30, -2.7, 0); this.updateCamera(1, true); this.onUpdate(this.getState()); await scenery;
  }

  async setVehicle(id) {
    if (!VEHICLES.some(v => v.id === id)) throw new Error(`Unknown vehicle: ${id}`);
    this.vehicleId = id;
    if (!this.vehicleRoot) return;
    const request = ++this.vehicleRequest; this.world.keep = [id, 'coach', 'kit'];
    const character = await loadCharacter(this.library, this.world.mood, id);
    if (request !== this.vehicleRequest || this.disposed) { character.dispose(); return; }
    if (this.character) { this.vehicleRoot.remove(this.car); this.character.dispose(); for (const v of VEHICLES) if (v.id !== id && this.library.entries.has(v.id)) this.library.entries.get(v.id).used = false; }
    this.character = character; this.car = character.root; this.wheels = []; character.setView(this.viewHeight || 844);
    this.car.traverse(object => {
      if (object.name.startsWith('Wheel') && !object.parent?.name.startsWith('Wheel')) this.wheels.push({ object, x: object.rotation.x, y: object.rotation.y, front: /F[LR]/.test(object.name) });
    });
    // The coach sits just behind the real glass: one ray finds it, the shader lifts the picture through it.
    const [height, size] = BACK_WINDOW[id], ray = new THREE.Raycaster(new THREE.Vector3(0, height, -6), new THREE.Vector3(0, 0, 1)); this.car.updateMatrixWorld(true);
    const glass = ray.intersectObject(this.car, true).find(hit => hit.object.name !== 'StorybookInk');
    this.coachSprite.position.set(0, height, (glass?.point.z ?? -1.2) - 0.02); this.coachSprite.rotation.set(0, Math.PI, 0); this.coachSprite.scale.setScalar(size);
    this.vehicleRoot.add(this.car); this.setColor(this.color); this.onUpdate(this.getState());
  }

  buildStars() {
    if (!this.starGroup) return;
    this.starGroup.clear(); this.collected = new Set();
    this.starLayout = starLayout(this.mapId, this.world?.obstacles || [], this.journeyDistance || TRACK_LENGTH);
    this.starMeshes = this.starLayout.map(star => {
      const mesh = new THREE.Mesh(this.kit.star, this.starMaterial), ink = new THREE.Mesh(this.kit.star, this.starInk); mesh.add(ink); mesh.scale.setScalar(STAR_SIZE);
      const heading = roadHeading(star.z, this.mapId);
      mesh.position.set(roadCenter(star.z, this.mapId) + star.lateral * Math.cos(heading), routeAltitude(star.z, this.mapId) + 1.3, star.z - star.lateral * Math.sin(heading));
      mesh.userData = { baseY: mesh.position.y, pop: 0, id: star.id };
      this.starGroup.add(mesh); return mesh;
    });
  }
  resetStars() {
    this.collected = new Set();
    for (const mesh of this.starMeshes) { mesh.visible = true; mesh.scale.setScalar(STAR_SIZE); mesh.userData.pop = 0; }
  }
  collectStars() {
    for (const id of touchedStars(this.physics, this.starLayout || [], this.collected)) {
      this.collected.add(id); const mesh = this.starMeshes[id]; if (mesh) mesh.userData.pop = 0.0001;
      this.audio.beep(988, 0.09, 'triangle', 0.15); setTimeout(() => this.audio.beep(1319, 0.16, 'triangle', 0.15), 70);
      this.onCollect({ collected: this.collected.size, total: STAR_COUNT, id });
    }
  }
  animateStars(dt) {
    for (const mesh of this.starMeshes) {
      if (!mesh.visible) continue;
      const data = mesh.userData; mesh.children[0].visible = Math.abs(mesh.position.z - this.vehicleRoot.position.z) < 90;
      mesh.rotation.y = Math.PI + Math.sin(this.clockTime * 1.7 + data.id) * 0.7; mesh.rotation.z = Math.sin(this.clockTime * 2.3 + data.id) * 0.12;
      if (data.pop > 0) {
        data.pop += dt; const t = Math.min(1, data.pop / 0.35);
        mesh.scale.setScalar(STAR_SIZE * Math.max(0.001, (1 - t) * (1 + Math.sin(t * Math.PI) * 0.5))); mesh.position.y = data.baseY + t * 3.4; mesh.rotation.y += dt * 18;
        if (t >= 1) mesh.visible = false;
      } else mesh.position.y = data.baseY + Math.sin(this.clockTime * 3 + data.id) * 0.18;
    }
  }

  setColor(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
    this.color = hex; this.character?.setPaint(hex === DEFAULT_PAINT ? null : hex);
  }

  setCoachPose(pose, left = false) { if (!this.coachSprite) return; this.coachMaterial.uniforms.uFlip.value = left ? -1 : 1; this.coachSprite.userData.pose = pose; }

  /** Everything that shares the light of the current map. */
  applyEnvironment() {
    const mood = this.world.mood, night = this.mapId === 'taipei';
    for (const material of [this.character?.material, this.starMaterial, this.contactShadow?.material, this.headlights?.material]) if (material) for (const name of Object.keys(mood)) if (material.uniforms[name]) material.uniforms[name] = mood[name];
    if (this.headlights) this.headlights.visible = night;
    this.coachMaterial?.uniforms.uTint.value.set(night ? '#a9a4e6' : '#d3e2f5');
  }

  start(mode = 'cruise', options = {}) {
    if (!this.initialized) return;
    this.journeyDistance = [360, 600, 850, 1100].includes(options.distance) ? options.distance : TRACK_LENGTH;
    this.mode = mode === 'timeattack' ? 'timeattack' : 'cruise'; this.physics = createPhysicsState();
    this.countdownRemaining = 3; this.lastCountdown = 4; this.phase = 'countdown'; this.accumulator = 0;
    this.resetInput(); this.buildStars(); this.resetStars(); this.audio.unlock().catch(() => {}); this.placeVehicle(0, this.physics.lateral, 0);
    this.updateCamera(1, true); this.onUpdate(this.getState());
  }
  pause() {
    if (!['running', 'countdown'].includes(this.phase)) return;
    this.resumePhase = this.phase; this.phase = 'paused'; this.resetInput(); this.onUpdate(this.getState());
  }
  resume() {
    if (this.phase !== 'paused') return;
    this.phase = this.resumePhase || 'running'; this.lastTime = 0; this.audio.unlock().catch(() => {}); this.onUpdate(this.getState());
  }
  reset() { this.start(this.mode, {distance:this.journeyDistance}); }
  paintBytes() { return this.library.bytes(); }
  returnToMenu() {
    this.phase = 'menu'; this.physics = createPhysicsState(); this.countdownRemaining = 0;
    this.resetInput(); this.onUpdate(this.getState());
  }
  resetInput() { this.input.steer = 0; this.input.throttle = 0; this.input.brake = 0; this.input.boost = false; }
  setCamera(mode) {
    this.cameraMode = mode === 'chase' || mode === 'hood' ? mode : this.cameraMode === 'chase' ? 'hood' : 'chase';
    this.updateCamera(1, true); this.onUpdate(this.getState()); return this.cameraMode;
  }
  setQuality(quality) {
    this.quality = quality === 'low' ? 'low' : 'high';
    if (this.world && this.world.quality !== this.quality) { this.world.setQuality(this.quality); this.applyEnvironment(); this.library.release(); }
    this.resize?.();
  }
  setMuted(muted) { this.muted = !!muted; this.audio.setMuted(this.muted); }

  getState() {
    const s = this.physics;
    return { speed: s.speed * 3.6, distance: s.distance, elapsed: s.elapsed, progress: s.distance / (this.journeyDistance || TRACK_LENGTH),
      timeLeft: this.mode === 'timeattack' ? Math.max(0, timeAttackLimit(this.vehicleSpec, this.mapId) - s.elapsed) : null,
      score: calculateScore(s), offRoad: s.offRoad, boost: s.boost, phase: this.phase,
      countdown: Math.max(0, Math.ceil(this.countdownRemaining)), mapId: this.mapId, vehicleId: this.vehicleId,
      mode: this.mode, camera: this.cameraMode, quality: this.quality, muted: this.muted, collisions: s.collisions,
      stars: this.collected.size, starTotal: STAR_COUNT };
  }

  finish(completed) {
    if (this.phase === 'finished') return;
    this.phase = 'finished'; this.resetInput(); this.audio.beep(completed ? 880 : 180, 0.36);
    const result = { elapsed: this.physics.elapsed, score: calculateScore(this.physics), distance: this.physics.distance,
      mode: this.mode, completed, mapId: this.mapId, vehicleId: this.vehicleId, stars: this.collected.size, starTotal: STAR_COUNT };
    this.onUpdate(this.getState()); this.onFinish(result);
  }

  placeVehicle(distance, lateral, yaw) {
    if (!this.vehicleRoot) return;
    const heading = roadHeading(distance, this.mapId);
    this.vehicleRoot.position.set(roadCenter(distance, this.mapId) + lateral * Math.cos(heading),
      routeAltitude(distance, this.mapId) + 0.04, distance - lateral * Math.sin(heading));
    this.vehicleRoot.rotation.y = heading + yaw;
    const slope = (routeAltitude(distance + 1, this.mapId) - routeAltitude(distance - 1, this.mapId)) / 2;
    this.vehicleRoot.rotation.x = -Math.atan(slope);
    if (this.car) {
      this.car.rotation.z = this.phase === 'menu' ? 0 : -this.physics.steer * 0.045 * (this.physics.speed / 40);
      this.car.position.y = this.phase === 'menu' ? 0 : Math.sin(distance * 1.8) * (this.physics.offRoad ? 0.024 : 0.003);
      for (const wheel of this.wheels) {
        wheel.object.rotation.x = wheel.x + distance / 0.34;
        wheel.object.rotation.y = wheel.y - (wheel.front ? this.physics.steer * 0.3 : 0);
      }
    }
  }

  updateCamera(dt, snap = false) {
    if (!this.camera || !this.vehicleRoot) return;
    const position = this.vehicleRoot.position, heading = this.vehicleRoot.rotation.y;
    let fov;
    if (this.phase === 'menu') {
      const oceanView = this.mapId === 'coast' || this.mapId === 'kenting' || this.mapId === 'taipei';
      const angle = heading + (oceanView ? -0.62 : 0.62) + Math.sin(this.menuTime * 0.095) * 0.08;
      const radius = this.mobile ? 17.7 : 14.2;
      targetPosition.set(position.x + Math.sin(angle) * radius, position.y + (this.mobile ? 5.2 : 4.6), position.z + Math.cos(angle) * radius);
      targetLook.copy(position).add(offset.set(0, this.mobile ? -1.5 : 0.5, 0));
      if (!this.mobile) {
        // Aim to the left of the model, keeping room for the route title.
        const right = offset.set(Math.cos(angle), 0, -Math.sin(angle));
        targetLook.addScaledVector(right, -2.6); targetPosition.addScaledVector(right, -2.6);
      }
      fov = this.mobile ? 44 : 40;
    } else if (this.cameraMode === 'hood') {
      const height = this.vehicleId === 'van' ? 1.72 : this.vehicleId === 'suv' ? 1.45 : 1.05;
      targetPosition.copy(position).add(offset.set(Math.sin(heading) * 1.15, height, Math.cos(heading) * 1.15));
      targetLook.set(roadCenter(this.physics.distance + 42, this.mapId) + this.physics.lateral,
        routeAltitude(this.physics.distance + 42, this.mapId) + 1.0, this.physics.distance + 42);
      fov = 64;
    } else {
      const portrait=this.camera.aspect<1,side=portrait?0.7:2.1;
      const distance = (portrait?10.4:8.6) + this.physics.speed * 0.024;
      targetPosition.copy(position).add(offset.set(-Math.sin(heading) * distance+Math.cos(heading)*side, portrait?3.9:3.6, -Math.cos(heading) * distance-Math.sin(heading)*side));
      targetLook.set(roadCenter(this.physics.distance + 15, this.mapId) + this.physics.lateral * 0.7,
        routeAltitude(this.physics.distance + 15, this.mapId) + 1.15, this.physics.distance + 15);
      fov = (this.mobile ? 59 : 55) + (this.input.boost && this.physics.boost > 0.02 ? 5 : 0);
    }
    const lerp = snap ? 1 : 1 - Math.exp(-dt * (this.cameraMode === 'hood' ? 11 : 5));
    this.camera.position.lerp(targetPosition, lerp); this.cameraLook.lerp(targetLook, lerp); this.camera.lookAt(this.cameraLook);
    if (Math.abs(this.camera.fov - fov) > 0.02) { this.camera.fov += (fov - this.camera.fov) * (snap ? 1 : 0.08); this.camera.updateProjectionMatrix(); }
    if (this.car) this.car.visible = this.phase === 'menu' || this.cameraMode !== 'hood';
    if (this.coachSprite) this.coachSprite.visible = this.cameraMode !== 'hood'; if (this.world) this.world.behind = this.phase === 'menu' ? 400 : 90;
  }

  frame(timestamp) {
    if (this.disposed) return;
    const dt = this.lastTime ? clamp((timestamp - this.lastTime) / 1000, 0, 0.075) : 0.016;
    this.lastTime = timestamp; this.clockTime += dt;
    if (this.phase === 'countdown') {
      this.countdownRemaining = Math.max(0, this.countdownRemaining - dt);
      const count = Math.ceil(this.countdownRemaining);
      if (count !== this.lastCountdown) { this.lastCountdown = count; this.audio.beep(count ? 440 : 880, count ? 0.1 : 0.2); }
      if (!this.countdownRemaining) { this.phase = 'running'; this.accumulator = 0; }
    } else if (this.phase === 'running') {
      this.accumulator += dt;
      while (this.accumulator >= 1 / 60) {
        this.physics = stepPhysics(this.physics, this.input, this.vehicleSpec, this.mapId, 1 / 60, this.world.obstacles);
        this.accumulator -= 1 / 60; this.collectStars();
        if (this.physics.completed || this.physics.distance >= (this.journeyDistance || TRACK_LENGTH)) { this.finish(true); break; }
        if (this.mode === 'timeattack' && this.physics.elapsed >= timeAttackLimit(this.vehicleSpec, this.mapId)) { this.finish(false); break; }
      }
    }
    const preview = this.phase === 'menu';
    if (preview) this.menuTime += dt;
    const distance = preview ? 30 : this.physics.distance;
    this.placeVehicle(distance, preview ? -2.7 : this.physics.lateral, preview ? 0 : this.physics.yaw);
    this.updateCamera(dt); this.world.update(distance, this.clockTime, this.camera); this.animateStars(dt);
    this.audio.update(this.physics, this.input, this.phase === 'running');
    this.renderer.render(this.scene, this.camera); if (this.phase === 'running') this.guard?.tick(timestamp);
    if (timestamp - this.lastUpdate > 45) { this.lastUpdate = timestamp; this.onUpdate(this.getState()); }
    this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf); this.observer?.disconnect();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.canvas.removeEventListener('webglcontextlost', this.contextLostHandler);
    this.audio.dispose(); this.world?.dispose();
    this.character?.dispose(); this.starMaterial?.dispose(); this.starInk?.dispose();
    for (const mesh of [this.contactShadow, this.headlights, this.coachSprite]) { mesh?.geometry.dispose(); mesh?.material.dispose(); }
    this.library?.dispose();
    this.renderer?.dispose();
  }
}

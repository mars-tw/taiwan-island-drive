import { Engine } from '../../play/sound/engine.js';

export class TrainAudio extends Engine {
  constructor() { super('loop-train', 1.2); }
  update(kmh, paused) {
    const speed = Math.abs(kmh);
    this.move(speed / 45, paused ? 0 : speed / 12);
  }
}

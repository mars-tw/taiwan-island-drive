import { Engine } from '../../play/sound/engine.js';
import { sfx } from '../../play/sound/sfx.js';

export class DriveAudio extends Engine {
  constructor() { super('loop-car', 1.5); this.lastCollision = -Infinity; }
  update(state, input, running) {
    this.move(Math.abs(state.speed) / 50, running ? .6 + input.throttle * .4 : 0);
    if (running && !this.muted && !this.frozen && state.collision && performance.now() - this.lastCollision > 500) {
      this.lastCollision = performance.now();
      sfx.play('thud');
    }
  }
}

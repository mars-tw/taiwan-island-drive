import { Engine } from '../../play/sound/engine.js';

export class FlightAudio extends Engine {
  constructor() { super('loop-plane', 1.3); }
  start() { return this.unlock(); }
  update(state, active) {
    this.move(state.throttle, active ? .45 + .55 * state.throttle : 0);
  }
}

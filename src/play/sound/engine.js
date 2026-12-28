import { loopSound, sfx } from './sfx.js';
import { unit } from './mixer.js';

/** 只改這台車的聲音。暫停一關時，選單的音效和阿路的提示仍能播。 */
export class Engine {
  constructor(name, fast) {
    this.name = name;
    this.fast = fast;
    this.muted = this.frozen = false;
    this.speed = this.level = 0;
  }
  async unlock() {
    sfx.wake();
    this.sound ??= loopSound(this.name);
    this.sync();
    await this.sound.ready;
  }
  sync() {
    this.sound?.set(.8 + (this.fast - .8) * this.speed, this.frozen || this.muted ? 0 : this.level);
  }
  move(speed, level) {
    this.speed = unit(speed);
    this.level = unit(level);
    this.sync();
  }
  setMuted(on) { this.muted = on; this.sync(); }
  freeze(on) { this.frozen = on; this.sync(); }
  dispose() { this.sound?.stop(); this.sound = null; }
}

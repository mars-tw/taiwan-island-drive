// 公開版保留環境聲和旁白時的音量調整，不載入商店版配樂。
import { readSettings, subscribeSettings } from '../../shared/settings.js';
import { bus } from '../bus.js';
import { loopSound } from './sfx.js';
import { adjust, db, graph } from './mixer.js';

let ready = false, speaking = false, ambience, scene = '', frozen = false;
function balance() {
  const mix = graph();
  if (!mix) return;
  const time = speaking || frozen || readSettings().muted ? .012 : .11;
  adjust(mix.effects.gain, db(speaking ? -10 : -4), time);
  adjust(mix.loops.gain, db(speaking ? -14 : -5), time);
}
function sceneChanged({ to, params = {} }) {
  scene = to;
  const hour = params.hour ?? new Date().getHours();
  const ambient = ['island', 'opening'].includes(scene) ? (hour < 6 || hour >= 18 ? 'amb-night' : 'amb-island') : null;
  if (ambient !== (ambience?.name ?? null)) {
    ambience?.loop.stop();
    ambience = ambient ? { name: ambient, loop: loopSound(ambient, 1) } : null;
  }
  balance();
}
export const music = {
  init() {
    if (ready) return;
    ready = true;
    subscribeSettings(s => { if (!s.voice) speaking = false; balance(); });
    bus.on('scene', sceneChanged);
    bus.on('freeze', on => music.freeze(on));
  },
  duck(on) { speaking = on && readSettings().voice && !readSettings().muted; balance(); },
  reward() { return false; },
  freeze(on) { frozen = on; balance(); },
  state: () => ({ scene, track: null, ambience: ambience?.name ?? null, speaking, frozen, muted: readSettings().muted, enabled: false, reward: null }),
};

import { openRailPlay } from '../../games/puzzles/index.js';
import { ROOM_AGE } from '../../games/puzzles/math-room.js';
import { railTarget } from '../../games/puzzles/rail-guide.js';
import { place, stand } from './place.js';

export function railway(ctx, name) {
  const { root, guide, done } = place(ctx, 'play/places/' + name + '.webp');
  const pick = () => {
    if (root.querySelector('#rail-play.is-busy')) return null;
    const selector = railTarget(name, session.game);
    return selector && root.querySelector(selector);
  };
  stand(ctx);
  const session = openRailPlay(name, {
    root, sfx: ctx.sfx, guide: text => guide(text, pick),
    age: ROOM_AGE[ctx.params.level || ctx.progress.level()] || '5-6',
    onWin: done, onClose: () => ctx.back(),
  });
  return {
    leave() { session?.close({ silent: true }); ctx.voice.stop(); },
    freeze(on) { root.inert = on; },
    debug: () => ({ game: name, level: session?.level }),
  };
}

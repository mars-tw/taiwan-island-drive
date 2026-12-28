import { openDispatch } from '../../toys/dispatch-ui.js';
import { place, stand } from '../../toys/place.js';

export const packs = ['coach','party'], via = 'train';
export function create(ctx) {
  const room = place(ctx, 'play/places/dispatch.webp');
  stand(ctx);
  const board = openDispatch(room,ctx.sfx);
  return {
    enter() { if (!board) void ctx.back(); },
    leave() { board?.close(); ctx.voice.stop(); },
    debug: () => ({ phase:board?.dataset.phase }),
  };
}

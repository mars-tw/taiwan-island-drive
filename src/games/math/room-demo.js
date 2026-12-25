// 手機唸不出題目時，小手要怎麼示範每一種玩法（畫面由 shared/voice-help.js 畫）。
// 只示範「看哪裡、怎麼動手」：選答案的地方一律用 sweep 一個一個指過去，不停在任何一個上面，不洩漏答案。
const SUBMIT = '.room-dock-actions .room-primary:not([data-room])';
const CHOOSE = [['look', '#room-stage'], ['sweep', '.answers button']];
export const ROOM_DEMOS = Object.freeze({
  count: CHOOSE, compare: CHOOSE, pattern: CHOOSE, clock: CHOOSE,
  'ticket-sum': CHOOSE, 'bag-drop': CHOOSE, 'empty-seats': CHOOSE, 'missing-car': CHOOSE,
  order: [['sweep', '[data-order]'], ['look', '.sorting-track']],
  boarding: [['look', '#room-stage'], ['sweep', '[data-digit]']],
  cargo: [['look', '#room-stage'], ['tap', '[data-load="1"]'], ['look', SUBMIT]],
  tracks: [['look', '#room-stage'], ['sweep', '[data-rotate]'], ['look', SUBMIT]],
  sharing: [['look', '#room-stage'], ['sweep', '[data-share]'], ['look', SUBMIT]],
  treasure: [['sweep', '[data-find]']],
  luggage: [['tap', '[data-luggage-item]'], ['sweep', '[data-luggage-bin]']],
  maze: [['look', '#room-stage'], ['sweep', '[data-maze-direction]']],
  program: [['look', '#room-stage'], ['sweep', '[data-program-direction]'], ['look', '#program-run']],
  balance: [['look', '#room-stage'], ['sweep', '[data-balance-weight]'], ['look', '#balance-check']],
  mosaic: [['look', '#room-stage'], ['sweep', '[data-mosaic-color]'], ['sweep', '[data-mosaic-cell]']],
  differences: [['look', '#room-stage'], ['sweep', '[data-difference-cell]']],
  tickets: [['look', '#room-stage'], ['sweep', '[data-ticket-pay]'], ['look', SUBMIT]],
});
/** 答對了就指「下一題」，不然示範這一種玩法。 */
export const roomDemo = (game, solved) => solved ? [['tap', '[data-room="next"]']] : ROOM_DEMOS[game] || CHOOSE;

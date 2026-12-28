
// 數數乘客、排車廂、比一比、答案按鈕與手機操作列的寫法改寫自 Taiwan Train Math 1.11.0
// src/app.js（Copyright 2026 mars-tw，Apache-2.0）；各玩法畫面直接用移植的 *Scene 函式。
import './styles/workshop.css';
import './styles/explorers.css';
import './styles/discovery.css';
import './styles/tickets.css';
import './room.css';
import './number-scenes.css';
import './room-kit.css';
import './room-art.css';
import { isNumberTrip } from './number-trips.js';
import { numberScene } from './number-scenes.js';
import { clockLabel } from './engine.js';
import { activityScene, patternToken, patternName } from './activities.js';
import { adventureScene } from './adventure-ui.js';
import { explorerScene } from './explorers.js';
import { workshopScene } from './workshop.js';
import { discoveryScene } from './discovery.js';
import { ticketsScene } from './tickets.js';
import { countingScene } from './learning-ui.js';
import { arithmeticScene } from './arithmetic-ui.js';
import { currentQuestion } from './room-play.js';
import { kit, engine, numberWagon } from './room-art.js';
import { appUrl } from '../../shared/paths.js';
import { t } from '../../shared/i18n.js';
import { tx } from './room-text.js';
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const art = path => appUrl(`art/${path}`);

export const PRIMARY = { boarding: 'boarding-submit', luggage: 'luggage-submit', tracks: 'tracks-submit', sharing: 'sharing-submit', order: 'order-submit', cargo: 'cargo-submit', program: 'program-run', balance: 'balance-check', mosaic: 'mosaic-submit', tickets: 'tickets-check' };
export const DOCK_RESET = { sharing: ['sharing-reset', '重分'], program: ['program-reset', '重排'], mosaic: ['mosaic-reset', '清空'], tickets: ['tickets-reset', '取回'], maze: ['maze-reset', '回起點'], luggage: ['luggage-reset', '重放'], tracks: ['tracks-reset', '重鋪'] };
const CHOICE_GAMES = ['count', 'compare', 'pattern', 'clock'];
export const ID_ACTIONS = ['order-reset', 'order-submit', 'cargo-reset', 'cargo-submit', 'tracks-reset', 'tracks-submit', 'sharing-reset', 'sharing-submit', 'luggage-reset', 'luggage-submit', 'maze-reset', 'program-reset', 'balance-reset', 'balance-check', 'mosaic-reset', 'mosaic-submit', 'tickets-reset', 'tickets-check'];
export const DATA_ACTIONS = [['answer', 'answer'], ['count', 'count'], ['order', 'order'], ['removeOrder', 'remove-order'], ['digit', 'digit'], ['load', 'load'], ['unload', 'unload'], ['rotate', 'rotate'], ['share', 'share'], ['returnSnack', 'return-snack'], ['find', 'find'], ['luggageItem', 'luggage-item'], ['luggageBin', 'luggage-bin'], ['mazeDirection', 'maze'], ['programDirection', 'program-direction'], ['programRemove', 'program-remove'], ['balanceWeight', 'balance-weight'], ['balanceRemove', 'balance-remove'], ['mosaicColor', 'mosaic-color'], ['mosaicCell', 'mosaic-cell'], ['differenceCell', 'difference'], ['ticketSelect', 'ticket-select'], ['ticketPay', 'ticket-pay'], ['ticketRemove', 'ticket-remove']];

// ---- 1.11.0 scene pieces not inside a ported *Scene function -------------
const passenger = index => `<img class="room-person" src="${art(`r5/passenger-${index % 6 + 1}-0.png`)}" alt="" width="48" height="76" draggable="false">`;

const DICE = { 1: [5], 2: [3, 7], 3: [2, 7, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9], 7: [1, 3, 4, 5, 6, 7, 9], 8: [1, 2, 3, 4, 6, 7, 8, 9], 9: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
// 上線前小修：0 不再寫「沒有」兩個字（3～4 歲看不懂），改成空的骰子格加一個大「0」；按鈕的無障礙名稱仍說「沒有」。
const dotCard = n => n === 0 ? '<span class="dot-card dice dice-zero" aria-hidden="true"><b>0</b></span>' : DICE[n] ? `<span class="dot-card dice" aria-label="${esc(t('{n} 個點', { n }))}">${DICE[n].map(cell => kit('star', 'dot-p' + cell)).join('')}</span>` : `<span class="dot-card" aria-label="${esc(t('{n} 個點', { n }))}">${kit('star').repeat(n)}</span>`;
const ticketPile = (n, color = 'ticket') => `<div class="ticket-pile">${kit(color, 'tiny-ticket').repeat(n)}</div>`;
export function scene(round) {
  const q = currentQuestion(round);
  if (isNumberTrip(q.game)) return numberScene(q, round.solved, round);
  if (q.game === 'tickets') return ticketsScene(q, round, { esc });
  if (['program', 'balance'].includes(q.game)) return workshopScene(q, round, { esc });
  if (['mosaic', 'differences'].includes(q.game)) return discoveryScene(q, round, { esc });
  if (['luggage', 'maze'].includes(q.game)) return explorerScene(q, round, { esc });
  if (['tracks', 'sharing', 'treasure'].includes(q.game))
    return adventureScene(q, round).replace(/src="assets\/images\/railway-world-v2\.webp" alt="[^"]*"/, () => `src="${art('r6/coast.webp')}" alt="${esc(t('海岸鐵道風景'))}"`);
  if (['pattern', 'clock'].includes(q.game)) return activityScene(q, round, { esc, byId: () => null, image: () => '' });

  if (q.game === 'count') return countingScene(q, round, { person: passenger }).replace('class="passengers ', `class="passengers ${q.count <= 6 ? 'few ' : ''}`);
  if (q.game === 'compare') return `<div class="compare-stage"><div><span class="stage-label">${t('左邊的車票')}</span>${ticketPile(q.left)}</div><div><span class="stage-label">${t('右邊的車票')}</span>${ticketPile(q.right, 'ticket-blue')}</div></div>`;
  if (q.game === 'boarding') return arithmeticScene(q, { solved: round.solved, input: round.boardingInput, touch: !round.nativeKeyboard });
  return '';
}
export function choices(round) {
  const q = currentQuestion(round);
  if (!CHOICE_GAMES.includes(q.game) && !isNumberTrip(q.game)) return '';
  const remaining = isNumberTrip(q.game) && round.attempts >= 3
    ? q.choices.filter(n => n === q.answer || n === q.choices.find(v => v !== q.answer)) : q.choices;
  return `<div class="answers answers-${q.game}" role="group" aria-label="${esc(t('選一個答案'))}">${remaining.map(value => {
    const words = q.game === 'clock' ? tx(clockLabel(value)) : q.game === 'compare' ? t({ left: '左邊多', right: '右邊多', equal: '一樣多' }[value]) : null;
    let label = value;
    if (q.game === 'compare') label = value === 'equal' ? '＝' : kit('arrow', 'side-arrow', value === 'left' ? 3 : 1);
    else if (words !== null) label = esc(words);
    else if (q.game === 'pattern') label = `${patternToken(q, value)}<small>${esc(tx(patternName(q, value)))}</small>`;
    else if (q.level === 'small') {
      label = isNumberTrip(q.game) && value > 0
        ? `<span class="number-choice">${value}${dotCard(value)}</span>` : dotCard(value);
    }
    const aria = q.game === 'pattern' ? patternName(q, value) : words !== null ? words : Number(value) === 0 ? '答案 0，沒有' : t('答案 {n}', { n: value });
    return `<button type="button" class="answer-number" data-answer="${esc(value)}" aria-label="${esc(tx(aria))}">${label}</button>`;
  }).join('')}</div>`;
}

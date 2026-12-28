import { appUrl } from '../../shared/paths.js';
import { t } from '../../shared/i18n.js';
import { carriageNumbers } from './number-trips.js';
import { kit, engine, numberWagon } from './room-art.js';

const picture = path => `<img src="${appUrl('art/' + path)}" draggable="false" alt="">`;

// The countable objects and the spoken description use the same operands.
export function numberScene(q, solved, round) {
  if (round?.attempts >= 2 && !solved) {
    const train = q.game === 'missing-car';
    const n = round.countStep;
    const hint = train ? (n ? ((q.numbers[1] > 0 ? '＋' : '−') + Math.abs(q.numbers[1])) : '↔')
      : (n === q.answer ? '↺' : '+ 1');
    return '<button type="button" class="number-help" data-room="count-step" aria-label="' + t('點一下，一起數') +
      '"><span class="help-pieces" style="--counted:' + n + '">' + draw(q,false,n) + '</span><b>' + hint + '</b></button>';
  }
  return draw(q,solved,0);
}
function draw(q, solved, counted) {
  const [first, second, gap] = q.numbers;
  const row = (size, draw) => Array.from({ length: size }, (_, i) => draw(i)).join('');
  if (q.game === 'missing-car') {
    const cars = carriageNumbers(q).map((n, i) => {
      return `<span class="number-wagon rail-car ${i === gap ? 'gap' : ''}">${i === gap && !solved ? `${kit('wagon-flat')}<b class="wagon-ask">?</b>` : numberWagon(n)}</span>`;
    }).join('');
    return `<div class="number-train">${engine('number-engine')}${cars}</div>`;
  }
  if (q.game === 'ticket-sum') {
    const pile = (n, start = 0, color = 'ticket') => `<div class="ticket-stack"><strong>${n}</strong><div class="number-pile" style="--columns:${Math.min(n, 5)}">${row(n, i => kit(color, start + i < counted ? 'number-counted' : ''))}</div></div>`;
    return `<div class="ticket-pair">${pile(first)}<b>＋</b>${pile(second, first, 'ticket-blue')}</div>`;
  }
  const seats = q.game === 'empty-seats';
  const items = row(first, i => {
    if (seats) {
      return i < second
        ? `<span class="number-seat taken">${kit('seat')}${picture('r5/passenger-' + (i % 6 + 1) + '-0.png')}</span>`
        : i-second < counted ? `<span class="number-seat number-counted">${kit('seat')}<b>✓</b></span>` : `<span class="number-seat">${kit('seat')}</span>`;
    }
    const delivered = i >= first - second;
    return `<span class="number-bag${delivered ? ' delivered' : i < counted ? ' number-counted' : ''}">${picture('r4/bag.png')}${delivered ? '<b>✓</b>' : ''}</span>`;
  });
  const caption = seats ? t('{n} 個座位，坐了 {used} 人', { n: first, used: second })
    : t('{n} 個書包，送出 {used} 個', { n: first, used: second });
  return `<strong class="number-caption">${caption}</strong><div class="number-pile" aria-hidden="true" style="--columns:${Math.min(first, 5)}">${items}</div>`;
}

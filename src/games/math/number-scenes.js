import { appUrl } from '../../shared/paths.js';
import { t } from '../../shared/i18n.js';
import { carriageNumbers } from './number-trips.js';

const picture = path => `<img src="${appUrl('art/' + path)}" draggable="false" alt="">`;

// The countable objects and the spoken description use the same operands.
export function numberScene(q, solved) {
  const [first, second, gap] = q.numbers;
  const row = (size, draw) => Array.from({ length: size }, (_, i) => draw(i)).join('');
  if (q.game === 'missing-car') {
    const cars = carriageNumbers(q).map((n, i) => {
      const label = i === gap && !solved ? '?' : n;
      return `<span class="number-wagon ${i === gap ? 'gap' : ''}">${label}</span>`;
    }).join('');
    return `<div class="number-train">${picture('r4/train.png')}${cars}</div>`;
  }
  if (q.game === 'ticket-sum') {
    const pile = n => `<div class="ticket-stack"><strong>${n}</strong><div class="number-pile" style="--columns:${Math.min(n, 5)}">${row(n, () => '<i></i>')}</div></div>`;
    return `<div class="ticket-pair">${pile(first)}<b>＋</b>${pile(second)}</div>`;
  }
  const seats = q.game === 'empty-seats';
  const items = row(first, i => {
    if (seats) {
      return i < second
        ? `<span class="number-seat taken">${picture('r5/passenger-' + (i % 6 + 1) + '-0.png')}</span>`
        : '<span class="number-seat"></span>';
    }
    const delivered = i >= first - second;
    return `<span class="number-bag${delivered ? ' delivered' : ''}">${picture('r4/bag.png')}${delivered ? '<b>✓</b>' : ''}</span>`;
  });
  const caption = seats ? t('{n} 個座位，坐了 {used} 人', { n: first, used: second })
    : t('{n} 個書包，送出 {used} 個', { n: first, used: second });
  return `<strong class="number-caption">${caption}</strong><div class="number-pile" aria-hidden="true" style="--columns:${Math.min(first, 5)}">${items}</div>`;
}

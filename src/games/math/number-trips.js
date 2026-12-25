// The academy's number activities use the same age limits, answer dock, history
// and stamp book as the train games.
import { zh } from './room-text.js';
import { t } from '../../shared/i18n.js';

export const NUMBER_TRIPS = Object.freeze({
  'ticket-sum': {
    name: '車票加一加', icon: '＋', art: 'art/r54/ticket-card.webp',
    description: '把兩疊車票合起來數。', prompt: '兩邊一共有幾張票？',
    action: '把兩邊的票一起數。', help: '先數左邊，再接著數右邊。',
    hint: '從左邊的張數開始，右邊每張多數一下。',
  },
  'bag-drop': {
    name: '還剩幾個書包', icon: '−', art: 'art/r4/bag.png',
    description: '送出打勾的書包，數數還剩幾個。', prompt: '還剩幾個書包？',
    action: '打勾的書包已經送到了。', help: '只數還沒打勾的書包。',
    hint: '從全部的書包開始，每看到一個勾就少算一個。',
  },
  'empty-seats': {
    name: '找空位', icon: '？', art: 'art/r5/passenger-2-0.png',
    description: '看看車廂還能坐幾位朋友。', prompt: '還有幾個空位？',
    action: '找找還沒人坐的位置。', help: '有人坐的位置就跳過。',
    hint: '從第一排開始，一排一排數空位。',
  },
  'missing-car': {
    name: '消失的車號', icon: '123', art: 'art/r4/train.png',
    description: '看前後的車號，把空格補起來。', prompt: '問號是幾號車廂？',
    action: '看看車號怎麼排。', help: '找兩個相鄰的車號，看看差多少。',
    hint: '從第一節開始，照同樣的步子數到問號。',
  },
});

export const isNumberTrip = id => Object.hasOwn(NUMBER_TRIPS, id);

export function numberTasks(game, max) {
  const tasks = [];
  if (game === 'missing-car') {
    // Keep two neighbours visible whenever the step can vary.
    const length = max === 5 ? 3 : 4;
    for (const step of max === 5 ? [1] : max === 10 ? [1, -1] : [1, -1, 2, -2]) {
      for (let first = 1; first <= max; first++) {
        const last = first + (length - 1) * step;
        if (last < 1 || last > max) continue;
        for (let gap = 1; gap < length - 1; gap++) {
          tasks.push({ numbers: [first, step, gap], answer: first + step * gap });
        }
      }
    }
  } else {
    for (let total = 2; total <= max; total++) {
      for (let part = 1; part < total; part++) {
        const add = game === 'ticket-sum';
        tasks.push({ numbers: add ? [part, total - part] : [total, part], answer: add ? total : total - part });
      }
    }
  }
  return tasks;
}

export function carriageNumbers(q) {
  const [first, step] = q.numbers;
  return Array.from({ length: q.level === 'small' ? 3 : 4 }, (_, i) => first + i * step);
}

export function numberGuide(q) {
  const game = NUMBER_TRIPS[q.game];
  const [a, b] = q.numbers;
  const success = q.game === 'missing-car'
    ? zh('這列車的車號是 {line}。', { line: carriageNumbers(q).join(', ') })
    : `${a} ${q.game === 'ticket-sum' ? '＋' : '−'} ${b} ＝ ${q.answer}`;
  const help = q.game === 'missing-car' && q.level === 'small'
    ? '先念第一節的車號，再往下數一個。' : game.help;
  return { title: game.prompt, action: game.action, help, success };
}

// Give children who use the speaker the actual numbers, including the gap.
export function spokenNumberQuestion(q) {
  const [n, used, gap] = q.numbers;
  switch (q.game) {
    case 'ticket-sum': return zh('左邊 {n} 張票，右邊 {used} 張票。一共有幾張？', { n, used });
    case 'bag-drop': return zh('有 {n} 個書包，送出 {used} 個。還剩幾個？', { n, used });
    case 'empty-seats': return zh('有 {n} 個座位，坐了 {used} 人。還有幾個空位？', { n, used });
    case 'missing-car': {
      const line = carriageNumbers(q).map((value, i) => i === gap ? t('問號') : value).join(', ');
      return zh('車號是 {line}。問號是幾號？', { line });
    }
  }
}

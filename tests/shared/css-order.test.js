// 手機版面的樣式要排在每一頁自己的樣式後面，不然火車橫放只剩一條、暫停按鈕被切掉。
import test from 'node:test';
import assert from 'node:assert/strict';
import { orderCss, cssOrderProblem } from '../../scripts/css-order.mjs';
const page = list => `<head>\n${list.map(name => `  <link rel="stylesheet" crossorigin href="../assets/${name}.css">\n`).join('')}</head>`;

test('順序錯的會被抓到，也會被排好；其他樣式的先後不變', () => {
  for (const mode of ['car', 'train', 'flight']) {
    const wrong = page(['art-refresh-Dd2xQOCz', 'mobile-controls-C37lQrTQ', `${mode}-guwg7Hu2`, 'content-r1-driving-BtCGiLcf']);
    assert.match(cssOrderProblem(mode, wrong), /會被蓋掉/);
    const fixed = orderCss(mode, wrong);
    assert.equal(cssOrderProblem(mode, fixed), '');
    assert.equal(fixed, page(['art-refresh-Dd2xQOCz', `${mode}-guwg7Hu2`, 'mobile-controls-C37lQrTQ', 'content-r1-driving-BtCGiLcf']));
    assert.equal(orderCss(mode, fixed), fixed);
  }
});
test('手機版面被併進別的檔案時，直接擋下來', () => {
  assert.match(cssOrderProblem('train', page(['models-C37lQrTQ', 'train-guwg7Hu2'])), /找不到手機版面/);
});

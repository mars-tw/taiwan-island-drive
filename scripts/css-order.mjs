// 手機版面（shared/mobile-controls.css）要排在每一頁自己的樣式後面才會生效。
// 打包工具會看共用程式怎麼分塊來排順序，多 import 一支程式就可能變掉：2.55.0 測試時火車橫放只剩一條、暫停按鈕被切掉。
// 這裡固定順序；build-native.mjs 會再檢查一次，順序錯就不出包。
const LINK = /[ \t]*<link rel="stylesheet"[^>]*href="[^"]*\/([\w.-]+)\.css"[^>]*>\r?\n?/g;
const PAGES = ['car', 'train', 'flight'];
const names = html => [...html.matchAll(LINK)].map(match => match[1]);

export function orderCss(page, html) {
  if (!PAGES.includes(page)) return html;
  const links = [...html.matchAll(LINK)], mobile = links.find(link => link[1].startsWith('mobile-controls'));
  const own = links.filter(link => link[1].startsWith(`${page}-`)).at(-1);
  if (!mobile || !own || mobile.index > own.index) return html;
  const line = own[0];
  return html.replace(mobile[0], '').replace(line, line + mobile[0]);
}
export function cssOrderProblem(page, html) {
  const list = names(html), mobile = list.findIndex(name => name.startsWith('mobile-controls')), own = list.findLastIndex(name => name.startsWith(`${page}-`));
  if (mobile < 0) return `${page} 找不到手機版面的樣式：${list.join(' ')}`;
  if (own < 0) return `${page} 找不到自己的樣式：${list.join(' ')}`;
  return mobile < own ? `${page} 的手機版面排在前面，會被蓋掉：${list.join(' ')}` : '';
}
export function mobileCssLast() {
  return { name: 'mobile-css-last', transformIndexHtml: { order: 'post', handler: (html, context) => orderCss(/(car|train|flight)\/index\.html$/.exec(context.path)?.[1], html) } };
}

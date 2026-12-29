import { HAN_MAP, WORDS } from './island-words.js';

const index = { ja:0, ko:1, 'zh-Hans':2 };
const simplified = text => text.replace(/[一-鿿]/g, ch => HAN_MAP[ch] || ch);
// 同一站會把「接、再接、下一站」和名字組在一起。整句換語序，避免將助詞切成單字。
export function localWords(source, fallback, language) {
  const text = String(source ?? '');
  if (language === 'en') return String(fallback ?? text);
  const slot = index[language];
  if (slot === undefined || !text) return text;
  const word = WORDS[text]?.[slot];
  if (word) return word;
  if (language === 'zh-Hans') return simplified(text);
  const ja = language === 'ja';
  if (!/[一-鿿]/.test(text)) return text;
  const convert = value => WORDS[value]?.[slot] ?? value;
  let found = /^(五站！)?朋友 (\d+)\/5$/.exec(text);
  if (found) return (found[1] ? ja ? '5駅！' : '5곳! ' : '') + (ja ? '友だち ' : '친구 ') + found[2] + '/5';
  if ((found = /^接著玩 (\d+)\/5$/.exec(text))) return (ja ? '続き ' : '계속 ') + found[1] + '/5';
  if ((found = /^下一站　(.+)$/.exec(text))) return (ja ? '次は ' : '다음 ') + convert(found[1]);
  if ((found = /^(再)?接(小松鼠|小鴨|海鷗|螢火蟲|小貓)$/.exec(text))) {
    const animal = convert(found[2]);
    if (ja) return found[1] ? 'また' + animal : animal + 'を探す';
    return animal + (found[1] ? ' 다시' : ' 찾기');
  }
  if ((found = /^再玩第(\d+)站，(.+)$/.exec(text))) return (ja ? found[1] + '駅目で' : found[1] + '번째 역에서 ') + found[2];
  if ((found = /^第\s*(\d+)\s*列火車$/.exec(text))) return ja ? '列車' + found[1] : found[1] + '번 기차';
  if ((found = /^(\d+) 次$/.exec(text))) return found[1] + (ja ? '回' : '회');
  if ((found = /^還有 (\d+) 位在等車$/.exec(text))) return ja ? 'あと' + found[1] + '人待ってるよ' : found[1] + '명이 기다려';
  if ((found = /^(.*)(，選一顆氣球。)$/.exec(text))) return convert(found[1]) + convert(found[2]);
  if ((found = /^(最快 |平均誤差 |最佳 )(.+)$/.exec(text))) return convert(found[1]) + ' ' + found[2];
  if ((found = /^橘車坐 (\d+) 人$/.exec(text))) return ja ? 'オレンジに' + found[1] + '人' : '주황 칸에 ' + found[1] + '명';
  if ((found = /^還有 (\d+) 人，點月台上的朋友。$/.exec(text))) return ja ? 'あと' + found[1] + '人。ホームの友だちをタッチ。' : found[1] + '명 더 태워. 승강장의 친구를 눌러 줘.';
  // 由兩欄內容表送出的額外敘述，保留已存在的英文，不能改動題目或答案。
  return typeof fallback === 'string' && fallback ? fallback : text;
}

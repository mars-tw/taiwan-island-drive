// 「再唸一次」沿用車隊的手繪響鈴。只顯示圖集的 bell 格，按鍵動作與朗讀名稱由各課保留。
import { ART } from '../play/art-manifest.js';
import { appUrl } from './paths.js';

const gear = ART['routes/gear'];
const [x, y, w, h] = gear.cells.bell;
const bell = appUrl(gear.src).replaceAll("'", '%27');
const size = [gear.w / w * 100, gear.h / h * 100].map(v => v + '%').join(' ');
const position = [x / (gear.w - w) * 100, y / (gear.h - h) * 100].map(v => v + '%').join(' ');
export const SPEAKER_ICON = '<span class="speaker-icon" aria-hidden="true" style="background-image:url(\'' + bell + '\');background-size:' + size + ';background-position:' + position + '"></span>';

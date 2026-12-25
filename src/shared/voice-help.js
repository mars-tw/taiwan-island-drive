// 手機唸不出題目的時候（沒有中文或英文語音）：放得出來的錄音先放，再用小手示範要看哪裡、點哪裡，
// 並且用一張小紙條請大人幫忙念。不會只剩下一片安靜。
// 誰要唸就由誰告訴這裡怎麼示範：speakNative(文字, { help, clip, asked, chime })
//  help   () => [['look'|'tap'|'sweep'|'hold', 選擇器], …]，真的要示範時才呼叫，拿到的是當下的畫面
//  clip   教練錄音的名字（public/audio/coach/<語言>/），同一段每次打開這一頁只放一次
//  asked  孩子自己按了喇叭：紙條再出現一次
import './voice-help.css';
import { t } from './i18n.js';
import { appUrl } from './paths.js';
import { phraseHtml } from './phrase-wrap.js';
import { readSettings } from './settings.js';
import { playChime } from './celebrate.js';
import { onNativeSpeech } from './native.js';
import { coach, stopCoach } from './coach.js';

// 圖都是專案自己的點陣圖，不用線條圖頂替。
const HAND = `<img src="${appUrl('art/r55/helper-hand.webp')}" alt="" draggable="false">`;
const COACH = `<img src="${appUrl('art/r6/coach.png')}" alt="" draggable="false">`;
const NOTE_KEY = 'island-voice-note';
let run = 0, noteTimer = 0, noted = false;
const clips = new Set();
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** 疊在最上面的對話框；沒有就是整頁。小手要放進去，不然會被對話框蓋住。 */
function stage() {
  const open = [...document.querySelectorAll('dialog[open]')];
  if (open.length < 2) return open[0] || document.body;
  const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('dialog[open]');
  return open.includes(hit) ? hit : open.at(-1);
}
const usable = element => { const r = element.getBoundingClientRect(); return !element.disabled && r.width > 0 && r.height > 0 && !element.closest('[inert],[hidden]'); };

/** 把「看哪裡、點哪裡」換成畫面上的位置。畫面上找不到的步驟就跳過。 */
export function demoPoints(steps, root) {
  const points = [];
  for (const [kind, selector] of steps || []) {
    const found = [...root.querySelectorAll(selector)].filter(usable);
    if (!found.length) continue;
    found[0].scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const center = element => { const r = element.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    if (kind === 'sweep') {
      // 一個一個指過去，不停在任何一個上面：示範「從這裡面選」，不會洩漏答案。
      if (found.length > 1) { const n = Math.min(4, found.length); for (let i = 0; i < n; i++) points.push({ kind, ...center(found[Math.round(i * (found.length - 1) / (n - 1))]) }); }
      else { const r = found[0].getBoundingClientRect(); for (const part of [.2, .5, .8]) points.push({ kind, x: r.x + r.width * part, y: r.y + r.height / 2 }); }
    } else {
      points.push({ kind, ...center(found[0]) });
    }
  }
  return points;
}

export function stopVoiceHelp() { run++; document.querySelectorAll('.voice-hand').forEach(node => node.remove()); }

async function demonstrate(steps) {
  stopVoiceHelp();
  const mine = run, root = stage(), points = demoPoints(steps, root);
  if (!points.length) return;
  const hand = document.createElement('div');
  hand.className = 'voice-hand'; hand.innerHTML = HAND; hand.setAttribute('aria-hidden', 'true');
  root.append(hand);
  const alive = () => mine === run && hand.isConnected;
  for (let round = 0; round < 2 && alive(); round++) for (const point of points) {
    hand.dataset.kind = point.kind;
    hand.style.transform = `translate(${point.x - 24}px,${point.y - 20}px)`;
    hand.classList.add('on'); hand.classList.remove('press');
    await wait(point.kind === 'sweep' ? 430 : 620); if (!alive()) return;
    if (point.kind === 'tap' || point.kind === 'hold') { hand.classList.add('press'); await wait(point.kind === 'hold' ? 1300 : 620); if (!alive()) return; }
    else if (point.kind === 'look') { await wait(700); if (!alive()) return; }
  }
  if (alive()) stopVoiceHelp();
}

function note() {
  document.querySelector('.voice-note')?.remove(); clearTimeout(noteTimer);
  const card = document.createElement('p');
  card.className = 'voice-note'; card.setAttribute('role', 'status');
  card.innerHTML = `${COACH}<span>${phraseHtml(t('手機沒有中文語音，請大人幫忙念。小手會指給你看。'))}</span>`;
  stage().append(card);
  noteTimer = setTimeout(() => card.remove(), 7000);
}
function firstNote() {
  if (noted) return false;
  noted = true;
  try { if (sessionStorage.getItem(NOTE_KEY)) return false; sessionStorage.setItem(NOTE_KEY, '1'); } catch { /* 記不住就再提醒一次 */ }
  return true;
}

export function voiceMissing({ help, clip, asked = false, chime = true } = {}) {
  if (typeof document === 'undefined' || document.hidden || readSettings().muted) return;
  if (asked || firstNote()) note();
  if (clip && !clips.has(clip)) { clips.add(clip); coach(clip, true); }
  else if (chime) playChime('ask', { volume: .1 });
  void demonstrate(typeof help === 'function' ? help() : help);
}

export function installVoiceHelp() {
  onNativeSpeech({ start: () => { stopVoiceHelp(); stopCoach(); }, unavailable: voiceMissing });
  addEventListener('pointerdown', stopVoiceHelp, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopVoiceHelp(); });
}

import './island-trip.css';
import { ageBand, newTrip, validTrip, choose } from './island-route.js';
import { readStudent, updateStudentSection, studentSaved } from '../../shared/student-save.js';
import { readSettings } from '../../shared/settings.js';
import { t, onLanguageChange } from '../../shared/i18n.js';
import { appUrl } from '../../shared/paths.js';
import { speakNative, stopNativeSpeech } from '../../shared/native.js';
import { playChime } from '../../shared/celebrate.js';
import { roomLevel } from './room-store.js';

const vehicles = ['r4/train.png','r6/car.png','r6/flight.png'];
const picture = path => '<img alt="" draggable="false" src="' + appUrl('art/' + path) + '">';
const dots = n => '<span class="sky-dots" aria-hidden="true">' + '<i></i>'.repeat(n) + '</span>';
const plank = n => '<span class="island-plank" aria-hidden="true">' + '<i></i>'.repeat(n) + '</span>';
const prompts = ['點還沒拿到票的朋友。','哪塊橋板剛剛好？','找出和飛機一樣多點點的跑道。','到小島了！一起來看星星。'];
const labels = ['繼續分票','繼續搭橋','繼續降落'];
const places = ['等車月台','溪邊搭橋','小島機場','星空小島'];

function instruction(s) {
  if (!s.misses) return t(prompts[s.stage]);
  if (s.stage === 0) return t(s.misses > 1 ? '找亮框裡的小朋友。' : '這位已經有票了，換一位吧。');
  if (s.stage === 1) return t(s.misses > 1 ? '把橋板上的格子和橋洞對齊。' : s.tried < s.length ? '還差一格。' : '多了一格。');
  return t(s.misses > 1 ? '照著飛機上的排列，一排一排比。' : s.tried < s.signal ? '少了一個點。' : '多了一個點。');
}

function puzzle(s) {
  const option = (value, label, art, match) => '<button type="button" data-pick="' + value +
    '" class="' + (s.tried === value ? 'tried' : s.misses >= 2 && match ? 'guide' : '') +
    '" aria-label="' + label + '">' + art + '</button>';
  if (s.stage === 0) {
    return '<div class="island-friends">' + Array.from({ length: 2 + ageBand[s.level] }, (_, i) => {
      const has = s.tickets.includes(i);
      return option(i, t(has ? '第 {n} 位已有票' : '送票給第 {n} 位', { n: i + 1 }),
        picture('r5/passenger-' + (i + 1) + '-0.png') + '<b class="island-ticket ' + (has ? 'given' : '') + '">' + (has ? '✓' : '＋') + '</b>', !has);
    }).join('') + '</div>';
  }
  if (s.stage === 1) {
    const gap = Array.from({ length:s.length }, (_, i) => '<i class="' + (s.tried && i < s.tried ? 'fit' : '') + '"></i>').join('');
    return '<div class="river"><div class="island-plank slots">' + gap + '</div></div><div class="island-options">' +
      s.planks.map(n => option(n,t('{n} 格橋板',{n}),plank(n),n === s.length)).join('') + '</div>';
  }
  if (s.stage === 2) return '<div class="flight-signal">' + picture(vehicles[2]) + dots(s.signal) + '</div><div class="island-options landing">' +
    s.lanes.map(n => option(n,t('{n} 點跑道',{n}),dots(n),n === s.signal)).join('') + '</div>';
  return '<div class="starlight"><div class="starlight-stars">' + picture('r8/coast-star.png').repeat(3) + '</div>' + picture('r6/coach-cheer.png') +
    '<strong>' + t('星星旅行章 × {n}', {n:s.done}) + '</strong></div>';
}

export function installTrip(header) {
  const launch = document.createElement('button');
  launch.type = 'button'; launch.id = 'island-go';
  header.querySelector('h1').after(launch);
  const modal = document.createElement('dialog');
  modal.id = 'island-trip';
  modal.style.setProperty('--island-coast', 'url("' + appUrl('art/r6/coast.webp') + '")');
  modal.setAttribute('aria-labelledby','island-task');
  document.body.append(modal);
  let state, blockedUntil = 0;
  const stored = () => readStudent().sections.islandTrip;
  // 手機唸不出來時，小手先指要看的地方，再一個一個指可以選的東西。
  const demo = () => state.stage === 3 ? [] : [['look', ['.island-friends', '.river', '.flight-signal'][state.stage]],
    ['sweep', state.stage ? '.island-options button' : '.island-friends button']];
  const speak = asked => {
    void stopNativeSpeech();
    if (!readSettings().muted) void speakNative(instruction(state), { rate:.83, pitch:1.08, help:demo, asked });
  };
  function refresh() {
    const s = stored();
    const resume = validTrip(s) && s.stage < 3;
    const label = resume ? labels[s.stage] : s?.stage === 3 ? '再去小島' : '出發';
    launch.innerHTML = picture(vehicles[resume ? s.stage : 0]) + '<span>' + t(label) + '<small>' +
      (validTrip(s) && s.done ? '★ ' + s.done : t('一起去小島')) + '</small></span>';
  }
  function draw() {
    const s = state;
    const steps = vehicles.map((v,i) => '<span class="' + (i===s.stage?'here':'') + '">' + picture(v) + (i<s.stage?'✓':'') + '</span>').join('');
    modal.innerHTML = '<section class="island-view stop-' + s.stage + '">' +
      '<header><button type="button" data-island="home">⌂ ' + t('回家') + '</button><div class="island-line">' + steps +
      '</div><button type="button" data-island="listen">' + t('再聽') + '</button></header>' +
      '<div class="island-instruction" aria-live="polite"><small>' + Math.min(3,s.stage+1) + ' / 3　' + t(places[s.stage]) +
      '</small><h2 id="island-task" tabindex="-1">' + instruction(s) + '</h2></div>' +
      '<div class="island-scene">' + puzzle(s) + '</div>' +
      (s.stage===3?'<button type="button" data-island="again">' + t('再玩一次') + '</button>':'') +
      (studentSaved()?'':'<small class="island-memory">' + t('本次進度只留在這裡。') + '</small>') + '</section>';
  }
  const save = () => updateStudentSection('islandTrip', state);
  function start(fresh) {
    const s = stored();
    state = !fresh && validTrip(s) && s.stage < 3 ? s : newTrip(roomLevel(),validTrip(s)?s.done:0);
    save(); draw();
    if (!modal.open) modal.showModal();
    blockedUntil = performance.now() + 240;
    modal.querySelector('h2').focus(); speak();
  }
  launch.onclick = () => start(false);
  const leave = () => { if (modal.open) { modal.close(); void stopNativeSpeech(); } };
  modal.addEventListener('close', () => { refresh(); launch.focus({preventScroll:true}); });
  modal.addEventListener('cancel', e => { e.preventDefault(); leave(); });
  modal.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn || !modal.open) return;
    const action = btn.dataset.island;
    if (action === 'home') return leave();
    if (action === 'listen') return speak(true);
    if (performance.now() < blockedUntil && e.detail !== 0) return;
    if (action === 'again') return start(true);
    const result = choose(state, Number(btn.dataset.pick));
    if (result === 'ignored') return;
    if (result === 'next' || result === 'complete') blockedUntil = performance.now() + 370;
    save(); draw();
    if (result !== 'retry') playChime(result === 'ticket' ? 'tap' : 'station', {volume:.12});
    if (result !== 'ticket') speak();
    if (e.detail === 0) modal.querySelector('h2').focus();
  });
  onLanguageChange(() => { refresh(); if (modal.open) draw(); });
  addEventListener('studentchange', refresh);
  addEventListener('pageshow', refresh);
  refresh();
}

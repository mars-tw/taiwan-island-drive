import './math-home.css';
import {createAlbum} from './rail-album.js';
import { installTrip } from './island-trip.js';
import { hasNumberRound } from './number-resume.js';
import { quickMathGames } from './room-registry.js';
import { roomLevel } from './room-store.js';
import { gameIconPath, tabIconPath } from './room-icons.js';
import { NUMBER_TRIPS } from './number-trips.js';
import { readSettings, subscribeSettings } from '../../shared/settings.js';
import { STUDENT_KEY } from '../../shared/student-save.js';
import { isJourneyOpen, journeysFor, readPassport } from '../../shared/journeys.js';
import { appUrl } from '../../shared/paths.js';
import { isNativeBuild, nativeLocalHref } from '../../shared/native.js';
import { setText, setAttr } from '../../shared/i18n.js';

const PAGE_SIZE = 4;

function tool(label, image, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'math-home-tool';
  const icon = document.createElement('img');
  icon.src = appUrl(image);
  icon.alt = '';
  button.append(icon, setText(document.createElement('span'), label));
  button.onclick = action;
  return button;
}

export function installMathHome(room) {
  const home = document.querySelector('.academy-home');
  const nav = document.querySelector('body > .academy-nav');
  if (!room || !home || !nav) return;
  document.body.id = 'academy-lobby';
  const rides = [...home.querySelectorAll('.academy-card')].map(link => ({
    link, mode: link.querySelector('[data-mode-stars]').dataset.modeStars, original: link.href,
  }));
  const board = document.createElement('section');
  board.id = 'math-home';
  board.setAttribute('aria-labelledby', 'math-home-title');
  board.innerHTML = `
    <header class="math-welcome">
      <img src="${appUrl('art/r6/coach.png')}" alt="">
      <h1 id="math-home-title"></h1>
      <button type="button" id="math-page" aria-controls="math-picks"><span></span><b aria-hidden="true">↻</b></button>
    </header>
    <div id="math-picks" aria-live="polite"></div>`;
  home.querySelector('.home-header').after(board);
  setText(board.querySelector('h1'), '一起玩數學');
  installTrip(board.querySelector('.math-welcome'));
  const change = board.querySelector('#math-page');
  setText(change.querySelector('span'), '換一組');
  const picks = board.querySelector('#math-picks');
  const all = tool('全部遊戲', tabIconPath('math'), () => room.open('math'));
  const travel = tool('交通工具', 'art/r6/car.png', () => {
    showRides = true;
    refresh();
    document.getElementById('academy-start').focus();
  });
  const homeLink = nav.querySelector('a');
  const fly=tool('開飛機','art/r6/flight.png',()=>{
    const url=appUrl('flight/?journey=flight-1');
    location.assign(isNativeBuild()?nativeLocalHref(url,document.baseURI):url);
  });
  fly.id='fly-now';
  const showAlbum=createAlbum();
  const trains=tool('火車圖鑑','art/r6/train.png',showAlbum);
  trains.id='open-rail-book';
  nav.querySelector('[data-open-passport]').before(all, trains, fly, travel);
  document.addEventListener('academy:level-changed',()=>refresh());
  document.addEventListener('academy:album',showAlbum);
  let showRides = false;
  let page = 0;
  let previousLevel;

  function renderPicks() {
    const games = quickMathGames(roomLevel());
    page %= Math.ceil(games.length / PAGE_SIZE);
    const first = page * PAGE_SIZE;
    const current = games.slice(first, first + PAGE_SIZE);
    picks.replaceChildren(...current.map(game => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.quickMath = game.id;
      button.className = 'math-pick';
      const art = document.createElement('span');
      art.className = 'math-pick-art';
      art.setAttribute('aria-hidden', 'true');
      const image = document.createElement('img');
      image.src = appUrl(gameIconPath(game.id));
      image.alt = '';
      art.append(image);
      if (NUMBER_TRIPS[game.id]) {
        const mark = document.createElement('b');
        mark.textContent = game.icon;
        art.append(mark);
      }
      button.append(art, setText(document.createElement('span'), game.name));
      button.onclick = () => room.open(game.category, game.id);
      return button;
    }));
    refreshResume();
  }

  function refreshResume() {
    const round = room.round;
    for (const button of picks.children) {
      const resume = hasNumberRound(button.dataset.quickMath, roomLevel()) || round && !round.finished && round.level === roomLevel() && round.game === button.dataset.quickMath;
      const old = button.querySelector('small');
      if (resume && !old) button.append(setText(document.createElement('small'), '繼續玩'));
      if (!resume && old) old.remove();
    }
  }

  function refresh() {
    const child = readSettings().childMode;
    if (!child) showRides = false;
    const maths = child && !showRides;
    document.body.toggleAttribute('data-math-home', maths);
    board.hidden = all.hidden = travel.hidden = trains.hidden = fly.hidden = !maths;
    if (maths && home.nextElementSibling !== nav) home.after(nav);
    if (!maths && home.previousElementSibling !== nav) home.before(nav);
    setText(homeLink.querySelector('span'), child ? '玩數學' : '回學院');
    setAttr(homeLink, 'aria-label', child ? '玩數學' : '回到交通學院');
    const level = roomLevel();
    if (maths && level !== previousLevel) {
      previousLevel = level;
      page = 0;
      renderPicks();
    }
    // A single tap on the big vehicle card starts a short outing. The nav
    // links keep the unmodified vehicle menus for choosing a route or vehicle.
    const passport = readPassport();
    for (const { link, mode, original } of rides) {
      const trips = journeysFor(mode);
      const next = trips.find(trip => !passport.ratings[trip.id] && isJourneyOpen(trip.id, passport)) || trips[0];
      const url = appUrl(`${mode}/?journey=${encodeURIComponent(next.id)}`);
      link.href = child ? (isNativeBuild() ? nativeLocalHref(url, document.baseURI) : url) : original;
    }
  }

  change.onclick = () => { page++; renderPicks(); };
  homeLink.addEventListener('click', event => {
    if (!showRides || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showRides = false;
    refresh();
    travel.focus();
  });
  document.getElementById('math-room').addEventListener('close', () => {
    // Playing another round can move the child to a different set of cards.
    const round = room.round;
    if (!board.hidden && round && !round.finished && round.level === roomLevel()) {
      const index = quickMathGames(round.level).findIndex(game => game.id === round.game);
      if (index >= 0) {
        const group = Math.floor(index / PAGE_SIZE);
        if (group !== page) {
          page = group;
          renderPicks();
        }
        picks.children[index % PAGE_SIZE].focus({ preventScroll: true });
      }
    }
    refreshResume();
  });
  subscribeSettings(refresh);
  addEventListener('studentchange', refresh);
  addEventListener('pageshow', refresh);
  addEventListener('storage', event => { if (event.key === STUDENT_KEY || event.key === null) refresh(); });
  refresh();
}

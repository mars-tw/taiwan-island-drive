import './coast.css';
import { ART } from '../../art-manifest.js';
import { appUrl } from '../../../shared/paths.js';
import { KIT_COLUMNS, KIT_ROWS, KIT_NAMES } from '../../../games/math/room-art-map.js';
import { act, cue, advance, say, startLesson, saveLesson } from '../../../shared/content-r1-ui.js';

export const image = (src, cls = '') => '<img src="' + appUrl(src) + '" class="' + cls + '" draggable="false" alt="">';
export function sprite(key, name, cls = '') {
  const sheet = ART[key], [x,y,w,h] = sheet.cells[name];
  return tile(sheet.src, x / w, y / h, sheet.w / w, sheet.h / h, cls);
}
function tile(src, col, row, cols, rows, cls) {
  return '<span aria-hidden="true" class="coast-tile ' + cls + '" style="background-image:url(&quot;' + appUrl(src)
    + '&quot;);background-size:' + cols * 100 + '% ' + rows * 100 + '%;background-position:'
    + 100 * col / (cols - 1) + '% ' + 100 * row / (rows - 1) + '%"></span>';
}
export function kit(name, cls = '') {
  const i = KIT_NAMES.indexOf(name);
  return tile('art/r54/kit.webp', i % KIT_COLUMNS, Math.floor(i / KIT_COLUMNS), KIT_COLUMNS, KIT_ROWS, cls);
}

export function picture(node, path) {
  if (node.dataset.path === path) return;
  node.dataset.path = path;
  node.src = appUrl(path);
}

export function button(action, icon, zh, en, attr = '') {
  const caption = say(zh, en);
  return '<button type="button" data-action="' + action + '" ' + attr + ' aria-label="' + caption + '">'
    + '<span class="coast-icon">' + icon + '</span><span class="coast-label">' + caption + '</span></button>';
}

export const brake = () => button('brake', sprite('ride-car/controls', 'brake-up'), '煞車', 'Stop');
export const gas = () => button('go', sprite('ride-car/controls', 'gas-up'), '前進', 'Go');
const cueSound = {
  brake: 'pedal', go: 'pedal', door: 'door-open', retract: 'clunk', 'close-door': 'door-close',
  'train-depart': 'whistle-short', depart: 'horn-car', escort: 'bell',
  left: 'click-latch', right: 'click-latch', 'recover-left': 'snap', 'recover-right': 'snap',
};

/** 每課自畫場景和控制器，只共用計時、存檔、提示、結算。 */
export function mount(ctx, shell, kind, paint, buttons) {
  const { root, guide, done, background } = shell;
  const { stage, coach, sfx } = ctx;
  const lesson = startLesson(kind);
  const box = document.createElement('section');
  box.id = 'content-r1';
  box.dataset.kind = kind;
  box.className = 'coast-lesson';
  box.innerHTML = '<div class="coast-world"></div><div class="coast-lamps"></div>'
    + '<div class="coast-dock"></div><div class="coast-words" role="status"></div>';
  root.append(box);
  const world = box.querySelector('.coast-world'), dock = box.querySelector('.coast-dock');
  const lamps = box.querySelector('.coast-lamps'), words = box.querySelector('.coast-words');
  coach.stand({ land: ['R','T',-101,97], port: ['R','T',-98,104], w: 178 });

  let draw, lastCue = '', lastPhase = '', lastTick = 0, tickOff, timerOff, left = false, ended = false;
  function startStop() {
    box.dataset.stage = String(lesson.stage);
    draw = paint(lesson, world, background);
    lastCue = lastPhase = '';
    saveLesson(lesson);
    render();
  }
  function render() {
    if (left || ended || lesson.paused) return;
    draw();
    const phase = lesson.phase;
    const finish = phase === 'done' || phase === 'checkpoint';
    if (phase !== lastPhase) {
      box.dataset.phase = lastPhase = phase;
      lamps.innerHTML = [0, 1, 2].map(i => sprite('common/hud', lesson.visited.includes(i) ? 'star' : 'star-off')).join('');
      if (finish) {
        saveLesson(lesson);
        dock.replaceChildren();
        coach.quiet();
        if (phase === 'done') { ended = true; tickOff?.(); void done(); }
        else {
          sfx.play('star-' + Math.max(1, lesson.visited.length));
          timerOff = stage.after(1150, () => { if (!left) { lesson.next(); startStop(); } });
        }
      }
    }
    if (finish) return;
    const [action, text] = cue(lesson);
    const active = !!lesson.input[action];
    const key = [lesson.stage, phase, action, active, lesson.selected, lesson.boardingIndex, lesson.doorStage,
      lesson.looked.left, lesson.looked.right, lesson.crossed, text].join('|');
    if (key === lastCue) return;
    lastCue = key;
    words.textContent = text;
    box.dataset.cue = action;
    const choices = buttons(lesson, action);
    dock.innerHTML = choices;
    dock.hidden = !choices;
    const target = () => dock.querySelector('[data-action="' + action + '"]');
    if (active) {
      target()?.setAttribute('aria-pressed', 'true');
      coach.quiet();
    } else if (action === 'wait') {
      if (phase === 'playing') guide(text);
      else coach.quiet();
    } else {
      const next = target();
      if (next && !action.startsWith('platform-')) next.dataset.next = 'true';
      guide(text, target);
    }
  }
  function choose(event) {
    if (left || ended || stage.frozen || lesson.paused) return;
    const node = event.target.closest('button[data-action]');
    if (!node || node.disabled) return;
    const action = node.dataset.action;
    const ok = act(lesson, action);
    if (!ok) {
      sfx.play('boing', { volume: .68 });
      lastCue = '';
    } else sfx.play(cueSound[action] || 'snap');
    render();
  }
  dock.addEventListener('click', choose);

  return {
    enter() {
      startStop();
      tickOff = stage.every(dt => {
        if (left || ended || lesson.paused) return;
        advance(lesson, dt);
        lastTick += dt;
        if (lastTick >= .033 || lesson.phase !== lastPhase) { lastTick = 0; render(); }
      });
    },
    freeze(on) {
      if (on) { lesson.pause(); saveLesson(lesson); }
      else { lesson.paused = false; lastCue = ''; if (draw) render(); }
    },
    leave() {
      left = true;
      tickOff?.(); timerOff?.(); lesson.release();
      dock.removeEventListener('click', choose);
      if (draw) saveLesson(lesson);
      root.remove();
    },
    debug: () => ({
      kind, stage: lesson.stage, phase: lesson.phase, active: { ...lesson.input }, next: cue(lesson)[0],
      crossed: lesson.crossed, distance: lesson.distance, speed: lesson.speed, lean: lesson.balanceLean,
      boarded: lesson.boardingIndex, door: lesson.doorStage, visited: [...lesson.visited],
    }),
  };
}

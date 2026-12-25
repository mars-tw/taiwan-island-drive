// R54「停、看、再出發」三堂課的上課畫面（學院新程式，MIT）。
// 路口、月台、跑道各一張手繪場景，上面的車、燈、門、朋友跟著課程狀態動：
// 還在跑就慢慢靠近，停穩了才看得到要看哪裡，可以走的時候燈變綠、路也空出來。
// 這裡只看 SafetyLesson 的狀態畫圖，不改規則、不計時。圖在 public/art/r54/safety-*.webp。
import './safety-scene.css';
import { appUrl } from './paths.js';

const art = (path, className) => `<img class="${className}" src="${appUrl(`art/${path}`)}" alt="" draggable="false" decoding="async">`;
const lamp = kind => `<span class="ss-lamp ss-look" data-look="light">${art(`r54/safety-${kind}-red.webp`, 'ss-red')}${art(`r54/safety-${kind}-green.webp`, 'ss-green')}</span>`;
const doors = '<span class="ss-door"><i class="ss-leaf is-left"></i><i class="ss-leaf is-right"></i></span>';
const friend = (n, k) => `<span class="ss-friend friend-${k}">${art(`content-r33/passenger-${n}-standing.png`, '')}</span>`;

const SCENES = Object.freeze({
  car: () => `${lamp('light')}
    <span class="ss-traffic"><span class="ss-roller is-van">${art('r54/safety-van.webp', '')}</span><span class="ss-roller is-car">${art('r54/safety-car.webp', '')}</span></span>
    <span class="ss-walker">${art('content-r7/child-0.png', 'step-a')}${art('content-r7/child-1.png', 'step-b')}</span>
    <span class="ss-stop ss-look" data-look="brake">${art('r54/safety-stop-hand.webp', '')}</span>
    <span class="ss-mine">${art('content-r11/car-rear.png', '')}</span>`,
  train: () => `<span class="ss-train"><i class="ss-coach">${doors}</i><i class="ss-coach">${doors}</i><i class="ss-coach">${doors}</i></span>
    <span class="ss-ring ss-look" data-look="door"></span>
    ${friend(1, 0)}${friend(2, 1)}${friend(3, 2)}
    <span class="ss-stop ss-look" data-look="brake">${art('r54/safety-stop-hand.webp', '')}</span>`,
  flight: () => `<span class="ss-plane">${art('r54/safety-plane.webp', '')}</span>${lamp('lamp')}
    <span class="ss-stop ss-look" data-look="wait">${art('r54/safety-stop-hand.webp', '')}</span>
    <span class="ss-mine">${art('r54/safety-flight.webp', '')}</span>`,
});
export const SAFETY_SCENES = Object.freeze(Object.keys(SCENES));

/** 畫面現在要小朋友看哪裡：brake 先停、light 看燈、door 看車門、wait 先等、go 可以走。 */
export function lookAt(lesson) {
  if (lesson.phase !== 'playing') return '';
  if (lesson.ready) return 'go';
  if (lesson.stage < 2 && lesson.speed > 0) return 'brake';
  if (lesson.stage === 0) return 'light';
  if (lesson.stage === 1) return lesson.doors && !lesson.boarded ? 'friends' : 'door';
  return lesson.waiting ? 'light' : 'wait';
}

/** 裝進 holder，回傳 update(lesson, seconds)：每次重畫時把課程狀態放到畫面上。 */
export function createSafetyScene(holder) {
  const stage = document.createElement('div'); stage.className = 'ss-stage'; holder.append(stage);
  let mode = '', rolled = 0;
  return function update(lesson, info, seconds = 0) {
    if (mode !== info.mode) { mode = info.mode; rolled = 0; stage.dataset.mode = mode; stage.innerHTML = SCENES[mode](); }
    const left = lesson.phase === 'checkpoint' || lesson.phase === 'done';
    stage.dataset.look = lookAt(lesson); stage.dataset.phase = lesson.phase;
    stage.classList.toggle('is-clear', lesson.clear); stage.classList.toggle('is-moving', lesson.phase === 'playing' && lesson.speed > 0 && !lesson.paused);
    stage.classList.toggle('is-open', lesson.doors); stage.classList.toggle('is-gone', left); stage.classList.toggle('is-paused', lesson.paused);
    // 路口：速度越慢，自己的車越靠近停止線。跑道：等候的時候，前面那架飛機滑走。
    stage.style.setProperty('--away', (lesson.speed / 12).toFixed(3));
    stage.style.setProperty('--seen', (lesson.observed / 4).toFixed(3));
    if (mode !== 'train') return;
    // 月台：列車一節一節經過，煞停時剛好把一扇門停在正中間。
    if (lesson.phase === 'intro') rolled = 0;
    if (lesson.speed > 0 && lesson.phase === 'playing') { rolled += lesson.speed * seconds * 0.055; stage.classList.remove('is-stopped'); }
    else if (!stage.classList.contains('is-stopped')) { rolled = Math.ceil(rolled); stage.classList.add('is-stopped'); }
    const shift = rolled % 1;
    stage.style.setProperty('--roll', (stage.classList.contains('is-stopped') ? 1 : shift).toFixed(4));
    stage.style.setProperty('--board', String(lesson.boarded ? 3 : lesson.doors ? Math.min(3, Math.floor(lesson.observed / 1.2) + 1) : 0));
    stage.querySelectorAll('.ss-friend').forEach((el, i) => el.classList.toggle('is-aboard', lesson.boarded || (lesson.doors && lesson.observed > 0.4 + i * 1.15)));
  };
}

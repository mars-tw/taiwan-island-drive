// 每次觀察都交給原路口規則。新車出現時，原本那一側會重新變成尚未確認。
import { place } from '../../toys/place.js';
import { crossingView } from '../../../shared/content-r1-ui.js';
import { crossingPlayerBox } from '../../../shared/content-r35-scene.js';
import { pavementLocation } from '../../../shared/content-r41-scene.js';
import { mount, button, brake, image, picture, kit, sprite } from './coast.mjs';

export const packs = ['coach','party'];
const roads = ['harbor','banyan','lighthouse'].map(name => 'art/content-r24/crossing-' + name + '.webp');
export function create(ctx) {
  return mount(ctx, place(ctx, roads[0]), 'crossing', junction, actions);
}

const rear = 'art/content-r11/car-rear.png', sideCar = 'art/content-r29/traffic-car.webp';
function walker(id, progress, waiting) {
  if (id === 'bike') return 'art/content-r27/bike-walk-' + Math.floor(progress * 10) % 2 + '.webp';
  if (waiting) return 'art/content-r10/' + id + '-waiting.png';
  const frame = Math.floor(progress * 10) % (id === 'grandma' ? 3 : 2);
  return frame === 2 ? 'art/content-r9/grandma-2.png' : 'art/content-r7/' + id + '-' + frame + '.png';
}

function junction(g, world, background) {
  background(roads[g.stage]);
  world.innerHTML = image(roads[g.stage], 'coast-back') + image(sideCar, 'coast-traffic')
    + image(rear, 'coast-player') + g.crossingOrder.map(id => image(walker(id, 0, true), 'coast-walker')).join('');
  const player = world.querySelector('.coast-player'), traffic = world.querySelector('.coast-traffic');
  const people = [...world.querySelectorAll('.coast-walker')];
  return () => {
    const view = crossingView(g), t = view.traffic;
    const w = world.clientWidth, h = world.clientHeight;
    const box = crossingPlayerBox(view, w, h);
    traffic.hidden = !t.active;
    traffic.style.left = t.x + '%';
    traffic.style.top = t.top + '%';
    traffic.style.scale = t.heading === 'left' ? '-1 1' : '1';
    player.hidden = g.phase === 'checkpoint' || g.phase === 'done';
    picture(player, view.player.profile === 'side' ? sideCar : rear);
    player.style.cssText = 'left:' + box.centerX + 'px;top:' + box.centerY + 'px;width:' + box.width
      + 'px;height:' + box.height + 'px;rotate:' + box.angle + 'deg';
    const order = g.crossingOrder;
    people.forEach((node, i) => {
      const id = order[i], progress = i === g.crossed ? g.crossTime / g.crossingDuration : 0;
      const phase = i < g.crossed ? 'arrived' : progress ? 'crossing' : 'waiting';
      const pos = pavementLocation(id, phase, progress, g.stage, order);
      picture(node, walker(id, progress, phase !== 'crossing'));
      node.style.left = pos.x + '%';
      node.style.top = pos.y + '%';
      node.style.scale = i === 2 && progress < .18 ? '-1 1' : '1';
      node.style.zIndex = String(Math.round(pos.y));
    });
  };
}

function actions(g, action) {
  if (action === 'brake') return brake();
  if (action === 'depart') return button('depart', kit('go'), '出發', 'Go');
  if (action === 'wait') return '<span class="coast-wait">' + image('art/r54/safety-stop-hand.webp') + '</span>';
  const glance = side => {
    const left = side === 'left', seen = g.looked[side];
    return button('look-' + side, kit('arrow', left ? 'coast-west' : 'coast-east')
      + (seen ? sprite('common/hud', 'star', 'coast-checked') : ''), left ? '看左邊' : '看右邊', left ? 'Left' : 'Right');
  };
  return glance('left') + glance('right');
}

// 海岸送蛋糕。三層蛋糕一起落在車頂托盤上，行進、彎道和扶正用同一份物理狀態。
import { place } from '../../toys/place.js';
import { cakeView, roadPicture } from '../../../shared/content-r1-ui.js';
import { mount, button, gas, brake, image, kit } from './coast.mjs';

export const packs = ['coach', 'party'];
export function create(ctx) {
  return mount(ctx, place(ctx, 'art/content-r3/cake-slope.webp'), 'cake', kitchen, actions);
}

function kitchen(g, world, background) {
  const road = roadPicture(g);
  background(road.path);
  world.innerHTML = image(road.path, 'coast-back') + '<div class="coast-baker">'
    + image('art/content-r11/car-rear.png', 'coast-car')
    + '<div class="coast-cake">' + ['base','middle','top','pick'].map(layer =>
      image('art/content-r7/cake-' + layer + '.png', 'tier-' + layer)).join('') + '</div></div>'
    + image('art/content-r16/cake-delivery.webp', 'coast-delivery');
  const car = world.querySelector('.coast-baker'), cake = world.querySelector('.coast-cake');
  const backdrop = world.querySelector('.coast-back'), served = world.querySelector('.coast-delivery');
  backdrop.style.scale = road.mirror ? '-1 1' : '1';
  return () => {
    const view = cakeView(g);
    const delivered = ['delivering','checkpoint','done'].includes(g.phase);
    served.hidden = !delivered;
    car.hidden = delivered;
    if (delivered) return;
    // 滑移和傾角都只作用在托盤上，底座、奶油、水果的接觸位置不分離。
    cake.style.transform = 'translateX(' + view.shift * .46 + '%) rotate(' + view.angle + 'deg)';
    car.style.left = (50 + (g.stage === 2 ? (1 - view.bayPan / 100) * (road.mirror ? -19 : 19) : g.steer * 9)) + '%';
    car.style.bottom = (6 + g.distance / 55 * 13) + '%';
    car.style.setProperty('--travel', String(1 - g.distance / 280));
    car.style.setProperty('--turn', (g.steer * 7) + 'deg');
    backdrop.style.objectPosition = g.stage === 2 ? (100 - view.bayPan) + '% center' : 'center';
  };
}

function actions(g, action) {
  if (action === 'wait') return '';
  if (action.startsWith('recover-')) {
    const hand = image('art/content-r35/push-hand.png');
    return button('recover-left', hand + kit('arrow', 'coast-west'), '往左扶', 'Left')
      + button('recover-right', hand + kit('arrow', 'coast-east'), '往右扶', 'Right') + brake();
  }
  if (g.inBend) return button('left', kit('arrow', 'coast-west'), '左轉', 'Left')
    + button('right', kit('arrow', 'coast-east'), '右轉', 'Right') + brake();
  return gas() + brake();
}

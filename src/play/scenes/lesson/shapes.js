// 車票月台。先比顏色和形狀，停穩後開門，每個朋友都會跨過門檻、站穩、坐下。
import { place } from '../../toys/place.js';
import { passengers } from '../../../shared/content-r1-ui.js';
import { PASSENGER_NAMES } from '../../../shared/content-r35.js';
import { trainWindow } from '../../../shared/content-r42-scene.js';
import { mount, image, picture, button, sprite, kit, gas, brake } from './coast.mjs';

export const packs = ['coach', 'party'];
const stations = ['art/content-r13/station-rail-contact.webp','art/content-r24/station-banyan.webp','art/content-r24/station-lighthouse.webp'];
export function create(ctx) {
  return mount(ctx, place(ctx, stations[0]), 'tickets', station, actions);
}

function face(i, pose) {
  const folder = { steady: 'content-r43', balancing: 'content-r35', seated: 'content-r33', standing: 'content-r33' }[pose] || 'r5';
  return 'art/' + folder + '/passenger-' + (i + 1) + '-' + pose + '.png';
}

const shape = card => sprite('island/acts', 'ticket-' + card.shape, 'coast-shape ' + card.color + ' ' + card.shape);
function station(g, world, background) {
  background(stations[g.stage]);
  const group = [0, 1, 2];
  world.innerHTML = image(stations[g.stage], 'coast-back')
    + '<div class="coast-destination">' + image('art/r54/ticket-card.webp') + shape(g.target) + '</div>'
    + '<div class="coast-train">' + image('art/content-r3/train-side.webp')
    + group.map(i => {
      const r = trainWindow(i);
      return '<span style="left:' + r.left + '%;top:' + r.top + '%;width:' + r.width + '%;height:' + r.height + '%">'
        + image(face(i, 'seated')) + '</span>';
    }).join('') + '</div>'
    + '<div class="coast-cabin">' + image('art/content-r32/train-cabin.webp','coast-back')
    + group.map(i => image(face(i, 'standing'), 'coast-rider')).join('')
    + image('art/content-r21/boarding-step.webp', 'coast-step') + '</div>';
  const cabin = world.querySelector('.coast-cabin'), train = world.querySelector('.coast-train');
  const ticket = world.querySelector('.coast-destination'), step = world.querySelector('.coast-step');
  const riders = [...world.querySelectorAll('.coast-rider')];
  let inside = false;
  return () => {
    const boarding = g.phase === 'boarding';
    const departed = ['departing', 'checkpoint', 'done'].includes(g.phase);
    if (inside !== boarding) {
      inside = boarding;
      background(inside ? 'art/content-r32/train-cabin.webp' : stations[g.stage]);
    }
    cabin.hidden = !boarding;
    ticket.hidden = g.phase !== 'playing';
    train.hidden = boarding;
    if (!boarding) {
      train.style.left = (departed ? 56 + (g.phase === 'departing' ? g.departureTime * 62 : 96) : 35 + g.distance * .7) + '%';
      train.dataset.boarded = String(departed);
      return;
    }
    const portrait = world.clientHeight / Math.max(world.clientWidth, 1) > 1.22;
    picture(cabin.firstElementChild, portrait ? 'art/content-r43/train-cabin-portrait.webp' : 'art/content-r32/train-cabin.webp');
    step.hidden = ['close-ready','closing','closed'].includes(g.doorStage);
    for (const p of passengers(g)) {
      const rider = riders[p.index];
      rider.hidden = !p.seated && !(p.current && g.doorStage === 'boarding');
      if (rider.hidden) continue;
      picture(rider, face(p.index, p.pose));
      rider.style.left = p.x + '%';
      rider.style.bottom = (portrait ? 32 : 28) + '%';
      rider.dataset.seated = String(p.seated);
    }
  };
}

const colors = { blue: 'Blue', orange: 'Orange', green: 'Green' };
function actions(g, action) {
  if (action.startsWith('platform-')) {
    return g.platforms.map((p,i) => button('platform-' + i, shape(p), p.name, colors[p.color] + ' ' + p.shape, 'data-platform="' + i + '"')).join('');
  }
  if (action === 'go' || action === 'brake') return gas() + brake();
  if (action.startsWith('passenger-')) {
    return [0, 1, 2].slice(g.boardingIndex).map(i => button('passenger-' + i, image(face(i, 'standing')),
      PASSENGER_NAMES[i], ['An','Qing','Yu'][i], 'data-passenger="' + i + '"')).join('');
  }
  switch (action) {
    case 'door': return button(action, sprite('ride-train/controls','knob-open'), '開門', 'Open');
    case 'escort': return button(action, sprite('common/hand','press'), g.input.escort ? '停一下' : '陪他走', g.input.escort ? 'Pause' : 'Walk');
    case 'retract': return button(action, image('art/content-r21/boarding-step.webp'), '收踏板', 'Step in');
    case 'close-door': return button(action, sprite('ride-train/controls','knob-closed'), '關門', 'Close');
    case 'train-depart': return button(action, kit('go'), '出發', 'Go');
    default: return '';
  }
}

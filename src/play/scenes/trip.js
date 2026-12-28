import { place, stand } from '../toys/place.js';
import { ageBand, newTrip, validTrip, choose } from '../../games/math/island-route.js';
import { readStudent, updateStudentSection } from '../../shared/student-save.js';
import { appUrl } from '../../shared/paths.js';
import { t, getLanguage } from '../../shared/i18n.js';
import './journey.css';

export const packs = ['coach','party'], via = 'sail';
const places = ['play/places/trip.webp','art/r54/trip-river.webp','art/r54/safety-runway.webp','art/r54/trip-night.webp'];
const prompts = [
  ['點還沒拿到票的朋友。', 'Tap a friend who still needs a ticket.'],
  ['哪塊橋板剛剛好？', 'Which plank fits the gap?'],
  ['哪條跑道的燈跟飛機一樣多？', 'Which runway has as many lights as the plane?'],
];
const picture = path => '<img alt="" draggable="false" src="' + appUrl('art/'+path) + '">';
const lamps = n => '<span class="lane-lights">'+picture('r54/trip-lamp.webp').repeat(n)+'</span>';
const wood = (n,slot=false) => picture('r54/trip-plank'+(slot?'-slot':'')+'.webp').repeat(n);
export function create(ctx) {
  const { root, background, guide, done } = place(ctx,places[0]);
  const saved = readStudent().sections.islandTrip;
  const s = validTrip(saved) && saved.stage < 3 ? saved : newTrip(ctx.progress.level(), validTrip(saved) ? saved.done : 0);
  const save = () => updateStudentSection('islandTrip',s);
  const box = document.createElement('div'); box.className='island-hike'; root.append(box);
  const lights = ctx.hud.lamps(3);
  let busy = false;
  stand(ctx);
  function layout() {
    background(places[s.stage]); lights.set(s.stage); box.dataset.stop=s.stage;
    const button = (v,label,body) => '<button data-pick="'+v+'" data-tap-key="trip-'+s.stage+'-'+v+'" aria-label="'+label+'">'+body+'</button>';
    const row = set => '<div class="hike-choices">'+set.join('')+'</div>';
    let target;
    if (s.stage===0) {
      box.innerHTML=row(Array.from({length:2+ageBand[s.level]},(_,i)=>{
        const has=s.tickets.includes(i);
        if (!has) target ??= i;
        return button(i,t(has?'第 {n} 位已有票':'送票給第 {n} 位',{n:i+1}),picture('r5/passenger-'+(i+1)+'-0.png')+(has?picture('r6/ticket.png'):''));
      }));
    } else if (s.stage===1) {
      target=s.length;
      box.innerHTML='<div class="gap">'+wood(s.length,true)+'</div>'+row(s.planks.map(n=>button(n,t('{n} 格橋板',{n}),wood(n))));
    } else if (s.stage===2) {
      target=s.signal;
      box.innerHTML='<div class="landing-plane">'+picture('r54/safety-plane.webp')+lamps(s.signal)+'</div>'+row(s.lanes.map(n=>button(n,t('{n} 點跑道',{n}),lamps(n))));
    } else {
      box.innerHTML='<div class="starlit">'+picture('r8/coast-star.png').repeat(3)+'</div>'; void done(); return;
    }
    guide(prompts[s.stage][getLanguage() === 'en' ? 1 : 0],()=>box.querySelector('[data-pick="'+target+'"]'));
  }
  box.addEventListener('click', e => {
    const b=e.target.closest('[data-pick]'); if (!b || busy) return;
    const result=choose(s,Number(b.dataset.pick)); if (result==='ignored') return;
    save();
    if (result==='retry') { ctx.coach.miss(); ctx.sfx.play('lift'); return; }
    ctx.sfx.play(result==='ticket'?'paper':'lamp');
    busy=true; ctx.stage.after(result==='ticket'?100:420,()=>{busy=false; layout();});
  });
  save(); layout();
  return { leave:()=>ctx.voice.stop(), debug:()=>({stop:s.stage,tickets:s.tickets.length}) };
}

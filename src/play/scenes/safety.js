import { SafetyLesson, SAFETY_STOPS, createSafetyStorage } from '../../shared/safety-lesson.js';
import { createSafetyScene, lookAt } from '../../shared/safety-scene.js';
import { place, stand } from '../toys/place.js';
import { getLanguage, localized } from '../../shared/i18n.js';
import { appUrl } from '../../shared/paths.js';
import './journey.css';

export const packs = ['coach','party'], via = 'door';
const cues = {
  brake: ['按一下，停好車。','Tap to stop.', 'safety-stop-hand'],
  open: ['開門，讓朋友上車。','Open the doors.', 'safety-door-left'],
  close: ['大家坐好了，關門吧。','Everyone is in. Close the doors.', 'safety-door-right'],
  wait: ['先等飛機過去。','Wait for the plane.', 'safety-stop-hand'],
  friends: ['等大家上車。','Wait for everyone.'],
  light: ['等綠燈，看看前面。','Wait for green and look ahead.'],
  depart: ['前面空了，出發吧！','All clear. Go!', 'signal-green'],
};
export function create(ctx) {
  const store = createSafetyStorage();
  const sim = new SafetyLesson({ ...store.read(), checkpoint: v => store.save(v) });
  if (sim.phase==='done') sim.act('replay');
  const {root,guide,done,background}=place(ctx,'art/r54/safety-road.webp');
  root.innerHTML='<div class="safe-world"><div class="safety-view"></div><div class="safe-dock"></div></div>';
  const view=root.querySelector('.safety-view'), dock=root.querySelector('.safe-dock');
  const display=createSafetyScene(view), lights=ctx.hud.lamps(3);
  let action='', last=-1;
  // 點場景裡的燈、門或停車手勢，與點下方按鍵做同一件事。
  view.addEventListener('click', e => {
    const target = { brake: '.ss-stop', wait: '.ss-stop', open: '.ss-door,.ss-ring', close: '.ss-door,.ss-ring', depart: '.ss-lamp' }[action];
    if (!target || !e.target.closest(target)) return;
    const button = dock.querySelector('button:not(:disabled)');
    if (button) { ctx.sfx.play('tap'); button.click(); }
  });
  stand(ctx);
  function paint(dt) {
    sim.tick(dt); display(sim,SAFETY_STOPS[sim.stage],dt);
    if (sim.phase!=='playing') return;
    const look=lookAt(sim);
    const cue=look==='go'?'depart':look==='door'?(sim.doors?'close':'open'):look;
    if (cue===action && last===sim.stage) return;
    last=sim.stage; action=cue;
    const [zh,en,icon]=cues[cue], text=localized(zh,en);
    dock.replaceChildren();
    if (icon && !(cue==='brake' && sim.braking)) {
      const b=document.createElement('button'), img=document.createElement('img');
      b.dataset.tapKey='stop-'+last+'-'+cue; b.setAttribute('aria-label',text);
      img.alt=''; img.src=appUrl('art/r54/'+icon+'.webp'); b.append(img); dock.append(b);
      if (cue==='depart') ctx.sfx.play('lamp');
      b.onclick=()=>{
        if (action!==cue || !sim.act(cue)) return;
        b.disabled=true; ctx.coach.quiet();
        if (cue==='open' || cue==='close') ctx.sfx.play('door-open');
        if (cue==='depart') {
          lights.light(sim.stage); dock.replaceChildren();
          if (sim.phase==='done') void done();
          else ctx.stage.after(1250,()=>{sim.act('next');begin();});
        }
      };
    }
    guide(text,()=>dock.querySelector('button:not(:disabled)'));
  }
  function begin() {
    background('art/r54/safety-'+['road','platform','runway'][sim.stage]+'.webp');
    lights.set(sim.stage); sim.act('begin'); paint(0);
  }
  begin(); ctx.stage.every(paint);
  return { freeze(on){ sim.paused=on; }, leave:()=>ctx.voice.stop(), debug:()=>({ stop:sim.stage,action,phase:sim.phase }) };
}

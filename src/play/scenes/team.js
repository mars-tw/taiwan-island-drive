import { getLanguage } from '../../shared/i18n.js';
import { TEAMS, loadRoute } from '../toys/routes.js';

export const packs = ['routes/station',...Object.keys(TEAMS).map(id=>'routes/'+id),'routes/studio','coach'];
export function create({ stage, coach, input, go, hand, progress, preload }) {
  const en = getLanguage() === 'en';
  const sky = stage.layer('morning'), deck = stage.layer('fleet', { z: 12 });
  sky.actor('routes/station', { fill: 'cover' });
  const cat = coach.stand({land:['R','T',-118,88],port:['R','T',-102,101],w:{land:136,port:154}});
  const welcome = deck.actor('common/hud#sign',{land:['C','T',0,84],port:['C','T',0,100],w:352,h:145,name:'team-sign'});
  welcome.text(en?'Island crew':'小小車隊',{size:en?37:45,color:'#552804'});
  const options = { ...TEAMS, studio:['自由玩','Workshop'] };
  const choices = [];
  let leaving = false;
  for (const [i,[id,names]] of Object.entries(options).entries()) {
    const params = {team:id}, scene = id==='studio'?'studio':'ride/crew';
    const saved = id === 'studio' ? progress.studio()?.gallery?.length : loadRoute(progress.routes(),id).count;
    const button = deck.actor('', { name:'pick-'+id, label:names[+en], w:284,h:244,z:2 });
    const toy = deck.actor('routes/'+id, { x:0,y:-42,w:238 });
    toy.el.style.filter='drop-shadow(0 6px 3px #48281155)';
    button.add(toy);
    const sign = deck.actor('common/hud#sign',{x:0,y:81,w:270,h:105});
    sign.text(names[+en],{size:en?31:39,color:'#512807'}); button.add(sign);
    if (saved) button.add(deck.actor('common/hud#star',{x:105,y:-83,w:65,z:5}));
    // 橫放上排三輛、下排三輛加工坊。直放兩欄，工坊在最後一行中央。
    const position = v => {
      const width=v.w-v.safe.l-v.safe.r, height=v.h-v.safe.t-v.safe.b;
      const top=v.land?184:211, row=v.land?+(i>=3):Math.floor(i/2);
      const columns=v.land?(row?4:3):(i===6?1:2);
      const col=v.land?(row?i-3:i):i%2;
      const cell=(height-top-10)/(v.land?2:4);
      const scale=Math.min(1.32,(width/columns-22)/284,(cell-16)/244);
      const [, ,w,h]=toy.found.box;
      toy.resize(Math.min(250,169*w/h));
      button.set({x:v.safe.l+width*(col+.5)/columns,y:v.safe.t+top+cell*(row+.5),scale});
    };
    position(stage.view); stage.onLayout(position);
    choices.push(button);
    input.tap(button, () => {
      if (leaving) return;
      leaving=true;
      coach.quiet();
      void go(scene,params).then(ok=>{ if(!ok) leaving=false; });
    },{sound:'bell',down:()=>void preload(scene,params)});
  }
  return {
    enter() {
      cat.act('come',{ms:1100});
      coach.guide({text:en?'Pick a vehicle, or make your own train.':'今天想開哪一台？也可以自己做火車喔！',
        demo:()=>hand.tap(choices[0])});
    },
  };
}

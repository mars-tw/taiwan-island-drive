import { getLanguage, localized } from '../../shared/i18n.js';
import { TEAMS, JOURNALS, loadRoute, friendMask, friendCount } from '../toys/routes.js';
import { badges } from '../toys/crew-party.js';
import { workshop } from '../toys/studio.js';

export const packs = ['routes/station',...Object.keys(TEAMS).map(id=>'routes/'+id),'routes/studio','routes/gear','routes/tools','game-order/props','island/acts','coach'];
export function create({ stage, coach, input, go, hand, progress, preload }) {
  const en = getLanguage() === 'en';
  const sky = stage.layer('morning'), deck = stage.layer('fleet', { z: 12 });
  const station = sky.actor('routes/station', { fill: 'cover' });
  // iOS 重開時，前景合成若暫時漏畫一條，底下仍是同一張車站，不露出網頁的藍底。
  if (globalThis.webkit?.messageHandlers?.firstFrame && station.skin?.src) {
    stage.sky(`url("${station.skin.src}") center / cover no-repeat`);
  }
  const cat = coach.stand({land:['R','T',-118,88],port:['R','T',-102,101],w:{land:136,port:154}});
  const welcome = deck.actor('common/hud#sign',{land:['C','T',0,84],port:['C','T',0,100],w:352,h:145,name:'team-sign'});
  welcome.text(en?'Pick a ride':'點車出發',{size:en?37:45,color:'#552804'});
  const options = { ...TEAMS, studio:['自由玩','Workshop'] };
  const routes = progress.routes(), book = workshop(progress.studio());
  const last = progress.lastCrew();
  const emblems = {duck:'island/acts#duck-0',butterfly:'island/acts#butterfly-0',flower:'island/acts#bloom-3',star:'common/hud#star'};
  const choices = [];
  let leaving = false;
  for (const [i,[id,names]] of Object.entries(options).entries()) {
    const params = {team:id}, scene = id==='studio'?'studio':'ride/crew';
    const studio = id === 'studio', name = localized(...names);
    const { count, stop } = studio ? {count:book.gallery.length} : loadRoute(routes,id);
    const next = studio ? null : JOURNALS[id][stop];
    const ride = book.gallery[book.latest]?.cars?.[0];
    const pals = friendCount(friendMask(routes,id));
    const resume = count > 0 && !studio && stop !== 0;
    const detail = localized(studio ? (count ? (en?'My train':'我的火車') : (en?'Build a train':'做火車'))
      : resume ? (en?'Next '+(stop+1)+'/5':'接著玩 '+(stop+1)+'/5')
      : count && pals ? (en?'Pals '+pals+'/5':'朋友 '+pals+'/5')
      : count ? (en?'Ride again':'再開一趟') : (en?next.en:next.name));
    const button = deck.actor('', { name:'pick-'+id, label:name+' '+detail, w:284,h:244,z:2 });
    const toy = deck.actor(studio && ride ? 'game-order/props#car-'+ride.color+'-0' : 'routes/'+id, { x:0,y:-53,w:238 });
    toy.el.style.filter='drop-shadow(0 6px 3px #48281155)';
    button.add(toy);
    if (studio && ride && Object.hasOwn(emblems,ride.badge)) {
      const badge = deck.actor(emblems[ride.badge], {x:0,y:-9,w:76,z:7,name:'studio-badge'});
      toy.add(badge);
    }
    const sign = deck.actor('common/hud#sign',{x:0,y:64,w:287,h:175});
    button.add(sign);
    const heading = deck.actor('',{x:0,y:53,w:247,h:42,z:5});
    heading.text(name,{size:en?30:33,color:'#512807'});
    button.add(heading);
    const hint = deck.actor('',{x:0,y:87,w:245,h:36,z:5,name:'next-'+id});
    hint.text(detail,{size:en?Math.min(25,365/detail.length):25,color:'#603615'});
    button.add(hint);
    const decal = studio ? null : progress.decal(id);
    if (Object.hasOwn(badges,decal)) {
      const icon = deck.actor(badges[decal][0],{x:80,y:-82,w:54,z:6,name:'decal-'+id});
      icon.el.style.filter='drop-shadow(0 2px 2px #48281177)';
      button.add(icon);
    }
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
      const pick = last ? Object.keys(TEAMS).indexOf(last.team) : 0;
      coach.guide({text:en?'Tap a vehicle to start.':'點一輛車就能開囉！',
        demo:()=>hand.tap(choices[Math.max(0,pick)])});
    },
  };
}

// 小小車隊。場景鏡頭跟車，路旁樹木、輪軸、站牌及軌道依同一份里程移動。
import { getLanguage, localized } from '../../../shared/i18n.js';
import { STOPS, TEAMS, ACTIONS, JOURNALS, MATCH, SLIDES, advance, itinerary, loadRoute, stopArt, friendMask, friendCount, nextPassenger } from '../../toys/routes.js';
import { crewParty } from '../../toys/crew-party.js';
import { art } from '../../stage/art.js';
import { AXLES } from '../../toys/crew-axles.js';

const wildlife = ['squirrel','gull','duck','firefly','cat'];
const spotNames = [['小松鼠','Squirrel'],['海鷗','Gull'],['小鴨','Duck'],['螢火蟲','Firefly'],['小貓','Cat']];
// 以六張原車身各自的車窗中心定位。不要把小乘客放到車頂或遮住已有的貼紙。
const seatsForFriends = {
  metro:[.747,.486,.103], bus:[.177,.438,.077], fire:[.731,.38,.061],
  airport:[.751,.426,.108], recycle:[.807,.357,.11], medic:[.715,.374,.11],
};
const sounds = ['leaf','gull','splash','star-2','cat'];
const roadside = {
  metro:['cherry flower','palm grass','banyan bench','rock lamp-lit','lamp-lit flower'],
  bus:['bench flower','palm bench','lamp bench','rock grass','lamp-lit bench'],
  fire:['lamp fence','palm rock','banyan grass','rock lamp-lit','lamp-lit fence'],
  airport:['fence grass','lamp grass','lamp fence','fence rock','lamp-lit grass'],
  recycle:['flower fence','palm grass','bench lamp','banyan rock','lamp-lit flower'],
  medic:['banyan flower','palm fence','bench grass','rock lamp-lit','lamp-lit bench'],
};
const icons = {
  green:'island/rewards#signal-green', red:'island/rewards#signal-red',
  friend:'ride-train/side-people#p1-stand', case:'ride-flight/controls#mailbag',
  left:'ride-flight/controls#arrow', right:'ride-flight/controls#arrow',
};
const tools = new Set('batons chocks bag parcel cart bin bottle paper leaf broom kit bandage ice blanket stretcher heart'.split(' '));
const gear = k => icons[k] || (tools.has(k)?'routes/tools#':'routes/gear#')+k;
const selectTeam = id => Object.hasOwn(TEAMS,id) ? id : 'metro';
const profile = team => Object.hasOwn(AXLES,team) ? 'routes/helpers' : 'routes/profiles';
export const routeArt = team => STOPS.map((_, i) => stopArt(team, i));
// Keep all five URLs warm, but decode only the saved stop and its successor.
export function stopWindow(team, stop) {
  return routeArt(team).slice(stop, stop + 2);
}
export function retainStopArt(team, stop, owner) {
  const visible = stopWindow(team, stop);
  art.release(routeArt(team).filter(key => !visible.includes(key)), owner);
  return art.load(visible, owner);
}
export function packs({team:id}={}, progress) {
  const team=selectTeam(id);
  return [profile(team),'routes/gear','routes/tools',...stopWindow(team, loadRoute(progress?.routes?.(), team).stop),'coach','party/bits',
    ...(team==='metro'?['island/rail','island/rail-bits']:[]),'island/plants','island/acts',
    'island/rewards','ride-flight/controls',
    ...(['airport','recycle'].includes(team)?[]:['ride-train/side-people']),
    ...wildlife.filter(k=>k!=='duck').map(k=>'island/animal-'+k)];
}

export function create({ stage, input, coach, voice, progress, sfx, fx, hand, params, go }) {
  const team = selectTeam(params.team);
  const en = getLanguage()==='en', t=localized;
  const saved = loadRoute(progress.routes(),team), car = {speed:0,distance:0};
  let stop = saved.stop, step = 0, phase = 'start', misses = 0, route, task, cue, target, scenePet;
  let guest, otherPet, petExample;
  let friends = friendMask(progress.routes(),team), practice=false;
  const animalArt = i => wildlife[i]==='duck'?'island/acts#duck':'island/animal-'+wildlife[i]+'#'+wildlife[i];
  const leftFriend = () => (stop + Object.keys(TEAMS).indexOf(team)) % 2 === 0;
  let signal, lane = 0, rolling = 0, count = saved.count, doors, marker, lastPuff = 0;
  let wet = 0, spraying = false, beams = false, cones = 0, water = 0, lastSpray = 0;
  let parked = false, folded = false, savedOK = true, dropZone, found = false;
  const sky = stage.layer('landscape'), land = stage.layer('street',{z:3}), fleet = stage.layer('vehicle',{z:8});
  const board = stage.layer('crew-board',{z:16}), desk = stage.layer('crew-controls',{z:18});
  // 結算時的星星在 700 層，不能飄過補接朋友和換車的木牌。
  const again = stage.layer('crew-again',{z:710});
  const tmp = [], fixed = [], trees = [];
  const disposable = (id,opt,layer=desk) => {
    const a = layer.actor(id,opt); tmp.push(a); return a;
  };
  const empty = list => { for (const a of list.splice(0)) a.remove(); };
  const cat = coach.stand({land:['R','B',-123,-151],port:['R','B',-108,-355],w:{land:225,port:198}});
  art.warm(routeArt(team));
  const world = sky.actor(stopArt(team,stop),{fill:'cover',name:'crew-scenery'});
  const body=profile(team)+'#'+team;
  const vehicle = fleet.actor(body,{w:{land:491,port:425},name:'crew-'+team,z:3});
  const party=crewParty({stage,input,coach,cat,vehicle,team,progress,sfx,fx,voice,en});
  vehicle.el.style.filter='drop-shadow(0 5px 3px #35220f77)';
  // 輪子來自同一張車身圖的輪心。行駛距離決定轉角，離開月台才開始滾動。
  const hubs = AXLES[team] || {
    bus:[[.166,.827],[.855,.827]],fire:[[.19,.831],[.757,.831]],
    metro:[[.108,.864],[.258,.864],[.694,.864],[.838,.864]],
  }[team];
  const axle = hubs.map(([x,y,size=team==='metro' ? .039:.091])=>{
    const a=fleet.actor(body+'-wheel',{w:45,z:5,name:'axle'});
    vehicle.add(a); return {x,y,a,size};
  });
  const roof = team==='fire'||team==='medic' ? fleet.actor(gear('beacon'),{w:62,z:7,alpha:0,name:'beacon-on'}) : null;
  if (roof) vehicle.add(roof);
  const seats = [];
  const title = board.actor('common/hud#sign',{land:['C','T',0,78],port:['C','T',0,91],w:{land:480,port:380},h:141,name:'station-name'});
  const stars = STOPS.map((_,i)=>board.actor('common/hud#star-off',{land:['R','T',-295+60*i,78],port:['C','T',(i-2)*67,191],w:61,name:'stop-'+i}));
  const tag = board.actor('common/hud#sign',{land:['C','B',-400,-107],port:['C','B',0,-365],w:313,h:125,name:'next-action'});
  function line(zh,eng,example) {
    const text=t(zh,eng);
    tag.text(text,{size:Math.min(example?(en?28:34):(en?33:40),(example?192:263)/(Math.max(1,text.length)*(en ? .57 : 1))),color:'#482509'});
    tag.words.style.left=example?'22%':'0';
    if (example) tag.add(disposable(gear(example),{x:-91,y:-4,w:77,name:'sample'}));
  }
  const at = (x,y) => {
    const { w,h,safe }=stage.view;
    return {x:safe.l+(w-safe.l-safe.r)*x,y:safe.t+(h-safe.t-safe.b)*y};
  };
  const tracks = team==='metro' ? land.tile('island/rail',{land:[0,0,4000,46],port:[0,0,3600,46],size:405,z:4}) : null;
  const cabin = () => at(stage.view.land ? .345:.34,stage.view.land ? .723:.625);
  const note = titleText => title.text(titleText,{
    size:Math.min(en?35:44,Math.floor((en?551:334)/Math.max(1,titleText.length))),color:'#482509'
  });
  for (let i=0;i<5;i++) trees.push(land.actor('island/plants#grass',{w:110,z:2,name:'roadside-'+i}));
  const adjust = () => {
    const {w,h}=vehicle.size;
    for (const {a,x,y,size} of axle) {
      a.resize(w*size);
      a.set({x:w*(x-.5),y:h*(y-.5)});
    }
    roof?.set(team==='medic'?{x:w*.13,y:-h*.456}:{x:w*.326,y:-h*.373});
    if (doors) { doors.resize(w*.143,h*.57); doors.set({x:w*(team==='bus' ? .235:.08),y:-h*.01}); }
    for (const [i,p] of seats.entries()) { p.resize(w*.064); p.set({x:w*(i ? -.345 : -.084),y:-h*.077}); }
    if (guest) {
      const [x,y,size]=seatsForFriends[team];
      // clip 以建立時的原始格寬切圖，調整顯示比例才能保留每格正確的裁切位置。
      guest.set({x:w*(x-.5),y:h*(y-.5),scale:w*size/guest.size.w});
    }
    party.fit();
  };
  function fitStreet() {
    // 不同長寬比都把路緣留在車輪後面，不裁掉下緣的路面。
    const { w,h }=stage.view;
    const ratio=world.found.w/world.found.h;
    const height=Math.max(h*1.26, w/ratio);
    world.resize(height*ratio,height);
    world.set({x:w/2,y:Math.max(h-height/2,Math.min(height/2,cabin().y-height*.242))});
  }
  function scenery() {
    const v=stage.view, base=cabin(), w=v.w, y=base.y+lane;
    vehicle.set({ x:base.x,y:y-vehicle.size.h*.5 });
    tracks?.set({x:tracks.size.w/2-(rolling%405),y:base.y+4});
    const stride = w*.36;
    trees.forEach((a,i)=>{
      const x=((i+1)*stride-rolling%(stride*5)+stride*5)%(stride*5)-stride;
      a.set({x, y:base.y-a.size.h*.44-28});
    });
    marker?.set({x:at(.815,0).x+Math.max(0,1-car.distance)*w*2.25,y:base.y-marker.size.h/2});
    if (scenePet) {
      const near = v.land ? .63 : .34, far = v.land ? .845 : .74;
      const height = v.land ? .335 : .305;
      scenePet.set(at(otherPet ? (leftFriend()?near:far) : .755, height));
      if (otherPet) otherPet.set(at(leftFriend()?far:near,height));
    }
  }
  const pointFor = action => {
    const tall = action==='kitten' && folded;
    if (action==='exit') return {x:cabin().x+vehicle.size.w*.1,y:cabin().y-vehicle.size.h*.43};
    return at(tall ? .52:action==='hose'&&water===1 ? .57:stage.view.land ? .69:.785, tall ? .405:stage.view.land ? .575:.527);
  };
  stage.onLayout(()=>{
    fitStreet(); adjust(); scenery();
    if (phase==='ready' && target?.onStreet) {
      Object.assign(target.opts,pointFor(cue));
      void target.to(pointFor(cue),0);
    }
    if (phase==='ready' && dropZone && dropZone!==vehicle) void dropZone.to(pointFor(cue),0);
    for (const a of fixed) if (a.followStreet) void a.to(a.followStreet(),0);
  });
  // 等待行車時邀請動物搭便車。進入正式題目立刻把錯項收起，不遮住煞車和上下車目標。
  function clearPick() {
    otherPet?.remove(); otherPet=null;
    petExample?.remove(); petExample=null;
  }
  function pet() {
    const frames=animalArt(stop);
    scenePet=land.actor(frames+'-0',{w:155,z:8,name:'discover-'+wildlife[stop],label:spotNames[stop][+en]});
    scenePet.clip(frames,{fps:6});
    input.tap(scenePet,()=>{
      if (phase==='end' || phase==='prize' || found) return;
      fx.burst(stop===2?'splash':'spark',scenePet,10);
      cat.act('side',{ms:850});
      if (phase!=='travel') return;
      found=true;
      clearPick(); scenePet.hide();
      guest=fleet.actor(frames+'-0',{w:48,z:12,name:'ride-friend'});
      guest.clip(frames,{fps:8});
      vehicle.add(guest); adjust();
      void guest.pop();
      line('上車囉！','On board!');
      tag.words.style.left='22%';
      petExample=tag.add(desk.actor(frames+'-0',{x:-100,y:-3,w:65,z:6,name:'on-board'}));
      if (!voice.busy()) void voice.read(spotNames[stop][+en]);
    },{sound:sounds[stop]});
  }
  function invite() {
    if (phase!=='travel'||found||otherPet)return;
    const other=(stop+step+1)%wildlife.length;
    const frames=animalArt(other);
    otherPet=land.actor(frames+'-0',{w:155,z:8,name:'visitor-'+wildlife[other],label:spotNames[other][+en]});
    otherPet.clip(frames,{fps:6});
    input.tap(otherPet,()=>{
      if(phase!=='travel'||found)return;
      void otherPet.wiggle(1,6);
      hand.tap(scenePet);
    },{sound:sounds[other]});
    line('接'+spotNames[stop][0],'Find '+spotNames[stop][1]);
    tag.words.style.left='23%';
    tag.wordSize=Math.min(tag.wordSize,en?24:31);
    tag.words.style.fontSize=tag.wordSize*stage.view.unit+'px';
    petExample=tag.add(desk.actor(animalArt(stop)+'-0',{x:-100,y:-3,w:65,z:6,name:'find-this'}));
    scenery();
  }
  function begin() {
    route=itinerary(team,stop); task=JOURNALS[team][stop];
    empty(fixed); seats.length=0; doors=null;
    phase='start'; step=0; parked=false; folded=false; beams=false; found=false; cones=water=misses=0;
    car.distance=0; car.speed=0; lane=0;
    void retainStopArt(team, stop, stage.owner);
    world.art(stopArt(team, stop)); world.place(); world.write(); fitStreet();
    note(t(task.name,task.en));
    stars.forEach((a,i)=>a.art('common/hud#star'+(practice||i<stop?'':'-off')));
    vehicle.el.style.filter='drop-shadow(0 5px 3px #35220f77)';
    clearPick(); guest?.remove(); guest=null; marker?.remove(); scenePet?.remove();
    const landmark=team==='metro'?'island/rail-bits#stop':team==='airport'?'island/acts#windsock-0':'island/plants#lamp-lit';
    marker=land.actor(landmark,{w:team==='airport'?163:team==='metro'?133:74,z:3,name:'platform'});
    if (team==='airport') marker.clip('windsock',{fps:6});
    if (route.includes('exit')) sit();
    const plants=roadside[team][stop].split(' ');
    trees.forEach((tree,i)=>{
      const id=plants[i%2];
      tree.art('island/plants#'+id);
      tree.resize(id.startsWith('lamp')?76:id==='palm'?139:i%2?117:192);
    });
    pet(); adjust(); scenery(); party.start(stop); ask();
  }
  function sit() {
    const a=fleet.actor('ride-train/side-people#p'+(seats.length+1)+'-sit',{w:34,z:7});
    vehicle.add(a); fixed.push(a); seats.push(a); adjust();
  }
  function react(x,y,n=6) {
    fx.burst('splash',x,y,n,{dir:-1.52,spread:1.6,power:1.05});
  }
  function success() {
    if (phase!=='ready') return;
    phase='doing'; spraying=false; hand.stop(); coach.quiet(); voice.stop();
    target.glow(false);
    sfx.play(ACTIONS[cue][5],{volume:.6});
    const p=target.point(); fx.burst('spark',p,6);
    const base=cabin(),w=vehicle.size.w;
    if (cue==='open') {
      doors=fleet.actor(gear('open'),{z:6,name:'open-doors'}); vehicle.add(doors); fixed.push(doors); adjust();
    }
    if (cue==='close') {doors?.remove(); doors=null;}
    if (cue==='light') { beams=true; vehicle.el.style.filter='drop-shadow(5px 0 10px #ffeb92)'; }
    if (cue==='cone') {
      const a=land.actor(gear('cone'),{...at(.65+.125*cones++,stage.view.land ? .69:.608),w:85,z:7});
      const index=cones-1; a.followStreet=()=>at(.65+.125*index,stage.view.land ? .69:.608);
      fixed.push(a);
    }
    if (cue==='ladder') {
      folded=true;
      const a=fleet.actor(gear('ladder'),{...at(.52,.53),w:195,z:6});a.followStreet=()=>at(.52,.53);fixed.push(a);
    }
    if (cue==='hose') water++;
    if (cue==='left' || cue==='right') lane=cue==='left'?-29:27;
    if (cue==='beacon'||cue==='dispatch') roof?.set({alpha:1});
    if (dropZone) {
      const spot=dropZone.point();
      if (cue==='chocks') spot.y+=46;
      if (cue==='bin') spot.x+=w*.34;
      if (cue==='heart'||cue==='blanket') spot.y+=16;
      void target.to({...spot,scale:cue==='broom' ? .95:.58},390,'out');
      if (cue==='broom') stage.after(350,()=>fx.burst('leaf',spot,10));
    }
    if (SLIDES[cue] && target.onStreet) {
      const toCar=cue!=='liftBin';
      void target.to({x:base.x+w*.36,y:base.y-vehicle.size.h*(toCar ? .28:.78),scale:.78},485);
    }
    const destination = {x:base.x+w*.1,y:base.y-vehicle.size.h*.38};
    if (cue==='board'||cue==='exit') {
      const exit=cue==='exit';
      if (exit) seats.pop()?.remove();
      target.clip('ride-train/side-people#p1-walk',{fps:8});
      void target.to(exit?at(.72,.58):destination,900,'linear');
    }
    if (['cake','case','kitten'].includes(cue)) void target.to(destination,570,'out');
    if (step<4) {
      if (cue==='brake') cat.act('side',{ms:700});
      if (cue==='red') {
        line('等綠燈','Wait');
        stage.after(1100,()=>{signal.art(gear('green'));sfx.play('bell',{volume:.4});stage.after(750,speedUp);});
      } else speedUp();
    } else {
      if (cue==='heart') cat.cheer(850);
      else cat.act('come',{ms:850});
      stage.after(cue==='board'||cue==='exit'||dropZone||SLIDES[cue]?1020:720,()=>{
        if (cue==='board') sit();
        if (++step===route.length) finish(); else ask();
      });
    }
  }
  function speedUp() {
    const last=cue;
    step++;
    phase='travel'; empty(tmp);
    line(last==='rain'||last==='slow'?'慢慢開':'往前開',last==='rain'||last==='slow'?'Easy':'On the way');
    if (!found && step<=2) stage.after(750,invite);
    const off=stage.every(dt=>{
      const before=car.distance;
      const reached=advance(car,step,dt,last,route[step]);
      const delta=(car.distance-before)*5650;
      rolling+=delta;
      lane*=Math.exp(-.45*dt);
      for (const {a} of axle) a.set({rot:(rolling*360/(Math.PI*a.size.w))%360});
      if (roof) roof.set({alpha:Math.sin(rolling/42)>.1?1:.18});
      if (rolling-lastPuff>172) {
        lastPuff=rolling;
        const c=cabin();
        fx.burst(stop===2?'splash':'dust',c.x-vehicle.size.w*.34,c.y,3,{dir:-2.2,spread:.8,power:.48});
      }
      scenery();
      if (reached) {
        off(); parked=step===4;
        if (parked) {roof?.set({alpha:0});sfx.play('bell',{volume:.4});}
        ask();
      }
    });
  }
  // 方向盤接受拖轉或直接點亮起的一側。消防水柱則保留已經噴到的進度。
  function ask() {
    clearPick(); hand.stop(); scenery();
    empty(tmp); phase='ready'; cue=route[step]; wet=0; lastSpray=0; dropZone=null;
    const [zh,english,spoken,speech,key] = ACTIONS[cue];
    const match=MATCH[cue], slide=SLIDES[cue];
    line(zh,english,match?key:null);
    const turn = cue==='left'||cue==='right';
    const sceneAction = ['board','exit','case','cake','kitten','hose','hydrant'].includes(cue);
    let show;
    const wrong = () => {
      if (phase!=='ready') return;
      misses++; coach.miss(target);
      if (match || turn || slide) {
        target.glow(true);
        // 先讓手停在正確物品上，以免拖曳時越過另一個選項，讓孩子看錯。
        if (match && coach.misses===1) void hand.tap(target);
        else void show();
      }
      if (coach.misses>=2) cat.act('come',{ms:1000});
    };
    const make = (icon,name,x,label) => {
      const a=disposable(gear(icon),{land:['C','B',x+45,-112],port:['C','B',x,-153],w:154,h:154,z:5,name,label});
      if (icon==='left'||icon==='right') a.set({rot:icon==='left'?-90:90});
      a.el.style.filter='drop-shadow(0 4px 3px #45280980)';
      return a;
    };
    const nodeName='do-'+cue;
    if (match) {
      const [place,alternative]=match;
      const side=(stop+step)%2?102:-102;
      dropZone=place==='vehicle'?vehicle:disposable(gear(place),{
        ...pointFor(cue),w:place==='friend'?105:170,z:3,name:'drop-zone',
      });
      target=make(key,nodeName,side,t(zh,english));
      const extra=make(alternative,'other-'+alternative,-side,t('再看一下','Try again'));
      const give=(a,correct)=>input.drag(a,{
        targets:[dropZone],back:0,
        onDrop:hit=>{
          if (phase!=='ready' || a.gone) return;
          if (correct && hit) return success();
          void a.home(230); wrong();
        },
      });
      give(target,true); give(extra,false);
    } else if (slide) {
      const [axis,length]=slide;
      if (cue==='batons'||cue==='salute') target=make(key,nodeName,0,t(zh,english));
      else {
        target=disposable(gear(key),{...pointFor(cue),w:172,z:5,name:nodeName,label:t(zh,english)});
        target.onStreet=true;
      }
      const item=target;
      input.pull(item,{axis,length,spring:true,move:false,
        onMove:n=>{ if (phase==='ready' && !item.gone) item.set({[axis]:item.homeSpot()[axis]+n*length}); },
        onRest:i=>i?success():wrong()});
    } else if (turn) {
      const side=cue==='left'?-1:1;
      const wheel=make('wheel','steer',0,t('方向盤','Wheel'));
      const other=make(side>0?'left':'right','other-turn',-side*166,t('另一邊','Other turn'));
      target=make(key,nodeName,side*166,t(zh,english));
      input.turn(wheel,{cancelRestores:true,min:-130,max:130,tap:side*75,onEnd:angle=>{if(angle*side>24)success();else wrong();}});
      input.tap(other,wrong);
      input.tap(target,success);
    } else if (sceneAction) {
      const where=pointFor(cue);
      const hot = cue==='hose';
      target=disposable(gear(key),{...where,w:key==='friend'?103:143,z:8,name:nodeName,label:t(zh,english)});
      target.onStreet=true;
      if (hot) {
        const hose=make('hose','nozzle',0,t('水帶','Hose'));
        const spray=()=>{
          if (phase!=='ready') return;
          spraying=true;
          sfx.play('splash',{volume:.45});
        };
        const release=()=>{spraying=false;};
        input.hold(target,{onDown:spray,onUp:release,sound:null});
        input.hold(hose,{onDown:spray,onUp:release,sound:null});
        const off=stage.every(dt=>{
          if(!spraying || phase!=='ready') return;
          wet+=dt;
          if(wet-lastSpray>.105) {
            const p=target.point(), nozzle=hose.point();
            lastSpray=wet;
            for(let i=1;i<=6;i++) {
              const f=i/6;
              fx.burst('splash',nozzle.x+(p.x-nozzle.x)*f,nozzle.y+(p.y-nozzle.y)*f-Math.sin(f*Math.PI)*88,2,{power:.16});
            }
            react(p.x,p.y);
          }
          if (wet>=1.2) success();
        });
        (target.onRemove ||= []).push(off);
      } else {
        input.tap(target,success);
        if (cue==='hydrant') {
          const nozzle=make('hose','hose-connect',0,t('把水帶接上','Connect hose'));
          input.drag(nozzle,{targets:[target],onDrop:hit=>{ if (hit) success(); else wrong(); }});
        }
      }
    } else {
      const pair={green:'red',red:'lever',open:'close',close:'open',slow:'lever',rain:'lever',brake:'lever',light:'bell',ladder:'hose',dispatch:'bell',chime:'light'}[cue];
      const x=pair ? (step%2===0?-102:102) : 0;
      target=make(key,nodeName,x,t(zh,english));
      if (pair) {
        const other=make(pair,'other-'+pair,-x,t('再看一下','Try again'));
        input.tap(other,wrong);
      }
      if (cue==='lever') {
        input.pull(target,{length:-90,spring:true,move:true,onRest:i=>{if (i) success();}});
      } else if(cue==='wheel') {
        input.turn(target,{cancelRestores:true,min:-120,max:120,onEnd:a=>{if(Math.abs(a)>15)success();}});
      } else input.tap(target,success);
      if (cue==='ladder') disposable(gear('kitten'),{land:['C','C',0,-74],port:['C','C',0,-132],w:115,name:'waiting-kitten'});
      if (cue==='red') signal=disposable(gear('red'),{land:['C','C',0,-112],port:['C','C',0,-185],w:116,h:176,name:'signal'});
    }
    const here=target;
    show=()=>{
      if (here.gone || here!==target || phase!=='ready') return;
      if (match) return hand.drag(here,dropZone);
      if (slide) return hand.pull(here,slide[0]==='x'?slide[1]:0,slide[0]==='y'?slide[1]:0);
      if (cue==='hose') return hand.hold(here,1200);
      if (cue==='lever') return hand.pull(here,0,-78);
      return hand.tap(here);
    };
    // 先留一點時間讓孩子自己比對圖案。沒找到或選錯就直接示範。
    const hintNow=!match||progress.level()==='small';
    coach.guide({quick:true,text:t(spoken,speech),look:hintNow?here:null,demo:show});
    if (match) stage.after(hintNow?900:2100,()=>{
      if (here.gone || here!==target || phase!=='ready' || coach.misses) return;
      here.glow(true);
      if (!hand.busy) void show();
    });
  }
  function finish() {
    empty(tmp); phase='prize';
    clearPick(); marker.hide(); scenePet.hide();
    guest?.remove(); guest=null;
    cat.cheer(); party.cheer(practice?4:stop); sfx.play('stamp');
    stars[stop].art('common/hud#star'); fx.burst('star',stars[stop],8);
    if (found) friends|=1<<stop;
    if (practice) {
      savedOK=!found || progress.collectFriend(team,stop);
    } else savedOK=progress.stopDone(team,stop,++count,misses,friends);
    line(savedOK?'到站囉！':'還沒存好',savedOK?'Arrived!':'Not saved');
    if (!practice && stop < STOPS.length-1) {
      const next=JOURNALS[team][stop+1];
      note(t('下一站　'+next.name,'Next · '+next.en));
      if (found && savedOK) line('朋友 '+friendCount(friends)+'/5','Pals '+friendCount(friends)+'/5');
      stage.after(2100,()=>{stop++;begin();});
      return;
    }
    phase='end'; tag.hide();
    note(savedOK?t('五站！朋友 '+friendCount(friends)+'/5','5 stops · '+friendCount(friends)+'/5 pals'):t('還沒存好','Not saved'));
    fx.burst('confetti',vehicle,30);
    const home=disposable('common/hud#sign',{land:['C','B',0,-114],port:['C','B',-65,-174],w:340,h:126,name:'crew-done',label:t('換車玩','Pick a ride')},again);
    home.text(t('換車玩','Pick a ride'),{size:en?35:44,color:'#482509'});
    input.tap(home,()=>{ if(phase==='end') void go('team',{from:'ride/crew'}); },{sound:'bell'});
    if (!savedOK) return;
    const next = nextPassenger(friends,stop), animal = spotNames[next][+en];
    const replay = friendCount(friends)===STOPS.length;
    const clue = t((replay?'再接':'接')+spotNames[next][0],replay?'Ride with '+animal:'Find '+animal);
    const card = disposable('common/hud#sign',{
      name:'crew-retry',label:t('再玩第'+(next+1)+'站，'+clue,'Replay stop '+(next+1)+'. '+clue),
      land:['R','T',-185,223],port:['C','T',185,489],w:318,h:137,z:31
    },again);
    const portrait=disposable(animalArt(next)+'-0',{x:-102,y:3,w:74,z:1,name:'next-passenger-'+wildlife[next]});
    card.add(portrait);
    card.text(clue,{size:Math.min(en?28:35,(en?365:200)/Math.max(1,clue.length)),color:'#482509'});
    card.words.style.left='22%';
    input.tap(card,()=>{
      if (phase!=='end') return;
      phase='switch';
      empty(tmp); party.stop(); hand.stop(); coach.quiet(); voice.stop();
      practice=true; stop=next; tag.show(); begin();
    },{sound:'bell'});

  }
  return {
    enter:begin,
    back(){ if(phase!=='end') return false; void go('island',{from:'ride/crew'});return true; },
    freeze(on){ if(on) spraying=false; },
    leave(){ party.stop(); voice.stop(); },
    debug(){
      const p=phase==='ready' && dropZone ? dropZone.point() : null;
      return {team,stop,step,phase,practice,cue,misses,parked,beams,water,wet,meters:Math.round(rolling/40),savedOK,
        scenery:world.id,found,friends,gesture:p?'drag':SLIDES[cue]?'pull':cue==='hose'?'hold':'tap',
        drop:p?{x:p.x*stage.view.unit,y:p.y*stage.view.unit}:null};
    },
  };
}

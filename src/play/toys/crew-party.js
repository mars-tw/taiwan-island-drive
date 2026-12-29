import { localized } from '../../shared/i18n.js';
// 到站時可以和夥伴數數，或直接挑貼紙。
export const badges = {
  heart: ['routes/tools#heart', '愛心', 'Heart'],
  star: ['common/hud#star', '星星', 'Star'],
  kitten: ['routes/gear#kitten', '小貓', 'Kitten'],
};
const panels = {
  airport:[-.205,-.04], recycle:[.003,-.1], medic:[-.194,-.12],
  bus:[.01,.075], metro:[-.164,.08], fire:[-.122,.08],
};
const numbers = [[0,'一、二、三','1, 2, 3'],[1920,'三、二、一','3, 2, 1'],[3960,'一、二、三、四、五','1, 2, 3, 4, 5']];

export function crewParty({ stage, input, cat, vehicle, team, progress, en, voice, fx, sfx }) {
  const deck = stage.layer('friends', { z: 23 });
  const t = localized;
  const actors = [], timers = [];
  let patch, counting = false;
  const add = (art,opts) => {
    const actor = deck.actor(art,opts);
    actors.push(actor);
    return actor;
  };
  const later = (ms,fn) => timers.push(stage.after(ms,fn));
  function fit() {
    if (!patch) return;
    const [x,y] = panels[team], {w,h}=vehicle.size;
    patch.resize(w*.176,w*.176);
    patch.set({x:w*x,y:h*y});
  }
  function wear(id) {
    if (!Object.hasOwn(badges,id)) return;
    if (patch) patch.art(badges[id][0]);
    else {
      patch = vehicle.add(deck.actor(badges[id][0], {name:'vehicle-sticker',w:86,z:9}));
      patch.el.style.filter='drop-shadow(0 0 2px white) drop-shadow(0 2px 2px #411b08aa)';
    }
    fit();
  }
  wear(progress.decal(team));

  function stop() {
    if (counting) voice.stop();
    counting = false;
    timers.splice(0).forEach(off=>off());
    actors.splice(0).forEach(a=>a.remove());
  }
  function decorate() {
    const label = add('common/hud#sign', {
      name:'sticker-hint',land:['L','T',208,224],port:['C','T',-153,489],w:342,h:97,
    });
    const hint = text => label.text(text,{size:34,color:'#532507'});
    hint(t('貼在車上','Pick a sticker'));
    Object.entries(badges).forEach(([id,[art,zh,eng]],i)=>{
      const a=add(art,{name:'sticker-'+id,land:['L','B',82+151*i,-100],port:['C','B',-230+151*i,-366],
        w:116,h:116,label:t(zh,eng)});
      a.el.style.filter='drop-shadow(0 3px 3px #40150799)';
      function choose() {
        wear(id);
        const ok=progress.applyDecal(team,id);
        hint(ok?t('貼好囉！','All set!'):t('還沒存好','Not saved'));
        fx.burst('star',patch,7); sfx.play('stamp');
        if (!counting) cat.cheer();
      }
      input.drag(a,{targets:[vehicle],onDrop:hit=>{void a.home(180);if(hit)choose();},tap:choose,back:0});
    });
  }
  function cheer(index) {
    // 真正的逐格圖。松鼠與小鴨輪流數數，阿路先揮旗落地再跟著開口。
    const duo = [
      add('island/animal-squirrel#squirrel-0',{name:'party-squirrel',land:['C','B',174,-317],port:['C','B',113,-707],w:168}),
      add('island/acts#duck-0',{name:'party-duck',land:['C','B',326,-308],port:['C','B',260,-622],w:166}),
    ];
    const move = (a,i,fps) => {
      const clip=i?'island/acts#duck':'island/animal-squirrel#squirrel';
      a.art(clip+'-0');
      a.clip(clip,{fps});
    };
    duo.forEach((a,i)=>{move(a,i,8);fx.burst('spark',a,6);});
    if (index!==4) return;
    decorate();
    const words=add('common/hud#sign',{name:'count-again',land:['C','T',0,225],port:['C','T',0,342],
      w:472,h:131,label:t('再數一次','Count again')});
    const write = text=>words.text(text,{size:39,color:'#542608'});
    function count() {
      if (counting) return;
      counting=true;
      voice.stop();
      for(const [i,[at,zh,eng]] of numbers.entries()) later(at,()=>{
        const text = t(zh,eng);
        write(text);
        void voice.read(text);
        for(const [j,a] of duo.entries()){
          const active=i===j||i===2;
          move(a,j,active?10:4);
          if(active)fx.burst('star',a,4);
        }
        if(i===2)cat.act('talk',{fps:7,ms:3040});
      });
      later(7160,()=>cat.cheer());
      later(8000,()=>{counting=false;write(t('再數一次','Count again'));});
    }
    input.tap(words,count,{sound:null});
    count();
  }
  return { fit, start:stop, stop, cheer };
}

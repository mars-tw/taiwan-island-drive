// 帽子只在出發前換。先讀家長設定，低齡模式始終保留原本的簡單駕駛。
import { appUrl } from '../../shared/paths.js';
import { getLanguage, localized } from '../../shared/i18n.js';

const text = localized;
export function pilot(ctx,kind,onChange) {
  const { stage, progress, input, voice } = ctx;
  const level = ctx.params?.level || progress.level();
  const mode = level === 'small' ? 'simple' : (progress.pilot?.() || 'simple');
  let real = !ctx.params?.simple && mode === 'real';
  if (mode === 'kid' && stage.root) {
    const key = () => 'hub-'+kind+'/props#hat-'+(real?'alu':'pilot');
    const name = () => real ? text('換回黃帽子','Use simple controls') : text('戴機長帽，自己開','Try the captain controls');
    const cap = stage.layer('selector',{z:717,parallax:0}).actor(key(),{
      name:'pilot-hat',label:name(),land:['R','T',-90,92],port:['R','T',-90,92],w:140,h:136,
    });
    input.tap(cap,()=>{
      real=!real;
      cap.art(key()); cap.label(name()); onChange?.(real);
      void voice.read(real ? text('戴好帽子，自己開！','You’re the captain!') : text('跟阿路一起開。','Let’s drive with Alu.'));
    },{sound:'paper',priority:2});
  }
  return {get real(){return real;}};
}

const icons = ['turbo','mirror','key','brake','lever','lever-up','horn','door','stop','drop','return','left','right','flaps','flag','dial'];
const image = name => appUrl('play/ride-pro/'+name+'.webp');
function child(root,tag,cls) {
  const el=document.createElement(tag);el.className=cls;root.append(el);return el;
}
export function consolePanel(ctx, kind) {
  const { stage, voice, sfx, go }=ctx;
  const input=ctx.input || stage.input;
  const panel=child(stage.root,'section','instruments');
  panel.dataset.vehicle=kind;
  const hint=child(panel,'div','coach-line'), meters=child(panel,'div','meters'), switches=child(panel,'div','handles');
  const readings=new Map(), buttons=new Map(), held=new Map();
  let active=false, cap=null, result=null;
  const release=id=>{
    const entry=held.get(id);
    if (!entry) return;
    held.delete(id); entry();
  };
  const releaseAll=()=>{ for(const id of [...held.keys()]) release(id); };
  const off=ctx.bus?.on('freeze', on=>{if(on)releaseAll();});
  const offer=stage.after(30000,()=>{
    if (active || stage.dead || !panel.isConnected) return;
    cap=stage.layer('offer',{z:715,parallax:0}).actor('hub-'+kind+'/props#hat-alu',{
      name:'simple-hat',label:text('換黃帽子','Use simple controls'),
      land:['C','T',0,115],port:['C','T',0,208],w:160,h:158,
    });
    cap.glow(true);
    input.tap(cap,()=>go('hub/'+kind,{simple:true}),{sound:'paper',priority:2});
    void voice.read(text('點黃帽子，阿路陪你開。','Tap the yellow hat to drive with Alu.'));
  });
  const started=()=>{if(active)return;active=true;offer();cap?.remove();cap=null;};
  return {
    panel, started,
    button(id,icon,label,press,up){
      const b=child(switches,'button','instrument');
      b.type='button';b.dataset.paper='';b.dataset.tapKey=kind+'-'+id;b.dataset.control=id;
      b.setAttribute('aria-label',localized(label));
      const idx=icons.indexOf(icon);
      if(idx<0)throw new Error('Unknown control '+icon);
      b.style.backgroundImage='url("'+image('buttons')+'")';
      b.style.backgroundPosition=(idx%4*100/3)+'% '+(Math.floor(idx/4)*100/3)+'%';
      const start=e=>{
        if(!input.enabled || stage.frozen || stage.dead || result || b.disabled || held.has(id))return;
        if (e.type==='pointerdown') {
          if (held.has(id)) return;
          if (e.isTrusted) b.setPointerCapture?.(e.pointerId);
        }
        if(up)held.set(id,()=>up(e));
        sfx.play('click-latch');press(e);
      };
      b.addEventListener('pointerdown',start);
      for(const event of ['pointerup','lostpointercapture','pointercancel']) b.addEventListener(event,()=>release(id));
      b.onclick=e=>{if(e.detail===0 && !e.pointerType){start(e);release(id);}};
      buttons.set(id,b);
      return b;
    },
    active(id,on) {
      const b=buttons.get(id);
      if(b && b.getAttribute('aria-pressed')!==String(!!on))b.setAttribute('aria-pressed',String(!!on));
    },
    read(id,value,angle,pitch){
      let entry=readings.get(id);
      if(!entry){
        const face=child(meters,'div','reading'), label=child(face,'span','readout');
        face.dataset.meter=id;
        entry={face,label};readings.set(id,entry);
      }
      const {face,label}=entry;
      if(label.textContent!==localized(value))label.textContent=localized(value);
      if(Number.isFinite(angle)){
        if(!entry.needle){
          face.classList.add('analogue');
          const n=entry.needle=child(face,'img','pointer');n.alt='';n.src=image('needle');
        }
        entry.needle.style.transform='rotate('+angle+'deg)';
        if(Number.isFinite(pitch))entry.needle.style.translate='-50% '+Math.max(-12,Math.min(12,pitch))+'%';
      }
    },
    hint(line) { line=localized(line); if(hint.textContent!==line)hint.textContent=line||''; },
    async result(line) {
      started(); releaseAll();
      result=child(stage.root,'div','trip-slip');result.dataset.paper='';
      result.textContent=localized(line);
      const print=result;
      await Promise.race([stage.wait(2500),new Promise(ok=>print.addEventListener('pointerup',ok,{once:true}))]);
      print.remove();
    },
    freeze(on){if(on)releaseAll();},
    remove(){off?.();started();releaseAll();result?.remove();panel.remove();},
  };
}

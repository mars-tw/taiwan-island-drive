import {getLanguage} from './i18n.js';
import {appUrl} from './paths.js';
import {readSettings,subscribeSettings} from './settings.js';
import {stopNativeSpeech} from './native.js';
import {LobbyMusic} from './lobby-music.js';

let line, active='', lastAt=-10000, background;
export function stopCoach(){
  line?.pause();
  active='';
  if(background?.audio) background.audio.volume=background.volume;
}
export function coach(key,force=false,onFailure){
  if(typeof Audio==='undefined'||readSettings().muted||document.hidden)return;
  if(!force && (active===key||performance.now()-lastAt<1000))return;
  stopCoach();
  void stopNativeSpeech();
  const lang=getLanguage().startsWith('en')?'en':'zh';
  line=new Audio(appUrl('audio/coach/'+(key.startsWith('rail/')?'':lang+'/')+key+'.m4a'));
  active=key;
  lastAt=performance.now();
  const player=line;
  const reset=()=>{if(line===player)stopCoach();};
  player.onended=reset;
  const fail=()=>{if(line===player && active===key){reset();onFailure?.();}};
  player.onerror=fail;
  if(background?.audio)background.audio.volume=0.07;
  void player.play().catch(fail);
}
export function installCoach(mode, bgm){
  background=bgm||new LobbyMusic(null);
  background.volume=mode?0.14:0.24;
  void background.init();
  subscribeSettings(s=>{background.setMuted(s.muted);if(s.muted)stopCoach();});
  const greet=e=>{
    if(e.target.closest('button,a,input,select,summary,form') && !mode)return;
    coach(mode||'home');
  };
  document.addEventListener('pointerdown',greet,{once:true,passive:true});
  document.addEventListener('click',e=>{
    const target=e.target.closest('button,a');
    if(!target)return;
    if(target.matches('#math-page'))coach('play');
    else if(target.id==='home-settings')coach('level');
    else if(target.matches('#start,[data-start]')&&['car','train'].includes(mode))coach(mode,true);
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCoach()});
  addEventListener('pagehide',stopCoach);
  addEventListener('academy:level-changed',()=>coach('level',true));
  addEventListener('academy:listen',()=>coach(mode||'home',true));
  return background;
}

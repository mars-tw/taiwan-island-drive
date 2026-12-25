import './navigation.css';
import { APP_BASE, appUrl } from './paths.js';
import { readSettings, subscribeSettings } from './settings.js';
import { installTapGuard } from './tap-guard.js';
import { installCoach } from './coach.js';
import { installLocalLinks } from './local-links.js';
import { unlockCelebrationAudio,playChime } from './celebrate.js';
import { installPassport } from './passport.js';
import { installVoiceHelp } from './voice-help.js';
import {academySummary} from './academy.js';
import { connectBackup } from './backup.js';
import { isNativeBuild,initNativeRuntime,nativeLocalHref,syncNativePreferences,disposeNativeRuntime,stopNativeSpeech } from './native.js';
import { t,setText,setAttr,applyLanguage,onLanguageChange } from './i18n.js';

if (typeof document !== 'undefined') {
  installTapGuard(); // 要最早裝，才擋得在其他人前面
  const mode = document.body.dataset.game;
  document.body.classList.add('academy-game');
  // R54：遊戲設定選「省電」時，2D 畫面也少算陰影和一直動的動畫（樣式在 room-kit.css、safety-scene.css）。
  const showQuality = settings => { document.documentElement.dataset.quality = settings.quality; };
  showQuality(readSettings()); subscribeSettings(showQuality);
  const nav = document.createElement('nav');
  nav.className = 'academy-nav'; setAttr(nav, 'aria-label', '交通學院');
  nav.innerHTML = `<a href="${appUrl()}" ${!mode?'aria-current="page"':''}>⌂<span></span></a><a href="${appUrl('car/')}" ${mode==='car'?'aria-current="page"':''}>🚗<span></span></a><a href="${appUrl('train/')}" ${mode==='train'?'aria-current="page"':''}>🚆<span></span></a><a href="${appUrl('flight/')}" ${mode==='flight'?'aria-current="page"':''}>✈<span></span></a>`;
  // R50: labels keep their key on the element, so copies of this nav (lesson headers) switch language too.
  setAttr(nav.querySelector('a'), 'aria-label', '回到交通學院');
  ['回學院','汽車','火車','飛機'].forEach((label, index) => setText(nav.querySelectorAll('a>span')[index], label));
  document.body.prepend(nav);
  if(isNativeBuild()){document.body.classList.add('is-native-app');document.querySelectorAll('a[href]').forEach(link=>{try{const url=new URL(link.href,document.baseURI);if(url.protocol===location.protocol&&url.host===location.host)link.href=nativeLocalHref(url.href,document.baseURI);}catch{}});}
  addEventListener('pointerdown',unlockCelebrationAudio,{passive:true});addEventListener('keydown',unlockCelebrationAudio);
  document.addEventListener('click',event=>{const control=event.target?.closest?.('button,summary,a');if(control&&!control.disabled&&!control.closest('.dispatch-controls'))playChime('tap',{volume:.05});});
  if (mode) installCoach(mode);
  installVoiceHelp();
  installLocalLinks();void initNativeRuntime().then(async()=>{
    if(!isNativeBuild())return;
    // 進度剛接回來：畫面在這之前已經用空的進度排好了，重新開一次這一頁，每個畫面才會拿到接回來的進度。
    if(await connectBackup(syncNativePreferences))try{if(!sessionStorage.getItem('island-restored')){sessionStorage.setItem('island-restored','1');location.reload();}}catch{ /* 不能重開就維持現狀，下次打開就對了 */ }
  });
  installPassport();
  if(mode&&new URLSearchParams(location.search).get('academy')==='1'){
    const s=academySummary(),card=document.querySelector('.academy-nav [aria-current]');
    const label=()=>{setText(card.querySelector('span'),mode==='train'?'調度 {n} 人':mode==='car'?'補給運送':'空中路標',mode==='train'?{n:s.passengers}:undefined);card.setAttribute('aria-label',t('山海同行任務 · {task}',{task:mode==='train'?t('調度單：前車帶走 {n} 人，停穩接朋友。',{n:s.passengers}):mode==='car'?t('列車朋友已到站，沿海岸送補給。'):t('補給已送達，找兩顆空中路標。')}));};
    if(card){label();onLanguageChange(label);}
  }
  // R50: <html lang>, <title> and the meta description follow the chosen language on every page.
  applyLanguage();
  addEventListener('pagehide',()=>{void disposeNativeRuntime();});
  document.addEventListener('click',event=>{const link=event.target?.closest?.('a[href]');if(!link||event.defaultPrevented||!isNativeBuild())return;try{const url=new URL(link.href,document.baseURI);if(url.protocol===location.protocol&&url.host===location.host){event.preventDefault();void stopNativeSpeech().finally(()=>location.assign(nativeLocalHref(url.href,document.baseURI)));}}catch{}});
  if ('serviceWorker' in navigator && import.meta.env.PROD&&!isNativeBuild()) {
    navigator.serviceWorker.register(appUrl('sw.js'), { scope: APP_BASE }).catch(error => console.warn('Offline setup:', error.message));
  }
}

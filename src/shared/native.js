import { appUrl } from './paths.js';
import { getLanguage,resolveSpeechLanguage } from './i18n.js';
import '@capacitor/core';

const defaultHost=()=>globalThis.window||globalThis;
export function isNative(host=defaultHost()){
 try{return host.Capacitor?.isNativePlatform?.()===true||['ios','android'].includes(host.Capacitor?.getPlatform?.());}catch{return false;}
}
export function isNativeBuild(host=defaultHost(),mode=import.meta.env?.MODE){return isNative(host)||mode==='native';}
export function nativeLocalHref(href,base){const url=new URL(href,base),root=new URL(base);if(url.protocol===root.protocol&&url.host===root.host&&url.pathname.endsWith('/'))url.pathname+='index.html';return url.href;}
const voiceLang=voice=>String(voice?.lang||'').replaceAll('_','-').toLowerCase();
// 台灣國語優先，再來是其他國語；粵語唸國語句子孩子聽不懂，放最後。
const chineseScore=v=>v.lang==='zh-tw'?100:/hk|mo|yue/.test(v.lang)?10:v.lang.includes('hant')?90:50;

export function rankLocalVoices(voices=[],lang='zh-TW'){
 const want=String(lang).toLowerCase(),base=want.split('-')[0],chinese=/^zh/.test(want);
 const score=chinese?(want==='zh-cn'?v=>/cn|hans/.test(v.lang)?100:chineseScore(v)/2:chineseScore):v=>v.lang===want?100:v.lang==='en-us'?80:v.lang==='en-gb'?70:50;
 return voices.map((voice,index)=>({voice,index,lang:voiceLang(voice)}))
  .filter(v=>(chinese?/^(zh|cmn)/.test(v.lang):v.lang===base||v.lang.startsWith(base+'-'))&&v.voice.localService===true&&v.voice.networkConnectionRequired!==true)
  .sort((a,b)=>score(b)-score(a));
}
export const selectLocalChineseVoice=voices=>rankLocalVoices(voices,'zh-TW')[0]||null;
export const selectLocalVoice=(voices,lang)=>rankLocalVoices(voices,lang)[0]||null;
export function gameIsRunning(state={}){return ['running','countdown'].includes(state.phase)||state.mode==='playing'||(state.paused===false&&state.completed!==true);}
export function resolveCurrentGames(host=defaultHost()){
 const mode=host.document?.body?.dataset?.game;const entry=mode==='car'?host.__islandDrive:mode==='train'?host.__trainSchool:mode==='flight'?host.__flightSchool:null;
 return entry?.game?[{game:entry.game,tilt:entry.tilt,audio:entry.audio||entry.game.audio}]:[];
}
// 跑去呼叫 App.then()，然後永遠等不到（2.3.0 到 2.54.0 的手機版就是這樣，返回鍵、語音、備份、方向盤全部沒接上）。
// 所以一律包一層 { plugin } 再回傳，也不要把裡面那個直接從 async 函式傳出去。
// tests/native/real-bridge.test.js 用真的 Capacitor 橋接程式守住這件事。
const loaders={
 App:()=>import('@capacitor/app').then(m=>({plugin:m.App})),
 Motion:()=>import('@capacitor/motion').then(m=>({plugin:m.Motion})),
 Preferences:()=>import('@capacitor/preferences').then(m=>({plugin:m.Preferences})),
 TextToSpeech:()=>import('@capacitor-community/text-to-speech').then(m=>({plugin:m.TextToSpeech})),
 Haptics:()=>import('@capacitor/haptics').then(m=>({plugin:m.Haptics})),
};
/** 拿原生外掛。回傳的是包了一層的 { plugin }，不要把裡面那個直接從 async 函式傳出去。 */
export const nativePlugin=name=>loaders[name]();
const boxed=value=>value&&Object.hasOwn(value,'plugin')?value:{plugin:value};
const VOICE_TRIES=8,VOICE_WAIT=250;

export function createNativeRuntime({host=defaultHost(),loadPlugin=name=>loaders[name](),resolveGames=()=>resolveCurrentGames(host),navigateHome=()=>host.location?.assign(appUrl()),mode=import.meta.env?.MODE,language=getLanguage}={}){
 const plugins=new Map(),handles=[],registeredGames=new Set();const brokenVoices=new Set();let initialized=false,active=true,speechSequence=0,voiceTries=VOICE_TRIES,motionGranted=false,speechHooks={},shell=null,ttsVoices=null;
 const status={native:isNative(host),build:isNativeBuild(host,mode),platform:host.Capacitor?.getPlatform?.()||'web',lifecycle:'idle',speech:'idle',motion:'off',hardwareVerified:false};
 const plugin=name=>{if(!plugins.has(name))plugins.set(name,Promise.resolve().then(()=>loadPlugin(name)).then(boxed));return plugins.get(name);};
 const later=(fn,ms)=>(host.setTimeout?.bind(host)||globalThis.setTimeout.bind(globalThis))(fn,ms),never=id=>(host.clearTimeout?.bind(host)||globalThis.clearTimeout.bind(globalThis))(id);
 const games=()=>[...resolveGames(),...registeredGames];
 function pauseGames(){for(const entry of games()){const game=entry.game||entry;if(gameIsRunning(game.getState?.()||{}))game.pause?.();entry.tilt?.setActive(false);}}
 /** 疊在最上面的對話框：畫面正中央碰到的那一個，半透明的遮罩也算它自己的。 */
 function topDialog(){
  const open=[...(host.document?.querySelectorAll?.('dialog[open]')||[])];if(open.length<2)return open[0]||null;
  const hit=host.document.elementFromPoint?.((host.innerWidth||0)/2,(host.innerHeight||0)/2)?.closest?.('dialog[open]');
  return open.includes(hit)?hit:open.at(-1);
 }
 // 手機的返回鍵和鍵盤的 Esc 走同一條路：每個畫面自己的 cancel 決定要回上一層還是關掉。
 function closeTopDialog(){const dialog=topDialog();if(!dialog)return false;if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();return true;}
 async function stopSpeech(){
  const sequence=++speechSequence;host.speechSynthesis?.cancel?.();
  if(plugins.has('TextToSpeech')){
   // Audio cleanup must not hold navigation, back or disposal indefinitely.
   let timer;
   try{await Promise.race([plugin('TextToSpeech').then(({plugin:tts})=>sequence===speechSequence?tts.stop():undefined),new Promise(resolve=>{timer=later(resolve,350);})]);}catch{}
   finally{if(timer!==undefined)never(timer);}
  }
  if(sequence===speechSequence)status.speech='idle';
 }
 function background(){active=false;status.lifecycle='background';/* 只暫停，不關畫面：iPhone 拉下控制中心也會走到這裡，回來要停在原本的地方。 */shell?.background?.();pauseGames();for(const entry of games()){const audio=entry.audio||(entry.game||entry).audio,ctx=audio?.ctx||audio?.context;if(ctx){for(const field of ['gain','engineGain','windGain'])audio[field]?.gain?.setValueAtTime?.(0,ctx.currentTime);void ctx.suspend?.().catch?.(()=>{});}}void stopSpeech();}
 function foreground(){active=true;ttsVoices=null;voiceTries=VOICE_TRIES;brokenVoices.clear();status.lifecycle='foreground-paused';shell?.foreground?.();/* Continue buttons own resumption; children never restart unexpectedly. */}
 async function handleBack(){if(shell?.back){if(await shell.back()!=='leave')return 'scene';if(status.native)try{await (await plugin('App')).plugin.minimizeApp();return 'minimized';}catch{}return 'home';}if(closeTopDialog())return 'dialog';const entries=games();const running=entries.find(e=>gameIsRunning((e.game||e).getState?.()||{}));if(running){pauseGames();await stopSpeech();return 'paused';}if(host.document?.body?.dataset?.game){navigateHome();return 'home';}if(status.native)try{await (await plugin('App')).plugin.minimizeApp();return 'minimized';}catch{}return 'home';}
 async function init(){if(initialized)return {...status};initialized=true;if(!status.native){status.lifecycle='web';return {...status};}try{const {plugin:app}=await plugin('App');handles.push(await app.addListener('appStateChange',s=>s.isActive?foreground():background()));handles.push(await app.addListener('pause',background));handles.push(await app.addListener('resume',foreground));handles.push(await app.addListener('backButton',()=>{void handleBack();}));status.lifecycle='bound';}catch{status.lifecycle='unavailable';}return {...status};}
 // Android 的語音引擎在 App 打開後要一兩秒才接得上，太早問會失敗，所以等一下再問。問過一輪還是沒有，之後就只問一次。
 async function deviceVoices(tts,current){
  if(ttsVoices)return ttsVoices;
  for(;;){
   let voices=[],failed=false;try{voices=(await tts.getSupportedVoices())?.voices||[];}catch{failed=true;}
   if(!current())return [];
   if(voices.length){voiceTries=VOICE_TRIES;ttsVoices=voices;return voices;}
   if(voiceTries<=1){if(failed)throw Error('voice engine unavailable');return [];}
   voiceTries--;await new Promise(resolve=>later(resolve,VOICE_WAIT));if(!current())return [];
  }
 }
 async function speakOnDevice(text,{lang,rate,pitch,volume},current){
  const quiet={spoken:false,backend:'none'},{plugin:tts}=await plugin('TextToSpeech');if(!current())return quiet;
  // 回到前景後清掉清單再查，手機安裝新聲音後索引會變。
  const voices=await deviceVoices(tts,current);if(!current())return quiet;
  let reason=/^zh/i.test(lang)?'no-local-chinese-voice':'no-local-voice';
  // 有些手機會列出還沒下載完的聲音，唸了才失敗。最多換三個試。
  for(const pick of rankLocalVoices(voices,lang).filter(v=>!brokenVoices.has(v.voice.voiceURI||v.index)).slice(0,3)){
   if(tts.isLanguageSupported&&(await tts.isLanguageSupported({lang:pick.voice.lang||lang})).supported!==true){reason='local-language-data-missing';continue;}
   if(!current())return quiet;
   status.speech='native-local';speechHooks.start?.();
   let timer;
   try{
    const spoken=await Promise.race([
     // iPhone 清單裡混著機器人、鈴鐺之類的搞怪聲音，照順序挑會挑到；交給系統用這個語言的預設聲音（家裡在「朗讀內容」選的那個）。
     Promise.resolve(tts.speak({text,lang:pick.voice.lang||lang,voice:status.platform==='ios'?-1:pick.index,rate,pitch,volume,category:'ambient',queueStrategy:0})).then(()=>true),
     new Promise(resolve=>{timer=later(()=>resolve(false),8000+text.length*600);}),
    ]);
    if(!current())return quiet;
    return spoken?{spoken:true,backend:'native-local'}:{...quiet,reason:'native-tts-silent'};
   }catch{if(!current())return quiet;brokenVoices.add(pick.voice.voiceURI||pick.index);reason='native-tts-unavailable';}
   finally{if(timer!==undefined)never(timer);}
  }
  return {...quiet,reason};
 }
 async function speak(text,options={}){
  const result=await speakOnce(text,options);
  // 沒有聲音可用時（不是被下一句蓋過、也不是切到背景），交給畫面用錄音、小手和圖示示範，不能靜靜地什麼都沒有。
  if(result.reason)speechHooks.unavailable?.({text,reason:result.reason,...options});
  return result;
 }
 async function speakOnce(text,{lang,rate=.8,pitch=1.06,volume=1}={}){
  if(!active||!text)return {spoken:false,backend:'none'};
  lang=resolveSpeechLanguage(text,lang,language());const chinese=/^zh/i.test(lang);
  const sequence=++speechSequence,current=()=>sequence===speechSequence&&active;
  if(status.native){
   let result;try{result=await speakOnDevice(text,{lang,rate,pitch,volume},current);}catch{result={spoken:false,backend:'none',reason:'native-tts-unavailable'};}
   if(!current())return {spoken:false,backend:'none'};
   if(!result.spoken)status.speech='text-only';
   return result;
  }
  if(!host.speechSynthesis||!host.SpeechSynthesisUtterance)return {spoken:false,backend:'none',reason:'no-speech'};
  try{host.speechSynthesis.cancel();const voices=host.speechSynthesis.getVoices?.()||[];
   // No voice for this language on the device: a voice of another language would only read gibberish.
   const voice=chinese?voices.find(v=>v.lang===lang)||voices.find(v=>/^(zh|cmn)/i.test(v.lang||''))||null:voices.find(v=>voiceLang(v)===lang.toLowerCase())||voices.find(v=>voiceLang(v).split('-')[0]===lang.toLowerCase().split('-')[0])||null;
   if(!voice&&voices.length){status.speech='text-only';return {spoken:false,backend:'none',reason:'no-voice-for-language'};}
   speechHooks.start?.();
   const u=new host.SpeechSynthesisUtterance(text);u.lang=lang;u.rate=rate;u.pitch=pitch;u.volume=volume;u.voice=voice;host.speechSynthesis.speak(u);status.speech='browser';return {spoken:true,backend:'browser'};}catch{return {spoken:false,backend:'none',reason:'no-speech'};}
 }
 async function requestMotion(){
  if(!status.native)return {granted:false,status:'web'};
  const Orientation=host.DeviceOrientationEvent;if(!Orientation){status.motion='unsupported';return {granted:false,status:'unsupported'};}
  try{
   // Run before the first await/import so the adult gate's submit gesture is retained.
   const permission=typeof Orientation.requestPermission==='function'?Orientation.requestPermission():Promise.resolve('granted');
   if(await permission!=='granted'){status.motion='denied';return {granted:false,status:'denied'};}
   motionGranted=true;status.motion='waiting';return {granted:true,status:'waiting',source:'capacitor-web-motion'};
  }catch{status.motion='denied';return {granted:false,status:'denied'};}
 }
 async function subscribeMotion(listener){
  if(!motionGranted)throw new Error('Motion permission must be requested from a user action first.');
  const {plugin:motion}=await plugin('Motion');const handle=await motion.addListener('orientation',sample=>{if(active)listener(sample);});
  return async()=>{await handle.remove();status.motion='off';};
 }
 /**
  * 手機另外留一份備份。read() 回傳現在值得留的內容（沒有就 null），update(備份) 決定要不要接回來。
  * 三條規矩：讀不到備份就什麼都不寫（免得用空的蓋掉它）；備份壞掉就當沒有，用現在的進度重寫；
  * update 回傳 'hold' 表示備份是更新版 App 留的，不動它。
  */
 async function syncPreferences({key,read,update,subscribe}){
  if(!status.native)return ()=>{};
  try{
   const {plugin:prefs}=await plugin('Preferences');
   let saved;try{saved=(await prefs.get({key})).value;}catch{await new Promise(resolve=>later(resolve,500));saved=(await prefs.get({key})).value;}
   let value=null;try{value=saved?JSON.parse(saved):null;}catch{ /* 壞掉的備份等一下重寫 */ }
   if(value&&typeof value==='object'&&update(value)==='hold'){status.backup='hold';return ()=>{};}
   const write=next=>{const text=JSON.stringify(next);return Promise.resolve(prefs.set({key,value:text})).then(()=>{status.backup='saved';},()=>{status.backup='failed';});};
   // 從舊版升上來時備份是空的：馬上把現在的進度存一份，不等孩子下一次拿到星星。
   const now=read?.();if(now&&JSON.stringify(now)!==saved)void write(now);
   return subscribe(next=>{void write(next);});
  }catch{status.backup='unavailable';return ()=>{};}
 }
 /** start：真的要唸之前叫（讓教練錄音停下來）；unavailable：這支手機唸不出來時叫。 */
 function onSpeech(hooks){speechHooks={...speechHooks,...hooks};}
 function setShell(hooks){shell=hooks;}
 function registerGameLifecycle(entry){const wrapper={game:entry};registeredGames.add(wrapper);return ()=>registeredGames.delete(wrapper);}
 async function dispose(){await stopSpeech();for(const handle of handles.splice(0))await handle.remove();}
 return {init,speak,stopSpeech,requestMotion,subscribeMotion,syncPreferences,pauseGames,background,foreground,handleBack,registerGameLifecycle,setShell,onSpeech,dispose,getStatus:()=>({...status})};
}
const runtime=createNativeRuntime();
export const initNativeRuntime=()=>runtime.init();
export const speakNative=(text,options)=>runtime.speak(text,options);
export const stopNativeSpeech=()=>runtime.stopSpeech();
export const requestNativeMotion=()=>runtime.requestMotion();
export const subscribeNativeMotion=listener=>runtime.subscribeMotion(listener);
export const registerGameLifecycle=entry=>runtime.registerGameLifecycle(entry);
export const setNativeShell=hooks=>runtime.setShell(hooks);
export const pauseNativeGames=()=>runtime.pauseGames();
export const onNativeSpeech=hooks=>runtime.onSpeech(hooks);
export const syncNativePreferences=options=>runtime.syncPreferences(options);
export const getNativeStatus=()=>runtime.getStatus();
export const disposeNativeRuntime=()=>runtime.dispose();

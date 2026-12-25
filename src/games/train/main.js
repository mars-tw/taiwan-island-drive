import { stillTapping } from '../../shared/tap-guard.js';
import './styles.css';
import './landscape.css';
import '../../shared/mobile-controls.css';
import '../../shared/bootstrap.js';
import {readSettings,updateSettings,subscribeSettings} from '../../shared/settings.js';
import {isNativeBuild,speakNative,stopNativeSpeech} from '../../shared/native.js';
import {TrainGame} from './game.js';
import {TrainWorld} from './world.js';
import {TrainAudio} from './audio.js';
import {ROUTES,LESSONS,VEHICLES,clamp} from './config.js';
import {celebrate} from '../../shared/celebrate.js';
import {addStars,recordBest} from '../../shared/rewards.js';
import {stationReward,lessonRating,LESSON_BONUS} from './rewards.js';
import {requestedJourney} from '../../shared/journeys.js';
import {journeyResult} from '../../shared/passport.js';
import {appUrl} from '../../shared/paths.js';
import {t,setAttr,localize,bindLocalized,onLanguageChange,isEnglish} from '../../shared/i18n.js';
import '../../shared/content-r1-driving.css';
const $=id=>document.getElementById(id),game=new TrainGame(),audio=new TrainAudio();let world;
let journey=requestedJourney('train');
if(journey)game.start(journey.lesson,{route:journey.route});
const initialSettings=readSettings();game.childMode=initialSettings.childMode;
const childMeters=document.createElement('div');childMeters.className='train-child-meters';childMeters.innerHTML='<b>停穩了</b><span aria-label="速度格">'+Array.from({length:5},()=>'<i></i>').join('')+'</span><strong>慢慢到站</strong>';
document.querySelector('.scene').append(childMeters);
const dashboard=document.createElement('div');dashboard.className='train-child-dashboard';setAttr(dashboard,'aria-label','行車路牌');childMeters.before(dashboard);dashboard.append(childMeters,document.querySelector('.next-station'),document.querySelector('.signal-instrument'));
// R50: Chinese written here stays the source; bindLocalized() at the end of this file switches it.
const cabCoach=document.createElement('div');cabCoach.className='train-cab-coach';cabCoach.innerHTML='<img alt="阿路教練在列車車窗內陪你駕駛"><span>阿路陪你慢慢開</span>';cabCoach.querySelector('img').src=appUrl('art/r8/coach-safe-window.png');document.querySelector('.coach').append(cabCoach);
const assetMessage=html=>{$('asset-loading').innerHTML=html;localize($('asset-loading'));};
try{world=new TrainWorld($('world'),game);}catch(error){assetMessage('<b>這台瀏覽器無法啟動 3D 畫面</b><span>請在 Safari 或 Chrome 重新開啟。</span>');console.error(error);}
window.__trainSchool={game,audio,getState:()=>game.getState(),getAssets:()=>world?.assetStatus,world};
window.addEventListener('train-assets',()=>{const status=world.assetStatus;if(Object.values(status).every(v=>v==='ready'))$('asset-loading').hidden=true;else if(Object.values(status).includes('error'))assetMessage('<b>模型載入未完成</b><span>請重新整理，或確認網路連線後再試。</span>');});
// 手機版不必先碰一下螢幕才能出聲，一進來就唸第一步；網頁版要等第一次點擊。
let voiceEnabled=!initialSettings.muted,voiceActivated=isNativeBuild(),lastSpoken='',lastSpokenAt=0;
function activateAudio(){audio.unlock();audio.enabled=voiceEnabled;}
function applySharedSettings(settings,force=false){
 const modeChanged=game.childMode!==settings.childMode;game.childMode=settings.childMode;voiceEnabled=!settings.muted;audio.enabled=voiceEnabled;
 document.body.classList.toggle('content-child-driving',game.childMode);
 if(!voiceEnabled)void stopNativeSpeech();
 $('child-mode').checked=game.childMode;$('sound').setAttribute('aria-label',t(voiceEnabled?'關閉語音教練':'開啟語音教練'));$('sound').textContent=voiceEnabled?'♪':'♩';
 if(modeChanged||force){$('child-console').hidden=!game.childMode;$('advanced-console').hidden=game.childMode;setAdvancedLabel('進階操作 ⌄');}
 world?.applyQuality(settings.quality);updateUI();
}
// R50: labels that only change on a tap remember their Chinese key, so a language switch can redraw them.
let advancedLabel='進階操作 ⌄';
function setAdvancedLabel(key){advancedLabel=key;$('advanced-toggle').textContent=t(key);}
function paintLabels(){$('sound').setAttribute('aria-label',t(voiceEnabled?'關閉語音教練':'開啟語音教練'));setAdvancedLabel(advancedLabel);if(world)$('view').textContent=t(world.view==='cab'?'外部視角 ↗':'駕駛艙 ↙');}
// R50: the voice follows the chosen language (no fixed lang); the text is already t()'d.
function speak(text,force=false){if(!voiceActivated||!voiceEnabled)return;if(text===lastSpoken&&!force)return;if(!force&&performance.now()-lastSpokenAt<3500)return;lastSpoken=text;lastSpokenAt=performance.now();void speakNative(text,{rate:.83,pitch:1.08,clip:'train',help:()=>{const next=game.childHint().action;return game.childMode&&!game.paused&&next?[['tap','#'+next]]:[];}});}
const run=fn=>()=>{activateAudio();voiceActivated=true;if(!game.completed)fn();updateUI();if(game.childMode)speak(game.childHint().text,true);};
$('child-prepare').onclick=run(()=>game.prepare());$('child-go').onclick=run(()=>game.childGo());$('child-stop').onclick=run(()=>game.gentleStop());$('child-help-stop').onclick=run(()=>game.helpStop());$('child-doors').onclick=run(()=>game.toggleDoors());$('child-emergency').onclick=run(()=>game.controls.emergency?game.releaseEmergency():game.emergency());
$('advanced-toggle').onclick=()=>{$('advanced-console').hidden=!$('advanced-console').hidden;setAdvancedLabel($('advanced-console').hidden?'進階操作 ⌄':'收起進階操作 ⌃');};
$('power').onclick=run(()=>game.togglePower());$('doors').onclick=run(()=>game.toggleDoors());document.querySelectorAll('[data-direction]').forEach(b=>b.onclick=run(()=>game.direction(Number(b.dataset.direction))));
$('throttle').oninput=run(()=>game.throttle(Number($('throttle').value)));$('brake').oninput=run(()=>game.brake(Number($('brake').value)));
for(const [id,field,sign] of [['throttle-up','throttle',1],['throttle-down','throttle',-1],['brake-up','brake',1],['brake-down','brake',-1]])$(id).onclick=run(()=>game[field](game.controls[field]+sign));
$('emergency').onclick=run(()=>game.controls.emergency?game.releaseEmergency():game.emergency());$('horn').onclick=()=>{voiceActivated=true;if(voiceEnabled){activateAudio();audio.horn();}};$('sound').onclick=()=>{voiceActivated=true;updateSettings({muted:!readSettings().muted});if(voiceEnabled){activateAudio();speak(game.childHint().text,true);}};
$('view').onclick=()=>{world.view=world.view==='cab'?'outside':'cab';$('view').textContent=t(world.view==='cab'?'外部視角 ↗':'駕駛艙 ↙');};
// 休息回來，把現在該做的事再唸一次。
function resume(){activateAudio();game.resume();lastSpoken='';lastSpokenAt=0;updateUI();}
// 連點暫停，後面那幾下不能又變成繼續。
const pauseAgain=stillTapping();
function pause(){const again=pauseAgain();if(game.paused){if(!again)resume();}else{game.pause();void stopNativeSpeech();updateUI();}}
$('pause').onclick=pause;$('resume').onclick=resume;$('restart-pause').onclick=()=>{servedStops=0;celebratedLesson='';game.reset();updateUI();};
let selectedRoute='coast',selectedLesson='lesson1',wasPaused=false;
function selectOptions(){document.querySelectorAll('[data-route]').forEach(b=>b.classList.toggle('selected',b.dataset.route===selectedRoute));document.querySelectorAll('[data-lesson]').forEach(b=>b.classList.toggle('selected',b.dataset.lesson===selectedLesson));}
function openSettings(){wasPaused=game.paused;game.pause();selectedRoute=game.routeId;selectedLesson=game.lessonId;selectOptions();$('vehicle-select').value=game.vehicleId;$('assisted').checked=game.assisted;$('child-mode').checked=game.childMode;$('settings-dialog').showModal();}
$('settings').onclick=openSettings;document.querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>{selectedRoute=b.dataset.route;selectOptions();});document.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>{selectedLesson=b.dataset.lesson;selectOptions();});
$('settings-dialog').addEventListener('close',()=>{if(!wasPaused&&!game.completed)game.resume();});
$('start-lesson').onclick=()=>{activateAudio();voiceActivated=true;journey=null;servedStops=0;game.start(selectedLesson,{route:selectedRoute,vehicle:$('vehicle-select').value});game.assisted=$('assisted').checked;updateSettings({childMode:$('child-mode').checked});wasPaused=false;$('settings-dialog').close();updateUI();speak(game.childMode?game.childHint().text:game.hint,true);};
$('help').onclick=()=>{wasPaused=game.paused;game.pause();$('help-dialog').showModal();};$('help-dialog').addEventListener('close',()=>{if(!wasPaused&&!game.completed)game.resume();});
// 課程已經結束，關掉結算後駕駛台按什麼都沒反應，所以離開鍵一律回學院。
const leaveResult=()=>location.assign(appUrl());$('result-home').onclick=leaveResult;$('result-dialog').addEventListener('cancel',e=>{e.preventDefault();leaveResult();});
$('replay').onclick=()=>{$('result-dialog').close();servedStops=0;celebratedLesson='';game.reset();updateUI();};$('next-lesson').onclick=()=>{$('result-dialog').close();journey=null;servedStops=0;const n=['lesson1','lesson2','lesson3'],i=n.indexOf(game.lessonId);game.start(n[(i+1)%n.length]);updateUI();};
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;const handlers={ArrowUp:()=>game.throttle(game.controls.throttle+1),ArrowDown:()=>game.throttle(game.controls.throttle-1),ArrowLeft:()=>game.brake(game.controls.brake-1),ArrowRight:()=>game.brake(game.controls.brake+1),' ':()=>game.emergency(),p:()=>game.togglePower(),d:()=>game.toggleDoors(),f:()=>game.direction(1),r:()=>game.direction(-1),n:()=>game.direction(0),Escape:pause};const fn=handlers[e.key]||handlers[e.key.toLowerCase()];if(fn){e.preventDefault();activateAudio();fn();updateUI();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)game.pause();});
let resultShown=false,servedStops=0,celebratedLesson='';
function updateUI(){
 const childState=game.getState(),bars=Math.min(5,Math.ceil(Math.abs(childState.speed)/12));childMeters.querySelector('b').textContent=t(bars?'慢慢開':'停穩了');childMeters.querySelectorAll('i').forEach((el,i)=>el.classList.toggle('lit',i<bars));childMeters.querySelector('strong').textContent=t(Math.abs(childState.distance)<12?'到站了，停好接客':Math.abs(childState.distance)<100?'快到站了':'{route}・去接朋友',{route:t(ROUTES[childState.route].name)});
 const s=game.getState(),c=s.controls,speed=Math.abs(s.speed);$('speed').textContent=speed.toFixed(0);$('limit').textContent=s.limit;$('speed').closest('.speed-instrument').classList.toggle('speeding',speed>s.limit+1);$('station').textContent=stationName(s.station);$('distance').textContent=Math.abs(s.distance).toFixed(0);$('progress').style.width=`${clamp(s.s/(game.lesson.stops.at(-1))*100,0,100)}%`;
 $('signal-lamp').className=`lamp ${s.signal}`;$('signal-name').textContent=t({red:'紅燈・停車',yellow:'黃燈・減速',green:'綠燈・可前進'}[s.signal]);$('signal-distance').textContent=s.signalDistance===null?t('路線暢通'):`${Math.max(0,s.signalDistance).toFixed(0)} m`;
 $('route-name').textContent=t(ROUTES[s.route].name);$('lesson-name').textContent=t(LESSONS[s.lesson].short);$('vehicle-name').textContent=t(VEHICLES[s.vehicle].name);$('elapsed').textContent=`${String(Math.floor(s.elapsed/60)).padStart(2,'0')}:${String(Math.floor(s.elapsed%60)).padStart(2,'0')}`;
 const child=game.childHint();$('hint').textContent=s.childMode?child.text:s.hint;$('stopping').textContent=t('建議提早煞車距離 {m} m',{m:s.stoppingDistance.toFixed(0)});$('stopping').hidden=!s.assisted||s.childMode;$('mode-label').textContent=t(s.childMode?'幼兒模式':s.assisted?'輔助模式':'進階模式');document.querySelectorAll('.child-console>button').forEach(b=>{b.classList.toggle('coach-next',b.id===child.action);b.classList.toggle('coach-dim',!!child.action&&b.id!==child.action&&b.id!=='child-emergency');});$('child-doors').innerHTML=`<span>▥</span>${t(s.controls.doors?'關門出發':'開門接客')}`;$('child-emergency').innerHTML=`<span>▰</span>${t(s.controls.emergency?'解除煞車':'安全煞車')}`;if(!s.paused&&!s.completed&&s.childMode)speak(child.text);
 $('power').classList.toggle('ready',c.power);$('power-state').textContent=c.power?t('已開啟'):powerOff();$('doors').classList.toggle('ready',!c.doors);$('doors-label').textContent=t(c.doors?'關門確認':'開門接客');$('doors-state').textContent=t(c.doors?'車門開啟':'車門鎖定');$('readiness').textContent=t('{n} / 4 就緒',{n:[c.power,!c.doors,c.direction!==0,c.brake===0].filter(Boolean).length});
 document.querySelectorAll('[data-direction]').forEach(b=>b.classList.toggle('active',Number(b.dataset.direction)===c.direction));$('throttle').value=c.throttle;$('brake').value=c.brake;$('throttle-value').textContent=c.throttle;$('brake-value').textContent=c.brake;$('traction').textContent=(s.traction/1000).toFixed(0);$('pressure').textContent=s.pressure.toFixed(0);$('traction-bar').style.width=`${s.traction/game.vehicle.maxTraction*100}%`;$('pressure-bar').style.width=`${s.pressure/360*100}%`;
 $('emergency').classList.toggle('engaged',c.emergency);$('emergency').querySelector('span').textContent=t(c.emergency?'解除緊急煞車':'緊急煞車');$('pause-overlay').hidden=!s.paused||s.completed||!!document.querySelector('dialog[open]');$('pause').textContent=s.paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',t(s.paused?'繼續課程':'暫停課程'));$('toast').hidden=!s.toast;$('toast').textContent=s.childMode&&s.toast?child.text:s.toast;
 const earned=stationReward(servedStops,s.stops.length);if(s.stops.length<servedStops)servedStops=s.stops.length;if(earned){servedStops=s.stops.length;addStars('train',earned);const stop=s.stops.at(-1);celebrate({text:t('{station} 接到乘客！',{station:stationName(stop.station)}),kind:'station',y:.32,pieces:24,sound:voiceEnabled});}
 if(s.completed&&!resultShown){resultShown=true;const rating=lessonRating(s.score);const key=`${s.route}:${s.lesson}:${s.elapsed.toFixed(1)}`;if(celebratedLesson!==key){celebratedLesson=key;addStars('train',LESSON_BONUS);recordBest(`train:${s.lesson}`,rating);setTimeout(()=>celebrate({text:t('全部送到站了！'),kind:'finish',y:.22,pieces:40,big:true,sound:voiceEnabled}),300);}renderResult(s,rating);speak(t('乘客都到站了！你完成這一課啦。'),true);$('result-dialog').showModal();}
 if(!s.completed)resultShown=false;
}
// R50: station keys are full names (海風站); the bare name comes from ROUTES.stationNames.
function stationName(station){return t(station?station+'站':'終點站');}
// R50: 「關閉」 is "Close" everywhere else (dialog buttons); the power light needs "Off".
function powerOff(){return isEnglish()?'Off':'關閉';}
function renderResult(s,rating=lessonRating(s.score)){
 $('result-stars').innerHTML=[1,2,3].map(i=>`<i class="${i<=rating?'on':''}">★</i>`).join('');$('result-stars').setAttribute('aria-label',t('{n} 顆星評等',{n:rating}));$('score').textContent=s.score;$('stop-results').innerHTML=s.stops.map(v=>`<div class="stop-result"><b>${stationName(v.station)}</b><span>${t('停車誤差 {m} m',{m:v.error.toFixed(1)})}</span></div>`).join('');$('result-feedback').textContent=t(s.infractions.length?'再試一次，在紅燈前提早煞車。完成停站的步驟已經學會了。':s.overspeedTime>3?'停站流程完成了。下一次提早收動力，試著全程留在限速內。':'你會確認車門、平順起步，也會在停車標附近接客了。下一課再練習新任務！');document.querySelector('#result-dialog .journey-result')?.remove();journeyResult($('result-dialog'),journey,rating);$('next-lesson').hidden=!!journey;
}
let previous=performance.now(),accumulator=0,lastUI=0;
function frame(now){const dt=Math.min((now-previous)/1000,.1);previous=now;accumulator+=dt;while(accumulator>=1/60){game.update(1/60);accumulator-=1/60;}world?.render();audio.update(game.physics.v*3.6,game.paused);if(now-lastUI>80){updateUI();lastUI=now;}requestAnimationFrame(frame);}
applySharedSettings(readSettings(),true);subscribeSettings(applySharedSettings);requestAnimationFrame(frame);

import {installArt} from "../../shared/art-refresh.js";
installArt();
import '../../shared/art-refresh.css';
// R50: the page's own Chinese (index.html) switches in place;
// texts this file writes are redrawn with t() after a switch.
for(const root of [document.querySelector('#app'),$('settings-dialog'),$('result-dialog'),$('help-dialog')])bindLocalized(root);
onLanguageChange(()=>{game.relocalize();paintLabels();updateUI();if($('result-dialog').open)renderResult(game.getState());});

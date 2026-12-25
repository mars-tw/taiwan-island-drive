import './content-r1.css';
import './content-r2.css';
import './content-r3.css';
import './content-r4.css';
import './content-r5.css';
import './content-r6.css';
import './content-r7.css';
import './content-r8.css';
import './content-r9.css';
import './content-r10.css';
import './content-r11.css';
import './content-r12.css';
import './content-r13.css';
import './content-r14.css';
import './content-r15.css';
import './content-r16.css';
import './content-r17.css';
import './content-r18.css';
import './content-r19.css';
import './content-r20.css';
import './content-r21.css';
import './content-r22.css';
import './content-r23.css';
import './content-r24.css';
import './content-r25.css';
import './content-r26.css';
import './content-r27.css';
import './content-r28.css';
import './content-r29.css';
import './content-r30.css';
import './content-r31.css';
import './content-r32.css';
import './content-r33.css';
import './content-r35.css';
import './content-r39.css';
import {renderR39} from './content-r39-ui.js';
import './content-r40.css';
import {renderR40} from './content-r40-ui.js';
import './content-r41.css';
import {renderR41} from './content-r41-ui.js';
import {renderR42} from './content-r42-ui.js';
import {crossingArrivalHint} from './content-r42-scene.js';
import './content-r42.css';
import './content-r43.css';
import {renderR43} from './content-r43-ui.js';
import {renderR35} from './content-r35-ui.js';
import {cakeView,crossingView,boardingScene,roadPicture} from './content-r35-scene.js';
import {cakeHint} from './content-r41-scene.js';
import {stageBrief,departReasons,cakeStage,ticketDifference} from './content-r35-scene.js';
import {ticketHint,cakeStatus} from './content-r11-scene.js';
import {queueFrame} from './content-r10-scene.js';
import {carGround,cakeRoadState as currentRoadState} from './content-r35-scene.js';
import {rigidCakePose,showQueue} from './content-r12-scene.js';
import {TICKET_STATIONS,pedalState,drivingCue,crossingCue,crossingLocation,crossingTraffic,ticketMismatch,ticketSceneGeometry,queuePosition,stability,ticketDoorState,boardingCue,lessonResult,bendTravel,observation,trafficLabelPosition,landedFriends,completedCrossings,cakeShift,cakeAngle,departLabel,STOP_X,FRONT_RAIL,WHEEL_BOTTOM,DOOR_SILL,holdFeedback,CROSSING_ROADS} from './content-r35-scene.js';
import {STOP_RULES} from './content-r35-scene.js';
import {cakeRoadState,crossingDestination,boardingGeometry} from './content-r23-scene.js';
import {grandmaFrame} from './content-r9-scene.js';
import {cakeFeedback} from './content-r7-scene.js';
import {lessonFacts} from './content-r5-feedback.js';
import {cakePose,sideWatch,cakeTask} from './content-r4-scene.js';
import {CONTENT_LESSONS,CAKE_ROUTES,CROSSING_ORDERS} from './content-r1.js';
import {ContentLesson,FRIEND_NAMES,PASSENGER_NAMES,FRIEND_NUMBERS} from './content-r35.js';

import {readStudent,updateStudentSection,studentSaved} from './student-save.js';
import {readSettings} from './settings.js';
import {speakNative,stopNativeSpeech,registerGameLifecycle} from './native.js';
import {playChime,unlockCelebrationAudio} from './celebrate.js';
import {appUrl} from './paths.js';
// R50: words on screen follow the chosen language. Lesson and scene modules keep Chinese sentences;
// this screen translates them last (tx), and the static dialog is translated in place (bindLocalized).
import {t,setAttr,bindLocalized,onLanguageChange} from './i18n.js';
import {fill,tx} from './content-text.js';

const image=(path,alt='',cls='')=>`<img class="${cls}" src="${appUrl(path)}" alt="${alt}" draggable="false">`;
const icon=(name)=>{const paths={go:'M12 29V15H6L16 3l10 12h-6v14Z',brake:'M5 6h22v20H5ZM9 11h14M9 16h14M9 21h14',replay:'M25 10A11 11 0 1 0 27 21M25 2v9H16',depart:'M4 11h14V4l12 12-12 12v-7H4Z',stop:'M10 2h12v28H10ZM12 9a4 4 0 1 0 8 0 4 4 0 1 0-8 0M16 15v10',left:'M21 5L9 16l12 11M10 16h17',right:'M11 5l12 11-12 11M22 16H5',eye:'M2 16Q16 0 30 16Q16 32 2 16ZM20 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0',door:'M5 4h22v24H5zM16 4v24M11 14v4m10-4v4',sound:'M3 12h6l7-7v22l-7-7H3zM21 10q9 6 0 12'};return `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${paths[name]||paths.go}" fill="none" stroke="${name==='go'||name==='depart'?'#237b43':name==='brake'?'#d54a32':'currentColor'}" stroke-width="3" stroke-linejoin="round"/>${name==='stop'?'<circle cx="16" cy="9" r="3" fill="#e54b35"/>':''}</svg>`;};
const steering=side=>`<svg class="steering-icon" viewBox="0 0 48 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3"><circle cx="22" cy="17" r="12"/><circle cx="22" cy="17" r="3"/><path d="M10 16h9m6 0h9M22 20v9"/><path d="${side==='left'?'M14 2H4v10M4 2l10 9':'M32 2h10v10M42 2L32 11'}"/></g></svg>`;
const pressHand=(paused=false)=>`<svg class="press-hand" viewBox="0 0 48 48" aria-hidden="true">${paused?'<path d="M16 8v29m16-29v29" stroke="#1479b8" stroke-width="8"/>':'<circle cx="24" cy="13" r="11" fill="#d5efff" stroke="#1479b8" stroke-width="2"/><path d="M20 31V13q4-6 8 0v11q8-2 10 5l-5 13H19L10 29q1-6 6-2Z" fill="#ffdca2" stroke="#143b61" stroke-width="3"/>'}</svg>`;
const previewCondition=(g,seed,stage)=>{const v=new ContentLesson(g.kind,{stage,layoutSeed:seed});return g.kind==='tickets'?v.target.name:g.kind==='cake'?(v.bend>0?'右彎':'左彎'):(v.trafficSource==='left'?'左來車':'右來車');};
const friendArt=(who,pose=0)=>who==='grandma'&&pose===2?'art/content-r9/grandma-2.png':who==='bike'?`art/content-r27/bike-walk-${pose%2}.webp`:`art/content-r7/${who}-${pose}.png`;
const lessonKey=k=>k==='crossing'?'路口停看等':CONTENT_LESSONS[k],lessonTitle=k=>t(lessonKey(k));
const waitingArt=w=>w==='bike'?friendArt(w,0):`art/content-r10/${w}-waiting.png`;
const friendName=who=>tx(FRIEND_NAMES[who]);
const shortFriend=friendName;
const curve=side=>`<svg viewBox="0 0 32 32" aria-hidden="true" style="transform:scaleX(${side==='right'?1:-1})"><path d="M5 26V16Q5 6 16 6H27M19 1L27 6 19 13" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const shape=t=>`<svg class="ticket-shape" viewBox="0 0 64 64" aria-hidden="true"><g fill="${{blue:'#1479b8',orange:'#f46b27',green:'#58b85b'}[t.color]}" stroke="#143b61" stroke-width="4">${t.shape==='circle'?'<circle cx="32" cy="32" r="25"/>':t.shape==='triangle'?'<path d="M32 5L60 58H4Z"/>':'<rect x="8" y="8" width="48" height="48" rx="5"/>'}</g></svg>`;

export function installContentLessons(){
 const host=document.querySelector('.welcome');if(!host)return;
 const opener=document.createElement('button');opener.id='content-start';opener.textContent='海岸實作課';host.append(opener);
 const dialog=document.createElement('dialog');dialog.id='content-r1';dialog.setAttribute('aria-label','海岸實作課');
 dialog.innerHTML='<header class="content-header"><button id="content-back">回學院</button><h2 id="content-title">海岸實作課</h2><button id="content-pause">暫停</button></header><section id="content-picker"><div class="content-picker-guide">'+image('art/r8/coach-safe-window.png','阿路教練陪你選課')+'<p>選一張車票<br><strong>和阿路一起出發</strong></p></div>'+Object.entries(CONTENT_LESSONS).map(([k,v])=>`<button data-content="${k}">${image(k==='cake'?'art/content-r1/cake.png':k==='crossing'?'art/content-r1/grandma-0.png':'art/r6/train.png')}<span>${lessonKey(k)}</span><em>${{cake:'看路牌轉彎，向中央扶正',crossing:'停下看左右，等朋友過街',tickets:'對好票，按住陪朋友上車'}[k]}</em><small data-record="${k}"></small></button>`).join('')+'</section><section id="content-play" hidden><div class="content-scene" aria-label="海岸練習場"><svg class="content-road" viewBox="0 0 600 400" preserveAspectRatio="none" aria-hidden="true"><path d="M300 420 Q100 220 300 180T300 -20" stroke="#1479b8" stroke-width="90" fill="none"/><path d="M300 420 Q100 220 300 180T300 -20" stroke="#fff1c9" stroke-width="76" fill="none"/><path d="M300 420 Q100 220 300 180T300 -20" stroke="#1479b8" stroke-width="3" stroke-dasharray="14 12" fill="none"/></svg><div class="content-zebra" aria-hidden="true"></div>'+image('art/r7/car-rear.png','海藍汽車','content-car')+image('art/r8/train-platform.png','藍黃列車車輪停在軌道上','content-train')+'<div class="content-cake">'+image('art/content-r1/cake.png','生日蛋糕')+image('art/content-r1/flag.png','小旗隨操作傾斜','cake-flag')+'</div><div class="content-ticket"></div><div class="content-walker"></div><div class="content-passengers"></div>'+image('art/r8/coach-safe-window.png','阿路在車窗內繫好安全帶','content-coach')+'<div class="content-stamps" aria-label="完成動作"></div><div class="content-route" aria-label="旅程進度"><i></i><i></i><i></i></div><div class="content-scene-cue"></div></div><div class="content-work"><p id="content-hint" role="status" aria-live="polite"></p><div id="content-controls"></div><p id="content-save"></p></div></section><section id="content-rest" hidden><h2>休息一下</h2><button id="content-resume">繼續練習</button><button id="content-leave">回學院</button></section>';
 document.body.append(dialog);const $=id=>dialog.querySelector(`#content-${id}`);let lesson,last=0,raf=0,drawAt=0,spoken='',phase='',touchHoldClick=false,saveKey='';
 // Keep the cake and its carrier in one moving coordinate system.
 const scene=dialog.querySelector('.content-scene'),car=scene.querySelector('.content-car'),cake=scene.querySelector('.content-cake');
 const carrier=document.createElement('div');carrier.className='content-carrier';car.src=appUrl('art/content-r11/car-rear.png');car.alt='背向鏡頭，沿道路前進的海藍汽車';car.before(carrier);carrier.append(car,cake);
 const cream=document.createElement('div');cream.className='cake-cream';cream.innerHTML=image('art/content-r1/cake.png');cake.append(cream);
 const fruit=document.createElement('div');fruit.className='cake-fruit';fruit.innerHTML=image('art/content-r1/cake.png');cake.append(fruit);
 const correction=document.createElement('div');correction.className='cake-correction';carrier.append(correction);
 const route=document.createElement('div');route.className='cake-route-map';scene.append(route);
 const roster=document.createElement('div');roster.className='crossing-roster';scene.append(roster);
 const arrived=document.createElement('div');arrived.className='crossing-arrived';scene.append(arrived);
 const force=document.createElement('div');force.className='content-force';force.setAttribute('aria-label','蛋糕力道');scene.append(force);
 const roadSign=document.createElement('div');roadSign.className='content-road-sign';scene.append(roadSign);
 const intro=document.createElement('div');intro.className='content-intro';intro.innerHTML=image('art/r8/coach-safe-window.png','阿路教練繫好安全帶')+'<span>阿路陪你練習</span>';scene.append(intro);
 $('rest').insertAdjacentHTML('afterbegin',image('art/r8/coach-safe-window.png','阿路陪你休息','content-rest-coach')+'<p id="content-rest-progress"></p>');
 const vehicle=document.createElement('div');vehicle.className='ticket-vehicle';scene.querySelector('.content-train').before(vehicle);vehicle.append(scene.querySelector('.content-train'));
 const seats=document.createElement('div');seats.className='ticket-seats';vehicle.append(seats);
 const door=document.createElement('div');door.className='ticket-door';door.innerHTML='<i></i><i></i>';vehicle.append(door);
 const counts=document.createElement('div');counts.className='ticket-counts';scene.append(counts);
 const platformSegments=document.createElement('div');platformSegments.className='ticket-platform-segments';scene.append(platformSegments);
 const queuePath=document.createElementNS('http://www.w3.org/2000/svg','svg');queuePath.classList.add('ticket-queue-path');queuePath.setAttribute('viewBox','0 0 100 100');queuePath.setAttribute('preserveAspectRatio','none');scene.append(queuePath);
 const bridge=document.createElement('div');bridge.className='ticket-boarding-bridge';scene.append(bridge);
 const platformSurface=document.createElement('div');platformSurface.className='ticket-platform-surface';platformSurface.setAttribute('aria-label','候車月台鋪面，與踏階同側');scene.append(platformSurface);
 const ticketZoom=document.createElement('div');ticketZoom.className='ticket-closeup';ticketZoom.hidden=true;scene.append(ticketZoom);
 const stations=document.createElement('div');stations.className='content-stations';scene.append(stations);
 const finale=document.createElement('div');finale.className='content-finale';scene.append(finale);
 const watch=document.createElement('div');watch.className='content-observe';scene.append(watch);
 const panorama=document.createElement('div');panorama.className='crossing-panorama';scene.prepend(panorama);
 const lookout=document.createElement('div');lookout.className='crossing-lookout';scene.append(lookout);
 const task=document.createElement('div');task.className='cake-task';scene.append(task);
 const arrival=document.createElement('div');arrival.className='ticket-arrival';scene.append(arrival);
 const comparison=document.createElement('div');comparison.className='ticket-comparison';scene.append(comparison);
 const bay=document.createElementNS('http://www.w3.org/2000/svg','svg');bay.classList.add('cake-bay-mark');bay.setAttribute('viewBox','0 0 160 75');bay.setAttribute('preserveAspectRatio','none');bay.innerHTML='<rect x="6" y="4" width="148" height="67" rx="7" fill="#ffffff15" stroke="#1479b8" stroke-width="4" stroke-dasharray="12 5"/>';setAttr(bay,'aria-label','路面臨停灣位');scene.append(bay);
 const facts=document.createElement('div');facts.className='content-facts';$('hint').after(facts);
 const result=document.createElement('div');result.className='lesson-result';facts.before(result);
 const closeup=document.createElement('div');closeup.className='cake-closeup';closeup.setAttribute('aria-label','蛋糕站直的樣子。紅箭頭是蛋糕歪的方向，綠箭頭是要扶的方向');closeup.innerHTML='<div class="cake-stack"><div class="cake-fixed-level"></div><div class="cake-rigid">'+['base','middle','top','pick'].map(k=>image(`art/content-r7/cake-${k}.png`,'',`cake-layer cake-${k}`)).join('')+'<div class="cake-level-line"></div><span class="cake-flag-tip"></span></div></div>';scene.append(closeup);
 const miniature=closeup.firstElementChild.cloneNode(true);miniature.classList.add('cake-miniature');cake.append(miniature);
 const leanLegend=document.createElement('span');leanLegend.className='cake-lean-legend';closeup.append(leanLegend);
 const correctionLegend=document.createElement('span');correctionLegend.className='cake-correct-legend';closeup.append(correctionLegend);
 const exitPath=document.createElementNS('http://www.w3.org/2000/svg','svg');exitPath.classList.add('crossing-exit-path');exitPath.setAttribute('viewBox','0 0 100 100');exitPath.setAttribute('preserveAspectRatio','none');exitPath.innerHTML='<path d="M50 96 V76 Q50 58 73 58 H94"/><path d="M87 54 L94 58 87 62"/>';setAttr(exitPath,'aria-label','出發後沿箭頭右轉進入主路，先等斑馬線清空');scene.append(exitPath);
 const roadView=document.createElement('div');roadView.className='cake-road-view';scene.append(roadView);
 const timing=document.createElement('div');timing.className='cake-timing';roadView.append(timing);
 const recovery=document.createElement('div');recovery.className='cake-recovery';roadView.append(recovery);
 const sharing=document.createElement('div');sharing.className='cake-sharing';sharing.innerHTML=[1,2,3].map(n=>image(`art/r5/passenger-${n}-0.png`,'朋友來分享蛋糕')).join('');roadView.append(sharing);
 const checks=document.createElement('div');checks.className='crossing-checks';scene.append(checks);
 const traffic=document.createElement('div');traffic.className='crossing-traffic';traffic.innerHTML=image('art/content-r29/traffic-car.webp','來車通過中，請在線後等待')+'<b>來車</b>';scene.append(traffic);
 const decision=document.createElement('div');decision.className='crossing-decision';scene.append(decision);
 const crossDirection=document.createElement('div');crossDirection.className='crossing-direction';scene.append(crossDirection);
 const viewCone=document.createElementNS('http://www.w3.org/2000/svg','svg');viewCone.classList.add('driver-view');viewCone.setAttribute('viewBox','0 0 100 100');viewCone.setAttribute('preserveAspectRatio','none');setAttr(viewCone,'aria-label','駕駛觀察的道路範圍');scene.append(viewCone);

 const routeProof=document.createElement('div');routeProof.className='lesson-route-proof';scene.append(routeProof);
 const holdReason=document.createElement('div');holdReason.className='hold-reason';holdReason.setAttribute('role','status');$('hint').before(holdReason);
 const stationRule=document.createElement('div');stationRule.className='station-rule';scene.append(stationRule);
 const stageCards=document.createElement('div');stageCards.className='r28-stage-cards';scene.append(stageCards);
 const speedReadout=document.createElement('div');speedReadout.className='r28-speed';force.after(speedReadout);
 const roadMarks=document.createElement('div');roadMarks.className='r31-road-marks';roadMarks.innerHTML='<i></i><i></i><i></i>';roadView.append(roadMarks);
 const landing=document.createElement('div');landing.className='r31-landing';scene.append(landing);
 const cabin=document.createElement('div');cabin.className='r32-cabin';cabin.hidden=true;scene.append(cabin);
 const stopLine=document.createElement('div');stopLine.className='r33-stop-line';stopLine.hidden=true;scene.append(stopLine);
 const mainRoad=document.createElement('div');mainRoad.className='r33-main-road';roadView.prepend(mainRoad);
 const tray=document.createElement('div');tray.className='r33-tray';miniature.prepend(tray);
 const magnify=document.createElement('button');magnify.className='r32-magnify';magnify.dataset.action='magnify';magnify.textContent='收起特寫';scene.append(magnify);
 const roofGauge=document.createElement('div');roofGauge.className='r30-roof-gauge';carrier.append(roofGauge);
 const sideView=document.createElement('div');sideView.className='r28-side-view';$('hint').before(sideView);
 const departNote=document.createElement('p');departNote.className='depart-reasons';departNote.id='depart-reasons';$('controls').before(departNote);
 const docked=document.createElement('div');docked.className='r28-docked';scene.append(docked);
 const laneDirection=document.createElement('div');laneDirection.className='lane-direction';scene.append(laneDirection);
 for(const stack of [closeup,miniature]){const ghost=stack.querySelector('.cake-rigid').cloneNode(true);ghost.className='cake-upright';(stack.querySelector('.cake-stack')||stack).prepend(ghost);}
 opener.innerHTML=image('art/content-r1/cake.png')+'<span>海岸實作課<small id="content-home-progress"></small></span>';
 const wrongStation=g=>g.kind==='tickets'&&g.phase==='playing'&&g.selected>=0&&!g.matched&&g.distance>=28&&g.speed===0;
 const records=()=>readStudent().sections.contentR1||{};
 function homeProgress(){const n=Object.values(records()).filter(r=>r?.completed).length;document.getElementById('content-home-progress').textContent=t('過關 {n}／3 課',{n});opener.querySelector('span').firstChild.textContent=t(n===3?'再玩海岸實作課':'海岸實作課');opener.dataset.completed=String(n);}
 addEventListener('studentchange',homeProgress);homeProgress();
 // 手機唸不出來時，小手指亮起來的那一顆；還沒有亮的就先看場景，再指能按的。
 const demo=()=>{const ready=lesson?.phase==='ready',lit=dialog.querySelector('#content-controls [data-needed="true"]:not(:disabled)');return lit?[['look','.content-scene'],[lit.dataset.hold?'hold':'tap','#content-controls [data-needed="true"]']]:ready?[['tap','[data-action="begin"]']]:[['look','.content-scene'],['sweep','#content-controls button:not([data-action="listen"])']];};
 function announce(text,force=false,asked=false){if(text!==spoken||force){spoken=text;if(!readSettings().muted)void speakNative(text,{rate:.78,help:demo,asked});}}
 function persist(){const all=records(),snapshot=lesson.snapshot();snapshot.started=all[lesson.kind]?.started===true||snapshot.started;if(!all[lesson.kind]?.completed||snapshot.completed)all[lesson.kind]=snapshot;updateStudentSection('contentR1',all);saveNote(studentSaved()?(['done','checkpoint'].includes(lesson.phase)?'旅程已保存':''):'這次無法儲存，仍可繼續玩。');}
 function saveNote(key){saveKey=key;$('save').textContent=t(key);}
 function button(action,text,glyph,hold=false){return `<button data-action="${action}" ${hold?'data-hold="true"':''}>${icon(glyph)}<span>${tx(text)}</span></button>`;}
 function render(){if(!lesson)return;dialog.dataset.kind=lesson.kind;dialog.dataset.phase=lesson.phase;dialog.dataset.stage=String(lesson.stage);dialog.dataset.replay=String(lesson.previousSeed!==undefined);dialog.dataset.rough=String(lesson.balancePractice?cakeStatus(lesson)==='danger'||lesson.assisting:lesson.rough||lesson.assisting);
  let view=lesson.kind==='cake'?cakeView(lesson):lesson.kind==='crossing'?crossingView(lesson):null;
  if(lesson.kind==='cake')view=Object.freeze({...view,text:cakeHint(view,lesson.input)});
  const feedback=cakeFeedback(lesson),cue=lesson.kind==='cake'?view:drivingCue(lesson),road=lesson.kind==='cake'?view.road:currentRoadState(lesson);scene.dataset.roadShape=road.shape;scene.dataset.cakeStage=lesson.kind==='cake'?view.id:'';scene.dataset.newTraffic=String(lesson.newTraffic);scene.dataset.newTrafficTime=String(lesson.newTrafficTime);scene.dataset.staleSide=lesson.staleSide||'';scene.dataset.refreshes=String(lesson.refreshes);scene.dataset.boardTime=lesson.boardTime.toFixed(3);scene.dataset.doorStage=lesson.doorStage;scene.dataset.boardingIndex=String(lesson.boardingIndex);scene.dataset.hazard=String(lesson.hazardStop);scene.dataset.wrongTurn=String(lesson.inBend&&(lesson.wrongHeld||lesson.wrongTurnNotice>0));scene.dataset.inBend=String(lesson.inBend);scene.dataset.cue=cue.action;scene.dataset.settled=String(feedback.settled);scene.dataset.correction=feedback.direction;
  if(lesson.kind==='cake'){feedback.settled=view.fill===100;scene.dataset.settled=String(feedback.settled);}
  for(const el of [carrier,bay])if(el.parentElement!==(lesson.kind==='cake'?roadView:scene))(lesson.kind==='cake'?roadView:scene).append(el);
  if(scene.clientHeight>0)scene.dataset.compact=String(scene.clientHeight<(lesson.kind==='tickets'?420:360)||(lesson.kind==='tickets'&&scene.clientWidth<330));scene.dataset.recoveryActive=String(lesson.recoveryActive);scene.dataset.lookStep=String(lesson.lookStep);scene.dataset.boardTime=lesson.boardTime.toFixed(3);scene.dataset.targetName=lesson.target.name;scene.dataset.layoutSeed=String(lesson.layoutSeed||0);scene.dataset.distance=lesson.distance.toFixed(2);scene.dataset.speed=lesson.speed.toFixed(2);scene.dataset.bend=String(lesson.bend);scene.dataset.tilt=lesson.tilt.toFixed(2);scene.dataset.sway=lesson.sway.toFixed(2);scene.dataset.acceleration=lesson.acceleration.toFixed(2);scene.dataset.bayStopped=String(lesson.bayStopped);scene.dataset.bayRestarted=String(lesson.bayRestarted);scene.dataset.leftTurn=String(lesson.turns.left>=.2);scene.dataset.rightTurn=String(lesson.turns.right>=.2);scene.dataset.focus=lesson.focus;scene.dataset.crossTime=lesson.crossTime.toFixed(3);scene.dataset.crossDuration=String(lesson.crossingDuration);scene.dataset.orderHint=lesson.orderHint;scene.dataset.fruitSway=lesson.fruitSway.toFixed(2);scene.dataset.flagSway=lesson.flagSway.toFixed(2);
  const done=lesson.phase==='done',checkpoint=lesson.phase==='checkpoint',ready=lesson.phase==='ready',playing=lesson.phase==='playing';
  const compactCounts=lesson.kind==='tickets'&&scene.dataset.compact==='true';counts.dataset.compact=String(compactCounts);
  if(compactCounts){if(counts.parentElement!==$('hint').parentElement)$('hint').after(counts);}else if(counts.parentElement!==scene)scene.append(counts);
  dialog.dataset.guided=String(lesson.showHint);dialog.dataset.practice=String(!!lesson.practice);dialog.dataset.magnified=String(!lesson.hideMagnifier);
  scene.dataset.hintVisible=String(lesson.showHint);scene.dataset.crossingOrder=lesson.crossingOrder.join(',');
  const doorMode=lesson.kind==='tickets'&&lesson.phase==='boarding'?lesson.doorStage:'';
  if((playing||lesson.phase==='boarding')&&studentSaved())saveNote('');
  const crossCue=lesson.kind==='crossing'?view:crossingCue(lesson),summary=lessonResult(lesson);
  result.hidden=!done;result.innerHTML=done?`<strong>${tx(summary.learned)}</strong>`:'';
  scene.dataset.balanceLean=(lesson.balanceLean||0).toFixed(2);scene.dataset.balanceStatus=cakeStatus(lesson);scene.dataset.recoveries=String(lesson.facts.recoveries);scene.dataset.assists=String(lesson.facts.assists);
  facts.hidden=!(done||checkpoint);facts.innerHTML=done||checkpoint?(lesson.kind==='tickets'?[{glyph:'door',text:`三位都坐好了`},{glyph:'eye',text:fill('自己改選 {n} 次',{n:lesson.facts.reselections})},{glyph:'brake',text:'停穩才開門'}]:lessonFacts(lesson).map(f=>({...f,text:lesson.kind==='crossing'?f.text.replace('出發提醒','安全提醒'):f.text}))).map(f=>`<span>${icon(f.glyph)}<b>${tx(f.text)}</b></span>`).join(''):'';
  scene.dataset.assisting=String(!!lesson.assisting);scene.dataset.crossed=String(lesson.crossed);scene.dataset.lookedLeft=String(lesson.looked.left);scene.dataset.lookedRight=String(lesson.looked.right);
  intro.hidden=!ready;
  const hints={cake:lesson.distance>=55?'到了！按住煞車，慢慢停。':lesson.distance>15&&lesson.distance<40?fill('前面{side}彎，輕輕轉。',{side:lesson.bend>0?'右':'左'}):'按住踏板起步，放開放慢。',crossing:lesson.speed>0?'按住煞車，停在線前。':!lesson.looked.left||!lesson.looked.right?'停穩了，看左邊、看右邊。':lesson.needsDecision?fill('朋友在{side}邊，再看一次。',{side:lesson.decisionSide==='left'?'左':'右'}):lesson.crossed<3?'停一停，看一看，等朋友過完。':'路口空了，可以出發。',tickets:lesson.phase==='boarding'?(lesson.boardTime>=1.2?'三位坐好了，門關好了 ✓':'朋友慢慢上車，等一等。'):!lesson.matched?'看車票，找一樣的月台。':lesson.distance<28?'按住前進，去月台。':lesson.speed>0?'到站了，按住煞車。':'停穩了，開門接朋友。'};
  const ending={cake:'蛋糕送到了！一起分享。',crossing:'謝謝你等我們！朋友揮揮手。',tickets:'大家坐好了！一起去旅行。'};
  const hint=ticketHint(lesson,done?ending[lesson.kind]:checkpoint?{cake:'這段路練好了，去下一站。',crossing:'朋友都過街了，去下個路口。',tickets:'朋友坐好了，去下一站。'}[lesson.kind]:ready?{cake:['按住起步。蛋糕歪了，放開再向中央扶。','看兩個彎道，扶正再走。','到休息灣，停穩再起步。'][lesson.stage],crossing:['左邊先有車，停穩看兩邊。','這次右邊先有車，看兩邊再走。','看完兩邊，再看一次左邊。'][lesson.stage],tickets:'對形狀和顏色。邀朋友後，按住陪著上車。'}[lesson.kind]:lesson.kind==='cake'?cue.text:lesson.kind==='crossing'&&lesson.trafficActive&&lesson.looked.left&&lesson.looked.right?'來車通過中，先等一等。':lesson.hint||hints[lesson.kind]);
  let currentHint=done?'':lesson.kind==='crossing'&&['playing','departing'].includes(lesson.phase)?crossCue.text:lesson.phase==='delivering'?cue.text:lesson.kind==='tickets'&&lesson.phase==='boarding'?boardingCue(lesson).text:lesson.kind==='tickets'&&lesson.phase==='departing'?(lesson.stage===2?'出發中，前往海邊終點。':'出發中，前往下一站。'):wrongStation(lesson)?ticketMismatch(lesson):hint;
  let readyHint='',readyShown='';
  if(ready){const tip={cake:'慢慢開，減速一起扶。',crossing:'停穩，看清楚兩邊。',tickets:fill('找{name}，陪朋友上車。',{name:lesson.target.name})}[lesson.kind];currentHint=readyHint=stageBrief(lesson)+'。'+tip;readyShown=t('{brief}。{tip}',{brief:tx(stageBrief(lesson)),tip:tx(tip)});}
  if(lesson.kind==='tickets'&&playing&&lesson.selected>=0&&!lesson.matched)currentHint=ticketMismatch(lesson);
  const pausedHold=holdFeedback(lesson);if(pausedHold.state==='paused'&&pausedHold.reason&&lesson.kind==='tickets')currentHint=pausedHold.reason;
  if(lesson.kind==='cake'&&playing)currentHint=view.text;
  if(lesson.kind==='crossing')currentHint=crossingArrivalHint(lesson)||currentHint;
  scene.dataset.voiceText=currentHint;
  const shownHint=ready&&currentHint===readyHint?readyShown:tx(currentHint);
  if($('hint').textContent!==shownHint){$('hint').textContent=shownHint;announce(shownHint);}
  $('title').textContent=lessonTitle(lesson.kind);
  const crossingWait=lesson.kind==='crossing'&&playing&&!crossCue.action;
  const signature=`${lesson.phase}:${lesson.kind}:${doorMode}:${crossingWait}:${lesson.chosenPassenger}`;
  if(phase!==signature){phase=signature;let controls='';
   if(ready)controls=button('begin','一起出發','go')+button('practice','自己試試','eye');
   else if(done)controls=button('replay',{cake:'再送一次',crossing:'再陪朋友',tickets:'再搭一班'}[lesson.kind],'replay')+button('picker','換一課','left');
   else if(checkpoint)controls=button('next','下一站','go');
   else if(lesson.kind==='tickets'&&lesson.phase==='boarding'){const b=boardingCue(lesson);controls=b.action?button(b.action,b.label,b.action==='train-depart'?'go':'door',!!b.hold):`<p class="r28-control-note">${tx(b.label)}</p>`;}
   else if(lesson.phase==='departing'&&lesson.kind==='crossing')controls=(button('brake','停下','stop',true)+button('look-left','看左邊','eye')+button('look-right','看右邊','eye')+button('depart','正在出發','go')).replaceAll('<button ','<button disabled ');
   else if(lesson.phase==='departing'||lesson.phase==='delivering')controls=button('status',lesson.phase==='delivering'?'正在送達':'正在出發','go').replace('<button ','<button disabled ');
   else if(playing&&lesson.kind==='cake')controls=button('left','左轉','left',true)+button('right','右轉','right',true)+button('go','踏板','go',true)+button('brake','煞車','brake',true)+button('recover-left','向左扶','left',true)+button('recover-right','向右扶','right',true);
   else if(playing&&lesson.kind==='crossing')controls=button('brake','停下','stop',true)+button('look-left','看左邊','eye')+button('look-right','看右邊','eye')+button('depart','出發','go');
   else if(playing&&lesson.kind==='tickets')controls=button('go','前進','go',true)+button('brake','停穩','brake',true)+button('door','開門','door');
   $('controls').innerHTML=controls+(done?'':button('listen','再聽一次','sound'));bindHolds();
  }
  stationRule.textContent=tx(lesson.kind==='cake'?view.rule:lesson.kind==='tickets'?'找相同形狀＋顏色':STOP_RULES[lesson.kind][lesson.stage]);
  if(lesson.kind==='cake')for(const side of ['left','right','go','brake']){const b=dialog.querySelector(`[data-action="${side}"]`);if(b){b.dataset.needed=String(playing&&cue.action===side);b.dataset.held=String(!!lesson.input[side]&&!lesson.recoveryLocked);b.dataset.wrongHold=String(lesson.inBend&&lesson.wrongHeld&&['left','right'].includes(side)&&!!lesson.input[side]);b.dataset.recovering=String(lesson.recoveryLocked);b.setAttribute('aria-disabled',String(lesson.recoveryLocked));b.querySelector('svg').outerHTML=['left','right'].includes(side)?steering(side):icon(side);if(['left','right'].includes(side))b.querySelector('span').textContent=t(side==='left'?'左轉':'右轉');if(side==='go'){const pedal=pedalState(lesson,cue);b.dataset.release=String(!!cue.release);b.dataset.pedal=pedal.state;b.querySelector('span').textContent=tx(view.goLabel);}}}
  const pose=lesson.kind==='cake'?view.pose:{...cakePose(lesson),...carGround(lesson)},reducedMotion=readSettings().reducedMotion||matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(lesson.kind==='cake'){const brake=dialog.querySelector('[data-action=brake] span');if(brake)brake.textContent=t('煞車');}
  for(const b of dialog.querySelectorAll('#content-controls [data-hold]')){b.dataset.held=String(!!lesson.input[b.dataset.action]);b.dataset.needed='false';}
  const angle=lesson.kind==='cake'?view.angle:0;roofGauge.hidden=lesson.kind!=='cake'||ready||done;roofGauge.innerHTML=`<svg viewBox='0 0 100 70' aria-label='${t('車頂蛋糕傾斜尺')}'><path d='M10 60 A40 40 0 0 1 90 60 M50 60V12' fill='none' stroke='#1479b8' stroke-width='4'/><path d='M50 60V14' transform='rotate(${angle*1.7} 50 60)' stroke='${angle?'#d54a32':'#237b43'}' stroke-width='8' stroke-linecap='round'/><circle cx='50' cy='60' r='6' fill='#ffd344'/></svg>`;closeup.style.setProperty('--lean-angle',String(angle));closeup.dataset.lean=angle===0?'upright':angle>0?'right':'left';closeup.dataset.warning=String(Math.abs(angle)>15);closeup.dataset.offset=angle.toFixed(2);
  const showLean=angle!==0;closeup.dataset.showLean=String(showLean);leanLegend.textContent=showLean?t('蛋糕歪向 {arrow}',{arrow:angle>0?'→':'←'}):t(view?.fill===100?'✓ 蛋糕很穩':'要像這樣站直');correctionLegend.textContent=showLean?t('往{side}扶 {arrow}',{side:t(angle>0?'左':'右'),arrow:angle>0?'←':'→'}):'';
  if(lesson.kind==='cake'&&closeup.clientWidth>0){const fit=Math.min((closeup.clientWidth-8)/240,(closeup.clientHeight-8)/196);closeup.style.setProperty('--cake-fit',String(fit));closeup.style.setProperty('--cake-inset-y',`${(closeup.clientHeight/fit-180)/2}px`);}
  for(const stack of [closeup,miniature]){const rigid=stack.querySelector('.cake-rigid');rigid.style.transform=`translateX(${cakeShift(lesson)}px) rotate(${angle}deg)`;rigid.style.setProperty('--cake-shadow',`${-angle*.15}px`);}
  scene.dataset.decision=String(lesson.needsDecision);scene.dataset.confirmed=String(!!lesson.friendConfirmed);scene.dataset.confirmDelay=String(lesson.confirmDelay);scene.dataset.person=lesson.crossingPerson||'';
  decision.textContent='';
  routeProof.innerHTML=done?[0,1,2].map(i=>`<div><b>✓</b><span>${t({cake:['坡道起步','彎道扶正','入灣停穩'],crossing:lesson.layoutSeed%2?['右邊來車','左邊來車','離場複查']:['左邊來車','右邊來車','離場複查'],tickets:['比形色','再看顏色','再看形狀']}[lesson.kind][i])}</span></div>`).join(''):'';
  dialog.querySelector('.cake-flag').style.transform=`translateX(${pose.fruit*.4}px) rotate(${pose.flag}deg) skewX(${pose.bend}deg)`;
  cake.style.transform='none';
  cream.style.transform=`translateX(${pose.cream}px) rotate(${lesson.sway*.6}deg)`;fruit.style.transform=`translateX(${pose.fruit}px) rotate(${lesson.fruitSway*1.1}deg)`;
  correction.innerHTML=lesson.kind==='cake'?(!feedback.settled?curve(feedback.direction):'<svg viewBox="0 0 32 32"><path d="M5 17l8 8L27 7" fill="none" stroke="currentColor" stroke-width="5"/></svg>'): '';correction.dataset.warning=String(!feedback.settled);correction.dataset.direction=feedback.direction;
  route.innerHTML=lesson.kind==='cake'?(lesson.stage===1?`<span data-met="${lesson.turns.left>=.2}">←</span><b>→</b><span data-met="${lesson.turns.right>=.2}">→</span>`:lesson.stage===2?`<span data-met="${lesson.bayStopped}">${icon('brake')}</span><b>→</b><span data-met="${lesson.bayRestarted}">${icon('go')}</span>`:''):'';
  const departing=Math.min(1,(lesson.departureTime||0)/1.5);
  carrier.style.transform=lesson.kind==='cake'?`translate(${pose.x*roadView.clientWidth}px,${pose.y*roadView.clientHeight-(lesson.phase==='delivering'?departing*Math.max(150,roadView.clientHeight*.48):0)}px) scale(${pose.scale})`:lesson.kind==='crossing'&&lesson.phase==='departing'?`translateY(${-departing*Math.max(150,scene.clientHeight*.48)}px)`:`translateX(${lesson.steer*18}px)`;
  car.style.setProperty('--car-turn',`${lesson.kind==='cake'?view.carTurn+view.wobble:0}deg`);
  roadView.style.setProperty('--road-travel',`${-lesson.distance*5}px`);
  if(lesson.kind==='cake'){roadView.style.setProperty('--r31-travel',`${view.travel}px`);roadView.dataset.speedLines=String(view.speedLines);roadView.style.setProperty('--r31-speed',String(view.speedLines));carrier.dataset.wobble=String(view.wobble);}
  task.textContent='';
  timing.innerHTML=lesson.kind==='cake'?`<b>${lesson.bayStopped&&!lesson.bayRestarted?t('休息灣'):`<span class="cake-lane-arrow">${road.shape==='left'?'↰':road.shape==='right'?'↱':'↑'}</span>${tx(road.label)}`}</b>`:'';
  timing.dataset.active=String(playing&&lesson.inBend&&!!cue.action);
  recovery.textContent=t(lesson.kind==='cake'&&playing&&feedback.settled&&!lesson.bayStopped&&lesson.distance<42&&(lesson.recoveryNotice||0)>0?'✓ 蛋糕坐穩了':'');
  task.dataset.left=String(lesson.turns.left>=.2);task.dataset.right=String(lesson.turns.right>=.2);
  panorama.style.transform='none';
  const trafficPose=lesson.kind==='crossing'?view.traffic:crossingTraffic(lesson);traffic.hidden=lesson.kind!=='crossing'||!playing||!view.traffic.active;traffic.dataset.approaching=String(!!trafficPose.approaching);traffic.dataset.source=trafficPose.source;traffic.dataset.heading=trafficPose.heading;traffic.dataset.recheck=String(trafficPose.recheck);traffic.style.left=`${trafficPose.x}%`;traffic.style.top=`${trafficPose.top}%`;traffic.querySelector('img').style.scale=trafficPose.heading==='right'?'1':'-1 1';scene.dataset.trafficActive=String(!!lesson.trafficActive);scene.dataset.trafficTime=(lesson.trafficTime||0).toFixed(2);
  if(lesson.kind==='crossing'){const r=CROSSING_ROADS[lesson.stage];traffic.style.height=`${Math.min(60,scene.clientHeight*.11)}px`;}
  const observed=observation(lesson);
  traffic.querySelector('b').hidden=trafficPose.x<7||trafficPose.x>93;
  traffic.style.setProperty('--label-top',`${-scene.clientHeight*.03-18}px`);
  viewCone.replaceChildren();
  lookout.replaceChildren();
  if(lesson.kind==='crossing'&&observed){
   lookout.innerHTML=`<b>${t(lesson.focus==='left'?'看左邊':'看右邊')}</b><span>${tx(observed.target)}</span>`;
   lookout.dataset.side=lesson.focus;
  }
  const warning=lesson.kind==='cake'&&cue.release===true;
  const meter=lesson.kind==='cake'?view:stability(lesson);
  force.innerHTML=lesson.kind==='cake'?`<div class="force-readout"><strong hidden>${tx(meter.status)}</strong><span class="force-label">${t('穩定度 {n}%',{n:meter.fill})}</span><div class="force-meter" data-tone="${meter.tone}" role="meter" aria-label="${t('蛋糕穩定度')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${meter.fill}"><i style="width:${meter.fill}%"></i></div></div>`:'';
  roadSign.dataset.roadShape=road.shape;
  roadSign.innerHTML=lesson.kind==='cake'?`<svg viewBox="0 0 120 70" aria-hidden="true"><path d="${road.shape==='left'?'M80 65V40Q80 18 45 18H20':road.shape==='right'?'M40 65V40Q40 18 75 18H100':'M15 60L105 15'}" fill="none" stroke="#143b61" stroke-width="10" stroke-linecap="round"/></svg><span>${tx(road.label)}</span>`:'';
  dialog.querySelector('.content-stamps').innerHTML=lesson.kind==='cake'?['start','turn','stop'].map((k,i)=>`<span class="${lesson.skills[k]||lesson.smooth[k]>.25?'earned':''}">${icon(['go','right','brake'][i])}</span>`).join(''):'';
  dialog.querySelectorAll('.content-route i').forEach((el,i)=>el.classList.toggle('complete',lesson.kind==='crossing'?i<completedCrossings(lesson):i<lesson.stage||done||checkpoint&&i===lesson.stage));
  dialog.querySelector('.content-scene-cue').textContent=done?tx(summary.title):t('第 {n} 站・{name}',{n:lesson.stage+1,name:tx(lesson.kind==='cake'?['海岸坡','燈塔彎','休息灣'][lesson.stage]:lesson.kind==='crossing'?['海風斑馬線','榕樹巷口','燈塔小徑'][lesson.stage]:TICKET_STATIONS[lesson.stage])});
  if(lesson.kind==='cake'&&!done&&!ready)dialog.querySelector('.content-scene-cue').textContent=tx(view.title);
  dialog.querySelector('.content-ticket').innerHTML=lesson.kind==='tickets'?shape(lesson.target):'';
  // The three actual station signs are the matching controls, not a second row of shape buttons.
  const stationPositions=ticketSceneGeometry(lesson,scene.clientWidth).markers,stationKey=`${lesson.kind}:${lesson.stage}:${lesson.layoutSeed}:${playing}:${scene.clientWidth<300}`;
  if(stations.dataset.key!==stationKey){stations.dataset.key=stationKey;stations.innerHTML=lesson.kind==='tickets'?lesson.platforms.map((p,i)=>`<button data-platform="${i}" aria-label="${t('{name}月台',{name:tx(p.name)})}" style="left:${stationPositions[i]}%" ${!playing?'disabled':''}>${shape(p)}<span>${t('{n} 號月台',{n:i+1})}</span></button>`).join(''):'';}
  dialog.querySelectorAll('[data-platform]').forEach(b=>{const selected=Number(b.dataset.platform)===lesson.selected;b.querySelector('svg').outerHTML=shape(lesson.platforms[Number(b.dataset.platform)]);b.setAttribute('aria-pressed',String(selected));b.dataset.wrong=String(selected&&!lesson.matched);b.dataset.hint=String(lesson.showHint&&lesson.platforms[Number(b.dataset.platform)].shape===lesson.target.shape&&lesson.platforms[Number(b.dataset.platform)].color===lesson.target.color);b.dataset.choose=String(wrongStation(lesson));b.dataset.arrived=String(selected&&lesson.matched&&lesson.distance>=28&&lesson.speed===0);b.style.setProperty('--pole-height',`${Math.max(0,scene.getBoundingClientRect().top+scene.clientHeight*.73-b.getBoundingClientRect().bottom)}px`);b.querySelector('span').innerHTML=t('{n} 號月台',{n:Number(b.dataset.platform)+1})+(b.dataset.wrong==='true'?'<small>'+t('你選的')+'<br>'+t('不對')+'</small>':b.dataset.arrived==='true'?'<small>'+t('✓ 停對了')+'</small>':'');});
  const wrong=lesson.kind==='tickets'&&playing&&lesson.selected>=0&&!lesson.matched&&lesson.distance>=28&&lesson.speed===0;
  if(lesson.kind==='tickets'){const db=dialog.querySelector('[data-action=door]');if(db){db.disabled=!playing||wrong||!lesson.matched||lesson.distance<28||lesson.speed>0;db.querySelector('span').textContent=t(wrong?'門不能開':'開門');}}
  if(lesson.kind==='tickets')for(const b of dialog.querySelectorAll('#content-controls [data-action]'))b.dataset.needed=String(playing&&!wrong&&b.dataset.action===(lesson.speed>0&&lesson.distance>=28?'brake':lesson.distance<28&&lesson.selected>=0?'go':lesson.matched?'door':''));
  for(const action of ['board','retract','close-door','train-depart','next']){const b=dialog.querySelector(`[data-action=${action}]`);if(b)b.dataset.needed='true';}
  scene.dataset.ticketWrong=String(lesson.kind==='tickets'&&playing&&lesson.selected>=0&&!lesson.matched);dialog.dataset.ticketWrong=scene.dataset.ticketWrong;
  const diff=ticketDifference(lesson),previewFriend=lesson.chosenPassenger>=0?lesson.chosenPassenger:lesson.previewPassenger||0;
  comparison.classList.add('r30-comparison');comparison.hidden=lesson.kind!=='tickets'||!playing;
  comparison.innerHTML=!comparison.hidden?`<small class="r33-compare-title">${t('你的車票 → 所選月台')}</small><div class="r32-compare-row"><b>${t('形狀')}</b><i class="outline-symbol">${shape(lesson.target)}</i><strong>${!diff.selected?'→':diff.shape?'＝':'≠'}</strong><i class="outline-symbol">${diff.selected?shape(lesson.platforms[lesson.selected]):'？'}</i><span>${t(diff.selected?(diff.shape?'相同':'不同'):'選月台')}</span></div><div class="r32-compare-row"><b>${t('顏色')}</b><i class="color-dot" data-color="${lesson.target.color}"></i><strong>${!diff.selected?'→':diff.color?'＝':'≠'}</strong><i class="color-dot" data-color="${diff.selected?lesson.platforms[lesson.selected].color:''}"></i><span>${t(diff.selected?(diff.color?'相同':'不同'):'再比顏色')}</span></div>`:'';

  // Scene signs remain the source of truth after arrival; no leftover floating ticket.
  scene.querySelector('.content-ticket').hidden=lesson.kind!=='tickets'||playing;
  scene.querySelector('.content-ticket').setAttribute('aria-label',t('本站車票：{name}',{name:tx(lesson.target.name)}));
  watch.innerHTML=lesson.kind==='crossing'?t('已到對岸 {n}/3 人',{n:landedFriends(lesson)}):'';
  watch.setAttribute('role','status');
  for(const side of ['left','right']){const b=dialog.querySelector(`[data-action="look-${side}"]`);if(b){b.dataset.checked=String(lesson.looked[side]);b.dataset.wrongLook=String(lesson.wrongLook===side);b.querySelector('span').textContent=t(side==='left'?'看左邊':'看右邊');}}
  if(lesson.kind==='crossing')for(const b of dialog.querySelectorAll('#content-controls [data-action]'))b.dataset.needed='false';
  if(lesson.kind==='crossing')for(const b of dialog.querySelectorAll('#content-controls [data-action]'))b.dataset.wait=String(playing&&!crossCue.action&&b.dataset.action!=='listen');
  scene.dataset.watchSide=lesson.kind==='crossing'&&lesson.focus!=='center'?lesson.focus:'';
  checks.innerHTML=lesson.kind==='crossing'?['left','right'].map(side=>`<span data-checked="${lesson.looked[side]}">${lesson.looked[side]?'✓':'○'} ${t(lesson.looked[side]?'{side}看過':'{side}待確認',{side:t(side==='left'?'左邊':'右邊')})}</span>`).join(''):'';
  const depart=dialog.querySelector('[data-action=depart]');if(depart){depart.disabled=lesson.phase==='departing';depart.dataset.locked=String(!lesson.canDepart);depart.querySelector('span').textContent=tx(departLabel(lesson));depart.dataset.ready=String(lesson.canDepart);depart.setAttribute('aria-disabled',String(lesson.phase==='departing'));depart.setAttribute('aria-description',t(lesson.canDepart?'路口空了，可以出發':'等朋友過完才可出發'));}
  const walker=dialog.querySelector('.content-walker');walker.replaceChildren();walker.hidden=true;
  const reduced=readSettings().reducedMotion||matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(lesson.kind==='crossing'&&lesson.crossed<3){const who=lesson.crossingPerson,pose=reduced?0:who==='grandma'?grandmaFrame(lesson.crossTime/lesson.crossingDuration):Math.floor(lesson.crossTime*3)%2,pos=crossingLocation(who,'crossing',lesson.crossTime/lesson.crossingDuration,lesson.stage,lesson.crossingOrder);walker.innerHTML=image(friendArt(who,pose),friendName(who));walker.dataset.landed=String(lesson.crossTime/lesson.crossingDuration>=.82);walker.dataset.person=who;walker.dataset.pose=String(pose);walker.innerHTML+=`<i class="friend-number">${shortFriend(who)}</i>`;walker.hidden=lesson.crossTime===0;walker.dataset.labelSide=pos.x>=40?'left':'right';walker.style.left=`${pos.x}%`;walker.style.bottom=`${pos.bottom}%`;walker.style.scale='1';walker.querySelector('img').style.scale=lesson.stage===1?'-1 1':'1';}
  if(lesson.kind==='crossing'){
   const order=lesson.crossingOrder;
   const start=lesson.stage===1?88:12,end=100-start;
   const crossingRoad=CROSSING_ROADS[lesson.stage];
   crossDirection.innerHTML=lesson.crossed>0?`<span>${tx(crossingDestination(lesson))}</span>`:'';
   roster.replaceChildren();
   arrived.innerHTML=order.slice(0,lesson.crossed).map(w=>{const pos=crossingLocation(w,'arrived',0,lesson.stage,lesson.crossingOrder);return `<div data-arrived-friend="${w}" style="left:${pos.x}%;bottom:${pos.bottom}%">${image(w==='grandma'?friendArt(w,2):waitingArt(w),t('{name}已到對側',{name:friendName(w)}))}<i class="friend-number">${shortFriend(w)}</i><b>✓</b></div>`;}).join('');
   panorama.innerHTML=order.slice(lesson.crossed).filter(w=>w!==lesson.crossingPerson||lesson.crossTime===0).map(w=>{const pos=crossingLocation(w,'waiting',0,lesson.stage,lesson.crossingOrder);return `<div class="crossing-waiting"><div data-waiting="${w}" style="left:${pos.x}%;bottom:${pos.bottom}%">${image(waitingArt(w),t('{name}站在線後等候',{name:friendName(w)}))}<i class="friend-number">${shortFriend(w)}</i><b>${t('等一等')}</b></div></div>`;}).join('');
   const coach=scene.querySelector('.content-coach'),joined=view.player.profile==='side';coach.dataset.joined=String(joined);coach.dataset.heading=view.player.heading;
   coach.src=appUrl(joined?'art/content-r29/traffic-car.webp':'art/content-r11/car-rear.png');coach.alt=t(joined?'阿路右轉後在下方車道向右前進':'阿路的車尾朝玩家，車頭朝路口');
   const joinTravel=(coach.offsetTop+coach.offsetHeight/2-view.player.laneY*scene.clientHeight)*view.player.joinProgress;
   coach.style.translate=`${view.player.across*scene.clientWidth}px ${-joinTravel}px`;coach.style.rotate=`${joined?0:view.player.turn}deg`;
   const radians=(joined?0:view.player.turn)*Math.PI/180,turnHeight=coach.offsetHeight*Math.abs(Math.cos(radians))+coach.offsetWidth*Math.abs(Math.sin(radians));
   const laneFit=Math.min(1,scene.clientHeight*view.player.laneHeight*.9/Math.max(1,turnHeight));
   coach.style.scale=joined?'1':String(1+(laneFit-1)*view.player.joinProgress);
  }else{panorama.replaceChildren();roster.replaceChildren();roster.dataset.stage='';arrived.replaceChildren();crossDirection.replaceChildren();}
  const train=dialog.querySelector('.content-train'),geometry=ticketSceneGeometry(lesson,scene.clientWidth),drawX=geometry.x+(lesson.kind==='tickets'&&lesson.phase==='departing'?Math.min(1,lesson.departureTime/1.5)*Math.max(42,150/scene.clientWidth*100):0);train.src=appUrl('art/content-r3/train-side.webp');train.alt=lesson.selected<0?t('等待選月台的列車'):t('{name}月台的列車',{name:tx(lesson.platforms[lesson.selected].name)});vehicle.style.setProperty('--train-width',`${geometry.width}%`);vehicle.dataset.reverse=String(geometry.reverse);vehicle.style.left=`${drawX}%`;vehicle.dataset.x=drawX.toFixed(2);vehicle.style.setProperty('--train-x',`${drawX}%`);
  const rail=(scene.clientHeight<420||scene.clientWidth<330)?Math.min(scene.clientHeight*.68,scene.clientHeight-150):scene.clientHeight*FRONT_RAIL;
  scene.style.setProperty('--station-scale',`${(scene.clientHeight-rail)/(scene.clientHeight*(1-FRONT_RAIL))*100}%`);
  vehicle.style.top=lesson.kind==='tickets'?`${rail-vehicle.offsetHeight*WHEEL_BOTTOM}px`:'';
  platformSegments.innerHTML=lesson.kind==='tickets'?lesson.platforms.map((t,n)=>n===lesson.selected?`<span data-stop="${n}" style="left:${geometry.markers[n]}%"><b>${n+1}</b></span>`:'').join(''):'';
   const passengers=dialog.querySelector('.content-passengers'),boarding=lesson.phase==='boarding',seated=checkpoint||done||lesson.phase==='departing',waiting=lesson.selected>=0&&lesson.distance>=28;
  const doors=ticketDoorState(lesson);
  queuePath.innerHTML='';
   const visibleFriends=lesson.kind==='tickets';
  const sill=vehicle.offsetTop+vehicle.offsetHeight*DOOR_SILL,boardingGround=boardingGeometry(sill,scene.clientHeight);
  platformSurface.hidden=lesson.kind!=='tickets';platformSurface.style.top=`${boardingGround.platformTop}px`;scene.dataset.platformSide='front';
  const signTop=Math.min(scene.clientHeight-94,Math.max(sill+8,Math.min(scene.clientHeight-150,Math.max(boardingGround.platformTop-12,scene.clientHeight*.72))))-36;stations.style.setProperty('--sign-top',`${signTop}px`);
  if(lesson.kind==='tickets'&&!done&&!checkpoint&&lesson.phase!=='departing'){
   const groundY=scene.clientHeight*.98,stepY=boardingGround.platformTop+3;
   queuePath.innerHTML=`<path d="M 10 ${groundY} H ${geometry.door/100*scene.clientWidth} V ${stepY}"/>`;
   queuePath.setAttribute('viewBox',`0 0 ${scene.clientWidth} ${scene.clientHeight}`);
   scene.dataset.signGround=String(signTop+89);
  }
  bridge.dataset.side='front';bridge.hidden=doors.step===0;bridge.style.cssText=`--boarding-step-height:${boardingGround.stepHeight}px;left:${(geometry.door-15)*scene.clientWidth/100}px;top:${sill-2}px;width:${scene.clientWidth*.30}px;transform:translateY(${(1-doors.step)*-18}px) scaleY(${doors.step});`;
   seats.innerHTML=visibleFriends?[0,1,2].map(n=>{const state=queueFrame(lesson.boardTime,n,seated);return state.seated?`<div class="ticket-seated" data-friend="${n}" data-entering="false" style="left:${geometry.reverse?100-(13+n*21)-16:13+n*21}%">${image(`art/content-r33/passenger-${n+1}-seated.png`,t('{name}已入座',{name:tx(PASSENGER_NAMES[n])}))}<b>${tx(PASSENGER_NAMES[n])}</b></div>`:'';}).join(''):'';
  passengers.innerHTML=visibleFriends?[0,1,2].map(n=>{const state=queueFrame(lesson.boardTime,n,seated);if(state.seated)return '';const thresholdBottom=(scene.clientHeight-vehicle.offsetTop-vehicle.offsetHeight*DOOR_SILL)/scene.clientHeight*100;const pos=queuePosition(geometry.door,n,state.progress,thresholdBottom,scene.clientWidth,scene.clientHeight,vehicle.offsetHeight,lesson.stage);const choose=playing||boarding&&doorMode==='awaiting',tag=choose?'button':'div';if(playing){pos.x=22+n*28;pos.bottom=4;}return `<${tag} ${choose?`${!playing&&n!==lesson.boardingIndex?'disabled':''} data-passenger="${n}" aria-label="${t('選{name}',{name:tx(PASSENGER_NAMES[n])})}" aria-pressed="${(playing?(lesson.previewPassenger||0):lesson.chosenPassenger)===n}"`:""} class="boarding-friend" data-decision="${playing}" data-friend="${n}" data-active="${boarding&&doorMode==='boarding'&&lesson.boardingIndex===n}" data-current="${boarding&&doorMode==='awaiting'&&lesson.boardingIndex===n}" data-progress="${state.progress.toFixed(2)}" data-surface="${pos.surface}" data-entering="${state.progress>=.72}" style="--name-bottom:${Math.min(54,vehicle.offsetHeight*.56)+3}px;--rider-width:32px;--rider-height:${Math.min(54,vehicle.offsetHeight*.56)-10*Math.max(0,Math.min(1,(state.progress-.58)/.14))}px;left:${pos.x}%;bottom:${pos.bottom}%;height:78px;width:60px">${image(`art/r5/passenger-${n+1}-${reduced?0:state.pose}.png`,t('{name}沿月台走進車門',{name:tx(PASSENGER_NAMES[n])}))}${choose?`<i class="r30-hand-ticket">${shape(lesson.target)}</i>`:''}<b>${choose&&boarding&&lesson.boardingIndex===n?t('輪到{name}',{name:tx(PASSENGER_NAMES[n])}):(choose?'&#8595; ':'')+tx(PASSENGER_NAMES[n])}</b></${tag}>`;}).join(''):'';
  landing.hidden=true;landing.dataset.surface=queueFrame(lesson.boardTime,lesson.boardingIndex).progress>=.82?'aisle':'threshold';landing.style.cssText=`left:${geometry.door}%;top:${sill-2}px`;landing.innerHTML='<span>'+t(landing.dataset.surface==='aisle'?'→ 走道':'Ⅱ 門檻')+'</span>';
  const doorOpen=doors.open;
  vehicle.dataset.doors=String(doorOpen>0);vehicle.style.setProperty('--door-open',String(doorOpen));
  scene.dataset.doorState=doors.state;scene.dataset.step=String(doors.step);
  const statusButton=dialog.querySelector('[data-action=status] span');if(boarding&&statusButton)statusButton.textContent=tx(boardingCue(lesson).label);
  ticketZoom.hidden=true;ticketZoom.replaceChildren();
  cabin.hidden=!(lesson.kind==='tickets'&&boarding&&['awaiting','boarding','retract','retract-ready','retracting','close-ready','closing','closed'].includes(doorMode));
  scene.dataset.cabin=String(!cabin.hidden);


  if(!ticketZoom.hidden){const names=PASSENGER_NAMES;ticketZoom.innerHTML=`<strong>${tx(doorMode==='awaiting'?'點朋友，邀請上車':doorMode==='boarding'?fill('{name}正在上車',{name:PASSENGER_NAMES[lesson.boardingIndex]}):doorMode==='closed'?'門關好了':boardingCue(lesson).label)}</strong><div class="ticket-closeup-world"><div class="zoom-train">${image('art/content-r3/train-side.webp')}</div><div class="zoom-door" style="--door-open:${doors.open}"><i></i><i></i></div><div class="zoom-paving"></div><div class="zoom-step" ${doors.step===0?'hidden':''} style="transform:translateX(${(1-doors.step)*45}px) scaleX(${doors.step})"></div>${[0,1,2].map(n=>{const state=queueFrame(lesson.boardTime,n,false),p=state.progress;if(!state.inside&&n!==lesson.boardingIndex)return '';if(state.inside)return `<div class="zoom-seat" data-zoom-seat="${n}" style="left:${12+n*46}px">${image(`art/r5/passenger-${n+1}-0.png`,t('{name}已入座',{name:tx(names[n])}))}</div>`;return `<div class="zoom-friend" data-zoom-friend="${n}" data-progress="${p.toFixed(2)}" style="left:${202-(45+n*18)*(1-Math.min(1,p/.58))}px;bottom:${15+26*Math.min(1,p/.58)}px">${image(`art/r5/passenger-${n+1}-${reduced?0:state.pose}.png`,t('{name}跨過門檻',{name:tx(names[n])}))}<b>${n+1} ${tx(names[n])}</b></div>`;}).join('')}</div>`;}
  for(const name of seats.querySelectorAll('b')){const b=name.getBoundingClientRect(),s=scene.getBoundingClientRect();name.hidden=b.left<s.left+2||b.right>s.right-2;}
  const seatCount=boardingScene(lesson).filter(f=>f.seated).length,entering=boarding&&doorMode==='boarding'?1:0;counts.innerHTML=visibleFriends?'<span>'+t('已入座 {n}/3 人',{n:seatCount})+'</span>':'';
  arrival.innerHTML=lesson.kind==='tickets'&&(done||checkpoint)?image('art/r8/coach-safe-window.png',t('阿路陪大家旅行'))+'<span>'+t('大家坐好了！')+'<br>'+t('一起去旅行')+'</span>':'';
  const finaleKey=done?lesson.kind:'';if(finale.dataset.key!==finaleKey){finale.dataset.key=finaleKey;finale.innerHTML=done&&lesson.kind==='crossing'?image('art/content-r11/crossing-complete.webp',t(ending.crossing)):done&&lesson.kind==='cake'?image('art/content-r16/cake-delivery.webp',t('完整三層蛋糕送到同三位朋友的桌上')):'';}
  if((done||checkpoint)&&!dialog.dataset.saved){dialog.dataset.saved='yes';persist();playChime('finish',{muted:readSettings().muted});}
  const hold=holdFeedback(lesson);holdReason.textContent=tx(hold.reason);holdReason.hidden=true;holdReason.dataset.state=hold.state;
  scene.dataset.semanticStatus=lesson.kind==='cake'?view.status:lesson.kind==='crossing'?crossCue.text:currentHint;scene.dataset.stateText=view?.text||'';scene.dataset.stateTitle=view?.title||'';scene.dataset.nextAction=lesson.kind==='cake'?cue.action:lesson.kind==='crossing'?crossCue.action:boarding?boardingCue(lesson).action:'';scene.dataset.holdState=hold.state;scene.dataset.holdProgress=hold.progress.toFixed(3);scene.dataset.recheckTime=String(lesson.recheckTime);
  if(lesson.kind==='tickets'&&lesson.doorStage==='boarding'){const label=dialog.querySelector('[data-action=escort] span');if(label)label.textContent=tx(boardingCue(lesson).label);}
  closeup.dataset.upright=String(view?.fill===100);
  for(const b of dialog.querySelectorAll('#content-controls [data-action]')){
   if(lesson.kind==='cake')b.dataset.needed=String(playing&&b.dataset.action===cue.action);
   if(lesson.kind==='crossing')b.dataset.needed=String(playing&&lesson.showHint&&b.dataset.action===crossCue.action);
   if(lesson.kind==='tickets'&&b.dataset.action==='escort')b.dataset.needed='true';
   if(lesson.kind!=='cake'&&!lesson.showHint&&b.dataset.needed==='true')b.dataset.needed='false';
   if(b.dataset.hold){let ring=b.querySelector('.hold-progress');if(!ring){b.insertAdjacentHTML('beforeend','<svg class="hold-progress" viewBox="0 0 48 48" aria-label="'+t('按住進度')+'"><circle cx="24" cy="24" r="21"/><circle class="hold-fill" cx="24" cy="24" r="21" pathLength="100"/></svg>');ring=b.querySelector('.hold-progress');}ring.style.setProperty('--hold-progress',String(hold.progress*100));ring.setAttribute('aria-label',t('按住進度 {n}%',{n:Math.round(hold.progress*100)}));b.dataset.progressState=hold.state;}
   if(lesson.kind==='crossing'&&playing&&lesson.canDepart){b.dataset.needed=String(b.dataset.action==='depart');b.disabled=b.dataset.action!=='depart'&&b.dataset.action!=='listen';}
  }
  if(lesson.kind==='crossing'){const y=Number((view.player.laneY*100).toFixed(1));exitPath.innerHTML=`<path d="M50 96 V85"/><path d="M72 ${y} H94"/><path d="M90 ${y-1.5} L94 ${y} 90 ${y+1.5}"/>`;panorama.prepend(exitPath);}
  exitPath.toggleAttribute('hidden',lesson.kind!=='crossing'||!view.route);
  if(lesson.kind==='crossing'){lookout.hidden=true;dialog.querySelector('.content-scene-cue').textContent=tx(view.title);for(const side of ['left','right']){const b=dialog.querySelector(`[data-action=look-${side}]`);if(b)b.dataset.checked=String(view.sides[side].confirmed);}}
  scene.dataset.hintLevel=String(lesson.hintLevel);scene.dataset.forceTarget=String(lesson.forceTarget);scene.dataset.forceLag=String(lesson.forceLag);scene.dataset.recoveryRate=String(lesson.recoveryRate);scene.dataset.trafficConfirmed=String(lesson.trafficConfirmed);scene.dataset.trafficSource=lesson.trafficSource;scene.dataset.lookSequence=lesson.lookSequence.join(',');scene.dataset.escortGate=String(lesson.escortGate);scene.dataset.escortGateReleased=String(lesson.escortGateReleased);scene.dataset.restReady=String(lesson.restReady);scene.dataset.visited=(lesson.visited||[]).join(',');
  stageCards.hidden=!ready;
  if(ready){const preview=(kind,i,seed)=>{const v=new ContentLesson(kind,{stage:i,layoutSeed:seed});return kind==='cake'?`<div class="r30-route-preview"><img class="r32-road-preview" src="${appUrl(roadPicture(v,true).path)}" style="scale:${roadPicture(v,true).mirror?-1:1} 1" alt="${tx(previewCondition(v,seed,i))}">${i===0?'<svg viewBox="0 0 50 30"><path d="M3 26L46 4M35 4h11v11" fill="none" stroke="currentColor" stroke-width="5"/></svg>':i===2?icon('brake'):''}${i===1?curve(v.bend<0?'left':'right')+curve(v.bend<0?'right':'left'):curve(v.bend<0?'left':'right')}<i style="rotate:${-v.bend*16}deg">${image('art/content-r1/cake.png',t('彎外側蛋糕傾斜'))}</i></div>`:kind==='crossing'?`<div class="r30-traffic-preview" data-source="${v.trafficSource}">${image('art/content-r29/traffic-car.webp','','r32-preview-car')}<b>${v.trafficSource==='left'?'→':'←'}</b></div><div class="r30-order">${v.crossingOrder.map(w=>image(waitingArt(w),friendName(w))).join('<i>→</i>')}</div>`:shape(v.target);};stageCards.innerHTML=[0,1,2].map(i=>`<button data-stage-choice="${i}" aria-pressed="${i===lesson.stage}"><b>${i+1}・${tx(stageBrief(lesson,i))}</b><div class="r30-card-condition">${preview(lesson.kind,i,lesson.layoutSeed)}</div><span>${t({cake:['慢慢上坡','兩邊都要轉','停好再出灣'],crossing:['看兩邊再等','新車來重看','出發前確認'],tickets:['形色都相同','形色都相同','形色都相同']}[lesson.kind][i])}</span>${lesson.previousSeed===undefined?'':`<div class="r30-replay-change" aria-label="${t('上次到這次')}"><div data-attempt="previous"><strong>${t('↶ 上次')}</strong>${preview(lesson.kind,i,lesson.previousSeed)}<small>✓ ${t(lesson.kind==='cake'?'送到':lesson.kind==='crossing'?'重看1次':'3人入座')}</small></div><div data-attempt="current"><strong>${t('這次・換了')}</strong>${preview(lesson.kind,i,lesson.layoutSeed)}</div></div>`}</button>`).join('');}

  speedReadout.hidden=true;
  if(lesson.kind==='cake'&&playing){force.querySelector('.force-readout')?.insertAdjacentHTML('beforeend',`<span class="r28-speed-inline">${view.speedText}</span>`);miniature.style.setProperty('--roof-cake-fit',String(Math.max(.5,Math.min(.95,roadView.clientHeight/300))));}
  sideView.hidden=lesson.kind!=='crossing'||!['playing','departing'].includes(lesson.phase);
  dialog.dataset.compact=scene.dataset.compact;
  if(!sideView.hidden){sideView.classList.add('r30-side-views');sideView.innerHTML=['left','right'].map(side=>{const v=view.sides[side];return `<section data-side="${side}" data-observed="${v.observed}" data-stale="${v.stale}" data-focus="${lesson.focus===side}" data-car="${v.car}" data-confirmed="${v.confirmed}"><b>${t(side==='left'?'← 左邊':'右邊 →')}・${tx(v.road)}</b><div class="r32-road-thumb" data-observed="${v.observed}" data-motion="${view.traffic.motion}" data-lane="${view.traffic.lane}" style="--thumb-x:${Math.max(8,Math.min(92,view.traffic.x))}%;--thumb-heading:${view.traffic.heading==='right'?1:-1}">${v.car?image('art/content-r29/traffic-car.webp',t(view.traffic.yielding?'車在線前等待':'該側來車')):''}<span>${tx(v.check)}</span></div></section>`;}).join('');}

  docked.hidden=lesson.kind!=='tickets'||lesson.selected<0||lesson.distance<28||!lesson.matched;
  docked.innerHTML=docked.hidden?'':`<span>${t('{n} 號月台 ✓',{n:lesson.selected+1})}</span>${shape(lesson.target)}<span>${t('車票相同')}</span>`;
  if(lesson.kind==='cake')for(const b of dialog.querySelectorAll('[data-action^="recover-"]'))b.dataset.available=String(lesson.recoveryActive);
  if(lesson.kind==='tickets')for(const b of dialog.querySelectorAll('[data-platform]')){const t=lesson.platforms[Number(b.dataset.platform)];b.dataset.reduced=String(lesson.hintLevel===2&&t.shape!==lesson.target.shape);}
  if(lesson.kind==='crossing'&&depart)for(const path of depart.querySelectorAll('svg path'))path.setAttribute('stroke','#1479b8');
  departNote.hidden=true;departNote.textContent='';
  if(depart){depart.setAttribute('aria-describedby','content-hint');depart.querySelector('span').textContent=t('出發');depart.setAttribute('aria-label',t(lesson.canDepart?'出發':'試著出發'));}
  miniature.style.setProperty('--lean-angle',String(angle));
  scene.dataset.steering=String(!!lesson.input.left||!!lesson.input.right);scene.dataset.steadying=String(!!lesson.input['recover-left']||!!lesson.input['recover-right']);
  scene.dataset.standStillTime=String(lesson.standStillTime||0);scene.dataset.escortWaiting=String(!!lesson.escortWaiting);scene.dataset.escortStable=String(lesson.escortStable||0);scene.dataset.escortStop=String(lesson.escortStop||0);scene.dataset.escortBump=String(lesson.escortBump||0);
  if(lesson.kind==='cake'){
   for(const b of dialog.querySelectorAll('[data-action^="recover-"]'))if(!b.querySelector('.steady-icon'))b.querySelector('svg:not(.hold-progress)').outerHTML=`<div class="steady-icon">${image('art/content-r29/steady-cake.webp',t('雙手扶蛋糕'))}${curve(b.dataset.action==='recover-left'?'left':'right')}</div>`;
   if(lesson.bayStopped&&lesson.restReady&&!lesson.bayRestarted){const go=dialog.querySelector('[data-action=go]');if(go){go.dataset.needed='true';go.querySelector('span').textContent=t('按住出灣');}}
  }
  if(lesson.kind==='tickets'&&lesson.doorStage==='boarding'){
   const b=dialog.querySelector('[data-action=escort]'),paused=hold.state==='paused';
   if(b){b.querySelector('svg:not(.hold-progress)').outerHTML=pressHand(false);b.dataset.tutorial=String(!lesson.holdGuideSeen&&!reduced);b.dataset.progressState=paused?'paused':'holding';}
  }

  magnify.hidden=lesson.kind!=='cake'||!playing;magnify.textContent=t(lesson.hideMagnifier?'看特寫':'收起特寫');
  if(lesson.kind==='cake'){
   roadView.style.setProperty('--r32-road-image',`url("${appUrl(view.roadArt.path)}")`);roadView.style.setProperty('--r32-road-pan',(-lesson.distance*.35)+'px');roadView.dataset.mirrored=String(view.mirrored);roadView.style.setProperty('--bay-pan',view.bayPan+'%');mainRoad.style.backgroundImage=`url("${appUrl('art/content-r19/cake-bends.webp')}")`;mainRoad.style.translate=`0 ${-view.bayExit*14}px`;mainRoad.style.scale=`${view.mirrored?-1:1} 1`;scene.dataset.bayExit=String(view.bayExit);scene.dataset.roofShift=String(view.roofShift);miniature.style.setProperty('--roof-slide',view.roofShift+'px');roadView.style.setProperty('--road-mirror',view.mirrored?'-1':'1');
   scene.dataset.slide=view.shift.toFixed(2);scene.dataset.edge=String(view.edge);
   for(const stack of [closeup,miniature])stack.querySelector('.cake-rigid').style.setProperty('--tray-slide',view.shift+'px');
   for(const b of dialog.querySelectorAll('#content-controls [data-action]'))if(lesson.practice)b.dataset.needed='false';
   correctionLegend.hidden=!!lesson.practice;correction.hidden=!!lesson.practice;
  }
  if(lesson.kind==='crossing'){
   stopLine.hidden=!view.stop.visible;stopLine.style.cssText=`left:${view.stop.x}%;top:${view.stop.top}%;height:${view.stop.height}%;`;traffic.dataset.lane=view.traffic.lane;traffic.dataset.motion=view.traffic.motion;traffic.dataset.yielding=String(view.traffic.yielding);traffic.querySelector('b').textContent=view.traffic.yielding?t('停在線前等'):tx('來車'+view.traffic.motion);
   traffic.style.setProperty('--label-shift',Math.max(46,Math.min(scene.clientWidth-46,view.traffic.x*scene.clientWidth/100))-view.traffic.x*scene.clientWidth/100+'px');scene.dataset.trafficX=view.traffic.x.toFixed(2);scene.dataset.trafficMotion=view.traffic.motion;
  }
  renderR35({g:lesson,view,dialog,scene,miniature,closeup,cabin,sideView,image,shape});
  renderR39({g:lesson,view,dialog,scene,miniature,closeup});
  renderR40({g:lesson,view,scene,miniature,cabin});
  renderR41({g:lesson,view,dialog,scene,sideView});
  renderR42({g:lesson,view,dialog,scene,miniature,closeup});
  renderR43({g:lesson,cabin,scene,image});
  laneDirection.hidden=true;laneDirection.textContent=trafficPose.heading==='right'?'→':'←';laneDirection.style.cssText=`left:${trafficPose.source==='left'?2:87}%;top:${CROSSING_ROADS[lesson.stage].center+6}%;`;
 }
 function release(){lesson?.release();dialog.querySelectorAll('[data-hold]').forEach(b=>b.setAttribute('aria-pressed','false'));}
 function bindHolds(){dialog.querySelectorAll('[data-hold]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();if(e.pointerType==='touch')touchHoldClick=true;b.setPointerCapture(e.pointerId);if(lesson&&!lesson.paused){if(b.disabled)return;lesson.hint='';lesson.input[b.dataset.action]=true;b.setAttribute('aria-pressed','true');}});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>{if(lesson)lesson.input[b.dataset.action]=false;b.setAttribute('aria-pressed','false');render();});b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();lesson.input[b.dataset.action]=true;}});b.addEventListener('keyup',()=>{lesson.input[b.dataset.action]=false;});});}
 function loop(now){if(!dialog.open||!lesson)return;lesson.update(last?Math.min((now-last)/1000,.05):0);last=now;if(now-drawAt>(lesson.recoveryActive||lesson.kind==='tickets'&&lesson.doorStage==='boarding'?15:80)){render();drawAt=now;}raf=requestAnimationFrame(loop);}
 function pick(){cancelAnimationFrame(raf);void stopNativeSpeech();lesson=null;phase='';$('picker').hidden=false;$('play').hidden=true;$('rest').hidden=true;$('pause').hidden=true;dialog.dataset.kind='';pickerText();}
 function pickerText(){$('title').textContent=t('海岸實作課');dialog.querySelectorAll('[data-record]').forEach(el=>{const r=records()[el.dataset.record],state=r?.completed?'completed':r?.started||r?.stage>0?'started':'new';el.textContent=state==='completed'?t('✓ 已完成・一起完成了！'):state==='started'?t('進行中・第 {n} 站',{n:Math.min((r.stage||0)+1,3)}):t('未開始');el.closest('button').dataset.state=state;});}
 function start(kind,replay=false){const saved=records()[kind]||{},seed=replay?{layoutSeed:((saved.layoutSeed||0)+1)%6}:saved;lesson=new ContentLesson(kind,seed,{freshObservation:true,visualDeparture:true,releaseRecovery:true,observeTraffic:true,manualDoors:true,visualDelivery:true,strictTurns:true});if(replay)lesson.previousSeed=saved.layoutSeed||0;lesson.balancePractice=kind==='cake';lesson.boardingRate=.10;lesson.boardingEnd=1.65;phase='';dialog.dataset.saved='';$('picker').hidden=true;$('play').hidden=false;$('rest').hidden=true;$('pause').hidden=false;last=0;spoken='';saveNote('');render();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);}
 function restProgress(){$('rest-progress').textContent=t('{title}・第 {n}／3 站',{title:lessonTitle(lesson.kind),n:lesson.stage+1});}
 function pause(){if(!lesson||lesson.paused)return;lesson.pause();render();persist();restProgress(); $('rest').hidden=false;$('play').hidden=true;void stopNativeSpeech();}
 function close(){if(lesson)persist();release();cancelAnimationFrame(raf);void stopNativeSpeech();dialog.close();opener.focus();}
 dialog.addEventListener('pointerdown',e=>{if(!e.target.closest('[data-hold]'))touchHoldClick=false;unlockCelebrationAudio();},{passive:true});
 opener.onclick=()=>{pick();dialog.showModal();};$('back').onclick=close;$('leave').onclick=close;$('pause').onclick=pause;$('resume').onclick=()=>{lesson.paused=false;$('rest').hidden=true;$('play').hidden=false;last=0;spoken='';render();announce($('hint').textContent);};
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('click',e=>{if(e.pointerType==='touch'&&touchHoldClick){touchHoldClick=false;return;}const entry=e.target.closest('[data-content]');if(entry){start(entry.dataset.content);return;}if(!lesson)return;const stage=e.target.closest('[data-stage-choice]');if(stage){lesson.chooseStage(Number(stage.dataset.stageChoice));render();return;}const rider=e.target.closest('[data-passenger]');if(rider){if(lesson.phase==='playing')lesson.previewPassenger=Number(rider.dataset.passenger);else lesson.choosePassenger(Number(rider.dataset.passenger));phase='';render();return;}const friend=e.target.closest('[data-friend-request]');if(friend){lesson.requestFriend(friend.dataset.friendRequest);render();return;}const platform=e.target.closest('[data-platform]');if(platform){lesson.select(Number(platform.dataset.platform));render();return;}const b=e.target.closest('[data-action]');if(!b||b.dataset.hold)return;const a=b.dataset.action;lesson.hint='';if(a==='begin'||a==='practice'){lesson.practice=a==='practice';lesson.begin();persist();}if(a==='magnify')lesson.hideMagnifier=!lesson.hideMagnifier;if(a==='next'){lesson.next();dialog.dataset.saved='';}if(a==='replay'){start(lesson.kind,true);return;}if(a==='picker'){pick();return;}if(a==='look-left'||a==='look-right')lesson.look(a.slice(5));if(a==='depart')lesson.depart();if(a==='door')lesson.door();if(a==='board')lesson.boardFriend();if(a==='retract')lesson.retractStep();if(a==='close-door')lesson.closeDoor();if(a==='train-depart')lesson.departTrain();if(a==='listen'){lesson.askHint();announce($('hint').textContent,true,true);}render();});
 addEventListener('blur',()=>{if(dialog.open)pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)pause();});
 registerGameLifecycle({getState:()=>({paused:!dialog.open||!lesson||lesson.paused,completed:lesson?.completed}),pause});
 // R50: fixed words of the dialog switch in place; the live lesson redraws in the new language.
 bindLocalized(dialog);
 onLanguageChange(()=>{homeProgress();if(!dialog.open)return;if(!lesson){pickerText();return;}phase='';stations.dataset.key='';finale.dataset.key='';$('save').textContent=t(saveKey);render();if(lesson.paused)restProgress();});
}

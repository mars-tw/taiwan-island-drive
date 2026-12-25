import './safety.css';
import {artImage} from './art-refresh.js';
import {createSafetyScene} from './safety-scene.js';
import {SafetyLesson,SAFETY_STOPS,createSafetyStorage} from './safety-lesson.js';
import {registerGameLifecycle,speakNative,stopNativeSpeech} from './native.js';
import {readSettings} from './settings.js';
import {t,bindLocalized,onLanguageChange} from './i18n.js';

export function installSafetyLesson() {
  const opener=document.getElementById('safety-start');if(!opener)return;
  const store=createSafetyStorage();let lesson,previous=0,raf=0,lastDraw=0,visible=false,said='';
  const dialog=document.createElement('dialog');dialog.id='safety-lesson';
  dialog.setAttribute('aria-labelledby','safety-title');
  dialog.innerHTML=`<header class="safety-header"><button id="safety-back">回大廳</button><span>島嶼觀察簿</span><button id="safety-pause">暫停</button></header>
    <div class="safety-route" aria-label="三站學習進度"><span>公路</span><span>月台</span><span>跑道</span></div>
    <section class="safety-main"><div class="safety-scene"><div class="safety-view" id="safety-view" aria-hidden="true"></div><div class="safety-scene-caption">交通觀察課</div><div class="safety-signal"><strong id="safety-signal"></strong><span id="safety-detail"></span><progress id="safety-meter" max="4" value="0" aria-label="觀察等候進度"></progress></div></div>
    <div class="safety-work"><p id="safety-step"></p><h2 id="safety-title"></h2><p id="safety-rule"></p><p id="safety-hint" role="status" aria-live="polite"></p>
    <div class="safety-controls"><button id="safety-begin">開始這一站</button><button id="safety-brake">按住煞車</button><button id="safety-door"></button><button id="safety-wait">等一等</button><button id="safety-depart">確認出發</button><button id="safety-next">下一站</button><button id="safety-replay">再練一次</button><button id="safety-finish">帶著觀察章回大廳</button></div>
    <p id="safety-save"></p></div></section>
    <section id="safety-paused" hidden><h2>休息一下</h2><p>燈號和車子都停下來等你。</p><button id="safety-resume">繼續觀察</button><button id="safety-leave">回大廳</button></section>`;
  document.body.append(dialog);
  const coach=artImage('coach','阿路教練：再聽一次','safety-coach');coach.setAttribute('role','button');coach.tabIndex=0;dialog.querySelector('.safety-work').prepend(coach);
  bindLocalized(dialog); // R50: fixed words switch with the language; render() redraws the rest.
  const $=id=>dialog.querySelector(`#safety-${id}`);
  const drawScene=createSafetyScene($('view'));let sceneAt=0; // R54：場景跟著課程動，畫面裡看得到該停、該看哪裡
  function updateOpener(){const n=store.read().completed;opener.textContent=n===3?t('安全觀察章：再練一次'):n?t('接著觀察：第 {n} 站',{n:n+1}):t('第一課：停、看、再出發');}
  // 這一課以前從頭到尾沒有聲音。進到新的一站先唸規則，之後提示一換就唸；點阿路可以再聽一次。
  function nextStep(){
    const {phase,stage}=lesson;
    if(phase==='intro')return [['tap','#safety-begin']];
    if(phase==='checkpoint')return [['tap','#safety-next']];
    if(phase==='done')return [['tap','#safety-finish']];
    if(lesson.ready)return [['look','#safety-view'],['tap','#safety-depart']];
    if(stage<2&&lesson.speed>0)return [['look','#safety-view'],['hold','#safety-brake']];
    if(stage===1&&(!lesson.doors||lesson.boarded))return [['look','#safety-view'],['tap',lesson.boarded&&!lesson.doors?'#safety-depart':'#safety-door']];
    return stage===2?[['look','#safety-view'],['tap',lesson.clear?'#safety-depart':'#safety-wait']]:[['look','#safety-view']];
  }
  function narrate(force=false){
    if(!visible||!lesson||lesson.paused)return;
    const starting=['intro','done'].includes(lesson.phase),text=`${starting?`${$('title').textContent} ${$('rule').textContent} `:''}${$('hint').textContent}`;
    if(text===said&&!force)return;said=text;
    if(!readSettings().muted)void speakNative(text,{rate:.83,pitch:1.08,help:nextStep,asked:force});
  }
  // 橫放時阿路會收起來，所以點旁邊的說明文字也可以再聽一次。
  dialog.querySelector('.safety-work').addEventListener('click',event=>{if(!event.target.closest('button'))narrate(true);});
  coach.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();narrate(true);}};
  function render(){
    if(!lesson)return;
    const info=SAFETY_STOPS[lesson.stage],playing=lesson.phase==='playing',done=lesson.phase==='done',checkpoint=lesson.phase==='checkpoint';
    dialog.dataset.transport=info.mode;dialog.dataset.phase=lesson.phase;
    const now=performance.now();drawScene(lesson,info,sceneAt?Math.min(.12,(now-sceneAt)/1000):0);sceneAt=now;
    $('step').textContent=done?t('三站都完成！安全觀察章'):t('第 {n} 站／共 3 站',{n:lesson.stage+1});
    $('title').textContent=t(done?'會等候，也會確認！':info.name);
    $('rule').textContent=t(done?'把「先停穩、看清楚、再出發」帶進接下來的旅程。':info.rule);
    $('signal').textContent=t(done?'安全觀察章':lesson.stage===0?(lesson.speed>0?'先停下來':lesson.clear?'綠燈 · 路口空了':'紅燈 · 路上有車和人'):lesson.stage===1?(lesson.speed>0?'火車還在動':lesson.doors?(lesson.boarded?'朋友上車了':'朋友上車中'):(lesson.boarded?'車門已關好':'停穩了 · 可以開門')):(lesson.clear?'跑道空了':'跑道上有飛機'));
    $('detail').textContent=done?t('公路、月台、跑道，都看清楚了。'):t(lesson.stage===0?(lesson.speed>0?'車子還在動。先停好，再看紅綠燈。':lesson.clear?'燈綠了，路上也沒有車和人。':'停好了。看紅綠燈，也看路上還有沒有車和人。'):lesson.stage===1?(lesson.speed>0?'火車還在動，朋友先站在黃線後面。':lesson.doors?(lesson.boarded?'大家都上車了，記得關門。':'車門開著，等大家慢慢上車。'):(lesson.boarded?'門關好了，可以出發。':'火車停好了，朋友在等開門。')):lesson.clear?'前面的飛機走了，跑道空空的。':'前面還有一架飛機，先等它走。');
    $('meter').value=lesson.observed;
    $('hint').textContent=t(lesson.message||(lesson.paused?'先休息一下。':checkpoint?'這一站過關，記下來囉！':lesson.phase==='intro'?'準備好了就按「開始這一站」。':done?'可以回大廳開汽車、火車或飛機。':lesson.ready?'都看清楚了，可以出發囉！':lesson.stage<2&&lesson.speed>0?'按住煞車，停好再放開。':lesson.stage===0?'先不要動，等車和人都過去。':lesson.stage===1?(lesson.boarded?'關好車門再出發。':lesson.doors?'車門開著，等朋友上車。':'點開門接客。'):'點「等一等」，看前面的飛機走了沒。'));
    const shown={begin:lesson.phase==='intro',brake:playing&&lesson.stage<2,door:playing&&lesson.stage===1,wait:playing&&lesson.stage===2,depart:playing,next:checkpoint,replay:done,finish:done};
    for(const [id,show] of Object.entries(shown))$(id).hidden=!show;
    $('door').textContent=t(lesson.doors?'關好車門':'開門接客');
    $('brake').setAttribute('aria-pressed',String(lesson.braking));
    $('pause').hidden=done||checkpoint||lesson.phase==='intro';
    $('paused').hidden=!lesson.paused;
    $('save').textContent=t(store.saved?'每過一站都會記下來。玩到一半離開，這一站會重新來。':'這次沒辦法存起來，關掉以後可能要重新玩。');
    [...dialog.querySelectorAll('.safety-route span')].forEach((el,index)=>{el.classList.toggle('stamped',index<lesson.completed);el.setAttribute('aria-current',String(index===lesson.stage));});
    narrate();
  }
  function pause(){if(!visible||!lesson||lesson.phase!=='playing')return;lesson.pause();void stopNativeSpeech();said='';render();$('resume').focus();}
  function close(){lesson?.pause();visible=false;said='';void stopNativeSpeech();cancelAnimationFrame(raf);dialog.close();updateOpener();opener.focus();}
  function frame(now){if(!visible)return;lesson.tick(previous?(now-previous)/1000:0);previous=now;if(now-lastDraw>80){render();lastDraw=now;}raf=requestAnimationFrame(frame);}
  opener.onclick=()=>{const header=dialog.querySelector('.safety-header');if(!header.classList.contains('academy-nav')){const pauseButton=$('pause');header.classList.add('academy-nav');header.replaceChildren(...[...document.querySelectorAll('body>.academy-nav>a')].map(e=>e.cloneNode(true)),pauseButton);const original=document.querySelector('body>.academy-nav [data-open-passport]'),studentButton=original.cloneNode(true);studentButton.onclick=()=>{pause();original.click();};header.append(studentButton);header.querySelector('a').id='safety-back';header.querySelector('a').onclick=e=>{e.preventDefault();close();};}lesson=new SafetyLesson({...store.read(),checkpoint:value=>{store.save(value);updateOpener();}});visible=true;previous=0;said='';dialog.showModal();render();raf=requestAnimationFrame(frame);$('begin').hidden?$('replay').focus():$('begin').focus();};
  for(const [id,action] of Object.entries({begin:'begin',next:'next',replay:'replay',wait:'wait',depart:'depart'}))$(id).onclick=()=>{lesson.act(action);render();if(action==='next'||action==='replay')$('begin').focus();};
  $('door').onclick=()=>{lesson.act(lesson.doors?'close':'open');render();};
  const brake=$('brake');
  brake.onpointerdown=event=>{if(event.button!==0)return;event.preventDefault();brake.setPointerCapture(event.pointerId);lesson.act('brake');render();};
  function release(){lesson?.act('release');render();}
  for(const event of ['pointerup','pointercancel','lostpointercapture'])brake.addEventListener(event,release);
  brake.onkeydown=event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();lesson.act('brake');render();}};
  brake.onkeyup=event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();release();}};
  brake.onblur=release;
  $('pause').onclick=pause;$('resume').onclick=()=>{lesson.resume();previous=0;render();$('pause').focus();};
  for(const id of ['back','leave','finish'])$(id).onclick=close;
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  addEventListener('pagehide',()=>{lesson?.pause();cancelAnimationFrame(raf);});
  registerGameLifecycle({getState:()=>({paused:!visible||lesson?.paused!==false,completed:lesson?.phase==='done'}),pause});
  updateOpener();
  onLanguageChange(()=>{updateOpener();render();});
}

import './academy.css';
import './dispatch-guide.css';
import {artImage} from '../../shared/art-refresh.js';
import {readAcademy,performDispatch} from '../../shared/academy.js';
import {dispatchMarkup} from '../../games/math/dispatch.js';
import {dispatchGuide,carriageAction} from './dispatch-guide.js';
import {studentSaved} from '../../shared/student-save.js';
import {roomLevel} from '../../games/math/room-store.js';
import {t,getLanguage} from '../../shared/i18n.js';

function shortcut(action, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'dispatch-touch';
  button.dataset.dispatchHit = action;
  button.setAttribute('aria-label', label);
  return button;
}

export function drawAnswers(dialog, small) {
  for (const button of dialog.querySelectorAll('[data-dispatch^="answer:"]')) {
    const n = Number(button.dataset.dispatch.slice(7));
    button.setAttribute('aria-label', button.textContent);
    button.textContent = String(n);
    if (!small || !n) continue;
    const stars = document.createElement('span');
    stars.className = 'dispatch-stars';
    stars.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < n; i++) stars.append(artImage('badge'));
    button.append(stars);
  }
}

// 整頁只接一次 click，圖片和外層按鈕不各送一次。換頁前的按鈕不能再寫入。
export function bindDispatch(dialog, onAction) {
  dialog.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !dialog.contains(button) || button.disabled || dialog.dataset.inTransit || dialog.dataset.phase === 'done') return;
    const action = button.dataset.dispatchHit || button.dataset.dispatch;
    if (action) onAction(action, button.dataset.friend);
  });
}

/** 開一班車。做完三步叫 onDone()。 */
export function openDispatch({ root, guide: showHint, done: onDone }, sfx){
  const dialog=document.createElement('dialog');dialog.id='math-lesson';dialog.setAttribute('aria-label',t('拆合車廂調度台'));root.append(dialog);
  let cast=null, lastCue='';
  function render(previous=new Map(),action='',from=''){
    const {dispatch}=readAcademy(), q=dispatch.active, {phase}=q;
    const retry=from===phase && (action==='check' || action.startsWith('answer:'));
    const {total,title,cue,nextStep}=dispatchGuide(dispatch,getLanguage(),retry);
    delete dialog.dataset.inTransit;
    dialog.innerHTML=dispatchMarkup(dispatch);
    dialog.lang=getLanguage()==='en'?'en':'zh-Hant';
    dialog.querySelectorAll('.dispatch-wheels').forEach(wheels => wheels.remove());
    dialog.dataset.phase=phase;
    dialog.dataset.classSize=q.level;
    dialog.querySelector('#dispatch-title').textContent=title;
    if(!cast||cast.front.length!==q.front||cast.rear.length!==q.rear||cast.front.length+cast.rear.length+cast.queue.length!==total)cast={front:Array.from({length:q.front},(_,i)=>i),rear:Array.from({length:q.rear},(_,i)=>q.front+i),queue:Array.from({length:total-q.front-q.rear},(_,i)=>q.front+q.rear+i)};
    const passenger=(id,seated=true)=>{const figure=document.createElement('span');figure.className='passenger-figure';figure.dataset.passenger=id;figure.append(artImage(`passenger-${id%6+1}-0`,'',seated?'passenger-face':'passenger-wait'),artImage(`passenger-${id%6+1}-1`,'','passenger-step'));return figure;};
    for(const side of ['front','rear'])dialog.querySelectorAll(`.dispatch-carriage.${side} .occupied`).forEach((seat,index)=>seat.replaceChildren(passenger(cast[side][index])));
    dialog.querySelectorAll('.dispatch-carriage').forEach((carriage,i)=>{
      const side=i?'rear':'front', move=carriageAction(q,side);
      const shell=artImage(i?'carriage-orange':'carriage-blue','','carriage-shell');
      carriage.append(shell);
      carriage.style.setProperty('--rows',Math.max(1,Math.ceil(q[side]/5)));
      if(move) carriage.append(shortcut(move, dialog.querySelector(`[data-dispatch="${move}"]`).textContent));
    });
    const body=dialog.querySelector('.dispatch-body'),equation=dialog.querySelector('.dispatch-equation'),train=dialog.querySelector('.dispatch-train');
    if(phase==='load'){
      equation.textContent=t('{n}／{total} 位朋友上車',{n:q.front,total});
      if(retry) {
        const left=total-q.front;
        dialog.querySelector('#dispatch-title').textContent=getLanguage()==='en' ? left+' still waiting' : '還有 '+left+' 位在等車';
      }
    }
    if(['split','subtract'].includes(phase))body.insertBefore(equation,train);
    if(phase==='load'){
      const queue=document.createElement('div');
      queue.className='platform-queue';
      queue.setAttribute('aria-label',t('月台等車的朋友'));
      for(const id of cast.queue){
        const button=shortcut('add',t('上車 1 人'));
        button.dataset.friend=String(id);
        button.append(passenger(id,false));
        queue.append(button);
      }
      body.insertBefore(queue,train);
    }
    if (phase !== 'done') {
      // 讓月台上的小貓每送一位乘客就往前走。座位和移動中的人仍由同一張調度單更新。
      const platform=document.createElement('div');
      platform.className='dispatch-platform';
      platform.setAttribute('aria-hidden','true');
      platform.innerHTML='<span class="yard-flowers"></span><span class="yard-bench"></span><span class="yard-cat"></span>';
      const cat=platform.lastElementChild;
      const at=70 - 46*(q.front+q.rear)/total;
      cat.style.left=at+'%';
      body.append(platform);
      if (['add','remove'].includes(action) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const goBack=action==='remove';
        cat.classList.add('walking');
        if(goBack)cat.classList.add('returning');
        const stride=(goBack?-1:1)*46/total;
        cat.animate([{left:(at+stride)+'%'},{left:at+'%'}],{duration:700,easing:'ease-in-out'});
      }
    }
    if(phase==='subtract') drawAnswers(dialog,q.level==='small');
    dialog.querySelector('.dispatch-top').remove();
    if(phase==='done'){
      // 舞台自動發貼紙、回車廂，這段時間不再顯示無法按的「再開一班」。
      dialog.querySelector('.dispatch-controls').hidden=true;
      train.replaceWith(artImage('train-platform','','departure-train'));
      equation.textContent=`${total} － ${q.rear} ＝ ${q.front}`;
    }
    const note=document.createElement('p');note.className='math-save';note.setAttribute('role','status');note.hidden=studentSaved();note.textContent=t(studentSaved()?'學生證記下來囉！':'這次無法儲存，關閉後可能不會保留。');dialog.querySelector('.dispatch-body').append(note);
    if(!studentSaved()){note.classList.add('save-failed');const completed=dialog.querySelector('.dispatch-completed');if(completed)completed.textContent=t('已完成 {n} 班調度；本次尚未儲存。',{n:dispatch.completed});}
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      // An overlay lets the same child walk through the aisle above both window frames.
      // The duplicate is presentation only; seated identity/count and lesson state never change.
      if(['add','remove','to-rear','to-front'].includes(action))dialog.querySelectorAll('[data-passenger]').forEach(figure=>{
        const old=previous.get(figure.dataset.passenger),now=figure.getBoundingClientRect();
        if(!old||Math.abs(old.x-now.x)+Math.abs(old.y-now.y)<3)return;
        const origin=dialog.getBoundingClientRect(),ghost=figure.cloneNode(true);ghost.removeAttribute('data-passenger');ghost.dataset.movingPassenger=figure.dataset.passenger;ghost.className='passenger-figure passenger-transit is-walking';ghost.setAttribute('aria-hidden','true');ghost.querySelectorAll('.passenger-face').forEach(e=>e.classList.remove('passenger-face'));
        Object.assign(ghost.style,{left:`${now.x-origin.x-dialog.clientLeft}px`,top:`${now.y-origin.y-dialog.clientTop}px`,width:`${now.width}px`,height:`${now.height}px`});dialog.append(ghost);figure.style.visibility='hidden';
        const dx=old.x-now.x,dy=old.y-now.y,vertical=['to-rear','to-front'].includes(action)&&Math.abs(dy)>80;
        const track=train.getBoundingClientRect(),aisle=track.right-track.width*.06-7-now.x-now.width/2;
        const frames=vertical?[{transform:`translate(${dx}px,${dy}px)`},{transform:`translate(${aisle}px,${dy}px)`,offset:.28},{transform:`translate(${aisle}px,0)`,offset:.72},{transform:'translate(0,0)'}]:[{transform:`translate(${dx}px,${dy}px)`},{transform:'translate(0,0)'}];
        ghost.dataset.path=vertical?'carriage-aisle':'boarding';const motion=ghost.animate(frames,{duration:700,easing:'ease-in-out'});
        motion.onfinish=()=>{figure.style.visibility='';ghost.remove();};
      });
      if(phase==='subtract'&&action==='check')dialog.querySelector('.dispatch-carriage.rear').animate([{transform:'translateX(-24px)'},{transform:'translateX(0)'}],{duration:650,easing:'ease-out'});
    }
    const moving=[...dialog.querySelectorAll('.passenger-transit')];
    if(moving.length){
      const settledText=equation.textContent;equation.textContent=t('朋友正在上車／換車廂…');dialog.dataset.inTransit='true';
      const active=[...dialog.querySelectorAll('button:not(:disabled)')];active.forEach(b=>b.disabled=true);
      Promise.all(moving.flatMap(e=>e.getAnimations().map(a=>a.finished.catch(()=>{})))).then(()=>{if(!equation.isConnected)return;equation.textContent=settledText;delete dialog.dataset.inTransit;active.forEach(b=>b.disabled=false);});
    }
    if(['add','remove','to-front','to-rear'].includes(action))sfx.play('snap');
    if(!nextStep)return;
    const target=()=>dialog.querySelector(`[data-dispatch-hit="${nextStep}"]`)
      || dialog.querySelector(`[data-dispatch="${nextStep}"]`);
    // 先讓孩子自己數，答錯或停下來才用顏色或小手指向答案。
    if(phase!=='subtract'||retry)dialog.querySelector(`[data-dispatch="${nextStep}"]`)?.classList.add('next-step');
    if(cue!==lastCue||retry)showHint(cue,target);
    lastCue=cue;
  }
  bindDispatch(dialog,(action,friend)=>{
    const before=readAcademy().dispatch;
    const rects=new Map([...dialog.querySelectorAll('[data-passenger]')].map(e=>[e.dataset.passenger,e.getBoundingClientRect()]));
    const r=performDispatch(action,roomLevel()),next=r.state.active;
    if(action==='add'&&next.front>before.active.front){
      const index=cast.queue.indexOf(Number(friend));
      cast.front.push(cast.queue.splice(Math.max(0,index),1)[0]);
    }
    if(action==='remove'&&next.front<before.active.front)cast.queue.unshift(cast.front.pop());
    if(action==='to-rear'&&next.rear>before.active.rear)cast.rear.push(cast.front.pop());
    if(action==='to-front'&&next.front>before.active.front)cast.front.push(cast.rear.pop());
    render(rects,action,before.active.phase);
    if(r.state.completed>before.completed)onDone();
  });
  if(!performDispatch('start',roomLevel(),{skipIntro:true}).state.active)return null;
  render();dialog.show();return dialog;
}

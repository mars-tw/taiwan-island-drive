// Screen coordinates: right is positive roll and dragging up commands a climb.
// In world space the trainer faces +Z, so its starboard wing lies at -X.
import {clamp,wrap} from './physics.js';

export function axes(x,y){
  const len=Math.hypot(x,y);
  if(!Number.isFinite(len)||len<.105)return {roll:0,pitch:0};
  const gain=Math.min(1,(len-.105)/.895)/len;
  return {roll:x*gain,pitch:-y*gain};
}
export function steerChild(p,state,controls,stick,dt){
  if(!stick||p.returning||['parked','stopping','landing'].includes(p.stage))return controls;
  const {roll,pitch}=stick;
  if(state.grounded || p.stage==='rotating' || p.stage==='accelerating'){
    // Stay aligned on the runway. Remember only the latest, bounded departure turn.
    p.queuedTurn=roll*.46;
    return controls;
  }
  p.targetHeading=wrap(state.heading+roll*.62);
  p.turnRemaining=1.3;
  p.turnDirection=Math.sign(roll);
  const wish=roll*.44;
  controls.roll=clamp((wish-state.bank)*2.7-.5*state.rollRate+state.bank*.4,-.82,.82);
  controls.rudder=clamp(roll*.16,-.16,.16);
  if(p.stage!=='climbing' && Math.abs(pitch)>.08){
    const floor=p.terrainClearance?p.targetAltitude:100;
    const rate=state.position.y<floor+8&&pitch<0?0:pitch*7;
    p.touchAltitude=clamp((p.touchAltitude??state.position.y)+rate*dt,floor,1400);
    controls.pitch=clamp((rate-state.velocity.y)*.057+(p.touchAltitude-state.position.y)*.007,-.22,.32);
    if(rate>0)controls.throttle=Math.max(controls.throttle,.88);
  }
  return controls;
}
export function mountChildStick(game,voice,translate){
  const pad=document.getElementById('child-action');
  const pilot=()=>game.guidance?.pilot;
  const keys=[document.getElementById('child-left'),pad,document.getElementById('child-right')];
  let down;
  const release=(e,abort=false)=>{
    if(!down || (e.pointerId!==undefined && down.id!==e.pointerId))return;
    const held=down;
    down=null;
    const p=pilot();
    const s=game.state;
    const short=!held.dragged&&performance.now()-held.at<220;
    game.childStick=null;
    pad.style.removeProperty('--bank');
    pad.style.removeProperty('--climb');
    held.el.classList.remove('steering');
    if(held.el.hasPointerCapture(held.id))held.el.releasePointerCapture(held.id);
    if(!p)return;
    if(game.mode!=='playing'||abort){
      p.turnRemaining=0;p.queuedTurn=0;p.turnDirection=0;p.targetHeading=s.heading;
      delete p.touchAltitude;return;
    }
    if(short&&held.direction){
      if(s.grounded)p.queuedTurn=0;
      else p.targetHeading=s.heading;
      p.turnRemaining=0;
      game.childTurn(held.direction);
    }else if(short&&!held.direction){
      if(p.returning||!p.active)game.childControl();
      else {p.turnRemaining=0;p.queuedTurn=0;p.targetHeading=s.heading;voice('straight',true);}
    }else if(!s.grounded){
      p.targetHeading=s.heading;
      p.turnRemaining=1.2;p.turnDirection=0;
      if(p.touchAltitude!=null)p.targetAltitude=p.touchAltitude;
    }
    delete p.touchAltitude;
  };
  const move=e=>{
    if(!down||down.id!==e.pointerId)return;
    const dx=e.clientX-down.x,dy=e.clientY-down.y;
    if(Math.hypot(dx,dy)>5)down.dragged=true;
    const input=down.direction?{roll:down.direction,pitch:0}:axes(dx/45,dy/35);
    game.childStick=input;
    pad.style.setProperty('--bank',input.roll*28+'deg');
    pad.style.setProperty('--climb',-input.pitch*10+'px');
  };
  keys.forEach((el,i)=>{
    const direction=i-1;
    el.onpointerdown=e=>{
      if(down||game.mode!=='playing'||!game.preschool||e.button>0)return;
      e.preventDefault();
      if(direction && pilot()?.returning)game.childControl();
      if(!pilot()?.active)game.childControl();
      down={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),el,direction,dragged:false};
      el.setPointerCapture(e.pointerId);el.classList.add('steering');move(e);
      if(direction)voice(direction<0?'left':'right');
    };
    el.onpointermove=move;
    el.onpointerup=e=>release(e);
    el.onpointercancel=e=>release(e,true);
    el.onlostpointercapture=e=>release(e,true);
    el.onclick=e=>{
      if(e.detail!==0||game.mode!=='playing')return;
      if(direction)game.childTurn(direction);else game.childControl();
    };
  });
  addEventListener('blur',()=>release({},true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release({},true)});
  document.getElementById('pause').addEventListener('click',()=>release({},true),true);
  pad.setAttribute('aria-label',translate('按住滑動，往上爬升，左右轉彎'));
}

import { readSettings } from '../../shared/settings.js';
import {steerChild} from './touch-pilot.js';
import { FlightWorld } from './world.js';
import { FlightAudio } from './audio.js';
import { createState,stepPhysics,snapshot } from './physics.js';
import { newMission,updateMission,missionView,finishAtHome } from './mission.js';
import { PATIENCE,createCatchUp,createStickEase,turnBack,advanceReturn } from './catch-up.js';
import { AIRCRAFT,LESSONS } from './config.js';
import { createChildPilot,startChildPilot,tapChildTurn,startReturnHome,cancelReturnHome,updateChildPilot,createFlightInitialState } from './child-pilot.js';
function pilotOf(game){return game.guidance.pilot||(game.guidance.pilot=createChildPilot(game.state));}
// 每一趟自己的幫手：星星飛過來、手的力道放輕。
function helpersOf(game){return game.helpers||(game.helpers={catchUp:createCatchUp(),ease:createStickEase()});}
export class FlightGame {
 constructor(canvas,onFrame){
  this.world=new FlightWorld(canvas);this.audio=new FlightAudio();this.controls={pitch:0,roll:0,rudder:0,throttle:0,flaps:0,brake:0};this.keys=new Set();this.mode='menu';this.lesson='takeoff';this.plane='trainer';this.map='coast';this.assist=readSettings().childMode;this.preschool=readSettings().childMode;this.audio.muted=readSettings().muted;this.state=createState();this.guidance={rotate:false,navigate:false,land:false,pilot:createChildPilot(this.state)};this.mission=newMission(this.lesson,this.map);this.onFrame=onFrame;this.last=performance.now();this.accumulator=0;this.bind();requestAnimationFrame(t=>this.frame(t));
 }
 bind(){
  addEventListener('resize',()=>this.world.resize());
  addEventListener('keydown',e=>{
   if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&this.mode!=='menu')e.preventDefault();
   if(e.target.matches('input,select'))return;this.keys.add(e.code);if(e.repeat)return;
   if(this.preschool&&this.mode==='playing'&&['ArrowLeft','KeyA','ArrowRight','KeyD'].includes(e.code))this.childTurn(['ArrowLeft','KeyA'].includes(e.code)?-1:1);
   if(e.code==='KeyF'&&this.mode==='playing')this.controls.flaps=(this.controls.flaps+1)%3;
   if(e.code==='KeyP')this.dropMail();
   if(e.code==='KeyC')this.setView(this.world.view==='chase'?'cockpit':'chase');
   if(e.code==='Escape'&&this.mode!=='menu')this.mode==='paused'?this.resume():this.pause();
   if(e.code==='KeyR'&&this.mode!=='menu')this.onRestart?this.onRestart():this.reset();
  });
  addEventListener('keyup',e=>this.keys.delete(e.code));
  addEventListener('blur',()=>{this.keys.clear();this.controls.pitch=0;this.controls.roll=0;this.controls.rudder=0;if(this.mode==='playing')this.pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.mode==='playing')this.pause();});
 }
 start(lesson=this.lesson,options={}){
  if(typeof lesson==='object'){options=lesson;lesson=options.lesson||'takeoff';}
  this.lesson=LESSONS[lesson]?lesson:'takeoff';this.plane=options.plane||this.plane;this.assist=options.assist??this.assist;this.preschool=options.preschool??this.preschool;this.map=options.map||this.map;
  this.childStick=null;this.missionOptions={targets:options.targets};this.world.setMap(this.map);this.world.setPlane?.(this.plane);this.state=createFlightInitialState(this.lesson,this.preschool);this.guidance={rotate:false,navigate:false,land:false,pilot:createChildPilot(this.state)};this.mission=newMission(this.lesson,this.map,this.missionOptions);this.helpers=null;
  Object.assign(this.controls,{pitch:0,roll:0,rudder:0,throttle:this.state.throttle,flaps:this.state.flaps,brake:0});this.effectiveControls={...this.controls};this.keys.clear();this.mode='playing';this.accumulator=0;this.world.setView(this.world.view);this.audio.start();return this.getState();
 }
 reset(){return this.start(this.lesson,this.missionOptions);}
 pause(){this.childStick=null;if(this.mode==='playing')this.mode='paused';this.audio.update(this.state,false);return this.getState();}
 resume(){if(this.mode==='paused')this.mode='playing';this.keys.clear();this.audio.start();return this.getState();}
 menu(){this.childStick=null;this.mode='menu';this.keys.clear();this.state=createState();this.guidance={rotate:false,navigate:false,land:false,pilot:createChildPilot(this.state)};this.controls.throttle=0;this.audio.update(this.state,false);}
 setView(v){this.world.setView(v);}
 useStabilization(){const p=this.guidance.pilot;return this.assist===true||Boolean(p?.active&&(this.preschool||p.returning));}
 getMissionView(){return missionView(this.mission,this.state,this.guidance.pilot);}
 getState(){return {mode:this.mode,lesson:this.lesson,plane:this.plane,map:this.map,assist:this.assist,effectiveAssist:this.useStabilization(),preschool:this.preschool,guidance:structuredClone(this.guidance),pilot:structuredClone(this.guidance.pilot||createChildPilot(this.state)),modelLoaded:this.world.loaded,view:this.world.view,controls:{...this.controls,...this.effectiveControls},mission:this.getMissionView(),...snapshot(this.state)};}
 childControl(){
  const p=pilotOf(this);
  if(this.lesson==='mail'&&this.preschool)this.mission.autoDrop=true;
  // 只有剛往回飛的那兩三秒可以反悔；已經在跑道前面或正在煞停，就讓它停好。
  if(p.returning){if(p.stage==='returning')cancelReturnHome(p,this.state);return p;}
  if(p.active)return p;
  startChildPilot(p,this.state,this.lesson);this.guidance.rotate=['takeoff','free'].includes(this.lesson);this.guidance.navigate=['navigation','treasure','mail','tour'].includes(this.lesson);this.guidance.land=this.lesson==='landing';if(this.lesson==='mail')this.mission.autoDrop=true;return p;
 }
 childTurn(direction){const p=pilotOf(this);if(!Number.isFinite(direction)||direction===0)return p;if(!p.active)startChildPilot(p,this.state,this.lesson);return tapChildTurn(p,this.state,direction);}
 returnHome(){const p=pilotOf(this);if(!p.returning)startReturnHome(p,this.state);this.keys.clear();this.mode='playing';this.audio.start();return this.getState();}
 dropMail(){if(this.lesson==='mail')this.mission.requestDrop=true;}
 terrainAhead(){
  if(typeof this.world?.terrainHeight!=='function')return 0;
  const s=this.state;const heights=[600,1200,2200].map(d=>this.world.terrainHeight(s.position.x-Math.sin(s.heading)*d,s.position.z+Math.cos(s.heading)*d));return Math.max(0,...heights.filter(Number.isFinite));
 }
 input(dt){
  const k=this.keys,s=this.state,p=pilotOf(this),returning=p.returning;
  if(advanceReturn(p,s,dt)&&this.world)this.world.cameraNeedsSnap=true;
  if(!returning)helpersOf(this).catchUp(this.mission,s,dt,{patience:this.preschool?PATIENCE.child:PATIENCE.manual});
  if((this.preschool||p.returning)&&p.active){
   const stick=helpersOf(this).ease(this.childStick,dt),far=this.preschool&&turnBack(p,s);
   const controls=updateChildPilot(p,s,AIRCRAFT[this.plane],this.mission,dt,{terrainAhead:typeof this.terrainAhead==='function'?this.terrainAhead():0});steerChild(p,s,controls,far?null:stick,dt);
   if(returning&&!p.returning&&p.stage==='parked')finishAtHome(this.mission);
   Object.assign(this.controls,{throttle:controls.throttle,flaps:controls.flaps,brake:controls.brake});return controls;
  }
  // Preschool stays parked until its single start action; manual mode keeps all controls.
  if(this.preschool&&s.grounded&&!p.active)return {pitch:0,roll:0,rudder:0,throttle:0,flaps:1,brake:1};
  const value=(pos,neg)=>(k.has(pos)?1:0)-(k.has(neg)?1:0);let pitch=this.controls.pitch,roll=this.controls.roll,rudder=this.controls.rudder;
  if(k.has('ArrowUp')||k.has('ArrowDown')||k.has('KeyW')||k.has('KeyS'))pitch=value('ArrowUp','ArrowDown')+value('KeyW','KeyS');
  if(k.has('ArrowLeft')||k.has('ArrowRight')||k.has('KeyA')||k.has('KeyD'))roll=value('ArrowRight','ArrowLeft')+value('KeyD','KeyA');
  if(k.has('KeyQ')||k.has('KeyE'))rudder=value('KeyE','KeyQ');
  if(k.has('ShiftLeft')||k.has('ShiftRight'))this.controls.throttle=Math.min(1,this.controls.throttle+dt*.35);
  if(k.has('ControlLeft')||k.has('ControlRight'))this.controls.throttle=Math.max(0,this.controls.throttle-dt*.35);
  return {...this.controls,pitch,roll,rudder,brake:k.has('Space')?1:this.controls.brake};
 }
 frame(t){
  if(document.hidden){this.last=t;requestAnimationFrame(time=>this.frame(time));return;}
  const dt=Math.min(.1,(t-this.last)/1000);this.last=t;
  if(this.mode==='playing'){this.accumulator+=dt;while(this.accumulator>=1/120){
   const c=this.input(1/120);this.effectiveControls=c;stepPhysics(this.state,c,AIRCRAFT[this.plane],1/120,{assist:this.useStabilization(),onRunway:this.world.onRunway(this.state.position)});
   const p=this.guidance.pilot;updateMission(this.mission,this.state,1/120,{progressPaused:p?.returning});this.accumulator-=1/120;
   if((this.mission.complete||this.mission.retry||this.mission.home)&&!p?.returning){this.mode='result';break;}
  }}
  this.audio.update(this.state,this.mode==='playing');if(this.mode==='playing'||this.world.cameraNeedsSnap||this.renderMode!==this.mode){
   this.world.render(this.state,this.getMissionView(),dt,this.mode==='menu',this.effectiveControls||this.controls);
   this.renderMode=this.mode;
  }this.onFrame?.(this.getState());requestAnimationFrame(time=>this.frame(time));
 }
}

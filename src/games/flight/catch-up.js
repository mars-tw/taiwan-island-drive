// 怎麼飛都飛得完。以前助飛轉彎要五百公尺寬，星星只有一百多公尺大，飛偏了就一直繞著它打轉，永遠碰不到。
// 這裡只搬「目標在哪裡」和「手的力道」，過關和計分仍然全部由 mission.js 決定。
import { predictedMailImpact } from './mission.js';

export const PATIENCE={child:3,manual:15};       // 幾秒沒有更靠近，目標就自己過來
const HOPS=[320,230,140,120],GLIDE=.9,SOFT_EDGE=13500;

/** 每一步叫一次。星星、圓圈、郵箱會滑到飛機前面；風景搬不動，改成看得到的範圍變大。 */
export function createCatchUp(){
 let index=-1,best=Infinity,wait=0,hops=0,glide=null;
 return (m,s,dt,{patience=PATIENCE.child}={})=>{
  const target=m.targets?.[m.passed];
  if(!target||m.complete||m.retry||m.activeParcel||s.grounded)return false;
  if(m.passed!==index){index=m.passed;best=Infinity;wait=0;hops=0;glide=null;}
  if(glide){
   glide.time+=dt;const k=Math.min(1,glide.time/GLIDE),ease=k*k*(3-2*k),end=landingSpot(m,s,target,glide.hop);
   for(const axis of ['x','y','z'])target[axis]=glide.from[axis]+(end[axis]-glide.from[axis])*ease;
   if(k===1){glide=null;best=Infinity;wait=0;}
   return true;
  }
  const distance=Math.hypot(s.position.x-target.x,s.position.z-target.z);
  if(distance<best-1){best=distance;wait=0;return false;}
  wait+=dt;if(wait<patience)return false;
  wait=0;best=Infinity;hops++;
  if(m.mode==='tour'){target.radius+=250*Math.min(4,hops);return true;}
  if(m.mode==='mail')m.easyDrop=true;             // 飛得高、機翼還斜著，也照樣投得下去
  if(hops===1)m.events.push({id:++m.eventSequence,type:'came',label:target.label,time:s.time});
  if(m.events.length>8)m.events.shift();
  target.moved=true;glide={time:0,hop:hops,from:{x:target.x,y:target.y,z:target.z}};return true;
 };
}
/** 第幾次過來就停在多近的地方；第五次以後直接飛到飛機身上，保證碰得到。 */
function landingSpot(m,s,target,hop){
 const reach=HOPS[hop-1]??0,forward={x:-Math.sin(s.heading),z:Math.cos(s.heading)};
 if(m.mode==='mail'){const drop=predictedMailImpact(s),extra=reach?reach*.35:0;return {x:drop.x+forward.x*extra,y:target.y,z:drop.z+forward.z*extra};}
 return {x:s.position.x+forward.x*reach,y:s.position.y,z:s.position.z+forward.z*reach};
}

/** 手一直往同一邊推超過六秒，力道降到四成五，不會一直原地打轉。 */
export function createStickEase(){
 let side=0,held=0;
 return (stick,dt)=>{
  if(!stick||Math.abs(stick.roll)<=.3){side=0;held=0;return stick;}
  held=Math.sign(stick.roll)===side?held+dt:0;side=Math.sign(stick.roll);
  return held>6?{...stick,roll:stick.roll*.45}:stick;
 };
}

/** 幼兒模式飛得太遠，機頭會自己慢慢轉回小島，不會撞到地圖邊緣變成「再試一次」。 */
export function turnBack(p,s){
 const far=Math.max(Math.abs(s.position.x),Math.abs(s.position.z));
 if(!p.active||p.returning||far<(p.turningBack?SOFT_EDGE-1500:SOFT_EDGE)){p.turningBack=false;return false;}
 p.turningBack=true;p.turnRemaining=0;p.targetHeading=Math.atan2(s.position.x,900-s.position.z);return true;
}

// ---------- 返航 ----------
// 以前要繞機場一大圈，五分半鐘才停好。現在往回飛兩三秒，雲飄過來，雲散開就在跑道前面，自己降落停好。
export const RETURN={cloud:1.7,hop:2.4,clear:3};
/** 每一步叫一次；回傳 true 的那一步，飛機換到了跑道前面。 */
export function advanceReturn(p,s,dt){
 if(!p.returning){p.cloud=false;return false;}
 p.returnTime=(p.returnTime||0)+dt;p.cloud=p.returnTime>=RETURN.cloud&&p.returnTime<RETURN.clear&&!['stopping','parked'].includes(p.stage);
 if(p.stage!=='returning'||p.returnTime<RETURN.hop)return false;
 Object.assign(s,{position:{x:0,y:22,z:-330},velocity:{x:0,y:-1.8,z:31},heading:0,pitch:-.02,bank:0,pitchRate:0,rollRate:0,yawRate:0,airspeed:31,throttle:.22,flaps:2,brake:0,grounded:false,everAirborne:true,touchdown:null,hardLanding:false,stall:false});
 p.stage='landing';p.throttle=.22;p.returnIndex=p.returnRoute.length;p.turnRemaining=0;p.targetHeading=0;return true;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {axes,steerChild} from '../../src/games/flight/touch-pilot.js';
import {createFlightInitialState,createChildPilot,startChildPilot,updateChildPilot} from '../../src/games/flight/child-pilot.js';
import {AIRCRAFT} from '../../src/games/flight/config.js';
import {stepPhysics} from '../../src/games/flight/physics.js';
import {newMission} from '../../src/games/flight/mission.js';
function fly(stick,mode='navigation',frames=240){
 const state=createFlightInitialState(mode,true),pilot=createChildPilot(state);
 const mission=newMission(mode,'coast'),plane=AIRCRAFT.trainer,dt=1/120;
 startChildPilot(pilot,state,mode);
 for(let i=0;i<frames;i++){
   const c=updateChildPilot(pilot,state,plane,mission,dt);
   steerChild(pilot,state,c,stick,dt);
   stepPhysics(state,c,plane,dt,{assist:true,onRunway:true});
 }
 return {state,pilot};
}
test('stick ignores drift, normalizes diagonal input, up climbs',()=>{
 assert.deepEqual(axes(.02,-.03),{roll:0,pitch:0});
 const v=axes(1,-1);assert.ok(v.pitch>0&&v.roll>0&&Math.hypot(v.roll,v.pitch)<=1);
 assert.deepEqual(axes(NaN,1),{roll:0,pitch:0});
 const up=fly(axes(0,-1)),down=fly(axes(0,1));
 assert.ok(up.state.pitch>down.state.pitch&&up.state.position.y>down.state.position.y);
});
test('left and right agree with the camera and real bank and heading',()=>{
 for(const direction of [-1,1]){
   const {state:s}=fly(axes(direction,0));
   assert.ok(s.bank*direction>.1 && s.heading*direction>.02 && s.position.x*direction<0);
 }
});
test('holding a turn at takeoff queues a bounded turn without leaving the runway',()=>{
 const {state,pilot}=fly(axes(1,0),'takeoff',90);
 assert.ok(state.grounded && Math.abs(state.position.x)<2 && pilot.queuedTurn>0);
});
test('automatic landing ignores manual drag while on approach',()=>{
 const a=fly(null,'landing',100),b=fly(axes(-1,1),'landing',100);
 assert.deepEqual(a.state,b.state);
});

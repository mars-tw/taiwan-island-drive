import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTrip, choose, validTrip, ageBand } from '../../src/games/math/island-route.js';
import { createRound, act, currentQuestion } from '../../src/games/math/room-play.js';
import { keepNumberRound, readNumberRound } from '../../src/games/math/number-resume.js';
import { numberScene } from '../../src/games/math/number-scenes.js';
import { seededRandom } from '../../src/games/math/engine.js';
test('Every age can finish, resume mid-bridge and earn one star per trip',()=>{
  for (const level of Object.keys(ageBand)) for(let done=0;done<6;done++) {
    const s=newTrip(level,done);
    assert.ok(validTrip(s));
    if(!done) assert.equal(choose(s,0),'retry');
    for(let i=Number(!done);i<ageBand[level]+2;i++) choose(s,i);
    assert.equal(s.stage,1);
    assert.equal(choose(s,s.length-1),'retry');
    const next=JSON.parse(JSON.stringify(s));
    assert.equal(choose(next,next.length),'next');
    assert.equal(choose(next,next.signal-1),'retry');
    assert.equal(choose(next,next.signal),'complete');
    assert.equal(choose(next,next.signal),'ignored');
    assert.equal(next.done,done+1);
    assert.ok(validTrip(next));assert.ok(!validTrip({...next,stage:9}));
  }
});
test('360 opening numbers have progressive hints, a counting action and independent saves',()=>{
  for (const game of ['empty-seats','bag-drop','ticket-sum','missing-car']) for(const level of Object.keys(ageBand)){
    for(let seed=1;seed<=30;seed++){
      const r=createRound({game,level,rng:seededRandom(seed)}),q=currentQuestion(r);
      const wrong={type:'answer',value:q.choices.find(n=>n!==q.answer)};
      const messages = new Set([act(r,wrong).message,act(r,wrong).message,act(r,wrong).message]);
      assert.equal(messages.size,3);assert.equal(r.solved,false);
      assert.equal(act(r,{type:'count-step'}).kind,'counted');
      assert.match(numberScene(q,false,r),/count-step/);
      keepNumberRound(r);
      const saved=readNumberRound(game,level);assert.equal(saved.attempts,3);
      assert.deepEqual(currentQuestion(saved),q);assert.equal(saved.countStep,1);
      assert.equal(act(saved,{type:'answer',value:q.answer}).kind,'correct');
      act(saved,{type:'next'});assert.equal(saved.attempts,0);assert.equal(saved.countStep,0);
    }
  }
  assert.ok(readNumberRound('ticket-sum','small'));
});

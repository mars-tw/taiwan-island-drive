// 海岸實作課沿用正式存檔和物理規則。短按啟動一段動作，到下一個決定點會自行放開。
import {ContentLesson} from './content-r35.js';
import {cakeView,crossingView,boardingScene,roadPicture} from './content-r35-scene.js';
import { boardingSceneR43 } from './content-r43-scene.js';
import { readStudent, updateStudentSection } from './student-save.js';
import { line, say } from './content-r55-ui.js';

export { cakeView, crossingView, roadPicture };
export const passengers = g => g.escortWaiting ? boardingSceneR43(g) : boardingScene(g);
const records = () => readStudent().sections.contentR1 || {};
const matchIndex = g => g.platforms.findIndex(p => p.color === g.target.color && p.shape === g.target.shape);
export { say };

export function startLesson(kind, saved = records()[kind] || {}) {
  const seed = saved.completed ? { layoutSeed: ((saved.layoutSeed || 0) + 1) % 6 } : saved;
  const g = new ContentLesson(kind, seed, {
    freshObservation: true, visualDeparture: true, releaseRecovery: true,
    observeTraffic: true, manualDoors: true, visualDelivery: true, strictTurns: true,
  });
  g.balancePractice = kind === 'cake';
  g.boardingRate = .10;
  g.boardingEnd = 1.65;
  g.begin();
  return g;
}

export function saveLesson(g) {
  const all = records(), before = all[g.kind];
  // 重玩一半離開，不可把之前已完成的章節降回「進行中」。
  if (before?.completed && !g.completed) return;
  const snapshot = g.snapshot();
  if (JSON.stringify(before) !== JSON.stringify(snapshot)) updateStudentSection('contentR1', { ...all, [g.kind]: snapshot });
}

export function cue(g) {
  if (g.phase === 'checkpoint' || g.phase === 'done') return ['wait', line('arrival')];
  if (g.phase === 'departing' || g.phase === 'delivering') return ['wait', line('delivery')];
  if (g.kind === 'cake') {
    const atBay = g.stage === 2 && g.distance >= 47 && !g.bayStopped;
    if (atBay || (g.distance >= 55 && g.speed > 0)) return ['brake', line('stopAtBay')];
    if (g.bayStopped && !g.bayRestarted && !g.restReady) return ['wait', line('steadyCake')];
    // 扶正後等側向力消退才放手。否則前一個彎的慣性會讓「前進／扶正」交替閃現。
    const holding = g.input['recover-left'] || g.input['recover-right'];
    const settling = holding && (Math.abs(g.forceLag) > 1.5 || Math.abs(g.balanceLean) >= .5);
    if (settling || (!g.inBend && Math.abs(g.balanceLean) >= (g.distance >= 55 ? .5 : 4) && (g.distance >= 40 || g.speed === 0))) {
      const left = holding ? g.input['recover-left'] : g.balanceLean > 0;
      return [left ? 'recover-left' : 'recover-right', left ? line('supportLeft') : line('supportRight')];
    }
    if (g.inBend) return g.bend > 0 ? ['right', line('turnRight')] : ['left', line('turnLeft')];
    return ['go', line('drive')];
  }
  if (g.kind === 'crossing') {
    if (g.speed > 0) return ['brake', line('stopCrossing')];
    if (g.canDepart) return ['depart', line('depart')];
    if (g.crossTime > 0 || g.friendConfirmed) return ['wait', line('waitFriends')];
    if (g.trafficActive && (g.staleSide || (g.looked.left && g.looked.right))) return ['wait', line('waitCar')];
    const side = g.staleSide || g.lookSequence.find(s => !g.looked[s]);
    if (side === 'left') return ['look-left', line('lookLeft')];
    if (side === 'right') return ['look-right', line('lookRight')];
    return ['wait', line('waitFriends')];
  }
  if (g.phase === 'playing') {
    if (!g.matched) return ['platform-' + matchIndex(g), line('match')];
    if (g.distance < 28) return ['go', line('go')];
    if (g.speed > 0) return ['brake', line('brake')];
    return ['door', line('open')];
  }
  switch (g.doorStage) {
    case 'awaiting': return ['passenger-' + g.boardingIndex, line('choose')];
    case 'boarding': return ['escort', line('escort')];
    case 'retract-ready': return ['retract', line('retract')];
    case 'close-ready': return ['close-door', line('close')];
    case 'closed': return ['train-depart', line('ready')];
    default: return ['wait', line('wait')];
  }
}

export function act(g, action) {
  if (g.paused || !['playing', 'boarding'].includes(g.phase)) return false;
  const wanted = cue(g)[0];
  if (action.startsWith('platform-') && g.kind === 'tickets' && g.phase === 'playing') {
    g.select(Number(action.at(-1)));
    return g.matched;
  }
  if (action === 'look-left' || action === 'look-right') {
    const side = action.slice(5);
    g.look(side);
    return g.looked[side];
  }
  if (action.startsWith('passenger-')) return g.choosePassenger(Number(action.at(-1))) && g.boardFriend();
  if (action === 'depart') return g.depart();
  if (action === 'brake' && g.phase === 'playing') { g.release(); g.input.brake = true; return true; }
  if (action !== wanted) {
    if (g.kind === 'cake' && g.inBend && ['left','right'].includes(action)) g.wrongTurn(action);
    return false;
  }
  switch (action) {
    case 'door': return g.door();
    case 'retract': return g.retractStep();
    case 'close-door': return g.closeDoor();
    case 'train-depart': return g.departTrain();
    case 'escort': g.input.escort = !g.input.escort; return true;
    case 'go': case 'left': case 'right': case 'recover-left': case 'recover-right':
      g.release();
      g.input[action] = true;
      if (action.startsWith('recover-')) g.input.brake = true;
      return true;
    default: return false;
  }
}

export function advance(g, dt) {
  if (g.paused) return;
  const moving = g.input.go || g.input.left || g.input.right || g.input['recover-left'] || g.input['recover-right'];
  g.update(dt);
  if (g.phase !== 'playing') {
    if (g.doorStage !== 'boarding') g.input.escort = false;
    return;
  }
  if (moving) {
    const next = cue(g)[0];
    if (!g.input[next] || (next === 'brake' && g.input.go)) g.release();
  } else if (g.input.brake && g.speed === 0) g.release();
}

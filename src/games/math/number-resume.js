import { readStudent, updateStudentSection } from '../../shared/student-save.js';
import { LEVELS } from './engine.js';
import { isNumberTrip, numberTasks, NUMBER_TRIPS } from './number-trips.js';
import { createRound, roundGuide } from './room-play.js';

// Rebuild the view from numeric operands. Never inject UI text from storage.
export function hasNumberRound(game,level) {
  return isNumberTrip(game) && !!readStudent().sections.numberPractice?.[level + ':' + game];
}
export function readNumberRound(game, level) {
  if (!isNumberTrip(game) || !Object.hasOwn(LEVELS,level)) return null;
  const record = readStudent().sections.numberPractice?.[level + ':' + game];
  if (!record || !Array.isArray(record.questions)) return null;
  const round = createRound({game, level, rng:() => 0.5});
  if (record.questions.length !== round.questions.length || !Number.isInteger(record.index) ||
      record.index < 0 || record.index >= round.questions.length) return null;
  const max = LEVELS[level].max;
  const bank = numberTasks(game, max);
  for (let i=0; i<record.questions.length; i++) {
    const saved=record.questions[i];
    const task=bank.find(t=>JSON.stringify(t.numbers)===JSON.stringify(saved?.numbers));
    const picks=saved?.choices;
    if (!task || !Array.isArray(picks) || picks.length!==3 || new Set(picks).size!==3 ||
      !picks.every(n=>Number.isInteger(n)&&n>=0&&n<=max) || !picks.includes(task.answer)) return null;
    const {prompt,hint}=NUMBER_TRIPS[game];
    round.questions[i]={game,level,...task,prompt,hint,choices:picks};
  }
  round.index=record.index;
  round.solved=record.solved===true;
  round.attempts=Number.isSafeInteger(record.attempts)&&record.attempts>0?record.attempts:0;
  round.assisted=round.attempts>1;
  round.countStep=Number.isInteger(record.countStep)?Math.min(Math.max(0,record.countStep),round.questions[round.index].answer):0;
  if (round.solved) {
    round.feedback = '完成了！' + roundGuide(round).success;
    round.tone = 'success';
  } else if (round.attempts >= 2) {
    round.feedback = round.countStep && game !== 'missing-car' ? String(round.countStep) : '點一下，一起數';
    round.tone = 'hint';
  }
  return round;
}

export function keepNumberRound(round) {
  if (!round || !isNumberTrip(round.game)) return;
  const data = { ...readStudent().sections.numberPractice };
  const key = round.level + ':' + round.game;
  if (round.finished) delete data[key];
  else data[key]={index:round.index, solved:round.solved, attempts:round.attempts, countStep:round.countStep,
    questions:round.questions.map(({numbers,choices})=>({numbers,choices}))};
  updateStudentSection('numberPractice',data);
}

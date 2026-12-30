import { localWords } from '../../shared/i18n/island-language.js';
import { dispatchLesson } from '../../games/math/dispatch.js';

// 接續中的班次以存檔的年齡與班次為準，和 dispatchAction 用同一張調度單。
export function dispatchGuide({ active, completed }, language = 'zh', retry = false) {
  const { level, phase, front, rear } = active;
  const lesson = dispatchLesson(level, phase === 'done' ? completed - 1 : completed);
  const en = language === 'en';
  const step = (nextStep, title, cue) => ({ nextStep, title: localWords(title, undefined, language), cue: localWords(cue, undefined, language), total: lesson.total });
  const ready = () => step('check', en ? 'All set!' : '坐好了！', en ? 'Tap the glowing right arrow.' : '點發亮的右箭頭。');
  if (phase === 'load') {
    if (front === lesson.total) return ready();
    const left = lesson.total - front;
    const title = retry
      ? (en ? `${left} still waiting` : `還有 ${left} 位在等車`)
      : (en ? 'All aboard!' : '一起上車');
    return step('add', title,
      retry ? (en ? `${left} more to board.` : `還有 ${left} 人，點月台上的朋友。`)
        : (en ? 'Tap a friend to board.' : '點月台上的朋友，請他上車。'));
  }
  if (phase === 'split') {
    if (rear === lesson.rear) return ready();
    const title = en ? `Orange car · ${lesson.rear}` : `橘車坐 ${lesson.rear} 人`;
    return rear < lesson.rear
      ? step('to-rear', title, en ? 'Tap blue to move one to orange.' : '點藍車，送一人到橘車。')
      : step('to-front', title, en ? 'Tap orange to move one back.' : '點橘車，送一人回藍車。');
  }
  if (phase === 'subtract') {
    const title = en ? 'How many in blue?' : '藍車有幾人？';
    const cue = level === 'small'
      ? (en ? 'Count the friends in blue. Match the stars.' : '數數藍車的朋友，選一樣多的星星。')
      : (en ? 'Count the friends in the blue car.' : '數一數藍車有幾人。');
    return step(`answer:${lesson.front}`, title, cue);
  }
  return step(null, en ? 'Off we go!' : '出發囉！', '');
}

// 點乘客和車廂也走原本的動作，每次只傳一個動作給 performDispatch。
export function carriageAction({ phase, front, rear }, side) {
  if (phase !== 'split') return null;
  if (side === 'front' && front > 0) return 'to-rear';
  if (side === 'rear' && rear > 0) return 'to-front';
  return null;
}

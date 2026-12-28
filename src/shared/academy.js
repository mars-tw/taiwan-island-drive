import {readStudent,saveStudent,updateStudentSection} from './student-save.js';
import {dispatchAction,dispatchLesson,normalizeDispatch} from '../games/math/dispatch.js';
export const ACADEMY_CHAPTERS=Object.freeze([
  {id:'math',name:'列車數學課',story:'海風站要接朋友去山海教室。先把同一班乘客裝滿、分車，再算前車帶走幾人。'},
  {id:'train-1',name:'海風站接朋友',story:'拿著調度單，停穩、開門，把朋友接到轉運站。'},
  {id:'car-1',name:'公路送補給',story:'朋友已到轉運站，開車把教室補給帶過海岸公路。'},
  {id:'flight-1',name:'空中找路標',story:'補給送到了，起飛找兩顆星星路標，帶大家找到山海教室。'},
]);
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=9999?n:0;
export function readAcademy(){const a=readStudent().sections.academy||{};return {dispatch:normalizeDispatch(a.dispatch),delivered:count(a.delivered),awarded:count(a.awarded),imported:typeof a.imported==='string'?a.imported:null,archive:typeof a.archive==='string'?a.archive:null};}
export function academySummary(record=readStudent()){
  const a=record.sections.academy||{},ratings=record.sections.passport?.ratings||{};
  const done=[normalizeDispatch(a.dispatch).completed>0,...ACADEMY_CHAPTERS.slice(1).map(c=>!!ratings[c.id])];
  let index=done.findIndex(value=>!value);if(index<0)index=ACADEMY_CHAPTERS.length;
  return {index,done,next:ACADEMY_CHAPTERS[index]||null,passengers:count(a.delivered),badge:index===4,mathBadge:done[0]};
}
const CHILD_TRIPS = {
  'train-1': '開火車接朋友',
  'car-1': '開車送補給',
  'flight-1': '飛上天找星星',
};
export function childAcademyEntry(summary, dispatch) {
  const trip = CHILD_TRIPS[summary.next?.id];
  if (trip) return { title: trip, action: '繼續玩' };
  const phase = dispatch.active?.phase;
  if (summary.badge && (!phase || phase === 'done')) {
    return { title: '再玩列車數學', action: '再玩一次' };
  }
  const title = phase === 'split' ? '幫朋友分車' : phase === 'subtract' ? '數一數有幾人' : '請朋友上車';
  return { title, action: phase ? '繼續玩' : '開始玩' };
}

export function performDispatch(action,level='small',{skipIntro=false}={}){
  const record=readStudent(),a=readAcademy(),previous=a.dispatch.completed;
  let result=dispatchAction(a.dispatch,action,level);
  // A direct child entry and the room use the same lesson. Save just once,
  // after the intro, so a resume never restores an intermediate blank round.
  if (skipIntro && action === 'start' && result.state.active?.phase === 'intro') {
    result = dispatchAction(result.state, 'learn', level);
  }
  a.dispatch=result.state;
  if(result.state.completed>previous){
    const q=dispatchLesson(result.state.active.level,previous);a.delivered=q.front;
    // Imported completion is historical; only newly played dispatches earn stars.
    const rewards=record.sections.rewards||{};
    record.sections.rewards={...rewards,train:Math.min(99999,(Number(rewards.train)||0)+1)};
    a.awarded=Math.min(9999,a.awarded+1);
  }
  record.sections.academy=a;saveStudent(record);return result;
}
export function decodeTrainBackup(text){
  if(typeof text!=='string'||text.length>262144)throw Error('這個檔案太大了，請選「小小列車長」的備份檔。');
  let data;try{data=JSON.parse(text);}catch{throw Error('這個檔案打不開，請選「小小列車長」的備份檔。');}
  if(data?.format!=='taiwan-train-math.backup'||data.version!==1||data.passport?.version!==1||!(data.session===null||typeof data.session==='string'))throw Error('這好像不是「小小列車長」的備份檔，換一個試試看。');
  const dispatch=normalizeDispatch(data.passport.dispatch);
  const raw=data.passport.dispatch;
  if(raw&&(dispatch.completed!==raw.completed||Boolean(dispatch.active)!==Boolean(raw.active)||dispatch.active&&['level','phase','front','rear'].some(k=>dispatch.active[k]!==raw.active[k])))throw Error('備份檔裡的數學進度少了一些，先沒有接回來。');
  return {dispatch,archive:text};
}
export function importTrainBackup(text){
  const decoded=decodeTrainBackup(text),a=readAcademy();
  if(a.dispatch.active&&a.dispatch.active.phase!=='done'&&decoded.dispatch.completed>a.dispatch.completed)throw Error('這一班火車還沒排完。先玩完，再選新的備份檔。');
  // One source identity, max-count merge: repeat backups never mint rewards.
  if(!a.imported&&a.dispatch.completed===0&&!a.dispatch.active)a.dispatch=decoded.dispatch;
  else if(decoded.dispatch.completed>a.dispatch.completed){a.dispatch=decoded.dispatch;}
  a.imported='taiwan-train-math.v1';a.archive=decoded.archive;
  if(a.dispatch.completed&&a.dispatch.active?.phase==='done')a.delivered=a.dispatch.active.front;
  updateStudentSection('academy',a);return a;
}

// One canonical student record. Legacy keys remain compatibility snapshots only.
export const STUDENT_KEY = 'island-transport:student:v2';
const sections = Object.freeze({
  'island-transport:rail-album:v1':'railAlbum',
  'island-transport:passport:v1':'passport', 'island-transport:rewards:v1':'rewards',
  'island-transport:safety:v1':'safety', 'island-transport:settings:v1':'settings',
  'island-drive:preferences':'carPreferences', 'island-drive:records':'carRecords',
  'island-flight-school-record':'flightRecords', 'island-transport:lobby-music:v1':'music',
});
const fresh = () => ({schemaVersion:2,revision:0,sections:{}});
const revisionOf = value => Number.isSafeInteger(value?.revision)&&value.revision>0?value.revision:0;
const clone = value => JSON.parse(JSON.stringify(value));
let memory=fresh(), targetSeen, unsaved=false;
const listeners=new Set();
function target(){try{return globalThis.localStorage||null;}catch{return null;}}
function object(value){return value&&typeof value==='object'&&!Array.isArray(value);}
function parse(text){try{return typeof text==='string'&&text.length<=1048576?JSON.parse(text):null;}catch{return null;}}
export function readStudent(){
  const store=target();
  if(store!==targetSeen){memory=fresh();unsaved=false;targetSeen=store;}
  if(!unsaved&&store)try{
    const value=parse(store.getItem(STUDENT_KEY));
    if(value?.schemaVersion===2&&object(value.sections))memory={schemaVersion:2,revision:revisionOf(value),sections:value.sections};
    else memory=fresh();
    for(const [key,name] of Object.entries(sections)){if(Object.hasOwn(memory.sections,name))continue;const text=store.getItem(key),old=parse(text);if(object(old))memory.sections[name]=old;else if(name==='music'&&['on','off'].includes(text))memory.sections.music=text;}
  }catch{ /* Last valid session survives a denied read. */ }
  return clone(memory);
}
export function saveStudent(value){
  readStudent();
  if(value?.schemaVersion!==2||!object(value.sections))return false;
  // 接回手機備份時，編號要接在備份後面，不然下次會把新的進度當成舊的。
  memory={schemaVersion:2,revision:Math.max(memory.revision,revisionOf(value))+1,sections:clone(value.sections)};
  try {const store=target();if(!store)throw Error('No storage');store.setItem(STUDENT_KEY,JSON.stringify(memory));unsaved=false;}
  catch{unsaved=true;}
  for(const fn of listeners)fn(clone(memory));
  if(typeof window!=='undefined')window.dispatchEvent(new Event('studentchange'));
  return !unsaved;
}
export function updateStudentSection(name,value){const record=readStudent();record.sections[name]=clone(value);return saveStudent(record);}
export const studentSaved=()=>!unsaved&&!!target();
export const subscribeStudent=fn=>{listeners.add(fn);return()=>listeners.delete(fn);};
const filled=record=>object(record?.sections)&&Object.values(record.sections).some(part=>typeof part==='string'?!!part:object(part)&&Object.keys(part).length>0);
/** 值得留一份備份的進度；什麼都還沒玩過就是 null，免得拿空的去蓋掉手機裡的備份。 */
export function studentToKeep(){const record=readStudent();return filled(record)?record:null;}
/**
 * 手機另外留的備份要不要接回來。
 * 備份比較新（網頁存檔不見了，或上次存檔空間滿了沒寫進去）→ 接回來，回傳 true。
 * 空的、壞掉的、比較舊的、一樣新的 → 完全不動現在的進度，回傳 false。
 * 更新版 App 留下的備份 → 看不懂也不動它，回傳 'hold'。
 */
export function restoreStudentIfNewer(value){
  if(Number.isSafeInteger(value?.schemaVersion)&&value.schemaVersion>2)return 'hold';
  if(value?.schemaVersion!==2||!filled(value))return false;
  const current=readStudent();
  let missing=true;try{missing=!target()?.getItem(STUDENT_KEY);}catch{ /* 讀不到就當作不見了 */ }
  if((!missing||unsaved)&&filled(current)&&revisionOf(value)<=current.revision)return false;
  // 備份裡沒有的那幾區，留著現在的，不會因為接回備份少掉任何一塊。
  saveStudent({...value,sections:{...current.sections,...value.sections}});return true;
}
export const progressStorage = {
  getItem(key){const name=sections[key];if(!name)return null;const value=readStudent().sections[name];return name==='music'?(value||null):value?JSON.stringify(value):null;},
  setItem(key,text){const name=sections[key],value=name==='music'?text:parse(text);if(!name||!(object(value)||name==='music'&&['on','off'].includes(value)))throw Error('Invalid progress section');
    const saved=updateStudentSection(name,value);
    // Read-only migration inputs are never removed. Mirrors permit rollback to v1.
    if(saved)try{target()?.setItem(key,name==='music'?value:JSON.stringify(value));}catch{}
    if(!saved)throw Error('Student record could not be persisted');
  },
  removeItem(key){const name=sections[key];if(!name)return;const record=readStudent();delete record.sections[name];saveStudent(record);try{target()?.removeItem(key);}catch{};},
};

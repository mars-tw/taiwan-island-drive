// 手機裡另外留的那份備份：什麼時候接回來、什麼時候寫。畫面不在這裡，所以可以整段拿去測（tests/native/backup-upgrade.test.js）。
import { STUDENT_KEY, studentToKeep, studentSaved, restoreStudentIfNewer, subscribeStudent } from './student-save.js';
import { SETTINGS_KEY, restoreLegacySettings } from './settings.js';
import { LANGUAGE_KEY, getLanguageChoice, hasSavedLanguage, onLanguageChange, restoreLanguageIfMissing } from './i18n.js';

/** 回傳 true 表示進度剛從備份接回來，這一頁要重新開一次。 */
export async function connectBackup(sync) {
  let restored = false;
  await sync({ key: STUDENT_KEY, read: studentToKeep, update: value => { const result = restoreStudentIfNewer(value); restored = result === true; return result; }, subscribe: subscribeStudent });
  // 很舊的版本單獨留過一份設定，只拿來接回，不再寫。
  await sync({ key: SETTINGS_KEY, update: restoreLegacySettings, subscribe: () => () => {} });
  await sync({ key: LANGUAGE_KEY, read: () => hasSavedLanguage() ? { language: getLanguageChoice() } : null, update: restoreLanguageIfMissing, subscribe: fn => onLanguageChange(() => fn({ language: getLanguageChoice() })) });
  return restored && studentSaved();
}

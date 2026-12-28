// 開機：第一格的雲 → 語言、存檔、手機外殼 → 開場 → 小島。整個遊戲只有這一頁。
import './play/stage/stage.css';
import './play/controls/pro.css';
import { createDirector, SCENES } from './play/director.js';
import { installTapGuard } from './shared/tap-guard.js';
import { installPointer, dropFingers, stageTapAt } from './play/stage/input.js';
import { art } from './play/stage/art.js';
import { bus } from './play/bus.js';
import { progress } from './play/progress.js';
import { sfx } from './play/sound/sfx.js';
import { music } from './play/sound/music.js';
import { addLines, voice } from './play/sound/voice.js';
import { warmHaptics } from './play/sound/haptics.js';
import SFX from './play/sound/sfx-list.js';
import { applyLanguage, onLanguageChange } from './shared/i18n.js';
import { appUrl } from './shared/paths.js';
import { initNativeRuntime, isNativeBuild, setNativeShell, syncNativePreferences } from './shared/native.js';
import { subscribeSettings } from './shared/settings.js';
import { connectBackup } from './shared/backup.js';

for (const mod of Object.values(import.meta.glob('./play/voice/lines-*.js', { eager: true }))) addLines(mod.default);
const query = new URLSearchParams(), later = ms => new Promise(done => setTimeout(done, ms));
const root = document.getElementById('app'), director = createDirector(root);

installTapGuard({ stageAt: stageTapAt, busy: () => director.busy });
installPointer(document); applyLanguage(); sfx.init(SFX); music.init(); voice.init({ duck: on => music.duck(on) }); warmHaptics();
onLanguageChange(language => bus.emit('language', language)); subscribeSettings(s => bus.emit('mute', s.muted));
const back = () => director.back(); setNativeShell({ back, background: () => director.background(), foreground: () => director.foreground() });
document.addEventListener('visibilitychange', () => (document.hidden ? director.background() : director.foreground()));
addEventListener('blur', () => { if (!document.hidden && isNativeBuild()) director.background(); }); addEventListener('focus', () => { if (!document.hidden) director.foreground(); });
addEventListener('pagehide', () => director.background());
addEventListener('resize', () => director.layout()); addEventListener('orientationchange', () => director.layout()); globalThis.visualViewport?.addEventListener('resize', () => director.layout());
addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); back(); } else if ((e.key === 'Enter' || e.key === ' ') && e.target?.dataset?.actor) e.preventDefault(); });

/** 手機裡另外留的一份備份：網頁存檔不見了就接回來，之後每次存檔都跟著存一份。 */
async function connectPhone() {
  const lifecycle = initNativeRuntime();
  // 手機外掛個別啟動。即使返回鍵還沒接好，學生證仍可先補備份。
  if (isNativeBuild()) await connectBackup(syncNativePreferences);
  await lifecycle;
}
/** Android 的鏡頭孔由外殼量好傳進來；iPhone 直接用 env()。 */
function cutout(text) { const [l, t, r, b] = String(text || '').split(',').map(n => Number(n) || 0), s = document.documentElement.style; for (const [k, v] of Object.entries({ left: l, top: t, right: r, bottom: b })) s.setProperty(`--sai-${k}`, `${v}px`); director.layout(); }
globalThis.__islandCutout = cutout; try { if (globalThis.IslandShell?.cutout) cutout(globalThis.IslandShell.cutout()); } catch { /* 不是 Android 外殼 */ }
/** 告訴手機外殼第一格畫好了，啟動畫面可以拿掉。 */
function firstFrame() { const first = document.getElementById('first'); if (first) { first.classList.add('off'); setTimeout(() => first.remove(), 200); } try { globalThis.webkit?.messageHandlers?.firstFrame?.postMessage('ready'); globalThis.IslandShell?.ready?.(); } catch { /* 網頁版沒有外殼 */ } }

async function boot() {
  const phone = connectPhone().catch(error => console.warn('手機外殼沒接上', error)); await Promise.race([phone, later(isNativeBuild() ? 900 : 0)]);
  progress.init(); const direct = query.get('scene');
  if (query.get('level')) progress.setLevel(query.get('level'));
  await Promise.race([director.warmCovers(), later(1200)]);
  const params = {}; for (const [k, v] of query) if (!['scene', 'level'].includes(k)) params[k] = /^\d+$/.test(v) ? Number(v) : v;
  const open = await director.start(direct && SCENES.includes(direct) ? direct : 'opening', params); firstFrame(); await open();
}
boot().catch(error => { console.error(error); firstFrame(); });

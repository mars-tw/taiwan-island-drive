// 震動。手機用原生外掛，瀏覽器有 navigator.vibrate 就用；兩次至少隔 60 毫秒。
import { readSettings } from '../../shared/settings.js';
import { nativePlugin, isNativeBuild } from '../../shared/native.js';

const WEB = { tap: 10, snap: 18, bump: 14, win: [16, 50, 16, 50, 30] };
let last = -999, box = null, tried = false;
export function buzz(kind = 'tap') {
  const now = performance.now(); if (now - last < 60 && kind !== 'win') return false; if (readSettings().haptics === false) return false; last = now;
  if (isNativeBuild()) {
    if (!tried) { tried = true; void nativePlugin('Haptics').then(b => { box = b.plugin; }).catch(() => {}); }
    try { if (kind === 'win') void box?.notification({ type: 'SUCCESS' }); else void box?.impact({ style: kind === 'snap' ? 'MEDIUM' : 'LIGHT' }); } catch { /* 沒有震動馬達 */ } return true;
  }
  try { globalThis.navigator?.vibrate?.(WEB[kind] || 10); } catch { /* 不支援 */ } return true;
}
/** 開機先把外掛拿好，第一下才不會慢半拍。 */
export function warmHaptics() { if (isNativeBuild() && !tried) { tried = true; void nativePlugin('Haptics').then(b => { box = b.plugin; }).catch(() => {}); } }

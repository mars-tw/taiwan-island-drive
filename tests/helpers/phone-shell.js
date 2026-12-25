// 假手機、真橋接：用 Capacitor 自己的 native-bridge.js（跟裝進 App 的那支一模一樣）和真的 registerPlugin，
// 只有「手機那一頭」是這裡寫的。以前的測試直接塞假外掛，所以外掛從頭到尾沒接上也測不出來。
// Node 測試和 scripts/playtest（瀏覽器實跑）共用。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const bridges = { android: 'node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js', ios: 'node_modules/@capacitor/ios/Capacitor/Capacitor/assets/native-bridge.js' };
const sources = {
  android: { App: 'node_modules/@capacitor/app/android/src/main/java/com/capacitorjs/plugins/app/AppPlugin.java', Preferences: 'node_modules/@capacitor/preferences/android/src/main/java/com/capacitorjs/plugins/preferences/PreferencesPlugin.java', TextToSpeech: 'node_modules/@capacitor-community/text-to-speech/android/src/main/java/com/getcapacitor/community/tts/TextToSpeechPlugin.java' },
  ios: { App: 'node_modules/@capacitor/app/ios/Sources/AppPlugin/AppPlugin.swift', Preferences: 'node_modules/@capacitor/preferences/ios/Sources/PreferencesPlugin/PreferencesPlugin.swift', TextToSpeech: 'node_modules/@capacitor-community/text-to-speech/ios/Sources/TextToSpeechPlugin/TextToSpeechPlugin.swift' },
};
const file = path => readFileSync(fileURLToPath(new URL(path, root)), 'utf8');

/** 外掛在手機那一頭真的有哪些方法，直接從外掛的 Java／Swift 原始碼讀出來，不是自己想的。 */
export function nativeMethods(platform) {
  const find = platform === 'android' ? /@PluginMethod(?:\([^)]*\))?\s+public\s+void\s+(\w+)\(/g : /CAPPluginMethod\((?:name:\s*)?"?(?:#selector\()?(\w+)/g;
  return Object.fromEntries(Object.entries(sources[platform]).map(([name, path]) => [name, [...file(path).matchAll(find)].map(m => m[1])]));
}
export function pluginHeaders(platform) {
  return Object.entries(nativeMethods(platform)).map(([name, methods]) => ({ name, methods: [
    { name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'callback' }, { name: 'removeAllListeners', rtype: 'promise' },
    ...methods.filter(m => m !== 'addListener').map(m => ({ name: m, rtype: 'promise' })),
  ] }));
}

/** 手機那一頭。整支函式會被送進瀏覽器執行，不能用到外面的東西。 */
export function phoneSide(win, { platform, headers, voices, prefs = {}, ttsReadyAfter = 0, speakFails = [], failGet = 0, failSet = 0, mute = false }) {
  const calls = [], listeners = {}, spoken = [];
  const store = typeof prefs === 'function' ? prefs() : prefs, born = Date.now();
  const phone = win.__phone = { platform, calls, spoken, store, minimized: 0, onStore: null, voices, failGet, failSet };
  const reply = (call, data, error, save) => win.setTimeout(() => {
    if (win.__phone !== phone) return;
    const result = { callbackId: call.callbackId, pluginId: call.pluginId, methodName: call.methodName, save: !!save, success: !error };
    if (error) result.error = { message: error }; else result.data = data ?? {};
    win.Capacitor.fromNative(result);
  }, 0);
  const plugins = {
    App: { minimizeApp: call => { phone.minimized++; reply(call); } },
    Preferences: {
      get: call => phone.failGet-- > 0 ? reply(call, null, 'read failed') : reply(call, { value: store[call.options.key] ?? null }),
      set: call => { if (phone.failSet-- > 0) return reply(call, null, 'write failed'); store[call.options.key] = call.options.value; phone.onStore?.(store); reply(call); },
    },
    TextToSpeech: {
      // Android 的語音引擎剛開 App 時還沒接上，這時候問會失敗。
      getSupportedVoices: call => Date.now() - born < ttsReadyAfter ? reply(call, null, 'not ready') : reply(call, { voices: phone.voices }),
      isLanguageSupported: call => reply(call, { supported: phone.voices.some(v => v.lang === call.options.lang) }),
      speak: call => { const voice = phone.voices[call.options.voice] ?? phone.voices.find(v => v.lang === call.options.lang); /* -1 就是系統這個語言的預設聲音 */ if (speakFails.includes(voice?.voiceURI)) return reply(call, null, 'Failed to read text.'); spoken.push({ text: call.options.text, lang: call.options.lang, asked: call.options.voice, voice: voice?.voiceURI, at: Date.now() }); if (!mute) reply(call); },
      stop: call => reply(call),
    },
  };
  const receive = message => {
    const call = typeof message === 'string' ? JSON.parse(message) : message;
    if (!call.pluginId || call.pluginId === 'Console') return;
    calls.push(`${call.pluginId}.${call.methodName}`);
    if (call.methodName === 'addListener') { (listeners[call.options.eventName] ||= []).push(call); return; }
    if (call.methodName === 'removeListener') { for (const name of Object.keys(listeners)) listeners[name] = listeners[name].filter(c => c.callbackId !== call.options.callbackId); return; }
    const method = plugins[call.pluginId]?.[call.methodName];
    if (method) method(call); else reply(call, null, `"${call.pluginId}.${call.methodName}()" is not implemented`);
  };
  phone.fire = (name, data = {}) => { for (const call of [...(listeners[name] || [])]) win.Capacitor.fromNative({ callbackId: call.callbackId, pluginId: call.pluginId, methodName: 'addListener', success: true, save: true, data }); };
  phone.listening = name => (listeners[name] || []).length;
  phone.back = () => phone.fire('backButton', { canGoBack: true });
  phone.background = () => { phone.fire('appStateChange', { isActive: false }); phone.fire('pause'); };
  phone.foreground = () => { phone.fire('resume'); phone.fire('appStateChange', { isActive: true }); };
  if (platform === 'ios') win.prompt = () => 'false'; // iPhone 的橋接用 prompt 問手機一些設定
  if (platform === 'ios') win.webkit = { ...win.webkit, messageHandlers: { bridge: { postMessage: receive } } };
  else win.androidBridge = { postMessage: receive };
  win.Capacitor = { PluginHeaders: headers, DEBUG: false, isLoggingEnabled: false };
  return phone;
}
export const VOICES = Object.freeze({
  taiwan: { lang: 'zh-TW', localService: true, name: 'Meijia', voiceURI: 'zh-TW-local' },
  english: { lang: 'en-US', localService: true, name: 'Samantha', voiceURI: 'en-US-local' },
  online: { lang: 'zh-TW', localService: false, name: 'online', voiceURI: 'zh-TW-network' },
});
export const bridgeSource = platform => file(bridges[platform]);

/** Node 用：把這個行程變成一支手機。每支測試檔自己一個行程，不會互相影響。 */
export function becomePhone(options) {
  globalThis.window ??= globalThis;
  const events = new EventTarget();
  for (const name of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[name] ??= events[name].bind(events);
  // 橋接程式一開始會摸一下這幾個瀏覽器才有的東西，給空的就好。
  for (const name of ['Document', 'HTMLDocument', 'XMLHttpRequest', 'FormData', 'File', 'FileReader']) globalThis[name] ??= class {};
  const borrowed = !globalThis.document;
  globalThis.document ??= { cookie: '', querySelectorAll: () => [], body: { dataset: {} }, addEventListener() {}, createEvent: () => ({}) };
  globalThis.prompt ??= () => 'false';
  if (!Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')) Object.defineProperty(Document.prototype, 'cookie', { get: () => '', set() {}, configurable: true });
  const phone = phoneSide(globalThis, { voices: [VOICES.taiwan, VOICES.english], headers: pluginHeaders(options.platform), ...options });
  (0, eval)(bridgeSource(options.platform)); // 跟手機一樣：網頁自己的程式之前先跑橋接
  if (borrowed) delete globalThis.document; // 遊戲程式用「有沒有 document」分辨是不是在跑測試
  return phone;
}
/** 瀏覽器用：頁面載入前要先執行的整段程式。備份放在 window.name，換頁還在。 */
export function pageScript(options) {
  const settings = { voices: [VOICES.taiwan, VOICES.english], ...options, headers: pluginHeaders(options.platform) };
  return `(()=>{const read=()=>{try{return JSON.parse(window.name||'{}')}catch{return {}}};const options=${JSON.stringify(settings)};const phone=(${phoneSide})(window,{...options,prefs:{...(options.prefs||{}),...read()}});phone.onStore=store=>{window.name=JSON.stringify(store)};})();\n${bridgeSource(options.platform)}`;
}

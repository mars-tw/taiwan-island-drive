// 只看本作和前身留下的鍵，不讀同一網域的其他遊戲紀錄。
(() => {
  const root = new URL('./', location.href).href;
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration(root)
    .then(reg => { if (reg?.scope === root) return reg.update(); }).catch(() => {});
  const progress = ['island-transport:student:v2', 'island-transport:passport:v1',
    'island-transport:rewards:v1', 'island-transport:safety:v1', 'island-transport:rail-album:v1',
    'island-drive:records', 'island-flight-school-record', 'taiwan-train-math.v1'];
  const prefs = ['island-drive:preferences', 'island-transport:settings:v1',
    'island-transport:lobby-music:v1', 'island-transport:language:v1'];
  const entries = {};
  try {
    for (const key of [...progress, ...prefs]) {
      const value = localStorage.getItem(key);
      if (value !== null) entries[key] = value;
    }
  } catch { return; }
  if (!progress.some(key => entries[key])) return;
  const payload = JSON.stringify({format:'island-transport.backup', version:1, entries});
  const bytes = new TextEncoder().encode(payload);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const box = document.querySelector('#backup'), code = box.querySelector('#code');
  code.value = btoa(binary);
  box.hidden = false;
  box.querySelector('#copy').addEventListener('click', async () => {
    const status = box.querySelector('[role=status]');
    try {
      await navigator.clipboard.writeText(code.value);
      status.textContent = '已複製，請貼到記事本保存。';
    } catch {
      code.focus(); code.select();
      status.textContent = '已選取進度碼，請按「複製」。';
    }
  });
})();

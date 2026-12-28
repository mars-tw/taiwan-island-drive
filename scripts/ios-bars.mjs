import { readFile, writeFile } from 'node:fs/promises';
// iOS 由原生控制器隱藏狀態列，底部的主畫面指示條仍要保留。
if (process.env.CAPACITOR_PLATFORM_NAME === 'ios') {
  const path = new URL('../ios/App/App/capacitor.config.json', import.meta.url);
  const settings = JSON.parse(await readFile(path, 'utf8'));
  settings.plugins.SystemBars.hidden = false;
  await writeFile(path, JSON.stringify(settings, null, 2) + '\n');
}

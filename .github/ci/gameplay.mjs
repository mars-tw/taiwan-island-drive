import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const app = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null, open: false },
});
await app.listen();
const origin = 'http://127.0.0.1:' + app.httpServer.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  headless: true,
  args: ['--disable-gpu', '--disable-background-networking', '--mute-audio'],
});

async function openPage(language, width = 390, height = 844) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: true, isMobile: true, locale: language,
    serviceWorkers: 'block', reducedMotion: 'reduce'
  });
  await context.route('**/*', route => route.request().url().startsWith(origin + '/')
    ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => { console.error(error.message); process.exitCode = 1; });
  return page;
}

async function scene(name, language) {
  const page = await openPage(language);
  await page.addInitScript(lang => localStorage.setItem('island-transport:language:v1', lang), language);
  // Enter an existing scene in this browser only. The public build has no test launcher.
  await page.route('**/src/main.js*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    const key = 'new URLSearchParams()';
    assert.ok(source.includes(key));
    await route.fulfill({response, body: source.replace(key, 'new URLSearchParams("scene=' + name + '")')});
  });
  await page.goto(origin);
  await page.waitForFunction(lang => !document.querySelector('#first') &&
    document.documentElement.lang === lang, language);
  return page;
}

try {
  const words = [
    ['ja', '駅', '桜のホーム', '発進と停止'],
    ['ko', '기차역', '벚꽃 승강장', '출발과 정지'],
    ['zh-Hans', '火车站', '樱花月台', '起步与停车']
  ];
  for (const [lang, station, platform, lesson] of words) {
    const map = await scene('island', lang);
    await map.getByText(station, { exact: true }).first().waitFor();
    if (lang === 'ja') {
      const cake = map.locator('[data-actor="cake"]');
      const plaque = cake.locator('[data-actor="sign"]');
      assert.equal((await plaque.innerText()).trim(), 'ケーキ屋');
      const bounds = await plaque.boundingBox();
      assert.ok(bounds.x > 4 && bounds.x + bounds.width < 390);
      const overlay = await cake.evaluate(actor => {
        const sign = actor.querySelector('[data-actor="sign"]').getBoundingClientRect();
        return [...actor.parentElement.querySelectorAll('[data-actor="lamp"]')].every(lamp => {
          const box = lamp.getBoundingClientRect();
          const intersects = box.left < sign.right && box.right > sign.left &&
            box.top < sign.bottom && box.bottom > sign.top;
          return !intersects || Number(getComputedStyle(actor).zIndex) > Number(getComputedStyle(lamp).zIndex);
        });
      });
      assert.ok(overlay);
      console.log('PASS: portrait cake sign is in frame and clear of the lamp');
    }
    await map.context().close();
    const team = await scene('team', lang);
    await team.getByText(platform, { exact: true }).first().waitFor();
    await team.context().close();
    const train = await scene('hub/train', lang);
    await train.locator('[aria-label="' + lesson + '"]').first().waitFor({state: 'attached'});
    await train.context().close();
    console.log('PASS: station, ride selection and train lesson labels', lang);
  }

  const classroom = await scene('game/dispatch', 'ko');
  const goal = classroom.locator('#dispatch-title');
  const passenger = classroom.locator('#math-lesson [data-dispatch-hit="add"]');
  const next = classroom.locator('#math-lesson [data-dispatch="check"]');
  await next.waitFor();
  assert.equal(await passenger.count(), 5);
  const targets = await classroom.locator('#math-lesson button:not(:disabled)').evaluateAll(buttons =>
    buttons.map(el => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width/2, box.y + box.height/2);
      return box.width >= 44 && box.height >= 44 && el.contains(hit) &&
        !!(el.textContent.trim() || el.getAttribute('aria-label'));
    }));
  assert.ok(targets.length >= 6 && targets.every(Boolean));
  await next.tap();
  await classroom.waitForFunction(() => document.querySelector('#dispatch-title')?.textContent === '5명이 기다려');
  assert.equal(await goal.innerText(), '5명이 기다려');
  await passenger.first().tap();
  await classroom.waitForFunction(() => document.querySelectorAll('#math-lesson [data-dispatch-hit="add"]').length === 4);
  assert.equal(await passenger.first().getAttribute('aria-label'), '한 명 태우기');
  console.log('PASS: Korean retry, one passenger boarded, 44 px touch targets and labels');

  const hints = await classroom.evaluate(async () => {
    const {dispatchGuide} = await import('/src/play/toys/dispatch-guide.js');
    const state = {completed:0, active:{phase:'load',level:'small',front:3,rear:0}};
    return ['zh-Hant','en','ja','ko','zh-Hans'].map(lang => dispatchGuide(state,lang,true));
  });
  assert.deepEqual(hints.map(h => h.title), ['還有 2 位在等車', '2 still waiting', 'あと2人待ってるよ', '2명이 기다려', '还有 2 位在等车']);
  assert.ok(hints.every(h => h.nextStep === 'add' && h.cue.includes('2')));
  console.log('PASS: five-language spoken cue model and remaining counts');
} finally {
  await browser.close();
  await app.close();
}

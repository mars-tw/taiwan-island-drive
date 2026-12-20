// Run only on a GitHub-hosted runner with the two compiled bundles.
const assert = require('node:assert/strict');
assert.equal(process.env.GITHUB_ACTIONS, 'true');
assert.equal(process.env.CHECK_RUNNER, 'github-hosted');
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const out = 'output/math-phone';
mkdirSync(out, { recursive: true });
const sizes = [[320,568],[375,667],[390,844],[568,320],[844,390],[768,1024],[1024,768]];
const first = ['ticket-sum', 'bag-drop', 'empty-seats', 'missing-car'];
async function verify(browser, port, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    locale: 'zh-TW', reducedMotion: 'reduce', serviceWorkers: 'block' });
  page.setDefaultTimeout(5000);
  const errors = [];
  const label = (port === 8125 ? 'native' : 'web') + '-' + width + 'x' + height;
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push([r.status(), r.url()]); });
  const capture = name => page.screenshot({path: out + '/' + label + '-' + name + '.png', animations: 'disabled'});
  const tap = s => page.locator(s).tap();
  async function checkTargets(selector, count) {
    const boxes = await page.locator(selector).evaluateAll(nodes => nodes.map(el => {
      const {x,y,width:w,height:h} = el.getBoundingClientRect();
      return {x,y,w,h,hit:el.contains(document.elementFromPoint(x+w/2,y+h/2)),id:el.id || el.textContent.trim()};
    }));
    assert.equal(boxes.length, count, selector);
    for (const b of boxes) assert(b.hit && b.x >= -0.5 && b.y >= -0.5 && b.x+b.w <= width+.5 &&
      b.y+b.h <= height+.5 && b.w >= 59.9 && b.h >= 59.9, JSON.stringify(b));
  }
  try {
    await page.goto('http://127.0.0.1:' + port + '/index.html');
    await page.waitForSelector('[data-quick-math]');
    await page.evaluate(() => document.fonts.ready);
    await capture('home');
    for (const lang of ['zh','en']) {
      if (lang === 'en') await tap('#language-toggle');
      const ids = new Set();
      for (let i=0;i<3;i++) {
        await checkTargets('[data-quick-math],#math-page,#language-toggle,#home-settings,body>.academy-nav button',12);
        const games = await page.locator('[data-quick-math]').evaluateAll(nodes => nodes.map(n=>n.dataset.quickMath));
        if (i === 0) assert.deepEqual(games,first);
        games.forEach(g=>ids.add(g));
        await tap('#math-page');
      }
      assert.equal(ids.size,12);
      if (lang === 'en') await capture('english');
    }
    await tap('#language-toggle');
    for (const id of first) {
      await tap('[data-quick-math="' + id + '"]');
      await page.waitForSelector('#math-room[open] [data-game="' + id + '"]');
      if (port === 8125) await capture(id);
      await checkTargets('#math-room [data-answer]',3);
      await tap('[data-room="back"]');
      await page.waitForSelector('[data-quick-math="'+id+'"] small');
    }
    await tap('[data-quick-math="ticket-sum"]');
    for (let i=0;i<3;i++) {
      const answer = await page.locator('.ticket-stack i').count();
      await tap('[data-answer="'+answer+'"]');
      await tap('[data-room="next"]');
    }
    await tap('[data-room="different"]');
    await page.waitForSelector('#math-room [data-game="bag-drop"]');
    await tap('[data-room="back"]');
    await tap('#open-rail-book');
    await page.waitForSelector('#rail-book[open]');
    assert.equal(await page.locator('.rail-card').count(),59);
    assert.equal(await page.locator('.rail-card img').count(),58);
    await tap('#rail-book .rail-head button');
    assert.equal(await page.locator('#parent-gate').count(),0);
    await tap('#home-settings');
    await page.waitForSelector('#family-dialog[open]');
    await tap('#family-dialog .close-dialog');
    await tap('.math-home-tool:has(img[src*="/car.png"])');
    await page.waitForSelector('.car-card');
    assert.match(await page.locator('.car-card').getAttribute('href'), /journey=car-1/);
    await tap('body>.academy-nav>a:first-child');
    await page.waitForSelector('#math-home:visible');
    assert.deepEqual(errors,[]);
    console.log('PASS',label);
  } catch (e) {
    console.error('FAIL',label, e.message,errors);
    await capture('failure');
    process.exitCode = 1;
  } finally { await page.close(); }
}
(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--mute-audio']});
  try {
    for (const port of [8125,8126]) for (const size of sizes) await verify(browser,port,...size);
  } finally { await browser.close(); }
})();

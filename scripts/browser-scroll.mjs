import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const origin = process.env.CINETEX_QA_ORIGIN ?? 'http://127.0.0.1:4319/';
const browser = await chromium.launch(
  process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' },
);
const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
desktop.setDefaultTimeout(12000);
const errors = [];
desktop.on('pageerror', (error) => errors.push(error.message));

async function home(page) {
  await page.goto(new URL('/', origin).href, { waitUntil: 'domcontentloaded' });
  await page.locator('.feature-reel .screen').waitFor();
}

try {
  await home(desktop);
  await desktop.waitForFunction(() => document.querySelector('.page-viewport')?.style.position === 'fixed');
  assert.equal(await desktop.locator('.app-header').evaluate((header) => header.getBoundingClientRect().top), 0);

  const releasedAsset = process.env.CINETEX_QA_RELEASE;
  if (releasedAsset) {
    assert.equal(await desktop.locator('script[src^="main-"]').getAttribute('src'), releasedAsset);
  }
  await desktop.mouse.move(16, 375);
  await desktop.mouse.wheel(0, 660);
  await desktop.waitForFunction(() => {
    const top = document.querySelector('.page-content').getBoundingClientRect().top;
    return window.scrollY > 100 && window.scrollY + top > 24;
  });
  await desktop.waitForFunction(() => {
    const top = document.querySelector('.page-content').getBoundingClientRect().top;
    return window.scrollY >= 640 && Math.abs(window.scrollY + top) < 2;
  });
  assert.equal(await desktop.locator('.app-header').evaluate((header) => header.getBoundingClientRect().top), 0);

  const beforeNavigation = await desktop.evaluate(() => window.scrollY);
  await desktop.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Films' }).click();
  await desktop.locator('.browse-head').waitFor();
  await desktop.waitForFunction(() => window.scrollY < 2 && document.querySelector('.page-content').getBoundingClientRect().top > -2);
  await desktop.goBack();
  await desktop.locator('.programme').waitFor();
  await desktop.waitForFunction((position) => Math.abs(window.scrollY - position) < 3, beforeNavigation);

  await desktop.goto(new URL('/movie/693134', origin).href, { waitUntil: 'domcontentloaded' });
  await desktop.locator('.collection').click();
  await desktop.locator('dialog.collection-dialog[open]').waitFor();
  await desktop.keyboard.press('Escape');
  await desktop.locator('dialog.collection-dialog[open]').waitFor({ state: 'detached' });

  await desktop.emulateMedia({ reducedMotion: 'reduce' });
  await desktop.waitForFunction(() => !document.querySelector('.page-viewport').style.position);
  assert.deepEqual(errors, []);

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  await home(mobile);
  await mobile.evaluate(() => window.scrollTo(0, 660));
  await mobile.waitForFunction(() => window.scrollY >= 640);
  assert.equal(await mobile.locator('.page-content').evaluate((content) => getComputedStyle(content).transform), 'none');
  console.log('GSAP wheel easing, route restoration, fixed header, collection dialog, reduced motion and native touch scroll passed.');
} finally {
  await browser.close();
}

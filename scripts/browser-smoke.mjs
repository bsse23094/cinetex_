import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const baseURL = process.env.CINETEX_LOCAL_URL || 'http://127.0.0.1:4200/';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname));
const browser = await chromium.launch(
  process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' },
);
const page = await browser.newPage({ baseURL, viewport: { width: 1366, height: 850 } });
const errors = [];
let searches = 0;
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (r) => {
  if (r.url().includes('/search/multi?query=interstellar')) searches++;
});
const at = (selector) => page.locator(selector).first();
const click = (selector) => at(selector).click();
const assertStyledHeader = async () => {
  assert.equal(await at('.app-header').evaluate((header) => getComputedStyle(header).position), 'fixed');
};
const visit = async (path, selector) => {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await at(selector).waitFor();
};
try {
  await visit('./', '.slider-track img');
  await assertStyledHeader();
  const mood = page.locator('.mood-section');
  const cards = mood.locator('.mood-card h3');
  await cards.nth(3).waitFor();
  const original = await cards.allTextContents();
  const rush = mood.getByRole('button', { name: 'Feel the rush' });
  await rush.click();
  await page.waitForFunction(() =>
    document.querySelector('.mood-switch button:nth-child(2)')?.getAttribute('aria-pressed') === 'true',
  );
  assert.equal(await cards.count(), 4);
  assert.notDeepEqual(await cards.allTextContents(), original);
  await visit('./', '.slider-track img');
  await click('.index-toggle');
  await click('.shutter:nth-child(4)');
  await at('h1[aria-label="The Batman"]').waitFor();
  await click('.programme-save');
  await click('.dossier-link');
  await at('.dossier-still').waitFor();
  assert.equal(await at('.dossier-still').evaluate((still) => getComputedStyle(still).objectFit), 'cover');
  await click('.rating button:nth-child(4)');
  await click('.collection');
  await at('#new-list').fill('Noir');
  await click('.btn-add');
  await visit('lists', '.collection-row');
  assert.match(await at('.collection-row').innerText(), /Noir/);
  await visit('rated', '.rated-card');
  assert.equal(await page.locator('.rating button[aria-pressed=true]').count(), 1);
  await visit('favorites', '.favorite-card');
  await click('.remove');
  await at('.empty-state').waitFor();

  await page.keyboard.press('/');
  await at('.finder input').fill('interstellar');
  await at('.hit').waitFor();
  await page.keyboard.press('ArrowDown');
  assert.ok(await at('.hit').evaluate((node) => document.activeElement === node));
  await click('.all-results');
  await at('.first-match').waitFor();
  assert.equal(searches, 1);
  await click('.concierge-link');
  await at('.chat-window.open textarea').waitFor();
  await page.keyboard.press('Escape');
  await at('.chat-window.open').waitFor({ state: 'detached' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit('anime', '.poster-container');
  await assertStyledHeader();
  await click('.layout button:last-child');
  await at('.screen').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await visit('series/1396', '.episode');
  await click('.select-trigger');
  await click('.select-option:last-of-type');
  await click('.episode');
  await at('iframe').waitFor();
  const src = () => at('iframe').getAttribute('src');
  const initial = new URL(await src());
  assert.match(initial.pathname, /\/tv\/1396\/5\/1$/);
  await click('.player-utility-actions button');
  await page.waitForFunction(
    (old) => document.querySelector('iframe')?.src && document.querySelector('iframe').src !== old,
    initial.href,
  );
  assert.equal(new URL(await src()).pathname, initial.pathname);
  await page.evaluate(() =>
    localStorage.setItem(
      'cinetex_progress_tv_1396',
      JSON.stringify({
        mediaType: 'tv',
        movieId: '1396',
        title: 'Breaking Bad',
        season: 2,
        episode: 4,
        duration: 2700,
        progress: 481,
        timestamp: Date.now(),
      }),
    ),
  );
  await visit('./', 'app-continue article');
  await click('app-continue article a');
  await at('iframe').waitFor();
  assert.equal(new URL(await src()).searchParams.get('startAt'), '481');

  // Exercise the full UI without a real account or any external writes.
  await page.route('**/auth/v1/**', (route) =>
    route.fulfill({
      json: {
        access_token: 'test',
        refresh_token: 'test',
        expires_in: 3600,
        user: { id: 'test', email: 'test@example.invalid' },
      },
    }),
  );
  await page.route('**/rest/v1/**', (route) => route.fulfill({ json: [] }));
  await visit('auth', '.auth-submit');
  await click('.auth-submit');
  await at('.auth-message.error').waitFor();
  await at('input[type=email]').fill('test@example.invalid');
  await at('input[type=password]').fill('test-password');
  await click('.auth-submit');
  await at('.account-ticket[href*="profile"]').waitFor();
  await click('.account-ticket');
  await at('.recent-screenings').waitFor();
  await click('.profile-signout');
  await page.waitForFunction(() => !localStorage.getItem('cinetex.supabase.session'));
  assert.deepEqual(errors, []);
  console.log(
    'Chrome passed discovery, collections, ratings, favorites, search reuse, concierge focus, mobile anime, episodes, resume and simulated account flows.',
  );
} finally {
  await browser.close();
}

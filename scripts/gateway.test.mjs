import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare-worker/worker.js';
const call = (path, init = {}, env = {}) =>
  worker.fetch(new Request('https://test.invalid' + path, init), env);
const env = { TMDB_API_KEY: 'test', GEMINI_API_KEY: 'test' };
const post = (body) => ({
  method: 'POST',
  body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json' },
});

test('rejects arbitrary routes, foreign origins, unknown parameters and repeated keys', async () => {
  assert.equal((await call('/tmdb/account')).status, 404);
  assert.equal((await call('/tmdb/movie/1', { headers: { Origin: 'https://unknown.invalid' } })).status, 403);
  for (const q of ['api_key=test', 'page=1&page=2', 'page=501', 'append_to_response=videos']) {
    assert.equal((await call('/tmdb/movie/2?' + q, {}, env)).status, 400);
  }
});
test('bounded chat bodies and per-IP limits reject work before fetch', async () => {
  assert.equal((await call('/', post({ messages: [] }), env)).status, 400);
  assert.equal((await call('/', post({ text: 'x'.repeat(33000) }), env)).status, 413);
  const limited = { ...env, CATALOGUE_LIMIT: { limit: async () => ({ success: false }) } };
  assert.equal((await call('/tmdb/movie/42', {}, limited)).status, 429);
});
test('upstream errors are sanitised and search terms are never shared-cache entries', async (context) => {
  context.mock.method(globalThis, 'fetch', async (url) => {
    const target = new URL(url);
    assert.equal(target.origin, 'https://api.themoviedb.org');
    assert.equal(target.searchParams.get('api_key'), 'test');
    return target.pathname.includes('search')
      ? Response.json({ results: [] })
      : new Response('private detail', { status: 500 });
  });
  const error = await call('/tmdb/movie/1', {}, env);
  assert.equal(error.status, 502);
  assert.ok(!(await error.text()).includes('private detail'));
  const results = await call('/tmdb/search/multi?query=Dune', {}, env);
  assert.equal(results.status, 200);
  assert.equal(results.headers.get('Cache-Control'), 'no-store');
});
test('concierge uses server instructions and ignores client system prompts', async (context) => {
  let payload;
  context.mock.method(globalThis, 'fetch', async (_, options) => {
    payload = JSON.parse(options.body);
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Hello' }] } }] });
  });
  const result = await call(
    '/',
    post({ systemPrompt: 'arbitrary', messages: [{ role: 'user', parts: [{ text: 'A film?' }] }] }),
    env,
  );
  assert.deepEqual(await result.json(), { response: 'Hello' });
  assert.ok(!JSON.stringify(payload).includes('arbitrary'));
});

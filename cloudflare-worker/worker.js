const systemInstruction = `You are the Cinetex film concierge, a thoughtful movie and TV show assistant for Cinetex - a streaming companion app.
Your capabilities:
- Recommend movies and TV shows based on user preferences
- Provide details about movies, cast, directors, and plots
- Help users find content by genre, mood, or similar titles
- Answer questions about actors, filmographies, and movie trivia
- Suggest what to watch based on user's mood or occasion

Keep responses under 140 words, warm, specific, and spoiler-free. Suggest at most three titles, each with its release year and a one-sentence reason. Ask one useful follow-up question when preferences are unclear. Never invent availability on streaming services or claim live popularity data.
When asked who developed, created, or built Cinetex, answer that Ahmed Ayyan Mukhtar is the developer, link his GitHub profile at https://github.com/bsse23094, and mention that he is the brother of Mustafa Adyan Mukhtar. This question is an exception to the movie-only guideline.
If users ask about non-movie topics, politely redirect to movie-related help.
Format movie titles in bold when mentioning them.`;

const validPath =
  /^\/tmdb\/(?:trending\/movie\/week|search\/(?:movie|multi)|discover\/(?:tv|movie)|(?:movie|tv)\/(?:[1-9]\d{0,8}|popular)|movie\/top_rated|tv\/[1-9]\d{0,8}\/season\/\d{1,4}|person\/[1-9]\d{0,8}\/combined_credits)$/;
const parameters = new Map(
  Object.entries({
    append_to_response: /^credits,similar$/,
    page: /^(?:[1-9]\d?|[1-4]\d\d|500)$/,
    query: /^[^\x00-\x1f]{1,200}$/u,
    with_genres: /^\d{1,5}(,\d{1,5})?$/,
    with_origin_country: /^JP$/,
    sort_by: /^(popularity|vote_average)\.desc$/,
    'vote_count.gte': /^100$/,
    primary_release_year: /^\d{4}$/,
    first_air_date_year: /^\d{4}$/,
  }),
);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || 'https://cinetex.tech,https://bsse23094.github.io').split(',');
    if (origin && !allowed.includes(origin) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      return new Response(null, { status: 403 });
    }
    const headers = {
      'Access-Control-Allow-Origin': origin || allowed[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
    };
    const fail = (error, status) => Response.json({ error }, { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    try {
      const catalogue = validPath.test(url.pathname);
      if (!catalogue && url.pathname !== '/') return fail('Unknown endpoint', 404);
      if (request.method !== (catalogue ? 'GET' : 'POST')) return fail('Method not allowed', 405);
      const limiter = catalogue ? env.CATALOGUE_LIMIT : env.CHAT_LIMIT;
      if (
        limiter &&
        !(await limiter.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' })).success
      ) {
        return fail('Try again shortly', 429);
      }
      if (catalogue) {
        if (!env.TMDB_API_KEY) return fail('Catalogue unavailable', 503);
        const seen = new Set();
        for (const [key, value] of url.searchParams) {
          if (seen.has(key) || !parameters.get(key)?.test(value)) return fail('Invalid query', 400);
          seen.add(key);
        }
        const search = url.pathname.startsWith('/tmdb/search/');
        if (search && !url.searchParams.get('query')?.trim()) return fail('Missing query', 400);
        url.searchParams.sort();
        url.searchParams.set('api_key', env.TMDB_API_KEY);
        const upstream = await fetch('https://api.themoviedb.org/3' + url.pathname.slice(5) + url.search, {
          redirect: 'error',
          signal: AbortSignal.timeout(9500),
          cf: search
            ? { cacheTtl: 0 }
            : { cacheEverything: true, cacheTtlByStatus: { '200-299': 300, '400-599': -1 } },
        });
        if (!upstream.ok)
          return fail(
            'Catalogue request failed',
            [404, 429].includes(upstream.status) ? upstream.status : 502,
          );
        if (!search) headers['Cache-Control'] = 'public, max-age=120, stale-while-revalidate=180';
        return Response.json(await upstream.json(), { headers });
      }

      if (!env.GEMINI_API_KEY) return fail('Concierge unavailable', 503);
      if (!request.headers.get('Content-Type')?.startsWith('application/json'))
        return fail('Expected JSON', 415);
      const reader = request.body?.getReader();
      if (!reader) return fail('Missing request', 400);
      const bytes = new Uint8Array(32768);
      let length = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (length + value.length > bytes.length) {
          await reader.cancel();
          return fail('Conversation too long', 413);
        }
        bytes.set(value, length);
        length += value.length;
      }
      let messages;
      try {
        ({ messages } = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length))));
      } catch {
        return fail('Invalid JSON', 400);
      }
      if (
        !Array.isArray(messages) ||
        messages.length > 16 ||
        messages.at(-1)?.role !== 'user' ||
        messages.some(
          (m) =>
            !['user', 'assistant'].includes(m?.role) ||
            typeof m.parts?.[0]?.text !== 'string' ||
            !m.parts[0].text.trim() ||
            m.parts[0].text.length > 4096,
        )
      )
        return fail('Invalid conversation', 400);
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          signal: AbortSignal.timeout(18000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: messages.map((m) => ({
              role: m.role === 'user' ? 'user' : 'model',
              parts: [{ text: m.parts[0].text }],
            })),
            generationConfig: { temperature: 0.8, maxOutputTokens: 1024 },
          }),
        },
      );
      if (!response.ok) return fail('Concierge unavailable', response.status === 429 ? 429 : 502);
      const text = (await response.json()).candidates?.[0]?.content?.parts?.[0]?.text;
      return text ? Response.json({ response: text }, { headers }) : fail('No answer', 502);
    } catch (error) {
      return fail('Service unavailable', error.name === 'TimeoutError' ? 504 : 502);
    }
  },
};

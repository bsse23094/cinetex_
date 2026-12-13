# Cinetex Worker

The same Worker handles catalogue GET requests under `/tmdb/` and film Concierge POST requests at `/`. The browser can use a Supabase publishable key. TMDB and Gemini credentials belong in [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/).

Run these commands in this directory from an authorized Cloudflare account when releasing.

```sh
npx wrangler secret put TMDB_API_KEY
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

Use a fresh TMDB API key because an older client build shipped the previous value. Keep the active Gemini secret if already configured. The Worker accepts the existing client payload, supplies its own instructions to Gemini and returns a JSON response or a non-success status with an error field.

The default allowed website origins are `https://cinetex.tech` and `https://bsse23094.github.io`. For a different site, set `ALLOWED_ORIGINS` to comma-separated origins without paths or spaces. Localhost development origins are also supported. CORS governs browser access. The API remains public. The two [rate limit bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) use separate namespaces for catalogue and chat. Confirm namespace assignments before deploying to another account.

Verify a GET to `/tmdb/movie/693134` from the allowed site, a 400 on an unexpected query field, a successful Concierge prompt and recovery on upstream failure. Keep logging free of credentials, query strings and conversations. The local gateway serves only catalogue GET and OPTIONS requests. Run `npm run test:ux` in the repository root for handler contract tests.

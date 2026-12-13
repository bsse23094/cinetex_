# Cinetex

[Live site](https://cinetex.tech/)

A film programme and personal streaming library by [bsse23094](https://github.com/bsse23094). The Angular 20 app publishes static pages with a client router. Cloudflare Workers serve the catalogue and Concierge. Optional Supabase accounts provide viewing history and recommendations.

[Engineering and QA report](docs/engineering-report.md) · [Worker setup](cloudflare-worker/README.md) · [Search publishing](docs/seo.md)

## Run locally

Use Node 24 and npm. Set `TMDB_API_KEY` in the shell or in an ignored file named `.dev.vars` at the project root. The local file takes the form `TMDB_API_KEY=your-value`. Keep credentials out of Angular environments and static assets.

```sh
npm ci
npm start
```

Open [localhost on port 4200](http://localhost:4200/). The start script runs the Worker catalogue handler on loopback port 4320 and starts Angular. Use `npm start -- --port 4319` to change the UI port. Concierge uses the configured remote Worker. Supabase uses the existing project URL and publishable key.

Use the film index on the homepage to open the programme. Swipe the still, drag its position markers, or use the arrows. The slash key and Ctrl or Cmd + K open search. Arrow keys move between suggestions. Escape dismisses the active overlay. Library settings control the default catalogue view and episode autoplay.

## Verify

```sh
npm run lint
npx tsc --noEmit -p tsconfig.app.json
npx tsc --noEmit -p tsconfig.spec.json
npm run test:ux
npm test -- --watch=false --browsers=ChromeHeadless --progress=false
npm run test:browser
npm run build:production
```

The browser test uses the running local server, Chrome and an isolated browser profile. Override `CINETEX_LOCAL_URL` for a different loopback address and `CHROME_BIN` for a specific browser executable. It uses real catalogue data. Supabase requests are intercepted for the login and sign-out test. The production build uses TMDB for prerendering, checks the generated pages for the configured key and verifies metadata before writing the sitemap.

## Release order

1. Rotate the previously client-visible TMDB key. Configure the replacement for local or CI builds and as a [Worker secret](https://developers.cloudflare.com/workers/configuration/secrets/). Deploy the updated Worker and verify a catalogue request from the production origin.
2. Verify the Worker base URL in `src/environments/environment.ts`, Concierge endpoint in `chatbot.service.ts` and canonical host in the SEO and publishing code. Publish with `npm run deploy:pages` only after the Worker serves the new GET routes. Build output is in `dist/cinetex/browser`.
3. For a new Supabase project, apply the SQL files in `supabase/migrations` in filename order. For an existing installation, release the compatible frontend before applying `20261213_media_signal_key.sql`. Older open tabs that only use the previous conflict key need to reload. Keep the database backup until verification is complete.

## Sources and maintenance

The featured programme lives in `src/app/features/movie/movie-search/programme.ts`. Artwork in `src/assets/programme` uses selected film stills from TMDB. The title component shares its treatments across discovery, results, reel and detail pages. Rebuild the local Lucide subset with `npm run icons`. Font and icon licences live alongside the files in `src/assets`.

This product uses the TMDB API but is not endorsed or certified by TMDB. Artwork and embedded playback are subject to provider and rights-holder terms. Verify permissions for the intended distribution. The original repository identifies its application code as MIT licensed.

[Issues](https://github.com/bsse23094/cinetex_/issues) and pull requests are welcome.

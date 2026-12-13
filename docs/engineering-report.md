# Cinetex engineering and QA report

14 December 2026 · Local implementation and production build verified

Cinetex now presents films as a programme. The first screen pairs a selected still with title lettering and an interactive index. The same title system carries through discovery and detail pages. The main engineering changes consolidate requests, move privileged API access to the Worker and separate film and series identities throughout the library.

**Release status** — The application, Worker and migration are in the repository. No hosting, account or production database changes were made. Rotate the previously exposed TMDB key and deploy the Worker before publishing this client. See [release instructions](../README.md#release-order).

## Product and design

| Area | Implementation |
| --- | --- |
| Identity | A custom 13-blade aperture C, compact wordmark, warm paper, ink and vermilion carry across navigation, forms and controls. Curated film tints mix into neutral surfaces in OKLCH. Text over imagery uses separate shading, with crops and shade placement adjusted for narrow screens. |
| Typography | Self-hosted Manrope for controls and reading, Instrument Serif for editorial headings, IBM Plex Mono for metadata and Barlow Condensed for display. Two priority fonts preload. Local Lucide SVG masks share a stroke weight and selected-state conventions. |
| Titles | [FilmTitle](../src/app/shared/components/film-title.component.ts) chooses artwork by media identity. Dune, Dune Part Two, Interstellar and Blade Runner 2049 have SVG lettering. The Batman, Spirited Away, Oppenheimer and The Grand Budapest Hotel use individual typographic treatments. Other titles scale and wrap according to length. |
| Programme | The [five selections](../src/app/features/movie/movie-search/programme.ts) and their stills are curated. Arrows, swipes, draggable position markers and the expanded film index all change the selection. A stacked index accommodates phones. Trending, genre shelves, mood choices, results, cast and episodes use live TMDB data. |
| Navigation and discovery | A collapsing masthead and compact mobile drawer connect Films, Series, Anime and Library. Search opens via slash or Ctrl/Cmd + K. Suggestions support arrows and keyboard focus. Escape dismisses overlays. Poster and Reel views, sorting, media filters and clearable recent searches support browsing. |
| Details and playback | Title pages pair typography and stills with linked cast and episode selection. A dark player surface groups controls, episode navigation, provider switching and recovery. Episode autoplay is opt-in. |
| Personal surfaces | Continue Watching appears at home and in the library with a removal action. Ratings, favourites, custom lists, viewing preferences, authentication, profile, Concierge, loading, empty and error states follow the shared visual system. |

[Projection](../src/app/shared/directives/projection.directive.ts) dynamically loads GSAP outside Angular change detection. An interruptible timeline coordinates clipping, scaling and panel entrances. The directive cleans up on teardown. Native scrolling avoids a perpetual render loop. Reduced motion and data saving bypass these effects. Browser inspection showed intermediate clipping during a transition and zero active animations with reduced motion.

The visual review covered widths of 360, 375, 390, 820, 900, 1024, 1150, 1280, 1366 and 1440 pixels. Follow-up changes corrected clipped Interstellar lettering, overlapping title art, the Breaking Bad tablet crop, handset focal points, index label contrast, a pale viewer link and the empty search toolbar.

## Architecture and data

- Aligned Angular core 20.3.36, CLI, build and SSR 20.3.43 and TypeScript 5.9. The previous application paired Angular 19 with CLI 21. The direct Angular builder produces static routes for GitHub Pages. ESLint 10 and Playwright Core with installed Chrome support local checks.
- Consolidated TMDB access behind one RxJS service. Concurrent subscribers share a request and the last unsubscribe cancels it. A 64-entry least-recently-used cache keeps searches for 90 seconds and catalogue data for five minutes. Non-search 502, 503 and 504 responses get one delayed retry after 350 ms. Requests have a timeout.
- Moved credential insertion to the server HTTP backend so prerendered requests and browser hydration use the same public cache identity. Snapshots expire after one hour. Older pages refresh from the network. Genre feeds load on demand. Playback avoids unnecessary credits requests. Shelves render progressively, reuse derived rows and defer offscreen thumbnails.
- Search debounces short queries for 230 ms and longer ones for 125 ms. It cancels superseded requests, folds diacritics, ranks exact and original titles and prefixes, and displays direct matches before selected person credits finish. Director searches prioritise directed titles over incidental appearances. The finder and full results reuse work. Up to five recent searches stay on the device.
- Session renewal shares an in-flight refresh. Sign-out guards prevent late responses from restoring a cleared session. Supabase retains recent title activity and taste signals. Favourites, lists, ratings, settings and playback positions are local to the browser and may be shared by accounts on the same device. Memory fallback cannot persist across reloads.
- Local references distinguish movies from series using positive and negative IDs. Conversion uses cached TV identities where available. Old ambiguous or overwritten entries cannot reliably be recovered. Resume positions require a matching media type, title and episode, including season zero. The player checks both iframe source and origin before accepting progress and saves known positions periodically, on pause and on exit. Opening an unresponsive embed does not invent a viewing position.

### Worker and database

The [Cloudflare Worker](../cloudflare-worker/worker.js) accepts allowlisted metadata GET routes and parameters. Eligible metadata can be cached at the edge for five minutes. Search is excluded from shared caching. The Worker validates origins and configures separate limits of 180 catalogue and 12 chat requests per minute per IP. Origin checks alone do not authenticate callers. Concierge bounds requests to 32 KB, validates messages, supplies server-controlled instructions, sends the Gemini secret in a header and sanitises upstream errors.

The old TMDB credential was removed from browser source and obsolete tracked bundles. The local development gateway and prerenderer read the key from environment configuration. The generated output check rejects the configured key in published text and checks for rendered title content. A separate scan of source, scripts, Worker and build output found no copy of the configured key. The local web server did not return it at `/.dev.vars`. The Supabase publishable key is intentionally public. Removing a value from current files cannot revoke earlier copies or clear Git history.

The [transactional migration](../supabase/migrations/20261213_media_signal_key.sql) creates a unique index on user, TMDB ID, media type and signal before dropping the old constraint. It sets a five-second lock timeout and reloads the PostgREST schema. The client tries the new key first and falls back on PostgreSQL error 42P10 for the older schema. Deploy the compatible client first and reload old tabs after migration.

### Legacy removal

Removed the pass-through movie service, unused anime services, duplicate routing and UI components, redundant list logic, obsolete hover and search components and tests tied to removed effects. Retired the 3D atmosphere and veil, React Three Fiber, Drei, Three.js, Lenis, OGL, maath, obsolete fonts and related art. Removed the unused Express entry point, old generated browser and fallback output, and tracked Wrangler cache files. The current publishing script generates the Pages fallback, sitemap, robots and metadata from the new build.

## Measurements

| Metric | Earlier | Current |
| --- | ---: | ---: |
| Initial home discovery requests | 6 | 4 |
| Duplicate catalogue requests on fresh prerender hydration | 4 in the intermediate build | 0 |
| Initial JS and CSS, raw | 410.10 kB | 421.44 kB |
| Estimated initial transfer | 112.87 kB | 115.77 kB |
| Production npm audit findings | 14, including 2 critical | 0 |

The finished initial payload grew by 11.34 kB raw and 2.90 kB estimated transfer against the earlier application. Deferring the finder and pruning icons reduced the first redesign build from 438.53 kB raw and 120.64 kB estimated transfer. GSAP loads separately at 70.95 kB raw and 25.17 kB estimated transfer. The finder adds 10.4 kB raw and 3.25 kB estimated transfer on demand.

The production build completed in 11.898 seconds with 38 static routes. Local Chrome 158 measurements used the production files under `/cinetex_/` with the browser cache disabled, loopback networking and no CPU throttling.

| Viewport | Largest contentful paint | Cumulative layout shift |
| --- | ---: | ---: |
| Desktop 1440 × 950 | 308 ms | 0.00239 |
| Tablet 1024 × 768 | 176 ms | 0.00186 |
| Phone 390 × 844 | 208 ms | 0 |

A feature transition produced 169 animation-frame samples in about 1.05 seconds, with a longest interval of 42.4 ms. These are individual local observations. Field Core Web Vitals, sustained 60 FPS, physical low-end devices and production network latency remain unverified.

## Verification

The [README](../README.md#verify) lists commands for repeatable checks.

| Check | Result |
| --- | --- |
| ESLint and TypeScript | Passed for the configured sources and both app and spec projects |
| Automated suites | 53 passed across 36 Node UX checks, 4 Worker contracts and 13 Angular tests in headless Chrome |
| [Browser smoke test](../scripts/browser-smoke.mjs) | Passed in an isolated Chrome profile with real catalogue data. Covered discovery, lists, ratings, favourite removal, keyboard search, Concierge focus, mobile anime, episode navigation, provider switching, seeded resume and simulated login and sign-out. |
| Additional browser checks | Interstellar quick search through full results issued one search request. Hayao Miyazaki surfaced Spirited Away. Tested no results, refinement, anime pagination, sign-up validation, overlays and responsive motion. |
| Playback integration | Breaking Bad season 5 episode 1 kept its path across providers. A seeded season 2 episode 4 entry supplied `startAt=481`. The primary embed remained loading and exposed recovery after 12 seconds. Successful third-party video playback and live progress events remain unconfirmed. |
| Isolated database rehearsal | PGlite used a stub auth schema, authenticated role and built-in UUID function. Applied the migration twice over seeded records. Existing rows survived, a series upsert succeeded alongside a movie with the same ID, and row-level security rejected a cross-account history write. |
| Production publishing | Build and output checks passed, including prerendered content and credential scan. Verified canonical metadata, structured data, sitemap, robots, noindex handling and SPA fallback. |
| Dependency audit | Production dependencies had zero findings. The full development tree had 18 moderate and 1 high after compatible fixes. The high finding concerns transitive tar in CLI tooling. Other affected paths include css-what, glob and minimatch. Review upstream updates before release and rerun the suites after changes. |

## Release checklist

1. Rotate the historical TMDB credential. Configure the replacement in local and CI builds and in [Worker secrets](../cloudflare-worker/README.md). Confirm the existing Gemini secret, allowed origins and rate-limit bindings. Deploy and test the Worker before publishing Pages.
2. Confirm the site path, canonical host and Worker endpoints. Publish the compatible client, back up the database, apply the migration and verify row access and conflict handling on the hosted project.
3. Validate live Supabase sign-in, renewal and sign-out with a designated account. Browser authentication used intercepted responses. Check a real Concierge conversation, a working authorised stream, progress events and resume on the target origin. Verify distribution rights for stills and playback.
4. Recheck physical phones and laptops on realistic networks and monitor field performance after launch.

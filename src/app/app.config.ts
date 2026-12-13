// src/app/app.config.ts
import { environment } from '../environments/environment';
import { ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { HttpBackend, FetchBackend, provideHttpClient, withFetch } from '@angular/common/http';
import { provideClientHydration } from '@angular/platform-browser';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    provideHttpClient(withFetch()),
    // Rewrite only at the transport boundary so hydration can reuse public cache keys.
    {
      provide: HttpBackend,
      useFactory: (): HttpBackend => {
        const network = inject(FetchBackend);
        if (typeof location === 'undefined' || !['localhost', '127.0.0.1'].includes(location.hostname))
          return network;
        return {
          handle: (req) =>
            network.handle(
              req.url.startsWith(environment.tmdbBaseUrl + '/')
                ? req.clone({ url: req.url.replace(environment.tmdbBaseUrl, 'http://127.0.0.1:4320/tmdb') })
                : req,
            ),
        };
      },
    },
    provideClientHydration(),
  ],
};

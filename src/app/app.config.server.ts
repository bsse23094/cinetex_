import { mergeApplicationConfig, ApplicationConfig, inject } from '@angular/core';
import { FetchBackend, HttpBackend, HttpResponse } from '@angular/common/http';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { map } from 'rxjs';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { environment } from '../environments/environment';

// Only the server transport sees the key. Hydration and its cache use the public URL.
function serverTransport(): HttpBackend {
  const backend = inject(FetchBackend);
  const key = process.env['TMDB_API_KEY'];
  return {
    handle(request) {
      if (!key || !request.url.startsWith(environment.tmdbBaseUrl + '/')) return backend.handle(request);
      const upstream = request.clone({
        url: request.url.replace(environment.tmdbBaseUrl, 'https://api.themoviedb.org/3'),
        setParams: { api_key: key },
      });
      return backend
        .handle(upstream)
        .pipe(
          map((event) =>
            event instanceof HttpResponse ? event.clone({ url: request.urlWithParams }) : event,
          ),
        );
    },
  };
}

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: HttpBackend, useFactory: serverTransport },
  ],
};
export const config = mergeApplicationConfig(appConfig, serverConfig);

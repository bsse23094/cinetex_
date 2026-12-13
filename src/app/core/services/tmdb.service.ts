import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { defer, finalize, Observable, of, retry, shareReplay, tap, throwError, timeout, timer } from 'rxjs';
import { environment } from '../../../environments/environment';

type Params = Record<string, number | string>;
interface Page {
  results: any[];
  total_pages: number;
}

@Injectable({ providedIn: 'root' })
export class TMDBService {
  private readonly pending = new Map<string, Observable<any>>();
  private readonly cache = new Map<string, { until: number; data: unknown }>();
  private readonly base = environment.tmdbBaseUrl;
  constructor(private http: HttpClient) {}

  private useSnapshot(): boolean {
    if (typeof document === 'undefined') return true;
    const built = document.querySelector<HTMLMetaElement>('meta[name="catalogue-built"]');
    return !built || Date.now() - Number(built.content) < 3600000;
  }

  private read<T = Page>(path: string, params: Params = {}): Observable<T> {
    const key = path + JSON.stringify(params);
    return defer(() => {
      const hit = this.cache.get(key);
      this.cache.delete(key);
      if (hit && hit.until > Date.now()) {
        this.cache.set(key, hit);
        return of(hit.data as T);
      }
      const current = this.pending.get(key);
      if (current) return current;
      const request = this.http
        .get<T>(this.base + '/' + path, { params, transferCache: this.useSnapshot() })
        .pipe(
          timeout(10500),
          retry({
            count: 1,
            delay: (err) =>
              [502, 503, 504].includes(err.status) && !path.startsWith('search/')
                ? timer(350)
                : throwError(() => err),
          }),
          tap((data) => {
            if (this.cache.size >= 64) this.cache.delete(this.cache.keys().next().value!);
            this.cache.set(key, { data, until: Date.now() + (path.startsWith('search/') ? 90000 : 300000) });
          }),
          finalize(() => this.pending.delete(key)),
          shareReplay({ bufferSize: 1, refCount: true }),
        );
      this.pending.set(key, request);
      return request;
    });
  }

  searchMovies(query: string, page = 1) {
    return this.read('search/movie', { query, page });
  }
  multiSearch(query: string, page = 1) {
    return this.read('search/multi', {
      query: query.trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 200),
      page,
    });
  }
  getMovieDetails(id: number, full = true) {
    return this.read<any>('movie/' + id, full ? { append_to_response: 'credits,similar' } : {});
  }
  getTvDetails(id: number, full = true) {
    return this.read<any>('tv/' + id, full ? { append_to_response: 'credits,similar' } : {});
  }
  getTvSeasonDetails(id: number, season: number) {
    return this.read<any>('tv/' + id + '/season/' + season);
  }
  getTrendingFilms(page = 1) {
    return this.read('trending/movie/week', { page });
  }
  getPopularTv(page = 1) {
    return this.read('tv/popular', { page });
  }
  getTopRatedMovies(page = 1) {
    return this.read('movie/top_rated', { page });
  }
  getPopularAnime(page = 1) {
    return this.browse('anime', page, 0, 0, 'popularity.desc');
  }
  discoverMoviesByGenre(genre: number, page = 1) {
    return this.browse('movie', page, genre, 0, 'popularity.desc');
  }
  getPersonCredits(id: number) {
    return this.read<{ cast: any[]; crew: any[] }>('person/' + id + '/combined_credits');
  }

  browse(type: 'movie' | 'tv' | 'anime', page: number, genre: number, year: number, sort: string) {
    const format = type === 'movie' ? 'movie' : 'tv';
    const params: Params = { page, sort_by: sort };
    if (genre) params['with_genres'] = genre;
    if (type === 'anime') {
      params['with_origin_country'] = 'JP';
      params['with_genres'] = genre ? '16,' + genre : '16';
    }
    if (year) params[format === 'tv' ? 'first_air_date_year' : 'primary_release_year'] = year;
    if (sort === 'vote_average.desc') params['vote_count.gte'] = 100;
    return this.read('discover/' + format, params);
  }
}

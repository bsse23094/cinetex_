import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

// Negative keys are local references only. Public TMDB routes always use the original id.
export function mediaKey(movie: { id: number; media_type?: string }): number {
  return movie.media_type === 'tv' ? -movie.id : movie.id;
}

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  constructor(@Inject(PLATFORM_ID) private platformId: object) {
    if (this.isBrowser) this.upgradeKeys();
  }

  private readonly fallback = new Map<string, unknown>();
  private upgradeKeys(): void {
    if (this.get('cinetex.mediaKeys.v2')) return;
    const movies = this.getMovies();
    const keys = new Set(movies.map(mediaKey));
    const resolve = (id: number) => (id > 0 && keys.has(-id) && !keys.has(id) ? -id : id);
    if (Array.from(keys).some((id) => id < 0)) {
      const user = this.get<any>('currentUser');
      if (Array.isArray(user?.favoriteMovieIds)) {
        user.favoriteMovieIds = user.favoriteMovieIds.map(resolve);
        this.set('currentUser', user);
      }
      const lists = this.getLists();
      for (const list of lists) if (Array.isArray(list.movies)) list.movies = list.movies.map(resolve);
      this.set('lists', lists);
      const ratings = this.get<Record<string, number>>('ratings');
      if (ratings)
        this.set(
          'ratings',
          Object.fromEntries(Object.entries(ratings).map(([id, score]) => [resolve(Number(id)), score])),
        );
    }
    if (!this.fallback.size) this.set('cinetex.mediaKeys.v2', true);
  }

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  get<T>(key: string): T | null {
    if (!this.isBrowser) return null;
    if (this.fallback.has(key)) return this.fallback.get(key) as T;
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  set(key: string, value: unknown): void {
    if (!this.isBrowser) return;
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      this.fallback.delete(key);
    } catch {
      this.fallback.set(key, value);
    }
  }

  remove(key: string): void {
    this.set(key, null);
  }

  // --- List Management ---
  getLists(): any[] {
    const lists = this.get<any[]>('lists');
    return Array.isArray(lists) ? lists : [];
  }

  addList(list: any): void {
    const lists = this.getLists();
    lists.push(list);
    this.set('lists', lists);
  }

  deleteList(listId: string): void {
    let lists = this.getLists();
    lists = lists.filter((l) => l.id !== listId);
    this.set('lists', lists);
  }

  getListById(listId: string): any | undefined {
    return this.getLists().find((l) => l.id === listId);
  }

  // --- Movie Management ---
  getMovies(): any[] {
    const movies = this.get<any[]>('movies');
    return Array.isArray(movies) ? movies : [];
  }

  getMoviesByIds(ids: number[]): any[] {
    const wanted = new Set(ids);
    return this.getMovies().filter((m) => wanted.has(mediaKey(m)));
  }

  // --- User Management ---
  getCurrentUser(): any {
    let user = this.get<any>('currentUser');
    if (!user) {
      user = {
        id: 'me',
        name: 'User',
        email: '',
        favoriteMovieIds: [],
        lists: [],
        joined: new Date(),
      };
      this.set('currentUser', user);
    }
    if (!user.favoriteMovieIds) {
      user.favoriteMovieIds = [];
      this.set('currentUser', user);
    }
    return user;
  }

  addMovieToFavorites(movie: any): void {
    const user = this.getCurrentUser();
    if (!user) return;
    if (!user.favoriteMovieIds.includes(mediaKey(movie))) {
      user.favoriteMovieIds.push(mediaKey(movie));
      this.set('currentUser', user);
    }
    this.remember(movie);
  }

  removeMovieFromFavorites(movieId: number): void {
    const user = this.getCurrentUser();
    if (!user) return;
    user.favoriteMovieIds = user.favoriteMovieIds.filter((id: number) => id !== movieId);
    this.set('currentUser', user);
  }

  addMovieToList(listId: string, movie: any): void {
    const lists = this.getLists();
    let list = lists.find((l) => l.id === listId);
    if (!list) {
      // Optionally create the list if it doesn't exist
      list = {
        id: listId,
        title: listId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        movies: [],
        created: new Date(),
        updated: new Date(),
        isPublic: false,
        userId: 'me',
      };
      lists.push(list);
    }
    if (!list.movies.includes(mediaKey(movie))) {
      list.movies.push(mediaKey(movie));
      this.set('lists', lists);
    }
    this.remember(movie);
  }

  remember(movie: any) {
    const movies = this.getMovies();
    if (movies.some((item) => mediaKey(item) === mediaKey(movie))) return;
    const {
      id,
      title,
      name,
      media_type,
      poster_path,
      backdrop_path,
      release_date,
      first_air_date,
      vote_average,
    } = movie;
    this.set('movies', [
      ...movies,
      {
        id,
        title: title || name,
        media_type,
        poster_path,
        backdrop_path,
        release_date: release_date || first_air_date,
        vote_average,
      },
    ]);
  }

  removeMovieFromList(listId: string, movieId: number): void {
    const lists = this.getLists();
    const list = lists.find((l) => l.id === listId);
    if (list) {
      list.movies = list.movies.filter((id: number) => id !== movieId);
      this.set('lists', lists);
    }
  }
}

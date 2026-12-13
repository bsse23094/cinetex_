import { ScrollCueDirective } from '../../../shared/directives/scroll-cue.directive';
import { ContinueComponent } from '../../../shared/components/continue.component';
import { rank, rememberSearch, fold } from '../../../core/services/search';
import { ProjectionDirective } from '../../../shared/directives/projection.directive';
import { FilmTitleComponent } from '../../../shared/components/film-title.component';
import { CatalogueReelComponent } from './catalogue-reel.component';
import { Component, OnDestroy } from '@angular/core';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { FilmRailDirective } from '../../../shared/directives/film-rail.directive';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, concat, forkJoin, merge, map, of, Subscription, switchMap, from, timeout } from 'rxjs';
import { TMDBService } from '../../../core/services/tmdb.service';
import { Movie } from '../../../core/models/movie.model';
import { StorageService } from '../../../core/services/storage.service';
import { BackdropUrlPipe } from '../../../shared/pipes/backdrop-url.pipe';
import { PosterUrlPipe } from '../../../shared/pipes/poster-url.pipe';
import { RecentScreening, SupabaseAuthService } from '../../../core/services/supabase-auth.service';
import { programme } from './programme';

type BrowseCategory = 'all' | 'movie' | 'tv' | 'anime';
type Mood = 'considered' | 'velocity' | 'afterhours';
type Media = Movie & {
  media_type?: 'movie' | 'tv';
  name?: string;
  first_air_date?: string;
  genre_ids?: number[];
};

@Component({
  selector: 'app-movie-search',
  standalone: true,
  templateUrl: './movie-search.component.html',
  styleUrls: ['./movie-search.component.css', './programme.css', './search-index.css'],
  imports: [ScrollCueDirective,
    ContinueComponent,
    ProjectionDirective,
    FilmTitleComponent,
    CatalogueReelComponent,
    CommonModule,
    FormsModule,
    RouterLink,
    BackdropUrlPipe,
    PosterUrlPipe,
    FilmRailDirective,
  ],
})
export class MovieSearchComponent implements OnDestroy {
  indexOpen = false;
  previousIndex = 0;
  swipeStart: { x: number; y: number } | null = null;
  recentScreening: RecentScreening | null = null;
  query = '';
  searchDraft = '';
  results: Movie[] = [];
  allResults: Movie[] = [];
  loading = false;
  searchError = false;
  discoveryLoading = true;
  discoveryError = false;
  shelvesPending = true;
  activeFilter = 'all';
  sortOrder = 'relevance';
  resultsView: 'posters' | 'list' = 'posters';
  browseCategory: BrowseCategory = 'all';
  readonly featuredChoices = programme;
  featuredMovie = programme[0];
  featuredIndex = 0;
  isFeaturedFavorite = false;
  moodIndex = 0;
  activeMood: Mood = 'considered';
  feedback = '';
  recommendedMovies: Movie[] = [];
  recommendedShows: Movie[] = [];
  recommendedAnime: Movie[] = [];
  topRatedMovies: Movie[] = [];
  actionMovies: Movie[] = [];
  thrillerMovies: Movie[] = [];
  personalizedMovies: Movie[] = [];
  readonly years = Array.from({ length: 100 }, (_, i) => new Date().getFullYear() - i);
  readonly formats = { movies: 'movie', shows: 'tv', anime: 'anime' } as const;
  catalogue?: Exclude<BrowseCategory, 'all'>;
  genres: Record<string, number> = {};
  genre = 0;
  year = 0;
  ordering = 'popularity.desc';
  page = 1;
  pages = 1;
  loadingMore = false;
  reel = false;
  moreError = false;
  private genreOptions(): Record<string, number> {
    const common = { Comedy: 35, Crime: 80, Drama: 18, Family: 10751, Mystery: 9648 };
    return this.catalogue === 'movie'
      ? {
          Action: 28,
          Adventure: 12,
          Animation: 16,
          ...common,
          Fantasy: 14,
          Horror: 27,
          Romance: 10749,
          'Sci-Fi': 878,
          Thriller: 53,
        }
      : {
          'Action & Adventure': 10759,
          ...(this.catalogue === 'tv' ? { Animation: 16 } : {}),
          ...common,
          'Sci-Fi & Fantasy': 10765,
        };
  }
  readonly searchFilters = [
    { key: 'all', label: 'All titles' },
    { key: 'movie', label: 'Films' },
    { key: 'tv', label: 'Series' },
  ];
  readonly moodOptions: { key: Mood; label: string }[] = [
    { key: 'considered', label: 'Slow down' },
    { key: 'velocity', label: 'Feel the rush' },
    { key: 'afterhours', label: 'After hours' },
  ];
  private subscriptions = new Subscription();
  private searchSubscription?: Subscription;
  private discoverySubscription?: Subscription;
  private feedbackTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private movieService: TMDBService,
    private storage: StorageService,
    public router: Router,
    private route: ActivatedRoute,
    private auth: SupabaseAuthService,
  ) {
    this.subscriptions.add(
      this.route.queryParams.subscribe((params) => {
        this.query = String(params['query'] || '')
          .trim()
          .slice(0, 200);
        this.searchDraft = this.query;
        this.browseCategory =
          params['type'] === 'tv' || this.route.snapshot.routeConfig?.path === 'shows' ? 'tv' : 'all';
        this.searchSubscription?.unsubscribe();
        const path = this.route.snapshot.routeConfig?.path as keyof typeof this.formats;
        this.catalogue = this.formats[path];
        if (this.query) this.search();
        else if (this.catalogue) {
          this.genres = this.genreOptions();
          this.genre = +params['genre'] || 0;
          this.year = +params['year'] || 0;
          this.ordering = params['sort'] === 'vote_average.desc' ? 'vote_average.desc' : 'popularity.desc';
          this.browse();
        } else {
          this.results = [];
          this.loading = false;
          if (!this.discoverySubscription) this.loadRecommendedContent();
        }
      }),
    );
    if (this.catalogue) {
      this.reel = this.storage.get('cinetex.reel') === true;
      return;
    }
    this.checkFeaturedFavoriteStatus();
    this.subscriptions.add(
      this.auth.user$
        .pipe(
          switchMap((user) => {
            this.recentScreening = null;
            return user ? from(this.auth.getRecentScreenings()).pipe(catchError(() => of([]))) : of([]);
          }),
        )
        .subscribe((items) => (this.recentScreening = items[0] || null)),
    );
    this.subscriptions.add(
      this.auth.user$
        .pipe(
          switchMap((user) =>
            user
              ? from(this.auth.getTasteProfile()).pipe(
                  switchMap((profile) =>
                    profile[0]
                      ? this.movieService.discoverMoviesByGenre(profile[0].genre_id, 1)
                      : of({ results: [] }),
                  ),
                  catchError(() => of({ results: [] })),
                )
              : of({ results: [] }),
          ),
        )
        .subscribe((res) => {
          this.cachedRows = undefined;
          this.personalizedMovies = this.mapMovies(res.results || [], 'movie');
        }),
    );
  }

  updateCatalogue(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        genre: this.genre || null,
        year: this.year || null,
        sort: this.ordering === 'popularity.desc' ? null : this.ordering,
      },
    });
  }

  browse(page = 1): void {
    const type = this.catalogue;
    if (!type) return;
    this.searchSubscription?.unsubscribe();
    this.loading = page === 1;
    this.loadingMore = !this.loading;
    this.moreError = this.searchError = false;
    if (this.loading) {
      this.results = [];
      this.pages = 1;
    }
    this.searchSubscription = this.movieService
      .browse(type, page, this.genre, this.year, this.ordering)
      .pipe(timeout(15000))
      .subscribe({
        next: (response) => {
          const previous = new Set(this.results.map((movie) => movie.id));
          this.results = [
            ...this.results,
            ...this.mapMovies(response.results, type === 'movie' ? 'movie' : 'tv').filter(
              (movie) => !previous.has(movie.id),
            ),
          ];
          this.page = page;
          this.pages = Math.min(500, response.total_pages);
          this.loading = this.loadingMore = false;
        },
        error: () => {
          this.searchError = page === 1;
          this.moreError = page > 1;
          this.loading = this.loadingMore = false;
        },
      });
  }

  // The filmstrip doubles as a continuous scrub control, with buttons for keyboard use.
  private scrubPointer?: number;
  startScrub(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) return;
    this.scrubPointer = event.pointerId;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.scrub(event);
  }

  scrub(event: PointerEvent): void {
    if (event.pointerId !== this.scrubPointer) return;
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const index = Math.floor(((event.clientX - bounds.left) / bounds.width) * this.featuredChoices.length);
    this.selectFeatured(Math.max(0, Math.min(this.featuredChoices.length - 1, index)));
  }

  stopScrub(): void {
    this.scrubPointer = undefined;
  }

  selectFeatured(index: number): void {
    const movie = this.featuredChoices[index];
    if (!movie || this.featuredIndex === index) return;
    this.previousIndex = this.featuredIndex;
    this.featuredIndex = index;
    this.featuredMovie = movie;
    this.checkFeaturedFavoriteStatus();
  }

  stepFeatured(direction: number): void {
    const count = this.featuredChoices.length;
    this.selectFeatured((this.featuredIndex + direction + count) % count);
  }

  startPosterSwipe(event: TouchEvent): void {
    const touch = event.touches[0];
    this.swipeStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }

  endPosterSwipe(event: TouchEvent): void {
    const start = this.swipeStart;
    this.swipeStart = null;
    if (!start || !event.changedTouches.length) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.5 * Math.abs(touch.clientY - start.y)) {
      this.stepFeatured(dx < 0 ? 1 : -1);
    }
  }

  private cachedRows?: ReturnType<MovieSearchComponent['composeRows']>;
  private lastCategory?: BrowseCategory;
  get contentRows() {
    if (!this.cachedRows || this.lastCategory !== this.browseCategory) {
      this.cachedRows = this.composeRows();
      this.lastCategory = this.browseCategory;
    }
    return this.cachedRows;
  }

  private composeRows() {
    const rows = [
      { title: 'Selected for you', link: null, movies: this.personalizedMovies, type: 'movie' },
      { title: 'Trending this week', link: '/movies', movies: this.recommendedMovies, type: 'movie' },
      { title: 'Popular series', link: '/shows', movies: this.recommendedShows, type: 'tv' },
      { title: 'Anime', link: '/anime', movies: this.recommendedAnime, type: 'anime' },
      {
        title: 'Top-rated films',
        link: '/movies',
        sort: 'vote_average.desc',
        movies: this.topRatedMovies,
        type: 'movie',
      },
    ];
    const seen = new Set<string>();
    return rows
      .filter((row) => this.browseCategory === 'all' || row.type === this.browseCategory)
      .map((row) => ({
        ...row,
        movies: row.movies
          .filter((movie) => {
            const key = this.getMediaType(movie) + '-' + movie.id;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .slice(0, 12),
      }))
      .filter((row) => row.movies.length > 0);
  }

  trackMedia(_: number, movie: Movie): string {
    return ((movie as Media).media_type || 'movie') + '-' + movie.id;
  }

  get moodChoices() {
    const movies =
      this.activeMood === 'considered'
        ? this.topRatedMovies
        : this.activeMood === 'velocity'
          ? this.actionMovies
          : this.thrillerMovies;
    const illustrated = movies.filter((movie) => movie.backdrop_path);
    return illustrated.length ? illustrated : movies;
  }
  get moodFeature(): Movie | null {
    return this.moodChoices[this.moodIndex] || this.moodChoices[0] || null;
  }
  get moodLabel(): string {
    return this.moodOptions.find((mood) => mood.key === this.activeMood)?.label || '';
  }
  moodAvailable(key: Mood): boolean {
    return (
      (key === 'considered'
        ? this.topRatedMovies
        : key === 'velocity'
          ? this.actionMovies
          : this.thrillerMovies
      ).length > 0
    );
  }
  moodState: 'loading' | 'error' | null = null;
  private moodRequest?: Subscription;
  setMood(key: Mood): void {
    this.moodRequest?.unsubscribe();
    this.moodState = null;
    if (this.moodAvailable(key)) {
      this.activeMood = key;
      this.moodIndex = 0;
      return;
    }
    this.moodState = 'loading';
    this.moodRequest = this.movieService.discoverMoviesByGenre(key === 'velocity' ? 28 : 53).subscribe({
      next: (data) => {
        if (!data.results.length) {
          this.moodState = 'error';
          return;
        }
        this[key === 'velocity' ? 'actionMovies' : 'thrillerMovies'] = this.mapMovies(data.results, 'movie');
        this.activeMood = key;
        this.moodIndex = 0;
        this.moodState = null;
      },
      error: () => (this.moodState = 'error'),
    });
  }

  loadRecommendedContent(): void {
    this.discoverySubscription?.unsubscribe();
    this.discoveryLoading = true;
    this.discoveryError = false;
    this.shelvesPending = true;
    const requests = [
      { key: 'recommendedMovies', type: 'movie', request: this.movieService.getTrendingFilms() },
      { key: 'recommendedShows', type: 'tv', request: this.movieService.getPopularTv() },
      { key: 'recommendedAnime', type: 'tv', request: this.movieService.getPopularAnime() },
      { key: 'topRatedMovies', type: 'movie', request: this.movieService.getTopRatedMovies() },
    ] as const;
    let completed = 0;
    this.discoverySubscription = merge(
      ...requests.map((item) =>
        item.request.pipe(
          timeout(15000),
          catchError(() => of({ results: [] })),
          map((response) => ({ key: item.key, type: item.type, results: response.results || [] })),
        ),
      ),
    ).subscribe((data) => {
      this.cachedRows = undefined;
      this[data.key] = this.mapMovies(data.results, data.type);
      completed++;
      this.shelvesPending = completed < requests.length;
      const available = [
        this.recommendedMovies,
        this.recommendedShows,
        this.recommendedAnime,
        this.topRatedMovies,
        this.personalizedMovies,
      ].some((items) => items.length);
      this.discoveryLoading = !available && completed < requests.length;
      this.discoveryError = !available && completed === requests.length;
      if (!this.moodAvailable(this.activeMood)) {
        const availableMood = this.moodOptions.find((mood) => this.moodAvailable(mood.key));
        if (availableMood) this.activeMood = availableMood.key;
      }
    });
  }

  search(): void {
    if (!this.query.trim()) return;
    this.searchSubscription?.unsubscribe();
    this.loading = true;
    this.searchError = false;
    this.results = [];
    this.allResults = [];
    this.activeFilter = 'all';
    this.sortOrder = 'relevance';
    rememberSearch(this.query);
    this.searchSubscription = this.movieService
      .multiSearch(this.query)
      .pipe(
        timeout(15000),
        switchMap((res) => {
          const direct = rank<Media>(
            (res.results || []).filter((item) => item.media_type === 'movie' || item.media_type === 'tv'),
            this.query,
          );
          const people = res.results.filter((item) => item.media_type === 'person');
          const exact = people.filter((person) => fold(person.name || '') === fold(this.query));
          const selected = exact.length ? exact.slice(0, 2) : people.slice(0, 1);
          if (!selected.length) return of(direct);
          const credits = selected.map((person) =>
            this.movieService.getPersonCredits(person.id).pipe(
              timeout(10000),
              catchError(() => of({ cast: [], crew: [] })),
              map((group) => {
                const directed = (group.crew || []).filter((credit) => credit.job === 'Director');
                const items =
                  person.known_for_department === 'Directing' && directed.length
                    ? directed
                    : [...(group.cast || []), ...directed];
                return items.sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0)).slice(0, 18);
              }),
            ),
          );
          const expanded = forkJoin(credits).pipe(
            map((groups) => {
              const matches = groups.flat();
              return exact.length && !direct.some((item) => fold(this.getTitle(item)) === fold(this.query))
                ? [...matches, ...direct]
                : [...direct, ...matches];
            }),
          );
          return direct.length ? concat(of(direct), expanded) : expanded;
        }),
        catchError(() => {
          this.searchError = true;
          return of([]);
        }),
      )
      .subscribe((items) => {
        const seen = new Set<string>();
        this.allResults = this.mapMovies(items).filter((movie) => {
          const key = this.getMediaType(movie) + '-' + movie.id;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        this.sortResults();
        this.loading = false;
      });
  }

  submitSearch(): void {
    const query = this.searchDraft.trim();
    this.router.navigate(['/search'], { queryParams: query ? { query } : {} });
  }
  filterResults(type: string): void {
    this.activeFilter = type;
    this.sortResults();
  }
  watchMedia(movie: Movie): void {
    void this.auth
      .recordTasteSignal({
        tmdbId: movie.id,
        mediaType: this.getMediaType(movie),
        genreIds: (movie as Media).genre_ids || [],
        signal: 'view',
        metadata: { title: this.getTitle(movie) },
      })
      .catch(() => {});
    this.router.navigate(['/watch', movie.id], {
      queryParams: this.getMediaType(movie) === 'tv' ? { type: 'tv', season: 1, episode: 1 } : {},
    });
  }
  addToFavorites(movie: Movie): void {
    const saved = this.storage.getCurrentUser()?.favoriteMovieIds?.includes(movie.id);
    if (saved) this.storage.removeMovieFromFavorites(movie.id);
    else this.storage.addMovieToFavorites(movie);
    this.checkFeaturedFavoriteStatus();
    this.feedback = saved ? 'Removed from favorites' : 'Saved to your favorites';
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => (this.feedback = ''), 3200);
  }
  checkFeaturedFavoriteStatus(): void {
    this.isFeaturedFavorite =
      !!this.featuredMovie &&
      !!this.storage.getCurrentUser()?.favoriteMovieIds?.includes(this.featuredMovie.id);
  }
  getMediaType(movie: Movie): 'movie' | 'tv' {
    return (movie as Media).media_type || 'movie';
  }
  getTitle(movie: Movie): string {
    return movie.title || (movie as Media).name || 'Untitled';
  }
  getReleaseDate(movie: Movie): string {
    return movie.release_date || (movie as Media).first_air_date || '';
  }
  filterCount(type: string): number {
    return type === 'all'
      ? this.allResults.length
      : this.allResults.filter((movie) => this.getMediaType(movie) === type).length;
  }
  sortResults(): void {
    this.results =
      this.activeFilter === 'all'
        ? [...this.allResults]
        : this.allResults.filter((movie) => this.getMediaType(movie) === this.activeFilter);
    if (this.sortOrder === 'rating') this.results.sort((a, b) => b.vote_average - a.vote_average);
    if (this.sortOrder === 'recent')
      this.results.sort((a, b) => this.getReleaseDate(b).localeCompare(this.getReleaseDate(a)));
  }
  private mapMovies(items: any[] = [], fallback?: 'movie' | 'tv'): Movie[] {
    return items.map((item) => ({
      ...item,
      title: item.title || item.name || 'Untitled',
      release_date: item.release_date || item.first_air_date || '',
      poster_path: item.poster_path || null,
      backdrop_path: item.backdrop_path || null,
      overview: item.overview || '',
      vote_average: item.vote_average || 0,
      media_type: item.media_type || fallback || (item.first_air_date ? 'tv' : 'movie'),
    }));
  }
  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.moodRequest?.unsubscribe();
    this.discoverySubscription?.unsubscribe();
    this.searchSubscription?.unsubscribe();
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
  }
}

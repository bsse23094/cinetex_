import { ScrollCueDirective } from '../../../shared/directives/scroll-cue.directive';
import { FilmTitleComponent } from '../../../shared/components/film-title.component';
import { Component, OnInit, OnDestroy, Optional } from '@angular/core';
import { SeoService } from '../../../core/services/seo.service';
import { Subscription, timeout } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TMDBService } from '../../../core/services/tmdb.service';
import { StorageService, mediaKey } from '../../../core/services/storage.service';
import { ListSelectorComponent } from '../../../shared/components/list-selector/list-selector.component';
import {
  GuideSelectComponent,
  GuideOption,
} from '../../../shared/components/guide-select/guide-select.component';
import { MovieDetails } from '../../../core/models/movie.model';
import { RatingStarsComponent } from '../../../shared/components/rating-stars/rating-stars.component';
import { PosterUrlPipe } from '../../../shared/pipes/poster-url.pipe';
import { BackdropUrlPipe } from '../../../shared/pipes/backdrop-url.pipe';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';

interface Episode {
  name: string;
  episode_number: number;
  still_path?: string;
  runtime?: number;
  overview?: string;
}

@Component({
  selector: 'app-movie-detail',
  standalone: true,
  imports: [ScrollCueDirective,
    FilmTitleComponent,
    ListSelectorComponent,
    GuideSelectComponent,
    CommonModule,
    RouterLink,
    PosterUrlPipe,
    RatingStarsComponent,
    BackdropUrlPipe,
    DatePipe,
    DecimalPipe,
  ],
  templateUrl: './movie-detail.component.html',
  styleUrl: './movie-detail.component.css',
  providers: [DatePipe],
})
export class MovieDetailComponent implements OnInit, OnDestroy {
  private routeChanges?: Subscription;
  private detailsRequest?: Subscription;
  private episodesRequest?: Subscription;
  movie!: MovieDetails;
  series = false;
  showLists = false;
  seasons: GuideOption[] = [];
  season = 1;
  episodes: Episode[] = [];
  episodeLimit = 8;
  episodeState: 'loading' | 'ready' | 'error' = 'loading';
  directors = '';
  loading = true;
  loadError = false;
  userRating: number = 0;
  isFavorite: boolean = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private tmdb: TMDBService,
    private storage: StorageService,
    @Optional() private seo: SeoService | null = null,
  ) {}

  ngOnInit() {
    this.series = this.route.snapshot.routeConfig?.path === 'series/:id';
    this.routeChanges = this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('id'));
      this.loadUserData(this.series ? -id : id);
      this.loadMovie(id);
    });
  }

  ngOnDestroy(): void {
    this.routeChanges?.unsubscribe();
    this.detailsRequest?.unsubscribe();
    this.episodesRequest?.unsubscribe();
  }

  private loadMovie(id: number) {
    this.loading = true;
    this.loadError = false;
    this.detailsRequest?.unsubscribe();
    this.episodesRequest?.unsubscribe();
    this.showLists = false;
    const request = this.series ? this.tmdb.getTvDetails(id) : this.tmdb.getMovieDetails(id);
    this.detailsRequest = request.pipe(timeout(15000)).subscribe({
      next: (data: any) => {
        this.movie = {
          ...data,
          title: data.title || data.name,
          release_date: data.release_date || data.first_air_date,
          media_type: this.series ? 'tv' : 'movie',
        };
        if (this.series) {
          this.directors = data.created_by?.map((person: { name: string }) => person.name).join(', ') || '';
          this.seasons = (data.seasons || [])
            .filter((item: { episode_count: number }) => item.episode_count > 0)
            .map((item: { season_number: number; name: string; episode_count: number }) => ({
              value: item.season_number,
              label: item.name || 'Season ' + item.season_number,
              detail: item.episode_count + ' episodes',
            }));
          this.loadSeason(this.seasons.find((s) => s.value > 0)?.value ?? this.seasons[0]?.value ?? 1);
        } else {
          this.directors =
            this.movie.credits?.crew
              ?.filter((person) => person.job === 'Director')
              .map((person) => person.name)
              .join(', ') || '';
        }
        this.loading = false;
        const { title, release_date } = this.movie;
        this.seo?.setMetadata(
          title + (release_date ? ' (' + release_date.slice(0, 4) + ')' : '') + ' | Cinetex',
          (
            data.overview ||
            'Explore ' +
              title +
              ' on Cinetex. Find the cast, discover related titles and save it to your collection.'
          ).slice(0, 160),
          (this.series ? '/series/' : '/movie/') + id,
          false,
          data.backdrop_path ? `https://image.tmdb.org/t/p/w1280${data.backdrop_path}` : undefined,
        );
      },
      error: () => {
        this.loading = false;
        this.loadError = true;
      },
    });
  }

  retry(): void {
    this.loadMovie(Number(this.route.snapshot.paramMap.get('id')));
  }

  loadSeason(season: number): void {
    this.episodesRequest?.unsubscribe();
    this.season = season;
    this.episodeState = 'loading';
    this.episodeLimit = 8;
    this.episodes = [];
    this.episodesRequest = this.tmdb
      .getTvSeasonDetails(this.movie.id, season)
      .pipe(timeout(15000))
      .subscribe({
        next: (data: { episodes?: Episode[] }) => {
          this.episodes = data.episodes || [];
          this.episodeState = 'ready';
        },
        error: () => (this.episodeState = 'error'),
      });
  }

  playMovie(episode = this.episodes[0]?.episode_number || 1) {
    this.router.navigate(['/watch', this.movie.id], {
      queryParams: this.series ? { type: 'tv', season: this.season, episode } : {},
    });
  }

  private loadUserData(movieId: number) {
    const ratings = this.storage.get<{ [key: number]: number }>('ratings') || {};
    this.userRating = ratings[movieId] || 0;

    this.isFavorite = !!this.storage.getCurrentUser()?.favoriteMovieIds?.includes(movieId);
  }

  onChangeRating(rating: number) {
    const ratings = this.storage.get<{ [key: number]: number }>('ratings') || {};
    ratings[mediaKey(this.movie)] = rating;
    this.storage.set('ratings', ratings);
    this.userRating = rating;
    this.storage.remember(this.movie);
  }

  toggleFavourite() {
    if (this.isFavorite) this.storage.removeMovieFromFavorites(mediaKey(this.movie));
    else this.storage.addMovieToFavorites(this.movie);
    this.isFavorite = !this.isFavorite;
  }
}

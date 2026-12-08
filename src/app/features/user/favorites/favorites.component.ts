


import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { User } from '../../../core/models/user.model';
import { Movie } from '../../../core/models/movie.model';
import { StorageService } from '../../../core/services/storage.service';
import { PosterUrlPipe } from '../../../shared/pipes/poster-url.pipe';

@Component({
  selector: 'app-favorites',
  templateUrl: './favorites.component.html',
  styleUrls: ['./favorites.component.css'],
  standalone: true,
  imports: [CommonModule, PosterUrlPipe, DatePipe, DecimalPipe, RouterModule],
  providers: [DatePipe]
})
export class FavoritesComponent implements OnInit {
  user?: User;
  favoriteMovies: Movie[] = [];
  favoriteQuery = '';
  get visibleFavorites(): Movie[] {
    const query = this.favoriteQuery.trim().toLocaleLowerCase();
    return this.favoriteMovies.filter(movie => movie.title.toLocaleLowerCase().includes(query));
  }

  ratingMovieId: number | null = null;
  ratings: { [key: number]: number } = {};

  constructor(private storage: StorageService, private router: Router) {}

  ngOnInit() {
    this.reloadFavorites();
    this.ratings = this.storage.get<{ [key: number]: number }>('ratings') || {};
  }

  reloadFavorites() {
    this.user = this.storage.getCurrentUser();
    if (this.user) {
      this.favoriteMovies = this.storage.getMoviesByIds(this.user.favoriteMovieIds);
    } else {
      this.favoriteMovies = [];
    }
  }


  playMovie(movie: Movie) {
    this.router.navigate(['/watch', movie.id], { queryParams: movie.media_type === 'tv' ? { type: 'tv', season: 1, episode: 1 } : {} });
  }

  rateMovie(movie: Movie) {
    this.ratingMovieId = movie.id;
  }

  getMovieRating(movieId: number): number {
    return this.ratings[movieId] || 0;
  }

  onChangeRating(movieId: number, rating: number) {
    this.ratings[movieId] = rating;
    this.storage.set('ratings', this.ratings);
    this.ratingMovieId = null;
  }
}

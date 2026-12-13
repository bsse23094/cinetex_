import {LibraryHeadingComponent} from '../../../shared/components/library-heading.component';



import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { User } from '../../../core/models/user.model';
import { Movie } from '../../../core/models/movie.model';
import { StorageService, mediaKey } from '../../../core/services/storage.service';
import { PosterUrlPipe } from '../../../shared/pipes/poster-url.pipe';

@Component({
  selector: 'app-favorites',
  templateUrl: './favorites.component.html',
  styleUrls: ['./favorites.component.css'],
  standalone: true,
  imports: [LibraryHeadingComponent, CommonModule, PosterUrlPipe, DatePipe, DecimalPipe, RouterModule],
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

  constructor(private storage: StorageService, private router: Router) {}

  ngOnInit() {
    this.reloadFavorites();
  }

  reloadFavorites() {
    this.user = this.storage.getCurrentUser();
    if (this.user) {
      this.favoriteMovies = this.storage.getMoviesByIds(this.user.favoriteMovieIds);
    } else {
      this.favoriteMovies = [];
    }
  }


  remove(movie:Movie) {
    this.storage.removeMovieFromFavorites(mediaKey(movie));
    this.reloadFavorites();
  }

  playMovie(movie: Movie) {
    this.router.navigate(['/watch', movie.id], { queryParams: movie.media_type === 'tv' ? { type: 'tv', season: 1, episode: 1 } : {} });
  }

}

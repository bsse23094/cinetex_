import {LibraryHeadingComponent} from '../../../shared/components/library-heading.component';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { PosterUrlPipe } from '../../../shared/pipes/poster-url.pipe';
import { RatingStarsComponent } from '../../../shared/components/rating-stars/rating-stars.component';
import { StorageService, mediaKey } from '../../../core/services/storage.service';
import { Movie } from '../../../core/models/movie.model';

@Component({
  selector: 'app-rated-movies',
  standalone: true,
  imports: [LibraryHeadingComponent, RatingStarsComponent, CommonModule, PosterUrlPipe, RouterLink],
  templateUrl: './rated-movies.component.html',
  styleUrls: ['./rated-movies.component.css']
})
export class RatedMoviesComponent implements OnInit {
  ratedMovies: { movie: Movie, rating: number }[] = [];

  minimumRating = 1;
  get visibleRatings() {
    return this.ratedMovies.filter(item => item.rating >= this.minimumRating);
  }

  constructor(private storage: StorageService) {}

  rate(movie:Movie, value:number):void {
    const id = mediaKey(movie);
    const ratings = this.storage.get<Record<number,number>>('ratings') || {};
    if (value) ratings[id] = value;
    else delete ratings[id];
    this.storage.set('ratings', ratings);
    this.refresh();
  }

  ngOnInit() { this.refresh(); }

  private refresh() {
    const ratings = this.storage.get<{ [key: number]: number }>('ratings') || {};
    const ratedIds = Object.keys(ratings).map(id => +id).filter(id => ratings[id] > 0);
    const movies: Movie[] = this.storage.getMoviesByIds(ratedIds);
    this.ratedMovies = movies.map((movie: Movie) => ({ movie, rating: ratings[mediaKey(movie)] })).sort((a,b) => b.rating - a.rating || a.movie.title.localeCompare(b.movie.title));
  }


}

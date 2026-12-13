import { ScrollCueDirective } from '../../../shared/directives/scroll-cue.directive';
import { FilmTitleComponent } from '../../../shared/components/film-title.component';
import { Component, ElementRef, EventEmitter, Input, OnChanges, Output, ViewChild } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Movie } from '../../../core/models/movie.model';
import { BackdropUrlPipe } from '../../../shared/pipes/backdrop-url.pipe';
import { PosterUrlPipe } from '../../../shared/pipes/poster-url.pipe';

@Component({
  selector: 'app-catalogue-reel',
  standalone: true,
  imports: [ScrollCueDirective, FilmTitleComponent, RouterLink, BackdropUrlPipe, PosterUrlPipe, DatePipe, DecimalPipe],
  templateUrl: './catalogue-reel.component.html',
  styleUrl: './catalogue-reel.component.css',
})
export class CatalogueReelComponent implements OnChanges {
  @Input({ required: true }) movies: Movie[] = [];
  @Input() indexLabel = 'Film index';
  @Output() watch = new EventEmitter<Movie>();
  @ViewChild('strip') strip?: ElementRef<HTMLElement>;
  index = 0;

  ngOnChanges(): void {
    this.index = Math.min(this.index, Math.max(0, this.movies.length - 1));
  }

  select(index: number, focus = false): void {
    const strip = this.strip?.nativeElement;
    const frame = strip?.children.item(index) as HTMLElement | null;
    if (!strip || !frame) return;
    this.index = index;
    if (focus) frame.focus({ preventScroll: true });
    const left = frame.offsetLeft - (strip.clientWidth - frame.offsetWidth) / 2;
    strip.scrollTo({
      left,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  navigate(event: KeyboardEvent) {
    const key = event.key;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    const last = this.movies.length - 1;
    this.select(
      key === 'Home' ? 0 : key === 'End' ? last : this.index + (key === 'ArrowLeft' ? -1 : 1),
      true,
    );
  }
}

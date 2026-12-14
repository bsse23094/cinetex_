import { ScrollCueDirective } from '../../../shared/directives/scroll-cue.directive';
import { FilmTitleComponent } from '../../../shared/components/film-title.component';
import {
  Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, ViewChild, inject,
} from '@angular/core';
import type { gsap } from 'gsap';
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
export class CatalogueReelComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) movies: Movie[] = [];
  @Input() indexLabel = 'Film index';
  @Output() watch = new EventEmitter<Movie>();
  @ViewChild('strip') strip?: ElementRef<HTMLElement>;
  @ViewChild('copy') copy?: ElementRef<HTMLElement>;
  index = 0;
  displayedFrame?: Movie;
  private readonly zone = inject(NgZone);
  private motion?: gsap.MatchMedia;
  private destroyed = false;

  get frames(): Movie[] {
    const film = this.movies[this.index];
    if (!film) return [];
    const displayed = this.displayedFrame;
    return displayed && displayed !== film ? [displayed, film] : [film];
  }

  ngOnChanges(): void {
    this.index = Math.min(this.index, Math.max(0, this.movies.length - 1));
    if (!this.displayedFrame || !this.movies.includes(this.displayedFrame)) {
      this.stopTransition();
      this.displayedFrame = this.movies[this.index];
    }
  }

  async revealFrame(film: Movie, image: HTMLImageElement): Promise<void> {
    if (film !== this.movies[this.index] || film === this.displayedFrame) return;
    const preference = '(prefers-reduced-motion: no-preference)';
    const network = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!matchMedia(preference).matches || network.connection?.saveData) {
      this.displayedFrame = film;
      return;
    }

    try {
      const [{ gsap }] = await Promise.all([import('gsap'), image.decode()]);
      if (this.destroyed || !image.isConnected || film !== this.movies[this.index]) return;
      if (!matchMedia(preference).matches) {
        this.displayedFrame = film;
        return;
      }

      this.stopTransition();
      this.zone.runOutsideAngular(() => {
        this.motion = gsap.matchMedia();
        this.motion.add({ motion: preference, reduced: '(prefers-reduced-motion: reduce)' }, ({ conditions }) => {
          const finish = () => this.zone.run(() => {
            this.displayedFrame = film;
          });
          if (conditions?.['reduced'] || this.displayedFrame === film) {
            finish();
            return;
          }
          const timeline = gsap.timeline({ onComplete: finish });
          timeline.fromTo(image, { opacity: 0, xPercent: 3 }, {
            opacity: 1,
            xPercent: 0,
            duration: 0.7,
            ease: 'power2.out',
          });
          const copy = this.copy?.nativeElement.querySelectorAll('small, h2, p');
          if (copy?.length) {
            timeline.from(copy, {
              y: 10,
              opacity: 0.65,
              duration: 0.42,
              stagger: 0.045,
              clearProps: 'opacity,transform',
            }, 0.05);
          }
        });
      });
    } catch {
      if (!this.destroyed && film === this.movies[this.index]) this.displayedFrame = film;
    }
  }

  discardFrame(film: Movie, image: HTMLImageElement): void {
    image.hidden = true;
    if (film === this.movies[this.index]) this.displayedFrame = film;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stopTransition();
  }

  private stopTransition(): void {
    this.motion?.revert();
    this.motion = undefined;
  }

  select(index: number, focus = false): void {
    const strip = this.strip?.nativeElement;
    const frame = strip?.children.item(index) as HTMLElement | null;
    if (!strip || !frame) return;
    if (index !== this.index) {
      this.stopTransition();
      this.index = index;
    }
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

import {rank, recentSearches, rememberSearch} from '../../../core/services/search';
import { Component, Input, Output, EventEmitter, ElementRef, OnDestroy, ViewChild, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription, switchMap, timer, timeout } from 'rxjs';
import { TMDBService } from '../../../core/services/tmdb.service';
import { programme } from '../../../features/movie/movie-search/programme';
import { PosterUrlPipe } from '../../pipes/poster-url.pipe';

interface FinderHit {
  id: number;
  media_type: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  poster_path?: string;
  profile_path?: string;
  release_date?: string;
  first_air_date?: string;
}

@Component({
  selector: 'app-film-finder',
  standalone: true,
  imports: [RouterLink, PosterUrlPipe],
  templateUrl: './film-finder.component.html',
  styleUrl: './film-finder.component.css'
})
export class FilmFinderComponent implements OnDestroy {
  @ViewChild('dialog') dialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('input') input!: ElementRef<HTMLInputElement>;
  @Input() initialQuery = '';
  @Input() openRequested = false;
  @Output() dismiss = new EventEmitter<void>();
  readonly programme = programme;
  ngAfterViewInit(): void {
    queueMicrotask(() => this.syncDialog());
  }

  ngOnChanges(): void {
    this.syncDialog();
  }

  private syncDialog(): void {
    const dialog = this.dialog?.nativeElement;
    if (!dialog?.isConnected) return;
    if (this.openRequested && !dialog.open) this.open(this.initialQuery);
    if (!this.openRequested && dialog.open) this.close();
  }
  recent:string[] = [];
  clearRecent(){ rememberSearch(''); this.recent=[]; }
  query = '';
  hits: FinderHit[] = [];
  state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private readonly movies = inject(TMDBService);
  private readonly router = inject(Router);
  private request?: Subscription;

  open(query: string): void {
    if (!this.dialog.nativeElement.open) {
      this.recent = recentSearches();
      this.input.nativeElement.value = query;
      this.lookup(query);
      this.dialog.nativeElement.showModal();
    }
    this.input.nativeElement.focus({ preventScroll: true });
    this.input.nativeElement.select();
  }

  close(): void {
    if (this.dialog.nativeElement.open) this.dialog.nativeElement.close();
  }

  lookup(value: string): void {
    this.request?.unsubscribe();
    this.query = value.trim().slice(0,200);
    this.hits = [];
    if (this.query.length < 2) {
      this.state = 'idle';
      return;
    }
    this.state = 'loading';
    this.request = timer(this.query.length < 4 ? 230 : 125).pipe(
      switchMap(() => this.movies.multiSearch(this.query).pipe(timeout(8000)))
    ).subscribe({
      next: response => {
        this.hits = rank<FinderHit>((response.results || []).filter((hit: FinderHit) =>
          ['movie', 'tv', 'person'].includes(hit.media_type) && (hit.name || hit.title)
        ),this.query).slice(0,5);
        this.state = 'ready';
      },
      error: () => this.state = 'failed'
    });
  }

  search(query = this.query): void {
    if (!query) return;
    this.close();
    void this.router.navigate(['/search'], { queryParams: { query } });
  }

  select(hit: FinderHit): void {
    if (hit.media_type === 'person') {
      this.search(hit.name);
      return;
    }
    rememberSearch(hit.title || hit.name || this.query);
    this.close();
    if (hit.media_type === 'tv') {
      void this.router.navigate(['/series', hit.id]);
    } else {
      void this.router.navigate(['/movie', hit.id]);
    }
  }

  moveSelection(event: Event, direction: number): void {
    const controls = [this.input.nativeElement, ...this.dialog.nativeElement.querySelectorAll<HTMLElement>('.hit, .finder-programme a, .all-results')];
    const index = controls.indexOf(document.activeElement as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    controls[(index + direction + controls.length) % controls.length].focus();
  }

  cancelLookup(): void {
    if (this.dialog.nativeElement.open) return;
    this.request?.unsubscribe();
    this.dismiss.emit();
  }
  ngOnDestroy(): void { this.request?.unsubscribe(); }
}

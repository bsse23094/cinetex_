import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bookmarks, Bookmark } from '../../core/services/playback';
import { BackdropUrlPipe } from '../pipes/backdrop-url.pipe';

@Component({
  selector: 'app-continue',
  standalone: true,
  imports: [RouterLink, BackdropUrlPipe],
  template: ` @if (titles.length) {
    <section aria-labelledby="continue-title">
      <h2 id="continue-title">Continue <em>watching</em></h2>
      <div class="bookmarks">
        @for (film of titles.slice(0, limit); track film.key) {
          <article>
            <a
              [routerLink]="['/watch', film.movieId]"
              [queryParams]="
                film.mediaType === 'tv' ? { type: 'tv', season: film.season, episode: film.episode } : {}
              "
            >
              <span class="frame">
                @if (film.art) {
                  <img [src]="film.art | backdropUrl: 'w300'" alt="" />
                }
                <i class="fas fa-play" aria-hidden="true"></i>
                @if (film.duration) {
                  <progress
                    [value]="film.progress"
                    [max]="film.duration"
                    aria-label="Watch progress"
                  ></progress>
                }
              </span>
              <span
                ><strong>{{ film.title }}</strong>
                <small>
                  @if (film.mediaType === 'tv') {
                    S{{ film.season }} E{{ film.episode }} ·
                  }
                  {{ minutes(film.progress) }} min in</small
                >
              </span>
            </a>
            <button [attr.aria-label]="'Forget progress for ' + film.title" (click)="forget(film)">
              <i class="fas fa-times" aria-hidden="true"></i>
            </button>
          </article>
        }
      </div>
    </section>
  }`,
  styles: `
    section {
      margin: 32px 0;
      padding: 0 0 22px;
      border-bottom: 1px solid var(--outline-variant);
    }
    h2 {
      font: 400 clamp(34px, 3.6vw, 66px)/1.1 var(--font-display);
      letter-spacing: -0.025em;
      margin-bottom: 18px;
    }
    .bookmarks {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
      gap: 16px 28px;
    }
    article,
    a,
    .frame {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    a {
      flex: 1;
      min-width: 0;
    }
    a:hover,
    button:hover {
      color: var(--accent);
    }
    strong,
    small {
      display: block;
      overflow-wrap: anywhere;
      line-height: 1.35;
    }
    small {
      margin-top: 5px;
      font: 12px var(--font-mono);
      color: var(--on-surface-muted);
    }
    button {
      width: 44px;
      height: 44px;
      flex: none;
    }
    .frame {
      position: relative;
      justify-content: center;
      width: 110px;
      aspect-ratio: 16/10;
      flex: none;
      background: #262522;
      color: white;
    }
    .frame img,
    progress {
      position: absolute;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.64;
    }
    .frame i {
      z-index: 1;
    }
    progress {
      height: 4px;
      bottom: 0;
      accent-color: var(--signal);
      opacity: 1;
    }
  `,
})
export class ContinueComponent implements OnInit, OnDestroy {
  titles: Bookmark[] = [];
  @Input() limit = Infinity;
  minutes(seconds: number) {
    return Math.floor(seconds / 60);
  }
  private refresh = () => (this.titles = bookmarks());
  ngOnInit() {
    this.refresh();
    if (typeof window !== 'undefined') window.addEventListener('storage', this.refresh);
  }
  ngOnDestroy() {
    if (typeof window !== 'undefined') window.removeEventListener('storage', this.refresh);
  }
  forget(film: Bookmark) {
    try {
      localStorage.removeItem(film.key);
      this.refresh();
    } catch {}
  }
}

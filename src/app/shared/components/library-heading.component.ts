import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { StorageService } from '../../core/services/storage.service';

@Component({
  selector: 'app-library-heading',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: ` <header class="library-header">
      <div class="header-content">
        <h1 class="page-title">My <em>library</em></h1>
        <nav class="shelf-links" aria-label="My library">
          <a routerLink="/lists" routerLinkActive="active" ariaCurrentWhenActive="page">Collections</a>
          <a routerLink="/favorites" routerLinkActive="active" ariaCurrentWhenActive="page">Favorites</a>
          <a routerLink="/rated" routerLinkActive="active" ariaCurrentWhenActive="page">Ratings</a>
        </nav>
      </div>
      <button
        class="settings"
        (click)="open = !open"
        [attr.aria-expanded]="open"
        aria-controls="preferences"
        aria-label="Device settings"
      >
        <i class="fas fa-settings" aria-hidden="true"></i><span>Device settings</span>
      </button>
    </header>
    <section id="preferences" [hidden]="!open">
      <h2>On this device</h2>
      <label
        ><input type="checkbox" [checked]="autoplay" (change)="toggleAutoplay()" />Play the next episode
        automatically</label
      >
      <label
        ><input type="checkbox" [checked]="reel" (change)="toggleReel()" />Open catalogues in reel view</label
      >
      <p>Saved titles, ratings and playback positions stay in this browser.</p>
    </section>`,
  styles: `
    .settings,
    label {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      font: 650 14px var(--font-body);
    }
    .settings i {
      font-size: 18px;
      transition: transform 0.45s var(--ease-out);
    }
    .settings:hover,
    .settings[aria-expanded='true'] {
      color: var(--accent);
    }
    .settings[aria-expanded='true'] i {
      transform: rotate(60deg);
    }
    section {
      padding: 20px 28px;
      background: var(--surface-1);
      margin-bottom: 32px;
    }
    input {
      accent-color: var(--accent);
      width: 18px;
      height: 18px;
    }
    p {
      font-size: 13px;
      color: var(--on-surface-muted);
      margin-block: 12px;
    }
    @media (max-width: 600px) {
      header {
        position: relative;
      }
      .settings {
        position: absolute;
        right: 0;
        top: 16px;
        width: 44px;
        justify-content: center;
      }
      .settings span {
        display: none;
      }
    }
  `,
})
export class LibraryHeadingComponent {
  private readonly storage = inject(StorageService);
  open = false;
  autoplay = this.storage.get('cinetex.autoplay') === true;
  reel = this.storage.get('cinetex.reel') === true;
  toggleAutoplay() {
    this.autoplay = !this.autoplay;
    this.storage.set('cinetex.autoplay', this.autoplay);
  }
  toggleReel() {
    this.reel = !this.reel;
    this.storage.set('cinetex.reel', this.reel);
  }
}

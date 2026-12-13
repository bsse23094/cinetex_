import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Movie } from '../../core/models/movie.model';

@Component({
  selector: 'app-film-title',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` @switch (film.media_type === 'tv' ? 0 : film.id) {
      @case (335984) {
        <img src="assets/programme/blade.svg" alt="Blade Runner 2049" />
      }
      @case (438631) {
        <ng-container [ngTemplateOutlet]="dune" />
      }
      @case (693134) {
        <ng-container [ngTemplateOutlet]="dune" />
      }
      @case (414906) {
        <span class="bat"><b>THE</b>BATMAN</span>
      }
      @case (129) {
        <span class="spirit">Spirited <em>Away</em></span>
      }
      @case (157336) {
        <svg class="space" viewBox="0 0 600 72" aria-hidden="true">
          <text x="2" y="56" textLength="596" lengthAdjust="spacingAndGlyphs">INTERSTELLAR</text>
        </svg>
      }
      @case (872585) {
        <span class="fire">Oppenheimer</span>
      }
      @case (120467) {
        <span class="hotel">The Grand<br />Budapest Hotel</span>
      }
      @default {
        <span class="standard" [class.long]="film.title.length > 28">{{ film.title }}</span>
      }
    }
    <ng-template #dune>
      <span class="dune">
        <svg viewBox="0 0 562 106" fill="none" stroke="currentColor" stroke-width="6.5" aria-hidden="true">
          <path
            d="M5 4h53a49 49 0 0 1 0 98H5M155 3v50a49 49 0 0 0 98 0V3M308 103V53a49 49 0 0 1 98 0v50M557 4h-53a49 49 0 0 0 0 98h53"
          />
          <circle cx="511" cy="53" r="6.2" fill="currentColor" stroke="none" />
        </svg>
        @if (film.id === 693134) {
          <small>Part Two</small>
        }
      </span>
    </ng-template>`,
  imports: [NgTemplateOutlet],
  styles: `
    :host {
      display: block;
      container-type: inline-size;
    }
    span {
      display: block;
      line-height: 1;
      text-wrap: balance;
      overflow-wrap: anywhere;
      letter-spacing: normal;
    }
    img {
      width: min(100%, 450px);
      filter: var(--title-filter, none);
    }
    .dune {
      width: min(100%, 580px);
      text-align: center;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
    }
    small {
      display: block;
      padding-left: 0.85em;
      margin-top: 1.45em;
      font: 500 clamp(10px, 2.9cqi, 17px)/1 var(--font-body);
      letter-spacing: 0.85em;
      text-transform: uppercase;
    }
    .bat,
    .fire {
      font: 800 min(31cqi, 164px)/0.83 var(--font-poster);
      letter-spacing: -0.045em;
      white-space: nowrap;
    }
    .bat b {
      font-size: 0.26em;
      vertical-align: top;
      display: inline-block;
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      line-height: 1.2;
      margin-top: 0.23em;
    }
    .fire {
      font-size: min(13cqi, 80px);
      text-transform: uppercase;
      letter-spacing: 0.024em;
    }
    .space {
      font:
        400 56px Georgia,
        serif;
      letter-spacing: 9px;
      fill: currentColor;
    }
    .hotel {
      font:
        700 9.2cqi/1.05 Georgia,
        serif;
      text-align: center;
      text-transform: uppercase;
      letter-spacing: 0.022em;
    }
    .spirit,
    .standard {
      font: 400 min(16cqi, 106px)/0.98 var(--font-display);
      letter-spacing: -0.035em;
    }
    .spirit {
      font-size: 19cqi;
    }
    .long {
      font-size: clamp(30px, 10.5cqi, 65px);
    }
  `,
})
export class FilmTitleComponent {
  @Input({ required: true }) film!: Movie;
}

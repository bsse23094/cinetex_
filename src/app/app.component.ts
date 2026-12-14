import { PageScrollDirective } from './shared/directives/page-scroll.directive';
import { FilmFinderComponent } from './shared/components/film-finder/film-finder.component';
// src/app/app.component.ts
import {
  Component,
  OnInit,
  OnDestroy,
  HostListener,
  NgZone,
  inject,
  Renderer2,
  ElementRef,
  ViewChild,
  PLATFORM_ID,
} from '@angular/core';
import { FocusTrapDirective } from './shared/directives/focus-trap.directive';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { FooterComponent } from './shared/components/footer/footer.component';
import { ChatbotComponent } from './shared/components/chatbot/chatbot.component';
import { AuthUser, SupabaseAuthService } from './core/services/supabase-auth.service';
import { SeoService } from './core/services/seo.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    FocusTrapDirective,
    PageScrollDirective,
    FooterComponent,
    ChatbotComponent,
    FilmFinderComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'cinetex';
  isScrolled = false;
  mobileMenuOpen = false;
  isAuthRoute = false;
  isPlayerRoute = false;
  path = '/';
  headerQuery = '';
  conciergeOpen = false;
  @ViewChild('conciergeTrigger') conciergeTrigger?: ElementRef<HTMLButtonElement>;
  finderOpen = false;
  readonly sections = [
    { path: '/', name: 'Discover' },
    { path: '/movies', name: 'Films' },
    { path: '/shows', name: 'Series' },
    { path: '/anime', name: 'Anime' },
    { path: '/lists', name: 'Library' },
  ];
  get usePageSmoothing(): boolean {
    return !this.isAuthRoute && !this.isPlayerRoute && this.path !== '/lists';
  }

  active(path: string) {
    if (path === '/lists')
      return ['/lists', '/favorites', '/rated'].includes(this.path) || this.path.startsWith('/list/');
    return path === this.path || (path === '/' && this.path === '/search');
  }
  authUser: AuthUser | null = null;
  private router = inject(Router);
  private zone = inject(NgZone);
  private renderer = inject(Renderer2);
  private platformId = inject(PLATFORM_ID);
  private auth = inject(SupabaseAuthService);
  private seo = inject(SeoService);
  private authSubscription?: Subscription;
  private authRouteSubscription?: Subscription;

  ngOnInit() {
    this.seo.start();
    if (isPlatformBrowser(this.platformId)) {
      this.zone.runOutsideAngular(() => {
        window.addEventListener('scroll', this.updateHeader, { passive: true });
        document.addEventListener('error', this.replaceBrokenArt, true);
      });
    }
    this.path = this.router.url.split('?')[0];
    this.isAuthRoute = this.router.url.startsWith('/auth');
    this.isPlayerRoute = this.router.url.startsWith('/watch');
    this.headerQuery = this.router.parseUrl(this.router.url).queryParams['query'] || '';
    this.authRouteSubscription = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.path = event.urlAfterRedirects.split('?')[0];
        this.isAuthRoute = event.urlAfterRedirects.startsWith('/auth');
        this.isPlayerRoute = event.urlAfterRedirects.startsWith('/watch');
        this.finderOpen = false;
        this.conciergeOpen = false;
        this.headerQuery = this.router.parseUrl(event.urlAfterRedirects).queryParams['query'] || '';
        if (this.mobileMenuOpen) this.closeMobileMenu();
      });
    this.authSubscription = this.auth.user$.subscribe((user) => (this.authUser = user));
  }

  ngOnDestroy() {
    if (isPlatformBrowser(this.platformId)) {
      window.removeEventListener('scroll', this.updateHeader);
      document.removeEventListener('error', this.replaceBrokenArt, true);
      this.renderer.removeStyle(document.body, 'overflow');
    }
    this.authRouteSubscription?.unsubscribe();
    this.authSubscription?.unsubscribe();
  }

  private updateHeader = () => {
    const scrolled = window.scrollY > 50;
    if (scrolled !== this.isScrolled) this.zone.run(() => (this.isScrolled = scrolled));
  };

  private replaceBrokenArt = (event: Event) => {
    const image = event.target;
    if (image instanceof HTMLImageElement && image.src.startsWith('https://image.tmdb.org/')) {
      image.src = 'assets/no-poster.svg';
    }
  };

  @HostListener('window:resize')
  onWindowResize() {
    if (this.mobileMenuOpen && window.innerWidth > 1050) this.closeMobileMenu();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.mobileMenuOpen) this.closeMobileMenu();
  }

  @HostListener('document:keydown', ['$event'])
  onSearchShortcut(event: KeyboardEvent) {
    const command = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
    if (document.querySelector('.modal-overlay, dialog[open]') || this.conciergeOpen) return;
    if (
      (!command && (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey)) ||
      this.isAuthRoute
    )
      return;
    const target = event.target;
    if (
      !command &&
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
        target.getAttribute('role') === 'combobox')
    )
      return;
    event.preventDefault();
    this.openFinder();
  }

  openFinder(): void {
    this.conciergeOpen = false;
    if (this.mobileMenuOpen) this.closeMobileMenu();
    this.finderOpen = true;
  }

  openConcierge(): void {
    if (this.mobileMenuOpen) this.closeMobileMenu();
    this.conciergeTrigger?.nativeElement.focus({ preventScroll: true });
    this.conciergeOpen = true;
  }

  closeConcierge(): void {
    this.conciergeOpen = false;
    this.conciergeTrigger?.nativeElement.focus({ preventScroll: true });
  }

  toggleMobileMenu() {
    this.conciergeOpen = false;
    this.mobileMenuOpen = !this.mobileMenuOpen;
    this.updateBodyOverflow();
  }

  closeMobileMenu() {
    this.mobileMenuOpen = false;
    this.updateBodyOverflow();
  }

  private updateBodyOverflow() {
    const body = document.body;
    if (this.mobileMenuOpen) {
      this.renderer.setStyle(body, 'overflow', 'hidden');
    } else {
      this.renderer.removeStyle(body, 'overflow');
    }
  }

  get profileName(): string {
    const displayName = this.authUser?.user_metadata?.['display_name'];
    if (typeof displayName === 'string' && displayName.trim()) return displayName.trim();
    return this.authUser?.email?.split('@')[0] || 'profile';
  }
}

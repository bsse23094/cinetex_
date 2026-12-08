


import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Subscription, catchError, from, map, of, switchMap } from 'rxjs';
import { AuthUser, RecentScreening, SupabaseAuthService } from '../../../core/services/supabase-auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
  imports: [CommonModule, RouterLink]
})
export class ProfileComponent implements OnInit, OnDestroy {
  user: AuthUser | null = null;
  screenings: RecentScreening[] = [];
  historyState: 'loading' | 'ready' | 'error' = 'loading';
  removing: RecentScreening | null = null;
  historyMessage = '';
  private userSubscription?: Subscription;

  constructor(private readonly auth: SupabaseAuthService, private readonly router: Router) {}

  ngOnInit(): void {
    this.loadHistory();
  }

  loadHistory(): void {
    this.userSubscription?.unsubscribe();
    this.userSubscription = this.auth.user$.pipe(switchMap(user => {
      this.user = user;
      this.historyMessage = '';
      this.removing = null;
      this.screenings = [];
      this.historyState = 'loading';
      return (user ? from(this.auth.getRecentScreenings()) : of([])).pipe(
        map(items => ({ items, state: 'ready' as const })),
        catchError(() => of({ items: [], state: 'error' as const }))
      );
    })).subscribe(result => {
      this.screenings = result.items;
      this.historyState = result.state;
    });
  }

  async removeScreening(film: RecentScreening): Promise<void> {
    if (this.removing) return;
    this.removing = film;
    this.historyMessage = '';
    try {
      await this.auth.removeScreening(film);
      if (this.removing !== film) return;
      this.screenings = this.screenings.filter(item => item !== film);
      this.historyMessage = film.title + ' removed from viewing history.';
    } catch {
      if (this.removing === film) this.historyMessage = 'Unable to remove this title. Try again.';
    } finally {
      if (this.removing === film) this.removing = null;
    }
  }

  ngOnDestroy(): void {
    this.userSubscription?.unsubscribe();
  }

  get displayName(): string {
    const name = this.user?.user_metadata?.['display_name'];
    if (typeof name === 'string' && name.trim()) return name.trim();
    return this.user?.email?.split('@')[0] || 'Cinetex member';
  }

  get initial(): string {
    return this.displayName.charAt(0).toUpperCase();
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigate(['/search']);
  }
}

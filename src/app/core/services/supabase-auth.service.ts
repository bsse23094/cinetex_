import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';

export type TasteSignal = 'view' | 'favorite' | 'rate' | 'dismiss' | 'list';

export interface TasteSignalInput {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  genreIds?: number[];
  signal: TasteSignal;
  rating?: number;
  metadata?: Record<string, unknown>;
}

export interface RecentScreening {
  tmdb_id: number;
  media_type: 'movie' | 'tv';
  title: string;
  season: number | null;
  episode: number | null;
}

export interface TasteProfile {
  genre_id: number;
  affinity: number;
}

export interface AuthUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

interface AuthSession {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  user: AuthUser;
}

interface AuthResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: AuthUser;
  msg?: string;
  message?: string;
  error_description?: string;
}

@Injectable({ providedIn: 'root' })
export class SupabaseAuthService {
  private readonly isBrowser: boolean;
  private session: AuthSession | null = null;
  private readonly sessionStorageKey = 'cinetex.supabase.session';

  readonly user$ = new BehaviorSubject<AuthUser | null>(null);
  readonly ready$ = new BehaviorSubject(false);

  constructor(@Inject(PLATFORM_ID) platformId: object) {
    this.isBrowser = isPlatformBrowser(platformId);
    if (!this.isBrowser) {
      this.ready$.next(true);
      return;
    }
    void this.restoreSession();
  }

  private get baseHeaders(): HeadersInit {
    return {
      apikey: environment.supabasePublishableKey,
      'Content-Type': 'application/json',
    };
  }

  private async restoreSession(): Promise<void> {
    try {
      const saved = localStorage.getItem(this.sessionStorageKey);
      if (!saved) return;
      const session = JSON.parse(saved) as AuthSession;
      if (!session.access_token || !session.user?.id) return;
      this.session = session;
      const valid = await this.validSession();
      if (valid && valid === session) this.user$.next(valid.user);
    } catch {
      // Inaccessible storage or invalid saved JSON should not prevent startup.
    } finally {
      this.ready$.next(true);
    }
  }

  private renewing?: Promise<AuthSession | null>;

  private async validSession(): Promise<AuthSession | null> {
    const current = this.session;
    if (!current?.expires_at || current.expires_at > Date.now() / 1000 + 60) return current;
    if (this.renewing) return this.renewing;
    this.renewing = this.renew(current).finally(() => (this.renewing = undefined));
    return this.renewing;
  }

  private async renew(current: AuthSession): Promise<AuthSession | null> {
    try {
      if (!current.refresh_token) {
        this.clearSession();
        return null;
      }
      const result = await fetch(environment.supabaseUrl + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: this.baseHeaders,
        signal: AbortSignal.timeout(9000),
        body: JSON.stringify({ refresh_token: current.refresh_token }),
      });
      if (this.session !== current) return null;
      if ([400, 401, 403].includes(result.status)) {
        this.clearSession();
        return null;
      }
      const data = await this.parseResponse(result);
      if (this.session !== current || !data.access_token || !data.user) return null;
      this.saveSession(data);
      return this.session;
    } catch {
      return null;
    }
  }

  private clearSession(): void {
    this.session = null;
    if (this.isBrowser) {
      try {
        localStorage.removeItem(this.sessionStorageKey);
      } catch {}
    }
    this.user$.next(null);
  }

  private saveSession(response: AuthResponse): void {
    if (!response.access_token || !response.user) return;
    this.session = {
      access_token: response.access_token,
      refresh_token: response.refresh_token,
      expires_at: response.expires_in ? Math.floor(Date.now() / 1000) + response.expires_in : undefined,
      user: response.user,
    };
    try {
      localStorage.setItem(this.sessionStorageKey, JSON.stringify(this.session));
    } catch {
      /* memory-only session */
    }
    if (this.user$.value?.id !== response.user.id) this.user$.next(response.user);
  }

  private async parseResponse(response: Response): Promise<AuthResponse> {
    const data = (await response.json().catch(() => ({}))) as AuthResponse;
    if (!response.ok)
      throw new Error(data.message || data.msg || data.error_description || 'Supabase request failed.');
    return data;
  }

  async signIn(email: string, password: string): Promise<string | null> {
    try {
      const response = await fetch(`${environment.supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: this.baseHeaders,
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({ email, password }),
      });
      const data = await this.parseResponse(response);
      if (!data.access_token || !data.user?.id) return 'Sign-in response was incomplete.';
      this.saveSession(data);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : 'Unable to sign in.';
    }
  }

  async signUp(
    email: string,
    password: string,
    displayName: string,
  ): Promise<{ error: string | null; needsEmailConfirmation: boolean }> {
    try {
      const response = await fetch(`${environment.supabaseUrl}/auth/v1/signup`, {
        method: 'POST',
        headers: this.baseHeaders,
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({ email, password, data: { display_name: displayName.trim() } }),
      });
      const data = await this.parseResponse(response);
      this.saveSession(data);
      return { error: null, needsEmailConfirmation: !data.access_token };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Unable to create your account.',
        needsEmailConfirmation: false,
      };
    }
  }

  async signOut(): Promise<void> {
    const token = this.session?.access_token;
    this.clearSession();
    if (token) {
      await fetch(`${environment.supabaseUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: { ...this.baseHeaders, Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
  }

  async recordTasteSignal(input: TasteSignalInput): Promise<void> {
    const session = await this.validSession();
    const user = session?.user;
    const token = session?.access_token;
    if (!user || !token) return;

    const send = (key: string) =>
      fetch(environment.supabaseUrl + '/rest/v1/user_movie_signals?on_conflict=' + key, {
        method: 'POST',
        headers: {
          ...this.baseHeaders,
          Authorization: `Bearer ${token}`,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          user_id: user.id,
          tmdb_id: input.tmdbId,
          media_type: input.mediaType,
          signal: input.signal,
          rating: input.rating ?? null,
          genre_ids: input.genreIds ?? [],
          metadata: input.metadata ?? {},
        }),
      });
    let response = await send('user_id,tmdb_id,media_type,signal');
    // During a rolling upgrade, retry only a missing conflict target.
    if (response.status === 400 && (await response.json().catch(() => null))?.code === '42P10') {
      response = await send('user_id,tmdb_id,signal');
    }
    if (!response.ok) throw new Error('Unable to save your taste signal.');
  }

  async saveScreening(screening: RecentScreening): Promise<void> {
    const session = await this.validSession();
    if (!session) return;
    const response = await fetch(
      environment.supabaseUrl + '/rest/v1/recent_screenings?on_conflict=user_id,media_type,tmdb_id',
      {
        method: 'POST',
        headers: {
          ...this.baseHeaders,
          Authorization: 'Bearer ' + session.access_token,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({ ...screening, user_id: session.user.id }),
      },
    );
    if (!response.ok) throw new Error('Unable to save screening.');
  }

  async getRecentScreenings(): Promise<RecentScreening[]> {
    const session = await this.validSession();
    if (!session) return [];
    const query = new URLSearchParams({
      select: 'tmdb_id,media_type,title,season,episode',
      user_id: 'eq.' + session.user.id,
      order: 'updated_at.desc',
      limit: '8',
    });
    const response = await fetch(environment.supabaseUrl + '/rest/v1/recent_screenings?' + query, {
      headers: { ...this.baseHeaders, Authorization: 'Bearer ' + session.access_token },
    });
    if (!response.ok) throw new Error('Unable to load viewing history.');
    return response.json();
  }

  async removeScreening(screening: RecentScreening): Promise<void> {
    const session = await this.validSession();
    if (!session) throw new Error('Sign in to update viewing history.');
    const query = new URLSearchParams({
      user_id: 'eq.' + session.user.id,
      tmdb_id: 'eq.' + screening.tmdb_id,
      media_type: 'eq.' + screening.media_type,
    });
    const response = await fetch(environment.supabaseUrl + '/rest/v1/recent_screenings?' + query, {
      method: 'DELETE',
      headers: { ...this.baseHeaders, Authorization: 'Bearer ' + session.access_token },
    });
    if (!response.ok) throw new Error('Unable to remove this screening.');
  }

  async getTasteProfile(): Promise<TasteProfile[]> {
    const token = (await this.validSession())?.access_token;
    if (!token) return [];
    const response = await fetch(`${environment.supabaseUrl}/rest/v1/rpc/get_user_taste_profile`, {
      method: 'POST',
      headers: { ...this.baseHeaders, Authorization: `Bearer ${token}` },
      body: '{}',
    });
    if (!response.ok) throw new Error('Unable to load your taste profile.');
    return (await response.json()) as TasteProfile[];
  }
}

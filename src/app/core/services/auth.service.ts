import { HttpClient, HttpContext } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  AuthUser,
  LoginRequest,
  UserRole,
} from '../models/auth.models';
import { SKIP_ERROR_TOAST } from '../models/error.models';
import { decodeJwtPayload, extractUserFromJwt, isJwtExpired } from '../utils/jwt.utils';
import { ApiStatusService } from './api-status.service';
import { ErrorBannerService } from './error-banner.service';

const TOKEN_STORAGE_KEY = 'valence_access_token';
const TOKEN_TYPE_STORAGE_KEY = 'valence_token_type';

/**
 * Manages authentication state, JWT decoding, and session lifecycle.
 *
 * Security note: storing JWTs in sessionStorage keeps the token scoped to the
 * current browser tab (unlike localStorage) while surviving page reloads,
 * though any browser-accessible storage remains exposed to XSS compared to
 * HttpOnly cookies.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiStatus = inject(ApiStatusService);
  private readonly errorBanner = inject(ErrorBannerService);

  private readonly loginUrl = `${environment.apiBaseUrl}/api/auth/login`;

  private readonly tokenSignal = signal<string | null>(this.readInitialToken());
  private readonly tokenTypeSignal = signal<string>(this.readStorage(TOKEN_TYPE_STORAGE_KEY) || 'Bearer');
  readonly sessionMessage = signal<string | null>(null);

  readonly accessToken = this.tokenSignal.asReadonly();
  readonly tokenType = this.tokenTypeSignal.asReadonly();

  readonly currentUser = computed<AuthUser | null>(() => {
    const token = this.tokenSignal();
    return extractUserFromJwt(token);
  });

  readonly username = computed<string | null>(() => this.currentUser()?.username ?? null);

  readonly roles = computed<UserRole[]>(() => this.currentUser()?.roles ?? []);

  readonly isAuthenticated = computed<boolean>(() => this.currentUser() !== null);

  readonly isAdmin = computed<boolean>(() => this.roles().includes('ROLE_ADMIN'));

  readonly isClient = computed<boolean>(() => this.roles().includes('ROLE_CLIENT'));

  login(credentials: LoginRequest): Observable<AuthResponse> {
    this.sessionMessage.set(null);
    return this.http
      .post<AuthResponse>(this.loginUrl, credentials, {
        context: new HttpContext().set(SKIP_ERROR_TOAST, true),
      })
      .pipe(
        tap((response) => {
          this.apiStatus.markOnline();
          this.errorBanner.clear();
          this.setSession(response);
        }),
      );
  }

  hasRole(role: UserRole): boolean {
    return this.roles().includes(role);
  }

  hasValidSession(): boolean {
    return this.getValidToken() !== null;
  }

  hasAnyRole(expectedRoles: readonly UserRole[]): boolean {
    if (expectedRoles.length === 0) {
      return this.isAuthenticated();
    }
    const activeRoles = this.roles();
    return expectedRoles.some((role) => activeRoles.includes(role));
  }

  getAuthorizationHeaderValue(): string | null {
    const token = this.getValidToken();
    if (!token) {
      return null;
    }
    const type = this.tokenTypeSignal() || 'Bearer';
    return `${type} ${token}`;
  }

  getValidToken(): string | null {
    const token = this.tokenSignal();
    if (!token) {
      return null;
    }
    const payload = decodeJwtPayload(token);
    if (!payload || isJwtExpired(payload)) {
      this.clearSession();
      return null;
    }
    return token;
  }

  setSession(response: AuthResponse): void {
    const token = response.accessToken?.trim();
    if (!token || !extractUserFromJwt(token)) {
      this.clearSession();
      throw new Error('Jeton JWT invalide ou expiré reçu du serveur.');
    }

    const tokenType = response.tokenType?.trim() || 'Bearer';
    this.writeStorage(TOKEN_STORAGE_KEY, token);
    this.writeStorage(TOKEN_TYPE_STORAGE_KEY, tokenType);
    this.tokenSignal.set(token);
    this.tokenTypeSignal.set(tokenType);
  }

  clearSession(): void {
    this.removeStorage(TOKEN_STORAGE_KEY);
    this.removeStorage(TOKEN_TYPE_STORAGE_KEY);
    this.tokenSignal.set(null);
    this.tokenTypeSignal.set('Bearer');
  }

  clearSessionMessage(): void {
    this.sessionMessage.set(null);
  }

  logout(options?: { reason?: string; returnUrl?: string; skipNavigation?: boolean }): void {
    this.clearSession();
    this.errorBanner.clear();
    if (options?.reason) {
      this.sessionMessage.set(options.reason);
    } else {
      this.sessionMessage.set(null);
    }

    if (options?.skipNavigation) {
      return;
    }

    const returnUrl =
      options?.returnUrl && options.returnUrl.startsWith('/') && !options.returnUrl.startsWith('/login')
        ? options.returnUrl
        : undefined;

    void this.router.navigate(['/login'], {
      queryParams: returnUrl ? { returnUrl } : undefined,
      replaceUrl: true,
    });
  }

  private readInitialToken(): string | null {
    const stored = this.readStorage(TOKEN_STORAGE_KEY);
    if (!stored) {
      return null;
    }
    if (!extractUserFromJwt(stored)) {
      this.removeStorage(TOKEN_STORAGE_KEY);
      this.removeStorage(TOKEN_TYPE_STORAGE_KEY);
      return null;
    }
    return stored;
  }

  private readStorage(key: string): string | null {
    try {
      return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(key, value);
      }
    } catch {
      // Ignore storage failures in restricted browser environments.
    }
  }

  private removeStorage(key: string): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(key);
      }
    } catch {
      // Ignore storage failures in restricted browser environments.
    }
  }
}

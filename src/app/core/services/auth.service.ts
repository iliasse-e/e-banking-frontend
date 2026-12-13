import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { environment } from '../../../environments/environment';
import { AuthUser, UserRole } from '../models/auth.models';
import { decodeJwtPayload, extractUserFromJwt, isJwtExpired, rolesMatch } from '../utils/jwt.utils';
import { ApiStatusService } from './api-status.service';
import { ErrorBannerService } from './error-banner.service';

export const KEYCLOAK_CLIENT = new InjectionToken<Keycloak>('KEYCLOAK_CLIENT', {
  providedIn: 'root',
  factory: () => new Keycloak(environment.keycloak),
});

/**
 * Manages Keycloak OIDC authentication, token refresh, and session state.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly keycloak = inject(KEYCLOAK_CLIENT);
  private readonly router = inject(Router);
  private readonly apiStatus = inject(ApiStatusService);
  private readonly errorBanner = inject(ErrorBannerService);

  private initPromise: Promise<boolean> | null = null;

  private readonly tokenSignal = signal<string | null>(null);
  readonly initialized = signal<boolean>(false);
  readonly authError = signal<string | null>(null);
  readonly sessionMessage = signal<string | null>(null);

  readonly accessToken = this.tokenSignal.asReadonly();

  readonly currentUser = computed<AuthUser | null>(() => {
    const token = this.tokenSignal();
    return extractUserFromJwt(token);
  });

  readonly username = computed<string | null>(() => this.currentUser()?.username ?? null);

  readonly roles = computed<UserRole[]>(() => this.currentUser()?.roles ?? []);

  readonly isAuthenticated = computed<boolean>(() => this.currentUser() !== null);

  readonly isAdmin = computed<boolean>(() => this.hasAnyRole(['ROLE_ADMIN']));

  readonly isClient = computed<boolean>(() => this.hasAnyRole(['ROLE_CLIENT', 'ROLE_USER']));

  /**
   * Initializes the Keycloak adapter once at application startup using `check-sso` + PKCE S256.
   */
  init(): Promise<boolean> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.runInit();
    return this.initPromise;
  }

  private async runInit(): Promise<boolean> {
    this.registerKeycloakCallbacks();

    const silentCheckSsoRedirectUri =
      typeof window !== 'undefined' && typeof document !== 'undefined'
        ? new URL('silent-check-sso.html', document.baseURI).href
        : undefined;

    try {
      const authenticated = await this.keycloak.init({
        onLoad: 'check-sso',
        silentCheckSsoRedirectUri,
        pkceMethod: 'S256',
        checkLoginIframe: false,
      });

      this.syncFromKeycloak();
      this.authError.set(null);

      if (authenticated && this.isAuthenticated()) {
        this.apiStatus.markOnline();
        this.errorBanner.clear();
      }

      this.initialized.set(true);
      return this.isAuthenticated();
    } catch {
      this.tokenSignal.set(null);
      this.initPromise = null;
      this.initialized.set(true);
      this.authError.set(
        `Impossible de joindre le serveur Keycloak (${environment.keycloak.url}). Vérifiez qu'il est démarré.`,
      );
      return false;
    }
  }

  /**
   * Redirects the user to the Keycloak login page and returns to `returnUrl` after authentication.
   */
  async login(returnUrl = '/dashboard'): Promise<void> {
    this.authError.set(null);
    this.sessionMessage.set(null);

    if (!this.keycloak.didInitialize) {
      const alreadyAuthenticated = await this.init();
      if (alreadyAuthenticated) {
        await this.router.navigateByUrl(this.sanitizeReturnUrl(returnUrl));
        return;
      }
      if (this.authError()) {
        throw new Error(this.authError() ?? 'Keycloak indisponible.');
      }
    }

    try {
      await this.keycloak.login({
        redirectUri: this.buildRedirectUri(this.sanitizeReturnUrl(returnUrl)),
      });
    } catch (err) {
      this.authError.set(
        `Impossible de lancer la connexion Keycloak (${environment.keycloak.url}).`,
      );
      throw err;
    }
  }

  hasRole(role: UserRole): boolean {
    return this.roles().some((activeRole) => rolesMatch(activeRole, role));
  }

  hasValidSession(): boolean {
    return this.getValidToken() !== null;
  }

  hasAnyRole(expectedRoles: readonly UserRole[]): boolean {
    if (expectedRoles.length === 0) {
      return this.isAuthenticated();
    }
    return expectedRoles.some((expected) => this.hasRole(expected));
  }

  getAuthorizationHeaderValue(): string | null {
    const token = this.getValidToken();
    if (!token) {
      return null;
    }
    return `Bearer ${token}`;
  }

  /**
   * Refreshes the Keycloak access token if it expires within `minValiditySeconds`,
   * then returns the Authorization header value or null if no valid session exists.
   */
  async getFreshAuthorizationHeaderValue(minValiditySeconds = 30): Promise<string | null> {
    const token = await this.ensureValidToken(minValiditySeconds);
    if (!token) {
      return null;
    }
    return `Bearer ${token}`;
  }

  async ensureValidToken(minValiditySeconds = 30): Promise<string | null> {
    if (!this.keycloak.authenticated || !this.keycloak.token) {
      this.syncFromKeycloak();
      return this.getValidToken();
    }

    if (this.keycloak.refreshToken) {
      try {
        await this.keycloak.updateToken(minValiditySeconds);
        this.syncFromKeycloak();
      } catch {
        this.clearSession();
        return null;
      }
    } else {
      this.syncFromKeycloak();
    }

    return this.getValidToken();
  }

  getValidToken(): string | null {
    const token = this.tokenSignal();
    if (!token) {
      return null;
    }
    const payload = decodeJwtPayload(token);
    if (!payload || isJwtExpired(payload)) {
      this.tokenSignal.set(null);
      return null;
    }
    return token;
  }

  /**
   * Synchronizes the Angular signal state from the underlying Keycloak client instance.
   */
  syncFromKeycloak(): void {
    const token = this.keycloak.token?.trim() ?? null;
    if (this.keycloak.authenticated && token && extractUserFromJwt(token)) {
      this.tokenSignal.set(token);
      return;
    }
    this.tokenSignal.set(null);
  }

  clearSession(): void {
    this.tokenSignal.set(null);
    if (this.keycloak.token) {
      void this.keycloak.clearToken().catch(() => undefined);
    }
  }

  clearSessionMessage(): void {
    this.sessionMessage.set(null);
  }

  async logout(options?: {
    reason?: string;
    returnUrl?: string;
    skipNavigation?: boolean;
    localOnly?: boolean;
  }): Promise<void> {
    this.clearSession();
    this.errorBanner.clear();
    this.sessionMessage.set(options?.reason ?? null);

    if (options?.localOnly) {
      if (options.skipNavigation) {
        return;
      }
      await this.navigateToLogin(options.returnUrl);
      return;
    }

    try {
      await this.keycloak.logout({
        redirectUri: this.buildRedirectUri('/login'),
      });
    } catch {
      if (!options?.skipNavigation) {
        await this.navigateToLogin(options?.returnUrl);
      }
    }
  }

  private registerKeycloakCallbacks(): void {
    this.keycloak.onAuthSuccess = () => {
      this.authError.set(null);
      this.syncFromKeycloak();
    };
    this.keycloak.onAuthRefreshSuccess = () => {
      this.syncFromKeycloak();
    };
    this.keycloak.onAuthRefreshError = () => {
      this.clearSession();
      this.sessionMessage.set('Session expirée, reconnectez-vous.');
    };
    this.keycloak.onAuthLogout = () => {
      this.tokenSignal.set(null);
    };
    this.keycloak.onTokenExpired = () => {
      void this.ensureValidToken(30);
    };
  }

  private async navigateToLogin(rawReturnUrl?: string): Promise<void> {
    const returnUrl =
      rawReturnUrl && rawReturnUrl.startsWith('/') && !rawReturnUrl.startsWith('/login')
        ? rawReturnUrl
        : undefined;

    await this.router.navigate(['/login'], {
      queryParams: returnUrl ? { returnUrl } : undefined,
      replaceUrl: true,
    });
  }

  private sanitizeReturnUrl(raw: string): string {
    if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/login')) {
      return raw;
    }
    return '/dashboard';
  }

  private buildRedirectUri(path: string): string {
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    if (typeof document !== 'undefined' && document.baseURI) {
      return new URL(cleanPath, document.baseURI).href;
    }
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}/${cleanPath}`;
    }
    return `/${cleanPath}`;
  }
}

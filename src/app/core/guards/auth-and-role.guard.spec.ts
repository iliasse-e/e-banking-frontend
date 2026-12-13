import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import Keycloak from 'keycloak-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService, KEYCLOAK_CLIENT } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { authGuard } from './auth.guard';
import { roleGuard } from './role.guard';

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('authGuard & roleGuard (Keycloak)', () => {
  let authService: AuthService;
  let toastService: ToastService;
  let router: Router;
  let keycloakMock: {
    authenticated: boolean;
    didInitialize: boolean;
    token?: string;
    init: ReturnType<typeof vi.fn>;
    clearToken: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    keycloakMock = {
      authenticated: false,
      didInitialize: false,
      token: undefined,
      init: vi.fn(async () => {
        keycloakMock.didInitialize = true;
        return keycloakMock.authenticated;
      }),
      clearToken: vi.fn(async () => undefined),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: KEYCLOAK_CLIENT, useValue: keycloakMock as unknown as Keycloak },
      ],
    });
    authService = TestBed.inject(AuthService);
    toastService = TestBed.inject(ToastService);
    router = TestBed.inject(Router);
  });

  it('authGuard redirects unauthenticated users to /login with returnUrl', async () => {
    await authService.init();

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/accounts/42' } as RouterStateSnapshot),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Faccounts%2F42');
  });

  it('authGuard allows authenticated users', async () => {
    keycloakMock.authenticated = true;
    keycloakMock.token = createFakeJwt({
      preferred_username: 'client1',
      realm_access: { roles: ['ROLE_CLIENT'] },
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    await authService.init();

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/accounts' } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });

  it('roleGuard blocks ROLE_CLIENT from ROLE_ADMIN route without logging out', async () => {
    keycloakMock.authenticated = true;
    keycloakMock.token = createFakeJwt({
      preferred_username: 'client1',
      realm_access: { roles: ['CLIENT'] },
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    await authService.init();
    const toastSpy = vi.spyOn(toastService, 'error');

    const guard = roleGuard('ROLE_ADMIN');
    const result = TestBed.runInInjectionContext(() =>
      guard({ data: {} } as ActivatedRouteSnapshot, { url: '/admin' } as RouterStateSnapshot),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
    expect(authService.isAuthenticated()).toBe(true);
    expect(toastSpy).toHaveBeenCalled();
  });

  it('roleGuard allows ADMIN or ROLE_ADMIN from Keycloak realm roles', async () => {
    keycloakMock.authenticated = true;
    keycloakMock.token = createFakeJwt({
      preferred_username: 'admin1',
      realm_access: { roles: ['ADMIN'] },
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    await authService.init();

    const guard = roleGuard('ROLE_ADMIN');
    const result = TestBed.runInInjectionContext(() =>
      guard({ data: {} } as ActivatedRouteSnapshot, { url: '/admin' } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });
});

import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { authGuard } from './auth.guard';
import { roleGuard } from './role.guard';

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('authGuard & roleGuard', () => {
  let authService: AuthService;
  let toastService: ToastService;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter([])],
    });
    authService = TestBed.inject(AuthService);
    toastService = TestBed.inject(ToastService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('authGuard redirects unauthenticated users to /login with returnUrl', () => {
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/accounts/42' } as RouterStateSnapshot),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Faccounts%2F42');
  });

  it('authGuard allows authenticated users', () => {
    const jwt = createFakeJwt({
      sub: 'alice',
      roles: ['ROLE_CLIENT'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    authService.setSession({ accessToken: jwt, tokenType: 'Bearer' });

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/accounts' } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });

  it('roleGuard blocks ROLE_CLIENT from ROLE_ADMIN route without logging out', () => {
    const jwt = createFakeJwt({
      sub: 'client',
      roles: ['ROLE_CLIENT'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    authService.setSession({ accessToken: jwt, tokenType: 'Bearer' });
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

  it('roleGuard allows ROLE_ADMIN', () => {
    const jwt = createFakeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    authService.setSession({ accessToken: jwt, tokenType: 'Bearer' });

    const guard = roleGuard('ROLE_ADMIN');
    const result = TestBed.runInInjectionContext(() =>
      guard({ data: {} } as ActivatedRouteSnapshot, { url: '/admin' } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });
});

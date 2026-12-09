import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let routerSpy: { navigate: ReturnType<typeof vi.fn>; url: string };

  beforeEach(() => {
    sessionStorage.clear();
    routerSpy = {
      navigate: vi.fn().mockResolvedValue(true),
      url: '/accounts',
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerSpy },
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('logs in, stores token, and exposes decoded user and roles via signals', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const jwt = createFakeJwt({
      sub: 'alice',
      roles: ['ROLE_CLIENT', 'ROLE_ADMIN'],
      exp: futureExp,
    });

    let completed = false;
    service.login({ username: 'alice', password: 'secret' }).subscribe(() => {
      completed = true;
    });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'alice', password: 'secret' });

    req.flush({ accessToken: jwt, tokenType: 'Bearer' });

    expect(completed).toBe(true);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.username()).toBe('alice');
    expect(service.roles()).toEqual(['ROLE_CLIENT', 'ROLE_ADMIN']);
    expect(service.hasRole('ROLE_CLIENT')).toBe(true);
    expect(service.hasRole('ROLE_ADMIN')).toBe(true);
    expect(service.getAuthorizationHeaderValue()).toBe(`Bearer ${jwt}`);
  });

  it('rejects expired tokens and marks session unauthenticated', () => {
    const expiredJwt = createFakeJwt({
      sub: 'bob',
      roles: ['ROLE_CLIENT'],
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    expect(() =>
      service.setSession({ accessToken: expiredJwt, tokenType: 'Bearer' }),
    ).toThrow();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.accessToken()).toBeNull();
  });

  it('clears session and navigates to /login on logout()', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const jwt = createFakeJwt({ sub: 'alice', roles: ['ROLE_CLIENT'], exp: futureExp });
    service.setSession({ accessToken: jwt, tokenType: 'Bearer' });

    service.logout();

    expect(service.isAuthenticated()).toBe(false);
    expect(service.accessToken()).toBeNull();
    expect(service.roles()).toEqual([]);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: undefined,
      replaceUrl: true,
    });
  });
});

import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { authInterceptor } from './auth.interceptor';

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let toastService: ToastService;
  let routerSpy: { navigate: ReturnType<typeof vi.fn>; url: string };

  beforeEach(() => {
    sessionStorage.clear();
    routerSpy = {
      navigate: vi.fn().mockResolvedValue(true),
      url: '/accounts',
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerSpy },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    toastService = TestBed.inject(ToastService);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('attaches Bearer token on API requests except /api/auth/login', () => {
    const jwt = createFakeJwt({
      sub: 'alice',
      roles: ['ROLE_CLIENT'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    authService.setSession({ accessToken: jwt, tokenType: 'Bearer' });

    http.get(`${environment.apiBaseUrl}/bankaccount`).subscribe();
    const apiReq = httpMock.expectOne(`${environment.apiBaseUrl}/bankaccount`);
    expect(apiReq.request.headers.get('Authorization')).toBe(`Bearer ${jwt}`);
    apiReq.flush({});

    http.post(`${environment.apiBaseUrl}/api/auth/login`, { username: 'a', password: 'b' }).subscribe();
    const loginReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({ accessToken: jwt, tokenType: 'Bearer' });
  });

  it('purges token and redirects to /login on 401 for non-login requests', () => {
    const jwt = createFakeJwt({
      sub: 'alice',
      roles: ['ROLE_CLIENT'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    authService.setSession({ accessToken: jwt, tokenType: 'Bearer' });
    const toastSpy = vi.spyOn(toastService, 'error');

    http.get(`${environment.apiBaseUrl}/bankaccount`).subscribe({ error: () => undefined });
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/bankaccount`);
    req.flush({ message: 'Expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(authService.isAuthenticated()).toBe(false);
    expect(toastSpy).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/accounts' },
      replaceUrl: true,
    });
  });

  it('shows forbidden toast on 403 without logging the user out', () => {
    const jwt = createFakeJwt({
      sub: 'client',
      roles: ['ROLE_CLIENT'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    authService.setSession({ accessToken: jwt, tokenType: 'Bearer' });
    const toastSpy = vi.spyOn(toastService, 'error');

    http.delete(`${environment.apiBaseUrl}/customers/1`).subscribe({ error: () => undefined });
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/customers/1`);
    req.flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });

    expect(authService.isAuthenticated()).toBe(true);
    expect(routerSpy.navigate).not.toHaveBeenCalled();
    expect(toastSpy).toHaveBeenCalledWith(
      'Accès refusé',
      "Vous n'avez pas les droits nécessaires pour cette action",
    );
  });
});

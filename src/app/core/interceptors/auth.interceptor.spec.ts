import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AuthService, KEYCLOAK_CLIENT } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { authInterceptor } from './auth.interceptor';

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('authInterceptor (Keycloak)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authService: AuthService;
  let toastService: ToastService;
  let routerSpy: { navigate: ReturnType<typeof vi.fn>; url: string };
  let keycloakMock: {
    authenticated: boolean;
    didInitialize: boolean;
    token?: string;
    refreshToken?: string;
    init: ReturnType<typeof vi.fn>;
    updateToken: ReturnType<typeof vi.fn>;
    clearToken: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    keycloakMock = {
      authenticated: false,
      didInitialize: false,
      token: undefined,
      refreshToken: 'refresh-token',
      init: vi.fn(async () => {
        keycloakMock.didInitialize = true;
        return keycloakMock.authenticated;
      }),
      updateToken: vi.fn(async () => false),
      clearToken: vi.fn(async () => undefined),
    };

    routerSpy = {
      navigate: vi.fn().mockResolvedValue(true),
      url: '/accounts',
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: KEYCLOAK_CLIENT, useValue: keycloakMock as unknown as Keycloak },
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
  });

  it('attaches Bearer token on API requests and skips external URLs', async () => {
    const jwt = createFakeJwt({
      preferred_username: 'client1',
      realm_access: { roles: ['ROLE_CLIENT'] },
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    keycloakMock.authenticated = true;
    keycloakMock.token = jwt;
    await authService.init();

    http.get(`${environment.apiBaseUrl}/bankaccount`).subscribe();
    await Promise.resolve();
    const apiReq = httpMock.expectOne(`${environment.apiBaseUrl}/bankaccount`);
    expect(apiReq.request.headers.get('Authorization')).toBe(`Bearer ${jwt}`);
    apiReq.flush({});

    http.get(`${environment.keycloak.url}/realms/${environment.keycloak.realm}`).subscribe();
    const keycloakReq = httpMock.expectOne(
      `${environment.keycloak.url}/realms/${environment.keycloak.realm}`,
    );
    expect(keycloakReq.request.headers.has('Authorization')).toBe(false);
    keycloakReq.flush({});
  });

  it('purges local session and redirects to /login on 401', async () => {
    const jwt = createFakeJwt({
      preferred_username: 'client1',
      realm_access: { roles: ['ROLE_CLIENT'] },
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    keycloakMock.authenticated = true;
    keycloakMock.token = jwt;
    await authService.init();
    const toastSpy = vi.spyOn(toastService, 'error');

    http.get(`${environment.apiBaseUrl}/bankaccount`).subscribe({ error: () => undefined });
    await Promise.resolve();
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/bankaccount`);
    req.flush({ message: 'Expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(authService.isAuthenticated()).toBe(false);
    expect(toastSpy).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/accounts' },
      replaceUrl: true,
    });
  });

  it('shows forbidden toast on 403 without logging the user out', async () => {
    const jwt = createFakeJwt({
      preferred_username: 'client1',
      realm_access: { roles: ['ROLE_CLIENT'] },
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    keycloakMock.authenticated = true;
    keycloakMock.token = jwt;
    await authService.init();
    const toastSpy = vi.spyOn(toastService, 'error');

    http.delete(`${environment.apiBaseUrl}/customers/1`).subscribe({ error: () => undefined });
    await Promise.resolve();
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

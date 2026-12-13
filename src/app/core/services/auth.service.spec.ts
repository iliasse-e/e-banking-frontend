import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService, KEYCLOAK_CLIENT } from './auth.service';

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

function createMockKeycloak(): Keycloak & {
  init: ReturnType<typeof vi.fn>;
  login: ReturnType<typeof vi.fn>;
  logout: ReturnType<typeof vi.fn>;
  updateToken: ReturnType<typeof vi.fn>;
  clearToken: ReturnType<typeof vi.fn>;
} {
  const mock = {
    authenticated: false,
    didInitialize: false,
    token: undefined as string | undefined,
    refreshToken: undefined as string | undefined,
    init: vi.fn(async () => {
      mock.didInitialize = true;
      return mock.authenticated;
    }),
    login: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    updateToken: vi.fn(async () => false),
    clearToken: vi.fn(async () => {
      mock.authenticated = false;
      mock.token = undefined;
      mock.onAuthLogout?.();
    }),
    onAuthSuccess: undefined as (() => void) | undefined,
    onAuthRefreshSuccess: undefined as (() => void) | undefined,
    onAuthRefreshError: undefined as (() => void) | undefined,
    onAuthLogout: undefined as (() => void) | undefined,
    onTokenExpired: undefined as (() => void) | undefined,
  };

  return mock as unknown as Keycloak & {
    init: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
    updateToken: ReturnType<typeof vi.fn>;
    clearToken: ReturnType<typeof vi.fn>;
  };
}

describe('AuthService (Keycloak)', () => {
  let service: AuthService;
  let keycloakMock: ReturnType<typeof createMockKeycloak>;
  let routerSpy: { navigate: ReturnType<typeof vi.fn>; navigateByUrl: ReturnType<typeof vi.fn>; url: string };

  beforeEach(() => {
    keycloakMock = createMockKeycloak();
    routerSpy = {
      navigate: vi.fn().mockResolvedValue(true),
      navigateByUrl: vi.fn().mockResolvedValue(true),
      url: '/accounts',
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: KEYCLOAK_CLIENT, useValue: keycloakMock },
        { provide: Router, useValue: routerSpy },
      ],
    });

    service = TestBed.inject(AuthService);
  });

  it('initializes Keycloak and extracts user and realm/client roles from JWT', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const jwt = createFakeJwt({
      sub: 'user-uuid-123',
      preferred_username: 'admin1',
      realm_access: {
        roles: ['ADMIN', 'offline_access', 'uma_authorization', 'default-roles-ebanking-realm'],
      },
      resource_access: {
        'ebanking-frontend': { roles: ['ROLE_CLIENT'] },
        account: { roles: ['manage-account', 'view-profile'] },
      },
      exp: futureExp,
    });

    keycloakMock.authenticated = true;
    keycloakMock.token = jwt;
    keycloakMock.refreshToken = 'refresh-token';

    const authenticated = await service.init();

    expect(authenticated).toBe(true);
    expect(keycloakMock.init).toHaveBeenCalledWith(
      expect.objectContaining({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
      }),
    );
    expect(service.isAuthenticated()).toBe(true);
    expect(service.username()).toBe('admin1');
    expect(service.roles()).toEqual(['ADMIN', 'ROLE_CLIENT']);
    expect(service.hasRole('ROLE_ADMIN')).toBe(true);
    expect(service.hasRole('ROLE_CLIENT')).toBe(true);
    expect(service.isAdmin()).toBe(true);
    expect(service.getAuthorizationHeaderValue()).toBe(`Bearer ${jwt}`);
  });

  it('rejects expired tokens and marks session unauthenticated', async () => {
    const expiredJwt = createFakeJwt({
      preferred_username: 'bob',
      realm_access: { roles: ['ROLE_CLIENT'] },
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    keycloakMock.authenticated = true;
    keycloakMock.token = expiredJwt;

    const authenticated = await service.init();

    expect(authenticated).toBe(false);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.accessToken()).toBeNull();
  });

  it('refreshes token via keycloak.updateToken when ensuring fresh header', async () => {
    const initialJwt = createFakeJwt({
      preferred_username: 'client1',
      realm_access: { roles: ['CLIENT'] },
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const refreshedJwt = createFakeJwt({
      preferred_username: 'client1',
      realm_access: { roles: ['CLIENT'] },
      exp: Math.floor(Date.now() / 1000) + 7200,
    });

    keycloakMock.authenticated = true;
    keycloakMock.token = initialJwt;
    keycloakMock.refreshToken = 'refresh-1';
    await service.init();

    keycloakMock.updateToken.mockImplementation(async () => {
      keycloakMock.token = refreshedJwt;
      return true;
    });

    const header = await service.getFreshAuthorizationHeaderValue(30);

    expect(keycloakMock.updateToken).toHaveBeenCalledWith(30);
    expect(header).toBe(`Bearer ${refreshedJwt}`);
    expect(service.accessToken()).toBe(refreshedJwt);
  });

  it('calls keycloak.logout() on explicit logout and navigates locally on localOnly logout', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const jwt = createFakeJwt({
      preferred_username: 'client1',
      realm_access: { roles: ['ROLE_CLIENT'] },
      exp: futureExp,
    });

    keycloakMock.authenticated = true;
    keycloakMock.token = jwt;
    await service.init();

    await service.logout({ localOnly: true, reason: 'Session expirée', returnUrl: '/accounts' });

    expect(service.isAuthenticated()).toBe(false);
    expect(service.sessionMessage()).toBe('Session expirée');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/accounts' },
      replaceUrl: true,
    });

    await service.logout();
    expect(keycloakMock.logout).toHaveBeenCalledTimes(1);
  });
});

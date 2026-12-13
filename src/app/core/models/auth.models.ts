export type UserRole = 'ROLE_CLIENT' | 'ROLE_ADMIN' | (string & {});

export interface KeycloakAccessRoles {
  roles?: string[];
}

export interface JwtPayload {
  sub?: string;
  username?: string;
  preferred_username?: string;
  name?: string;
  email?: string;
  roles?: string[] | string | Array<{ authority?: string }>;
  authorities?: string[] | string | Array<{ authority?: string }>;
  realm_access?: KeycloakAccessRoles;
  resource_access?: Record<string, KeycloakAccessRoles>;
  scope?: string;
  exp?: number;
  iat?: number;
  [key: string]: unknown;
}

export interface AuthUser {
  username: string;
  email?: string;
  fullName?: string;
  roles: UserRole[];
  expiresAt: number | null;
}

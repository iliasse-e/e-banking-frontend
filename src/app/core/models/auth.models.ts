export type UserRole = 'ROLE_CLIENT' | 'ROLE_ADMIN' | (string & {});

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
}

export interface JwtPayload {
  sub?: string;
  username?: string;
  preferred_username?: string;
  roles?: string[] | string | Array<{ authority?: string }>;
  authorities?: string[] | string | Array<{ authority?: string }>;
  scope?: string;
  exp?: number;
  iat?: number;
  [key: string]: unknown;
}

export interface AuthUser {
  username: string;
  roles: UserRole[];
  expiresAt: number | null;
}

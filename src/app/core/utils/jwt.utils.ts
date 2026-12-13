import { AuthUser, JwtPayload, UserRole } from '../models/auth.models';

const KEYCLOAK_IGNORED_ROLES = new Set(['offline_access', 'uma_authorization']);

function isIgnoredKeycloakRole(role: string): boolean {
  return KEYCLOAK_IGNORED_ROLES.has(role) || role.startsWith('default-roles-');
}

function collectRoleEntries(source: unknown, target: string[]): void {
  if (Array.isArray(source)) {
    for (const item of source) {
      if (typeof item === 'string') {
        target.push(item);
      } else if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>;
        if (typeof record['authority'] === 'string') {
          target.push(record['authority']);
        }
      }
    }
  } else if (typeof source === 'string') {
    for (const part of source.split(/[\s,]+/)) {
      if (part) {
        target.push(part);
      }
    }
  }
}

function stripRolePrefix(role: string): string {
  const normalized = role.trim().toUpperCase();
  return normalized.startsWith('ROLE_') ? normalized.slice(5) : normalized;
}

/**
 * Compares an actual role from a JWT (e.g. "ADMIN" or "ROLE_ADMIN")
 * against an expected application role (e.g. "ROLE_ADMIN").
 */
export function rolesMatch(actualRole: string, expectedRole: string): boolean {
  if (actualRole === expectedRole) {
    return true;
  }
  return stripRolePrefix(actualRole) === stripRolePrefix(expectedRole);
}

/**
 * Decodes the payload segment of a JWT (Base64URL -> UTF-8 JSON).
 * Returns null if the token is malformed or cannot be parsed.
 */
export function decodeJwtPayload(token: string | null | undefined): JwtPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as JwtPayload;
  } catch {
    return null;
  }
}

export function isJwtExpired(payload: JwtPayload | null, skewSeconds = 5): boolean {
  if (!payload || typeof payload.exp !== 'number') {
    return false;
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  return payload.exp <= nowSeconds + skewSeconds;
}

/**
 * Extracts user roles from Keycloak OIDC claims (`realm_access.roles`, `resource_access`)
 * as well as legacy `roles` / `authorities` claims.
 */
export function extractRolesFromPayload(payload: JwtPayload | null): UserRole[] {
  if (!payload) {
    return [];
  }

  const collected: string[] = [];

  if (payload.realm_access && Array.isArray(payload.realm_access.roles)) {
    for (const role of payload.realm_access.roles) {
      if (typeof role === 'string' && !isIgnoredKeycloakRole(role)) {
        collected.push(role);
      }
    }
  }

  if (payload.resource_access && typeof payload.resource_access === 'object') {
    for (const [clientName, access] of Object.entries(payload.resource_access)) {
      if (clientName === 'account') {
        continue;
      }
      if (access && Array.isArray(access.roles)) {
        for (const role of access.roles) {
          if (typeof role === 'string' && !isIgnoredKeycloakRole(role)) {
            collected.push(role);
          }
        }
      }
    }
  }

  collectRoleEntries(payload.roles ?? payload.authorities, collected);

  return Array.from(new Set(collected.map((role) => role.trim()).filter(Boolean)));
}

export function extractUserFromJwt(token: string | null | undefined): AuthUser | null {
  const payload = decodeJwtPayload(token);
  if (!payload || isJwtExpired(payload)) {
    return null;
  }

  const usernameCandidate =
    payload.preferred_username ?? payload.username ?? payload.name ?? payload.email ?? payload.sub ?? '';
  const username = typeof usernameCandidate === 'string' ? usernameCandidate.trim() : '';

  if (!username) {
    return null;
  }

  return {
    username,
    email: typeof payload.email === 'string' ? payload.email.trim() : undefined,
    fullName: typeof payload.name === 'string' ? payload.name.trim() : undefined,
    roles: extractRolesFromPayload(payload),
    expiresAt: typeof payload.exp === 'number' ? payload.exp * 1000 : null,
  };
}

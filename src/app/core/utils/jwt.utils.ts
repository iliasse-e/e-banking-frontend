import { AuthUser, JwtPayload, UserRole } from '../models/auth.models';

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

export function extractRolesFromPayload(payload: JwtPayload | null): UserRole[] {
  if (!payload) {
    return [];
  }

  const rawSource = payload.roles ?? payload.authorities ?? payload.scope;
  const collected: string[] = [];

  if (Array.isArray(rawSource)) {
    for (const item of rawSource) {
      if (typeof item === 'string') {
        collected.push(item);
      } else if (item && typeof item === 'object' && typeof item.authority === 'string') {
        collected.push(item.authority);
      }
    }
  } else if (typeof rawSource === 'string') {
    for (const part of rawSource.split(/[\s,]+/)) {
      if (part) {
        collected.push(part);
      }
    }
  }

  return Array.from(new Set(collected.map((role) => role.trim()).filter(Boolean)));
}

export function extractUserFromJwt(token: string | null | undefined): AuthUser | null {
  const payload = decodeJwtPayload(token);
  if (!payload || isJwtExpired(payload)) {
    return null;
  }

  const usernameCandidate =
    payload.username ?? payload.preferred_username ?? payload.sub ?? '';
  const username = typeof usernameCandidate === 'string' ? usernameCandidate.trim() : '';

  if (!username) {
    return null;
  }

  return {
    username,
    roles: extractRolesFromPayload(payload),
    expiresAt: typeof payload.exp === 'number' ? payload.exp * 1000 : null,
  };
}

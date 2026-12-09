import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { PageableParams } from '../models/banking.models';
import { NormalizedApiError } from '../models/error.models';

export function buildPageableParams(pageable?: PageableParams): HttpParams {
  let params = new HttpParams();
  if (!pageable) {
    return params;
  }
  if (pageable.page !== undefined) {
    params = params.set('page', pageable.page.toString());
  }
  if (pageable.size !== undefined) {
    params = params.set('size', pageable.size.toString());
  }
  if (pageable.sort && pageable.sort.length > 0) {
    for (const sortEntry of pageable.sort) {
      params = params.append('sort', sortEntry);
    }
  }
  return params;
}

const KNOWN_BUSINESS_TRANSLATIONS: Array<[RegExp, string]> = [
  [
    /insufficient\s+balance|solde\s+insuffisant|balance\s+not\s+enough/i,
    'Solde insuffisant pour effectuer cette opération.',
  ],
  [
    /account\s+not\s+activated|compte\s+(non\s+activé|suspendu)/i,
    'Ce compte bancaire n’est pas activé pour cette opération.',
  ],
  [/account\s+not\s+found|compte\s+introuvable/i, 'Compte bancaire introuvable.'],
  [/customer\s+not\s+found|client\s+introuvable/i, 'Client introuvable.'],
  [
    /email\s+(already\s+exists|in\s+use)|already\s+exists|déjà\s+utilisé/i,
    'Cette ressource ou adresse e-mail existe déjà.',
  ],
  [
    /bad\s+credentials|invalid\s+(username|password|credentials)/i,
    'Nom d’utilisateur ou mot de passe incorrect.',
  ],
];

function translateKnownMessage(raw: string): string {
  const trimmed = raw.trim();
  for (const [pattern, frenchMessage] of KNOWN_BUSINESS_TRANSLATIONS) {
    if (pattern.test(trimmed)) {
      return frenchMessage;
    }
  }
  return trimmed;
}

function extractFieldErrors(payload: Record<string, unknown>): Record<string, string> {
  const fieldErrors: Record<string, string> = {};

  const errorsMap = payload['errors'] ?? payload['fieldErrors'];
  if (errorsMap && typeof errorsMap === 'object' && !Array.isArray(errorsMap)) {
    for (const [field, msg] of Object.entries(errorsMap as Record<string, unknown>)) {
      if (typeof msg === 'string' && msg.trim()) {
        fieldErrors[field] = msg.trim();
      }
    }
  } else if (Array.isArray(errorsMap)) {
    for (const entry of errorsMap) {
      if (entry && typeof entry === 'object') {
        const item = entry as Record<string, unknown>;
        const field = item['field'] ?? item['property'];
        const msg = item['defaultMessage'] ?? item['message'];
        if (typeof field === 'string' && typeof msg === 'string' && msg.trim()) {
          fieldErrors[field] = msg.trim();
        }
      }
    }
  }

  return fieldErrors;
}

function extractRawPayloadMessage(err: HttpErrorResponse): {
  message: string | null;
  fieldErrors: Record<string, string>;
} {
  if (typeof err.error === 'string' && err.error.trim().length > 0) {
    return { message: err.error.trim(), fieldErrors: {} };
  }

  if (err.error && typeof err.error === 'object') {
    const payload = err.error as Record<string, unknown>;
    const fieldErrors = extractFieldErrors(payload);
    const candidate = payload['message'] ?? payload['detail'] ?? payload['error'];
    const message =
      typeof candidate === 'string' && candidate.trim().length > 0 ? candidate.trim() : null;
    return { message, fieldErrors };
  }

  return { message: null, fieldErrors: {} };
}

export function normalizeHttpError(err: HttpErrorResponse): NormalizedApiError {
  const { message: rawMessage, fieldErrors } = extractRawPayloadMessage(err);
  const translated = rawMessage ? translateKnownMessage(rawMessage) : null;
  const fieldSummary = Object.entries(fieldErrors)
    .map(([field, msg]) => `${field} : ${msg}`)
    .join(' · ');

  if (err.status === 0) {
    return {
      status: 0,
      category: 'network',
      title: 'Connexion au serveur impossible',
      message: 'Serveur inaccessible. Vérifiez votre connexion réseau ou que l’API est démarrée.',
      fieldErrors,
      originalError: err,
    };
  }

  if (err.status === 400) {
    const hasFields = Object.keys(fieldErrors).length > 0;
    return {
      status: 400,
      category: hasFields ? 'validation' : 'business',
      title: hasFields ? 'Données invalides' : 'Requête refusée',
      message:
        fieldSummary ||
        translated ||
        'Certains champs sont invalides ou l’opération métier a été refusée.',
      fieldErrors,
      originalError: err,
    };
  }

  if (err.status === 401) {
    return {
      status: 401,
      category: 'auth',
      title: 'Authentification requise',
      message: translated || 'Session expirée, reconnectez-vous.',
      fieldErrors,
      originalError: err,
    };
  }

  if (err.status === 403) {
    return {
      status: 403,
      category: 'forbidden',
      title: 'Accès refusé',
      message: "Vous n'avez pas les droits nécessaires pour cette action.",
      fieldErrors,
      originalError: err,
    };
  }

  if (err.status === 404) {
    return {
      status: 404,
      category: 'not_found',
      title: 'Ressource introuvable',
      message: translated || 'La ressource demandée est introuvable ou a été supprimée.',
      fieldErrors,
      originalError: err,
    };
  }

  if (err.status === 409) {
    return {
      status: 409,
      category: 'conflict',
      title: 'Conflit de données',
      message:
        translated ||
        'Cette action entre en conflit avec l’état actuel des données (doublon ou modification concurrente).',
      fieldErrors,
      originalError: err,
    };
  }

  if (err.status >= 500) {
    return {
      status: err.status,
      category: 'server',
      title: 'Erreur serveur',
      message: translated || 'Une erreur interne est survenue sur le serveur. Veuillez réessayer.',
      fieldErrors,
      originalError: err,
    };
  }

  return {
    status: err.status,
    category: 'unknown',
    title: `Erreur HTTP ${err.status}`,
    message: translated || err.statusText || 'Une erreur inattendue est survenue.',
    fieldErrors,
    originalError: err,
  };
}

export function extractApiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    return normalizeHttpError(err).message;
  }
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return 'Une erreur inattendue est survenue.';
}

export function extractApiFieldErrors(err: unknown): Record<string, string> {
  if (err instanceof HttpErrorResponse) {
    return normalizeHttpError(err).fieldErrors;
  }
  return {};
}

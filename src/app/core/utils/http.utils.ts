import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { PageableParams } from '../models/banking.models';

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

export function extractApiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Serveur inaccessible sur http://localhost:8080 (backend arrêté ou CORS bloqué).';
    }
    if (typeof err.error === 'string' && err.error.trim().length > 0) {
      return `HTTP ${err.status} — ${err.error}`;
    }
    if (err.error && typeof err.error === 'object') {
      const payload = err.error as Record<string, unknown>;
      const msg = payload['message'] || payload['error'] || payload['detail'];
      if (typeof msg === 'string' && msg.trim().length > 0) {
        return `HTTP ${err.status} — ${msg}`;
      }
    }
    return `Erreur HTTP ${err.status}${err.statusText ? ` (${err.statusText})` : ''}`;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'Une erreur inattendue est survenue.';
}

import { HttpContextToken, HttpErrorResponse } from '@angular/common/http';

/**
 * Allows callers that display an inline form error banner to opt out of
 * the global error toast emitted by errorInterceptor.
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

export type ApiErrorCategory =
  | 'network'
  | 'validation'
  | 'business'
  | 'not_found'
  | 'conflict'
  | 'auth'
  | 'forbidden'
  | 'server'
  | 'unknown';

export interface NormalizedApiError {
  status: number;
  category: ApiErrorCategory;
  title: string;
  message: string;
  fieldErrors: Record<string, string>;
  originalError: HttpErrorResponse;
}

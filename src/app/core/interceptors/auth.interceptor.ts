import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

const LOGIN_ENDPOINT_PATH = '/api/auth/login';
let handlingUnauthorized = false;

function isApiRequest(url: string): boolean {
  return (
    url.startsWith(environment.apiBaseUrl) ||
    url.startsWith('/api/') ||
    url.startsWith('/bankaccount') ||
    url.startsWith('/customers') ||
    url.startsWith('/operations')
  );
}

function isLoginEndpoint(url: string): boolean {
  return url.includes(LOGIN_ENDPOINT_PATH);
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const toast = inject(ToastService);
  const router = inject(Router);

  const apiCall = isApiRequest(req.url);
  const loginCall = isLoginEndpoint(req.url);

  let outgoingReq = req;
  if (apiCall && !loginCall && !req.headers.has('Authorization')) {
    const authHeader = authService.getAuthorizationHeaderValue();
    if (authHeader) {
      outgoingReq = req.clone({
        setHeaders: {
          Authorization: authHeader,
        },
      });
    }
  }

  return next(outgoingReq).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) {
        return throwError(() => err);
      }

      if (err.status === 401 && !loginCall) {
        const hadTokenOrNotOnLogin =
          authService.accessToken() !== null || !router.url.startsWith('/login');

        if (!handlingUnauthorized && hadTokenOrNotOnLogin) {
          handlingUnauthorized = true;
          const message = 'Session expirée, reconnectez-vous.';
          toast.error('Session expirée', message);
          authService.logout({
            reason: message,
            returnUrl: router.url,
          });
          queueMicrotask(() => {
            handlingUnauthorized = false;
          });
        } else {
          authService.clearSession();
        }
      } else if (err.status === 403) {
        toast.error(
          'Accès refusé',
          "Vous n'avez pas les droits nécessaires pour cette action",
        );
      }

      return throwError(() => err);
    }),
  );
};

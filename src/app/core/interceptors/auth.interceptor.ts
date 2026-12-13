import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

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

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const toast = inject(ToastService);
  const router = inject(Router);

  const apiCall = isApiRequest(req.url);

  const request$ =
    apiCall && !req.headers.has('Authorization')
      ? from(authService.getFreshAuthorizationHeaderValue()).pipe(
          switchMap((authHeader) => {
            const outgoingReq = authHeader
              ? req.clone({
                  setHeaders: {
                    Authorization: authHeader,
                  },
                })
              : req;
            return next(outgoingReq);
          }),
        )
      : next(req);

  return request$.pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) {
        return throwError(() => err);
      }

      if (err.status === 401) {
        const hadTokenOrNotOnLogin =
          authService.accessToken() !== null || !router.url.startsWith('/login');

        if (!handlingUnauthorized && hadTokenOrNotOnLogin) {
          handlingUnauthorized = true;
          const message = 'Session expirée, reconnectez-vous.';
          toast.error('Session expirée', message);
          void authService.logout({
            reason: message,
            returnUrl: router.url,
            localOnly: true,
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

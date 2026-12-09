import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, tap, throwError } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../models/error.models';
import { ApiStatusService } from '../services/api-status.service';
import { ErrorBannerService } from '../services/error-banner.service';
import { ToastService } from '../services/toast.service';
import { normalizeHttpError } from '../utils/http.utils';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const apiStatus = inject(ApiStatusService);
  const errorBanner = inject(ErrorBannerService);
  const toast = inject(ToastService);

  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        apiStatus.markOnline();
        if (errorBanner.banner()?.category === 'network') {
          errorBanner.clear();
        }
      }
    }),
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) {
        return throwError(() => err);
      }

      // 401 and 403 are handled by authInterceptor.
      if (err.status === 401 || err.status === 403) {
        return throwError(() => err);
      }

      const normalized = normalizeHttpError(err);

      if (err.status === 0) {
        apiStatus.markOffline(normalized.message);
        errorBanner.show(normalized);
        if (!req.context.get(SKIP_ERROR_TOAST)) {
          toast.error(normalized.title, normalized.message);
        }
        return throwError(() => err);
      }

      if (
        err.status === 400 ||
        err.status === 404 ||
        err.status === 409 ||
        err.status >= 500
      ) {
        if (req.method === 'GET' || err.status >= 500) {
          errorBanner.show(normalized);
        }
        if (!req.context.get(SKIP_ERROR_TOAST)) {
          toast.error(normalized.title, normalized.message);
        }
      }

      return throwError(() => err);
    }),
  );
};

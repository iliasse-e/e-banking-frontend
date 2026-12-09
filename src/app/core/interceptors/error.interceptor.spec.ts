import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { SKIP_ERROR_TOAST } from '../models/error.models';
import { ApiStatusService } from '../services/api-status.service';
import { ErrorBannerService } from '../services/error-banner.service';
import { ToastService } from '../services/toast.service';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let toastService: ToastService;
  let errorBanner: ErrorBannerService;
  let apiStatus: ApiStatusService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    toastService = TestBed.inject(ToastService);
    errorBanner = TestBed.inject(ErrorBannerService);
    apiStatus = TestBed.inject(ApiStatusService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('translates 400 business errors (insufficient balance) and notifies user', () => {
    const toastSpy = vi.spyOn(toastService, 'error');

    http
      .post(`${environment.apiBaseUrl}/operations`, { amount: 99999 })
      .subscribe({ error: () => undefined });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/operations`);
    req.flush(
      { message: 'Insufficient balance for this debit operation' },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(toastSpy).toHaveBeenCalledWith(
      'Requête refusée',
      'Solde insuffisant pour effectuer cette opération.',
    );
  });

  it('updates global banner and apiStatus on network error (status 0)', () => {
    http.get(`${environment.apiBaseUrl}/customers`).subscribe({ error: () => undefined });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/customers`);
    req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

    expect(apiStatus.isOffline()).toBe(true);
    expect(errorBanner.banner()?.category).toBe('network');
  });

  it('suppresses global toast when SKIP_ERROR_TOAST is set', () => {
    const toastSpy = vi.spyOn(toastService, 'error');

    http
      .post(
        `${environment.apiBaseUrl}/api/auth/login`,
        { username: 'a', password: 'b' },
        { context: new HttpContext().set(SKIP_ERROR_TOAST, true) },
      )
      .subscribe({ error: () => undefined });

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    req.flush({ message: 'Invalid' }, { status: 400, statusText: 'Bad Request' });

    expect(toastSpy).not.toHaveBeenCalled();
  });
});

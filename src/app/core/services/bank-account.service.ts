import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BankAccountDTO, PageableParams, PageResponse } from '../models/banking.models';
import { buildPageableParams, extractApiErrorMessage } from '../utils/http.utils';
import { ApiStatusService } from './api-status.service';

@Injectable({ providedIn: 'root' })
export class BankAccountService {
  private readonly http = inject(HttpClient);
  private readonly apiStatus = inject(ApiStatusService);
  private readonly baseUrl = `${environment.apiBaseUrl}/bankaccount`;

  getBankAccounts(
    pageable: PageableParams = { page: 0, size: 10 },
  ): Observable<PageResponse<BankAccountDTO>> {
    const params = buildPageableParams(pageable);
    return this.http.get<PageResponse<BankAccountDTO>>(this.baseUrl, { params }).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  getActivatedBankAccounts(
    pageable: PageableParams = { page: 0, size: 10 },
  ): Observable<PageResponse<BankAccountDTO>> {
    const params = buildPageableParams(pageable);
    return this.http.get<PageResponse<BankAccountDTO>>(`${this.baseUrl}/activated`, { params }).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  getBankAccount(id: string | number): Observable<BankAccountDTO> {
    return this.http.get<BankAccountDTO>(`${this.baseUrl}/${encodeURIComponent(String(id))}`).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  createBankAccount(account: BankAccountDTO): Observable<BankAccountDTO> {
    return this.http.post<BankAccountDTO>(this.baseUrl, account).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  updateBankAccount(id: string | number, account: BankAccountDTO): Observable<BankAccountDTO> {
    return this.http
      .patch<BankAccountDTO>(`${this.baseUrl}/${encodeURIComponent(String(id))}`, account)
      .pipe(
        tap(() => this.apiStatus.markOnline()),
        catchError((err) => this.handleError(err)),
      );
  }

  deleteBankAccount(id: string | number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(String(id))}`).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  private handleError(err: unknown): Observable<never> {
    if (err instanceof HttpErrorResponse && err.status === 0) {
      this.apiStatus.markOffline(extractApiErrorMessage(err));
    }
    return throwError(() => err);
  }
}

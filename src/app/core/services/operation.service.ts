import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AccountHistoryDTO, AccountOperationDTO } from '../models/banking.models';
import { extractApiErrorMessage } from '../utils/http.utils';
import { ApiStatusService } from './api-status.service';

@Injectable({ providedIn: 'root' })
export class OperationService {
  private readonly http = inject(HttpClient);
  private readonly apiStatus = inject(ApiStatusService);
  private readonly baseUrl = `${environment.apiBaseUrl}/operations`;

  getOperations(): Observable<AccountOperationDTO[]> {
    return this.http.get<AccountOperationDTO[]>(this.baseUrl).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  getOperation(id: number): Observable<AccountOperationDTO> {
    return this.http.get<AccountOperationDTO>(`${this.baseUrl}/${id}`).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  createOperation(operation: AccountOperationDTO): Observable<AccountOperationDTO> {
    return this.http.post<AccountOperationDTO>(this.baseUrl, operation).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  updateOperation(id: number, operation: AccountOperationDTO): Observable<AccountOperationDTO> {
    return this.http.patch<AccountOperationDTO>(`${this.baseUrl}/${id}`, operation).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  deleteOperation(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  getAccountHistoryPage(
    accountId: string,
    page = 0,
    size = 5,
  ): Observable<AccountHistoryDTO> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());

    return this.http
      .get<AccountHistoryDTO>(
        `${this.baseUrl}/${encodeURIComponent(accountId)}/pageOperation`,
        { params },
      )
      .pipe(
        tap(() => this.apiStatus.markOnline()),
        catchError((err) => this.handleError(err)),
      );
  }

  getAccountHistory(accountId: string): Observable<AccountOperationDTO[]> {
    return this.http
      .get<AccountOperationDTO[]>(
        `${this.baseUrl}/${encodeURIComponent(accountId)}/history`,
      )
      .pipe(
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

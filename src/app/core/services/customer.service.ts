import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CustomerDTO, PageableParams, PageResponse } from '../models/banking.models';
import { buildPageableParams, extractApiErrorMessage } from '../utils/http.utils';
import { ApiStatusService } from './api-status.service';

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);
  private readonly apiStatus = inject(ApiStatusService);
  private readonly baseUrl = `${environment.apiBaseUrl}/customers`;

  getCustomers(pageable: PageableParams = { page: 0, size: 10 }): Observable<PageResponse<CustomerDTO>> {
    const params = buildPageableParams(pageable);
    return this.http.get<PageResponse<CustomerDTO>>(this.baseUrl, { params }).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  getCustomer(id: number): Observable<CustomerDTO> {
    return this.http.get<CustomerDTO>(`${this.baseUrl}/${id}`).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  createCustomer(customer: CustomerDTO): Observable<CustomerDTO> {
    return this.http.post<CustomerDTO>(this.baseUrl, customer).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  updateCustomer(id: number, customer: CustomerDTO): Observable<CustomerDTO> {
    return this.http.patch<CustomerDTO>(`${this.baseUrl}/${id}`, customer).pipe(
      tap(() => this.apiStatus.markOnline()),
      catchError((err) => this.handleError(err)),
    );
  }

  deleteCustomer(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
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

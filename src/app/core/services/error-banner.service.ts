import { Injectable, signal } from '@angular/core';
import { ApiErrorCategory, NormalizedApiError } from '../models/error.models';

export interface ErrorBannerState {
  category: ApiErrorCategory;
  title: string;
  message: string;
  status: number;
}

@Injectable({ providedIn: 'root' })
export class ErrorBannerService {
  readonly banner = signal<ErrorBannerState | null>(null);

  show(error: Pick<NormalizedApiError, 'category' | 'title' | 'message' | 'status'>): void {
    this.banner.set({
      category: error.category,
      title: error.title,
      message: error.message,
      status: error.status,
    });
  }

  clear(): void {
    this.banner.set(null);
  }
}

import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ApiStatusService {
  readonly isOffline = signal(false);
  readonly lastError = signal<string | null>(null);

  markOnline(): void {
    this.isOffline.set(false);
    this.lastError.set(null);
  }

  markOffline(reason: string): void {
    this.isOffline.set(true);
    this.lastError.set(reason);
  }
}

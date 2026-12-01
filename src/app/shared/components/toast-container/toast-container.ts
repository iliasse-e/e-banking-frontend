import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast-item" [class]="'toast-' + toast.type">
          <div class="toast-accent"></div>
          <div class="toast-content">
            <div class="toast-title">{{ toast.title }}</div>
            @if (toast.detail) {
              <div class="toast-detail">{{ toast.detail }}</div>
            }
          </div>
          <button
            type="button"
            class="toast-close"
            (click)="toastService.dismiss(toast.id)"
            aria-label="Fermer la notification"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-stack {
      position: fixed;
      top: 1.25rem;
      right: 1.25rem;
      z-index: 1200;
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
      width: min(380px, calc(100vw - 2rem));
      pointer-events: none;
    }

    .toast-item {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 0.875rem 1rem;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-md);
      animation: slideIn 0.2s ease-out;
    }

    .toast-accent {
      width: 4px;
      align-self: stretch;
      border-radius: 4px;
      flex-shrink: 0;
    }

    .toast-success .toast-accent {
      background: #059669;
    }

    .toast-error .toast-accent {
      background: #dc2626;
    }

    .toast-info .toast-accent {
      background: #2563eb;
    }

    .toast-content {
      flex: 1;
      min-width: 0;
    }

    .toast-title {
      font-weight: 600;
      font-size: 0.84375rem;
      color: var(--ink-primary);
    }

    .toast-detail {
      font-size: 0.78125rem;
      color: var(--ink-secondary);
      margin-top: 0.15rem;
      word-break: break-word;
    }

    .toast-close {
      background: transparent;
      border: none;
      color: var(--ink-faint);
      cursor: pointer;
      padding: 0.15rem;
      border-radius: 4px;

      &:hover {
        color: var(--ink-primary);
        background: var(--bg-hover);
      }

      svg {
        width: 14px;
        height: 14px;
        display: block;
      }
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateX(16px);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
}

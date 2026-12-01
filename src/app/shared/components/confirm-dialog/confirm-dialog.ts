import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    @if (open()) {
      <div class="modal-backdrop" (click)="cancel.emit()">
        <div
          class="modal-dialog"
          style="max-width: 420px"
          role="alertdialog"
          aria-modal="true"
          (click)="$event.stopPropagation()"
        >
          <div class="modal-header">
            <h3>{{ title() }}</h3>
            <button type="button" class="btn-icon" (click)="cancel.emit()" aria-label="Fermer">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div class="modal-body">
            <p style="color: var(--ink-secondary); line-height: 1.55">{{ message() }}</p>
          </div>
          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="busy()"
              (click)="cancel.emit()"
            >
              Annuler
            </button>
            <button
              type="button"
              class="btn btn-danger"
              [disabled]="busy()"
              (click)="confirm.emit()"
            >
              {{ busy() ? 'Suppression...' : confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input<boolean>(false);
  readonly title = input<string>('Confirmer la suppression');
  readonly message = input<string>('Cette action est irréversible.');
  readonly confirmLabel = input<string>('Supprimer');
  readonly busy = input<boolean>(false);

  readonly confirm = output<void>();
  readonly cancel = output<void>();
}

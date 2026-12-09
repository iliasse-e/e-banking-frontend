import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AccountOperationDTO, OperationType } from '../../../core/models/banking.models';
import { OperationService } from '../../../core/services/operation.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../core/utils/http.utils';

@Component({
  selector: 'app-operation-form-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    @if (open()) {
      <div class="modal-backdrop" (click)="close.emit()">
        <div
          class="modal-dialog"
          role="dialog"
          aria-modal="true"
          (click)="$event.stopPropagation()"
        >
          <div class="modal-header">
            <h3>{{ operation() ? 'Modifier l’opération' : 'Nouvelle opération' }}</h3>
            <button type="button" class="btn-icon" (click)="close.emit()" aria-label="Fermer">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()">
            <div class="modal-body">
              @if (formError(); as errMsg) {
                <div class="form-alert-error" role="alert">{{ errMsg }}</div>
              }

              <div class="form-group">
                <span class="form-label">Type d’opération <span class="required">*</span></span>
                <div class="type-toggle">
                  <button
                    type="button"
                    class="toggle-option credit"
                    [class.active]="form.controls.operationType.value === 'CREDIT'"
                    (click)="setType('CREDIT')"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M12 19V5M5 12l7-7 7 7" />
                    </svg>
                    CREDIT (Entrée)
                  </button>
                  <button
                    type="button"
                    class="toggle-option debit"
                    [class.active]="form.controls.operationType.value === 'DEBIT'"
                    (click)="setType('DEBIT')"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M12 5v14M19 12l-7 7-7-7" />
                    </svg>
                    DEBIT (Sortie)
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="op-amount">
                  Montant <span class="required">*</span>
                </label>
                <input
                  id="op-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  class="form-control mono"
                  [class.is-invalid]="isInvalid('amount')"
                  formControlName="amount"
                  placeholder="250.00"
                />
                @if (isInvalid('amount')) {
                  <span class="form-error">Le montant doit être supérieur à 0.</span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="op-description">
                  Libellé / Description <span class="required">*</span>
                </label>
                <input
                  id="op-description"
                  type="text"
                  class="form-control"
                  [class.is-invalid]="isInvalid('description')"
                  formControlName="description"
                  placeholder="Ex: Virement salaire, Paiement facture..."
                />
                @if (isInvalid('description')) {
                  <span class="form-error">La description est requise.</span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="op-date">Date de l’opération</label>
                <input
                  id="op-date"
                  type="datetime-local"
                  class="form-control mono"
                  formControlName="operationDate"
                />
                <span class="form-hint">
                  Laissez la date actuelle ou ajustez l’horodatage ISO.
                </span>
              </div>
            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-secondary"
                [disabled]="saving()"
                (click)="close.emit()"
              >
                Annuler
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="form.invalid || saving()"
              >
                {{
                  saving()
                    ? 'Validation...'
                    : operation()
                      ? 'Enregistrer'
                      : 'Exécuter l’opération'
                }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .type-toggle {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.625rem;
    }

    .toggle-option {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      height: 42px;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      background: var(--bg-subtle);
      color: var(--ink-secondary);
      font-weight: 600;
      font-size: 0.84375rem;
      cursor: pointer;
      transition: all 0.15s ease;

      svg {
        width: 15px;
        height: 15px;
      }

      &.credit.active {
        background: var(--status-success-bg);
        color: var(--status-success-ink);
        border-color: var(--status-success-border);
      }

      &.debit.active {
        background: var(--status-danger-bg);
        color: var(--status-danger-ink);
        border-color: var(--status-danger-border);
      }
    }
  `,
})
export class OperationFormModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly operationService = inject(OperationService);
  private readonly toast = inject(ToastService);

  readonly open = input<boolean>(false);
  readonly operation = input<AccountOperationDTO | null>(null);

  readonly close = output<void>();
  readonly saved = output<AccountOperationDTO>();

  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    operationType: ['CREDIT' as OperationType, [Validators.required]],
    amount: [100, [Validators.required, Validators.min(0.01)]],
    description: ['', [Validators.required]],
    operationDate: [''],
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        this.formError.set(null);
        const current = this.operation();
        if (current) {
          this.form.reset({
            operationType: current.operationType ?? 'CREDIT',
            amount: current.amount ?? 0,
            description: current.description ?? '',
            operationDate: toLocalInputValue(current.operationDate),
          });
        } else {
          this.form.reset({
            operationType: 'CREDIT',
            amount: 100,
            description: '',
            operationDate: toLocalInputValue(new Date().toISOString()),
          });
        }
      }
    });
  }

  setType(type: OperationType): void {
    this.form.controls.operationType.setValue(type);
  }

  isInvalid(controlName: 'amount' | 'description'): boolean {
    const ctrl = this.form.controls[controlName];
    return ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const current = this.operation();

    const payload: AccountOperationDTO = {
      ...(current?.id !== undefined ? { id: current.id } : {}),
      operationType: raw.operationType,
      amount: Number(raw.amount),
      description: raw.description.trim(),
      operationDate: raw.operationDate
        ? new Date(raw.operationDate).toISOString()
        : new Date().toISOString(),
    };

    this.formError.set(null);
    this.saving.set(true);
    const req$ =
      current?.id !== undefined
        ? this.operationService.updateOperation(current.id, payload)
        : this.operationService.createOperation(payload);

    req$.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.toast.success(
          current ? 'Opération modifiée' : 'Opération enregistrée',
          `${result.operationType ?? payload.operationType} — ${result.amount ?? payload.amount}`,
        );
        this.saved.emit(result);
      },
      error: (err) => {
        this.saving.set(false);
        this.formError.set(extractApiErrorMessage(err));
      },
    });
  }
}

function toLocalInputValue(iso?: string): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

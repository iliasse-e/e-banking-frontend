import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CustomerDTO } from '../../../core/models/banking.models';
import { CustomerService } from '../../../core/services/customer.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../core/utils/http.utils';

@Component({
  selector: 'app-customer-form-modal',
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
            <h3>{{ customer() ? 'Modifier le client' : 'Nouveau client' }}</h3>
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
                <label class="form-label" for="customer-name">
                  Nom complet <span class="required">*</span>
                </label>
                <input
                  id="customer-name"
                  type="text"
                  class="form-control"
                  [class.is-invalid]="isInvalid('name')"
                  formControlName="name"
                  placeholder="Ex: Camille Laurent"
                  autocomplete="off"
                />
                @if (isInvalid('name')) {
                  <span class="form-error">
                    Le nom est requis (minimum 2 caractères).
                  </span>
                }
              </div>

              <div class="form-group">
                <label class="form-label" for="customer-email">
                  Adresse e-mail <span class="required">*</span>
                </label>
                <input
                  id="customer-email"
                  type="email"
                  class="form-control"
                  [class.is-invalid]="isInvalid('email')"
                  formControlName="email"
                  placeholder="camille.laurent@exemple.fr"
                  autocomplete="off"
                />
                @if (isInvalid('email')) {
                  <span class="form-error">
                    Veuillez saisir une adresse e-mail valide.
                  </span>
                }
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
                    ? 'Enregistrement...'
                    : customer()
                      ? 'Enregistrer les modifications'
                      : 'Créer le client'
                }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class CustomerFormModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly customerService = inject(CustomerService);
  private readonly toast = inject(ToastService);

  readonly open = input<boolean>(false);
  readonly customer = input<CustomerDTO | null>(null);

  readonly close = output<void>();
  readonly saved = output<CustomerDTO>();

  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        this.formError.set(null);
        const current = this.customer();
        if (current) {
          this.form.reset({ name: current.name, email: current.email });
        } else {
          this.form.reset({ name: '', email: '' });
        }
      }
    });
  }

  isInvalid(controlName: 'name' | 'email'): boolean {
    const ctrl = this.form.controls[controlName];
    return ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const current = this.customer();
    this.formError.set(null);
    this.saving.set(true);

    const request$ =
      current?.id !== undefined
        ? this.customerService.updateCustomer(current.id, {
            id: current.id,
            name: value.name.trim(),
            email: value.email.trim(),
          })
        : this.customerService.createCustomer({
            name: value.name.trim(),
            email: value.email.trim(),
          });

    request$.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.toast.success(
          current ? 'Client mis à jour' : 'Client créé',
          `${result.name} (${result.email})`,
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

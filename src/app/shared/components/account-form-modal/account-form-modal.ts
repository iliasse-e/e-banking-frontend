import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  AccountStatus,
  BankAccountDTO,
  CustomerDTO,
} from '../../../core/models/banking.models';
import { BankAccountService } from '../../../core/services/bank-account.service';
import { CustomerService } from '../../../core/services/customer.service';
import { ToastService } from '../../../core/services/toast.service';
import { extractApiErrorMessage } from '../../../core/utils/http.utils';

@Component({
  selector: 'app-account-form-modal',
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
            <h3>{{ account() ? 'Modifier le compte bancaire' : 'Ouvrir un compte bancaire' }}</h3>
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
                <label class="form-label" for="acc-customer">
                  Titulaire (client) <span class="required">*</span>
                </label>
                <select
                  id="acc-customer"
                  class="form-control"
                  [class.is-invalid]="isInvalid('customerId')"
                  formControlName="customerId"
                >
                  <option value="" disabled>
                    {{
                      loadingCustomers()
                        ? 'Chargement des clients...'
                        : 'Sélectionner un client'
                    }}
                  </option>
                  @for (c of customers(); track c.id) {
                    <option [value]="c.id">{{ c.name }} — {{ c.email }}</option>
                  }
                </select>
                @if (isInvalid('customerId')) {
                  <span class="form-error">Veuillez sélectionner un client titulaire.</span>
                }
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label" for="acc-balance">
                    Solde {{ account() ? '' : 'initial' }} <span class="required">*</span>
                  </label>
                  <input
                    id="acc-balance"
                    type="number"
                    step="0.01"
                    class="form-control mono"
                    [class.is-invalid]="isInvalid('balance')"
                    formControlName="balance"
                    placeholder="0.00"
                  />
                  @if (isInvalid('balance')) {
                    <span class="form-error">Saisissez un montant valide.</span>
                  }
                </div>

                <div class="form-group">
                  <label class="form-label" for="acc-currency">
                    Devise <span class="required">*</span>
                  </label>
                  <select id="acc-currency" class="form-control" formControlName="currency">
                    <option value="EUR">EUR (€)</option>
                    <option value="USD">USD ($)</option>
                    <option value="CHF">CHF</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="MAD">MAD</option>
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="acc-status">
                  Statut du compte <span class="required">*</span>
                </label>
                <select id="acc-status" class="form-control" formControlName="status">
                  <option value="ACTIVATED">ACTIVATED — Activé</option>
                  <option value="CREATED">CREATED — Créé (en attente)</option>
                  <option value="SUSPENDED">SUSPENDED — Suspendu</option>
                </select>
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
                    : account()
                      ? 'Mettre à jour'
                      : 'Créer le compte'
                }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 140px;
      gap: 0.875rem;
    }

    @media (max-width: 520px) {
      .grid-2 {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class AccountFormModalComponent {
  private readonly fb = inject(FormBuilder);
  private readonly accountService = inject(BankAccountService);
  private readonly customerService = inject(CustomerService);
  private readonly toast = inject(ToastService);

  readonly open = input<boolean>(false);
  readonly account = input<BankAccountDTO | null>(null);
  readonly presetCustomerId = input<number | null>(null);

  readonly close = output<void>();
  readonly saved = output<BankAccountDTO>();

  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly loadingCustomers = signal(false);
  readonly customers = signal<CustomerDTO[]>([]);

  readonly form = this.fb.nonNullable.group({
    customerId: ['', [Validators.required]],
    balance: [0, [Validators.required]],
    currency: ['EUR', [Validators.required]],
    status: ['ACTIVATED' as AccountStatus, [Validators.required]],
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        this.formError.set(null);
        this.loadCustomers();
        const current = this.account();
        if (current) {
          this.form.reset({
            customerId: current.customer?.id !== undefined ? String(current.customer.id) : '',
            balance: current.balance ?? 0,
            currency: current.currency || 'EUR',
            status: current.status || 'CREATED',
          });
        } else {
          const preset = this.presetCustomerId();
          this.form.reset({
            customerId: preset !== null ? String(preset) : '',
            balance: 0,
            currency: 'EUR',
            status: 'ACTIVATED',
          });
        }
      }
    });
  }

  isInvalid(controlName: 'customerId' | 'balance'): boolean {
    const ctrl = this.form.controls[controlName];
    return ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  private loadCustomers(): void {
    this.loadingCustomers.set(true);
    this.customerService.getCustomers({ page: 0, size: 100 }).subscribe({
      next: (page) => {
        this.customers.set(page.content ?? []);
        this.loadingCustomers.set(false);
      },
      error: () => {
        this.loadingCustomers.set(false);
      },
    });
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const customerIdNum = Number(raw.customerId);
    const matchedCustomer =
      this.customers().find((c) => c.id === customerIdNum) ?? this.account()?.customer;

    const current = this.account();
    const payload: BankAccountDTO = {
      ...(current?.id !== undefined ? { id: current.id } : {}),
      balance: Number(raw.balance),
      currency: raw.currency,
      status: raw.status,
      createdAt: current?.createdAt ?? new Date().toISOString(),
      ...(matchedCustomer ? { customer: matchedCustomer } : {}),
    };

    this.formError.set(null);
    this.saving.set(true);
    const req$ =
      current?.id !== undefined
        ? this.accountService.updateBankAccount(current.id, payload)
        : this.accountService.createBankAccount(payload);

    req$.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.toast.success(
          current ? 'Compte mis à jour' : 'Compte bancaire créé',
          `Statut ${result.status ?? payload.status} — Solde ${result.balance ?? payload.balance} ${result.currency ?? payload.currency}`,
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

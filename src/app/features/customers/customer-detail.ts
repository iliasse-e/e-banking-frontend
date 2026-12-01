import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { BankAccountDTO, CustomerDTO } from '../../core/models/banking.models';
import { BankAccountService } from '../../core/services/bank-account.service';
import { CustomerService } from '../../core/services/customer.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/http.utils';
import { AccountFormModalComponent } from '../../shared/components/account-form-modal/account-form-modal';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog';
import { CustomerFormModalComponent } from '../../shared/components/customer-form-modal/customer-form-modal';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-customer-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    StatusBadgeComponent,
    CustomerFormModalComponent,
    AccountFormModalComponent,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="breadcrumb">
      <a routerLink="/customers">← Retour aux clients</a>
    </div>

    @if (loading()) {
      <div class="card" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem">
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
      </div>
    } @else if (!customer()) {
      <div class="card empty-state">
        <h4>Client introuvable</h4>
        <p>Le client #{{ id() }} n’existe pas ou n’a pas pu être chargé.</p>
        <a routerLink="/customers" class="btn btn-primary btn-sm">Revenir au répertoire</a>
      </div>
    } @else {
      <div class="page-header">
        <div class="profile-head">
          <div class="profile-avatar">{{ initials(customer()!.name) }}</div>
          <div>
            <h1 class="page-title">{{ customer()!.name }}</h1>
            <p class="page-description mono">
              Client #{{ customer()!.id }} · {{ customer()!.email }}
            </p>
          </div>
        </div>

        <div class="page-actions">
          <button type="button" class="btn btn-secondary" (click)="editModalOpen.set(true)">
            Modifier
          </button>
          <button type="button" class="btn btn-primary" (click)="accountModalOpen.set(true)">
            + Ouvrir un compte
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            style="color: var(--status-danger-ink)"
            (click)="confirmDeleteOpen.set(true)"
          >
            Supprimer
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Comptes bancaires rattachés</h2>
            <p class="card-subtitle">
              {{ customerAccounts().length }} compte(s) associé(s) à ce titulaire
            </p>
          </div>
        </div>

        @if (customerAccounts().length === 0) {
          <div class="empty-state">
            <h4>Aucun compte rattaché</h4>
            <p>Ce client ne possède pas encore de compte bancaire.</p>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              (click)="accountModalOpen.set(true)"
            >
              Ouvrir un compte pour {{ customer()!.name }}
            </button>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Identifiant compte</th>
                  <th>Statut</th>
                  <th>Créé le</th>
                  <th class="text-right">Solde</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (acc of customerAccounts(); track acc.id ?? $index) {
                  <tr>
                    <td>
                      <a [routerLink]="['/accounts', acc.id]" class="mono id-link">
                        {{ acc.id }}
                      </a>
                    </td>
                    <td>
                      <app-status-badge [status]="acc.status" />
                    </td>
                    <td style="color: var(--ink-secondary)">
                      {{ acc.createdAt ? (acc.createdAt | date: 'dd MMM yyyy') : '—' }}
                    </td>
                    <td class="text-right mono tabular" style="font-weight: 700">
                      {{ acc.balance ?? 0 | currency: acc.currency || 'EUR' : 'symbol' : '1.2-2' }}
                    </td>
                    <td class="text-right">
                      <a [routerLink]="['/accounts', acc.id]" class="btn btn-sm btn-secondary">
                        Historique →
                      </a>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    }

    <app-customer-form-modal
      [open]="editModalOpen()"
      [customer]="customer()"
      (close)="editModalOpen.set(false)"
      (saved)="onReload()"
    />

    <app-account-form-modal
      [open]="accountModalOpen()"
      [presetCustomerId]="customer()?.id ?? null"
      (close)="accountModalOpen.set(false)"
      (saved)="onReload()"
    />

    <app-confirm-dialog
      [open]="confirmDeleteOpen()"
      title="Supprimer le client"
      [message]="'Confirmer la suppression définitive de « ' + (customer()?.name ?? '') + ' » ?'"
      [busy]="deleting()"
      (cancel)="confirmDeleteOpen.set(false)"
      (confirm)="deleteCustomer()"
    />
  `,
  styles: `
    .breadcrumb {
      margin-bottom: 1rem;

      a {
        font-size: 0.84375rem;
        font-weight: 600;
        color: var(--ink-muted);

        &:hover {
          color: var(--brand-primary);
        }
      }
    }

    .profile-head {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .profile-avatar {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: var(--brand-accent);
      color: #ffffff;
      font-size: 1.05rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .id-link {
      font-weight: 600;
      color: var(--brand-primary);

      &:hover {
        text-decoration: underline;
      }
    }
  `,
})
export class CustomerDetailPage implements OnInit {
  private readonly customerService = inject(CustomerService);
  private readonly accountService = inject(BankAccountService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  readonly loading = signal(true);
  readonly customer = signal<CustomerDTO | null>(null);
  readonly allAccounts = signal<BankAccountDTO[]>([]);

  readonly editModalOpen = signal(false);
  readonly accountModalOpen = signal(false);
  readonly confirmDeleteOpen = signal(false);
  readonly deleting = signal(false);

  readonly customerAccounts = computed(() => {
    const cid = Number(this.id());
    return this.allAccounts().filter((acc) => acc.customer?.id === cid);
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    const cid = Number(this.id());
    if (Number.isNaN(cid)) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);

    forkJoin({
      customer: this.customerService.getCustomer(cid).pipe(catchError(() => of(null))),
      accounts: this.accountService
        .getBankAccounts({ page: 0, size: 100 })
        .pipe(catchError(() => of(null))),
    }).subscribe(({ customer, accounts }) => {
      this.customer.set(customer);
      this.allAccounts.set(accounts?.content ?? []);
      this.loading.set(false);
    });
  }

  onReload(): void {
    this.editModalOpen.set(false);
    this.accountModalOpen.set(false);
    this.loadData();
  }

  deleteCustomer(): void {
    const c = this.customer();
    if (!c?.id || this.deleting()) return;
    this.deleting.set(true);
    this.customerService.deleteCustomer(c.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.toast.success('Client supprimé', `${c.name} a été supprimé.`);
        this.router.navigate(['/customers']);
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.error('Suppression impossible', extractApiErrorMessage(err));
      },
    });
  }

  initials(name: string): string {
    return (name || '?')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  }
}

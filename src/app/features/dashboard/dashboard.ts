import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  AccountOperationDTO,
  BankAccountDTO,
  CustomerDTO,
} from '../../core/models/banking.models';
import { BankAccountService } from '../../core/services/bank-account.service';
import { CustomerService } from '../../core/services/customer.service';
import { OperationService } from '../../core/services/operation.service';
import { CustomerFormModalComponent } from '../../shared/components/customer-form-modal/customer-form-modal';
import { OperationFormModalComponent } from '../../shared/components/operation-form-modal/operation-form-modal';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';
import { AccountCreateFormModalComponent } from '../../shared/components/account-create-form-modal/account-create-form-modal';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    StatusBadgeComponent,
    CustomerFormModalComponent,
    OperationFormModalComponent,
    AccountCreateFormModalComponent
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Tableau de bord</h1>
        <p class="page-description">
          Vue synthétique de l’activité bancaire, des comptes et des mouvements récents.
        </p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" (click)="showCustomerModal.set(true)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M19 8v6M22 11h-6" />
          </svg>
          Nouveau client
        </button>
        <button type="button" class="btn btn-secondary" (click)="showAccountModal.set(true)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect width="20" height="14" x="2" y="5" rx="2" />
            <path d="M2 10h20" />
          </svg>
          Ouvrir un compte
        </button>
        <button type="button" class="btn btn-primary" (click)="showOperationModal.set(true)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nouvelle opération
        </button>
      </div>
    </div>

    <section class="kpi-grid">
      <div class="card kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">Clients</span>
          <span class="kpi-icon brand">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </span>
        </div>
        <div class="kpi-value tabular">{{ totalCustomers() }}</div>
        <div class="kpi-foot">
          <a routerLink="/customers" class="kpi-link">Gérer les clients →</a>
        </div>
      </div>

      <div class="card kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">Comptes bancaires</span>
          <span class="kpi-icon slate">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect width="20" height="14" x="2" y="5" rx="2" />
              <path d="M2 10h20" />
            </svg>
          </span>
        </div>
        <div class="kpi-value tabular">{{ totalAccounts() }}</div>
        <div class="kpi-foot">
          <span class="kpi-pill">{{ activatedAccounts() }} activé(s)</span>
          <a routerLink="/accounts" class="kpi-link">Voir tous →</a>
        </div>
      </div>

      <div class="card kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">Encours (échantillon)</span>
          <span class="kpi-icon emerald">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </span>
        </div>
        <div class="kpi-value tabular mono">
          {{ sampleBalance() | currency: 'EUR' : 'symbol' : '1.2-2' }}
        </div>
        <div class="kpi-foot">
          <span class="kpi-muted">Sur {{ recentAccounts().length }} compte(s) affichés</span>
        </div>
      </div>

      <div class="card kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">Opérations</span>
          <span class="kpi-icon amber">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="m17 2 4 4-4 4" />
              <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
              <path d="m7 22-4-4 4-4" />
              <path d="M21 13v1a4 4 0 0 1-4 4H3" />
            </svg>
          </span>
        </div>
        <div class="kpi-value tabular">{{ allOperations().length }}</div>
        <div class="kpi-foot">
          <span class="kpi-muted">
            {{ creditCount() }} crédit(s) · {{ debitCount() }} débit(s)
          </span>
        </div>
      </div>
    </section>

    <section class="dashboard-split">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Comptes récents</h2>
            <p class="card-subtitle">Cliquez sur un compte pour consulter son historique paginé</p>
          </div>
          <a routerLink="/accounts" class="btn btn-sm btn-secondary">Tout voir</a>
        </div>

        @if (loading()) {
          <div style="padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem">
            <div class="skeleton-row"></div>
            <div class="skeleton-row"></div>
            <div class="skeleton-row"></div>
          </div>
        } @else if (recentAccounts().length === 0) {
          <div class="empty-state">
            <h4>Aucun compte disponible</h4>
            <p>Ouvrez un premier compte bancaire ou vérifiez la connexion au serveur API.</p>
            <button type="button" class="btn btn-primary btn-sm" (click)="showAccountModal.set(true)">
              Ouvrir un compte
            </button>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Compte</th>
                  <th>Titulaire</th>
                  <th>Statut</th>
                  <th class="text-right">Solde</th>
                </tr>
              </thead>
              <tbody>
                @for (acc of recentAccounts(); track acc.id ?? $index) {
                  <tr class="clickable-row" [routerLink]="['/accounts', acc.id]">
                    <td>
                      <span class="mono account-id-chip">{{ acc.id || '—' }}</span>
                    </td>
                    <td>
                      <div class="cell-primary">{{ acc.customer?.name || 'Non attribué' }}</div>
                      @if (acc.customer?.email) {
                        <div class="cell-secondary">{{ acc.customer?.email }}</div>
                      }
                    </td>
                    <td>
                      <app-status-badge [status]="acc.status" />
                    </td>
                    <td class="text-right mono tabular" style="font-weight: 600">
                      {{ acc.balance ?? 0 | currency: acc.currency || 'EUR' : 'symbol' : '1.2-2' }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Dernières opérations</h2>
            <p class="card-subtitle">Mouvements CREDIT / DEBIT enregistrés</p>
          </div>
          <a routerLink="/operations" class="btn btn-sm btn-secondary">Journal</a>
        </div>

        @if (loading()) {
          <div style="padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem">
            <div class="skeleton-row"></div>
            <div class="skeleton-row"></div>
            <div class="skeleton-row"></div>
          </div>
        } @else if (recentOperations().length === 0) {
          <div class="empty-state">
            <h4>Aucune opération enregistrée</h4>
            <p>Créez une opération de crédit ou de débit pour alimenter le journal.</p>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              (click)="showOperationModal.set(true)"
            >
              Créer une opération
            </button>
          </div>
        } @else {
          <div class="ops-list">
            @for (op of recentOperations(); track op.id ?? $index) {
              <div class="op-row">
                <div class="op-left">
                  <app-status-badge [status]="op.operationType" />
                  <div>
                    <div class="cell-primary">{{ op.description || 'Opération bancaire' }}</div>
                    <div class="cell-secondary mono">
                      #{{ op.id ?? '—' }} ·
                      {{
                        op.operationDate
                          ? (op.operationDate | date: 'dd MMM yyyy, HH:mm')
                          : 'Date non définie'
                      }}
                    </div>
                  </div>
                </div>
                <div
                  class="op-amount mono tabular"
                  [class.credit]="op.operationType === 'CREDIT'"
                  [class.debit]="op.operationType === 'DEBIT'"
                >
                  {{ op.operationType === 'DEBIT' ? '−' : '+' }}
                  {{ op.amount ?? 0 | currency: 'EUR' : 'symbol' : '1.2-2' }}
                </div>
              </div>
            }
          </div>
        }
      </div>
    </section>

    <section class="card" style="margin-top: 1.25rem">
      <div class="card-header">
        <div>
          <h2 class="card-title">Clients récents</h2>
          <p class="card-subtitle">Accès rapide aux fiches titulaires</p>
        </div>
        <a routerLink="/customers" class="btn btn-sm btn-secondary">Répertoire clients</a>
      </div>
      @if (recentCustomers().length === 0 && !loading()) {
        <div class="empty-state" style="padding: 2rem">
          <p style="margin-bottom: 0">Aucun client enregistré pour le moment.</p>
        </div>
      } @else {
        <div class="customers-strip">
          @for (c of recentCustomers(); track c.id ?? $index) {
            <a [routerLink]="['/customers', c.id]" class="customer-chip-card">
              <div class="avatar">{{ getInitials(c.name) }}</div>
              <div class="customer-chip-info">
                <div class="cell-primary">{{ c.name }}</div>
                <div class="cell-secondary">{{ c.email }}</div>
              </div>
            </a>
          }
        </div>
      }
    </section>

    <app-customer-form-modal
      [open]="showCustomerModal()"
      (close)="showCustomerModal.set(false)"
      (saved)="onEntitySaved()"
    />
    <app-account-create-form-modal
      [open]="showAccountModal()"
      (close)="showAccountModal.set(false)"
      (saved)="onEntitySaved()"
    />
    <app-operation-form-modal
      [open]="showOperationModal()"
      (close)="showOperationModal.set(false)"
      (saved)="onEntitySaved()"
    />
  `,
  styles: `
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1rem;
      margin-bottom: 1.25rem;
    }

    @media (max-width: 1120px) {
      .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 580px) {
      .kpi-grid {
        grid-template-columns: 1fr;
      }
    }

    .kpi-card {
      padding: 1.15rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }

    .kpi-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .kpi-label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--ink-muted);
    }

    .kpi-icon {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      display: flex;
      align-items: center;
      justify-content: center;

      svg {
        width: 17px;
        height: 17px;
      }

      &.brand {
        background: var(--brand-primary-soft);
        color: var(--brand-primary);
      }

      &.slate {
        background: #eef2ff;
        color: #3730a3;
      }

      &.emerald {
        background: #ecfdf5;
        color: #059669;
      }

      &.amber {
        background: #fffbeb;
        color: #b45309;
      }
    }

    .kpi-value {
      font-size: 1.625rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: var(--ink-primary);
    }

    .kpi-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      font-size: 0.78125rem;
    }

    .kpi-link {
      color: var(--brand-primary);
      font-weight: 600;

      &:hover {
        text-decoration: underline;
      }
    }

    .kpi-pill {
      padding: 0.12rem 0.5rem;
      border-radius: 999px;
      background: var(--status-success-bg);
      color: var(--status-success-ink);
      font-weight: 600;
    }

    .kpi-muted {
      color: var(--ink-muted);
    }

    .dashboard-split {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 1.25rem;
    }

    @media (max-width: 1024px) {
      .dashboard-split {
        grid-template-columns: 1fr;
      }
    }

    .clickable-row {
      cursor: pointer;
    }

    .account-id-chip {
      font-size: 0.78rem;
      padding: 0.2rem 0.45rem;
      border-radius: 6px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-subtle);
      color: var(--ink-secondary);
      display: inline-block;
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .cell-primary {
      font-weight: 600;
      color: var(--ink-primary);
    }

    .cell-secondary {
      font-size: 0.78rem;
      color: var(--ink-muted);
    }

    .ops-list {
      display: flex;
      flex-direction: column;
    }

    .op-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.9rem 1.25rem;
      border-bottom: 1px solid var(--border-subtle);

      &:last-child {
        border-bottom: none;
      }
    }

    .op-left {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;
    }

    .op-amount {
      font-weight: 700;
      font-size: 0.9rem;
      white-space: nowrap;

      &.credit {
        color: var(--status-success-ink);
      }

      &.debit {
        color: var(--status-danger-ink);
      }
    }

    .customers-strip {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 0.875rem;
      padding: 1.125rem 1.25rem;
    }

    .customer-chip-card {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 0.875rem;
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      background: var(--bg-subtle);
      transition: all 0.15s ease;

      &:hover {
        background: var(--bg-surface);
        border-color: var(--brand-primary);
        box-shadow: var(--shadow-xs);
      }
    }

    .avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--brand-accent);
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .customer-chip-info {
      min-width: 0;

      .cell-primary,
      .cell-secondary {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  `,
})
export class DashboardPage implements OnInit {
  private readonly customerService = inject(CustomerService);
  private readonly accountService = inject(BankAccountService);
  private readonly operationService = inject(OperationService);

  readonly loading = signal(true);
  readonly totalCustomers = signal(0);
  readonly totalAccounts = signal(0);
  readonly activatedAccounts = signal(0);
  readonly recentCustomers = signal<CustomerDTO[]>([]);
  readonly recentAccounts = signal<BankAccountDTO[]>([]);
  readonly allOperations = signal<AccountOperationDTO[]>([]);

  readonly showCustomerModal = signal(false);
  readonly showAccountModal = signal(false);
  readonly showOperationModal = signal(false);

  readonly sampleBalance = computed(() =>
    this.recentAccounts().reduce((sum, acc) => sum + (acc.balance ?? 0), 0),
  );

  readonly creditCount = computed(
    () => this.allOperations().filter((op) => op.operationType === 'CREDIT').length,
  );

  readonly debitCount = computed(
    () => this.allOperations().filter((op) => op.operationType === 'DEBIT').length,
  );

  readonly recentOperations = computed(() =>
    [...this.allOperations()]
      .sort((a, b) => {
        const ta = a.operationDate ? new Date(a.operationDate).getTime() : 0;
        const tb = b.operationDate ? new Date(b.operationDate).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 6),
  );

  ngOnInit(): void {
    this.loadOverview();
  }

  loadOverview(): void {
    this.loading.set(true);

    forkJoin({
      customers: this.customerService
        .getCustomers({ page: 0, size: 6 })
        .pipe(catchError(() => of(null))),
      accounts: this.accountService
        .getBankAccounts({ page: 0, size: 6 })
        .pipe(catchError(() => of(null))),
      activated: this.accountService
        .getActivatedBankAccounts({ page: 0, size: 1 })
        .pipe(catchError(() => of(null))),
      operations: this.operationService
        .getOperations()
        .pipe(catchError(() => of([] as AccountOperationDTO[]))),
    }).subscribe(({ customers, accounts, activated, operations }) => {
      if (customers) {
        this.totalCustomers.set(customers.totalElements ?? customers.content?.length ?? 0);
        this.recentCustomers.set(customers.content ?? []);
      }
      if (accounts) {
        this.totalAccounts.set(accounts.totalElements ?? accounts.content?.length ?? 0);
        this.recentAccounts.set(accounts.content ?? []);
      }
      if (activated) {
        this.activatedAccounts.set(activated.totalElements ?? activated.content?.length ?? 0);
      }
      this.allOperations.set(operations ?? []);
      this.loading.set(false);
    });
  }

  onEntitySaved(): void {
    this.showCustomerModal.set(false);
    this.showAccountModal.set(false);
    this.showOperationModal.set(false);
    this.loadOverview();
  }

  getInitials(name: string): string {
    return (name || '?')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  }
}

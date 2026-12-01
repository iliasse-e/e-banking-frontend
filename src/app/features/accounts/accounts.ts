import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BankAccountDTO } from '../../core/models/banking.models';
import { BankAccountService } from '../../core/services/bank-account.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/http.utils';
import { AccountFormModalComponent } from '../../shared/components/account-form-modal/account-form-modal';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';

type AccountFilterTab = 'all' | 'activated';

@Component({
  selector: 'app-accounts-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    StatusBadgeComponent,
    AccountFormModalComponent,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Comptes bancaires</h1>
        <p class="page-description">
          Consultation, ouverture, mise à jour de statut et gestion des soldes.
        </p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" (click)="loadAccounts()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
          Actualiser
        </button>
        <button type="button" class="btn btn-primary" (click)="openCreate()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Ouvrir un compte
        </button>
      </div>
    </div>

    <div class="tabs-bar">
      <button
        type="button"
        class="tab-btn"
        [class.active]="activeTab() === 'all'"
        (click)="switchTab('all')"
      >
        Tous les comptes
        <span class="tab-endpoint mono">GET /bankaccount</span>
      </button>
      <button
        type="button"
        class="tab-btn"
        [class.active]="activeTab() === 'activated'"
        (click)="switchTab('activated')"
      >
        Comptes activés uniquement
        <span class="tab-endpoint mono">GET /bankaccount/activated</span>
      </button>
    </div>

    <div class="card">
      <div class="toolbar">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            placeholder="Filtrer par ID, titulaire, devise..."
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
          />
        </div>

        <div class="toolbar-right">
          <select
            class="form-control compact-select"
            aria-label="Tri des comptes"
            [ngModel]="sortField()"
            (ngModelChange)="onSortChange($event)"
          >
            <option value="createdAt,desc">Plus récents</option>
            <option value="createdAt,asc">Plus anciens</option>
            <option value="balance,desc">Solde décroissant</option>
            <option value="balance,asc">Solde croissant</option>
          </select>

          <select
            class="form-control compact-select"
            aria-label="Taille de page"
            [ngModel]="pageSize()"
            (ngModelChange)="onSizeChange($event)"
          >
            <option [ngValue]="5">5 / page</option>
            <option [ngValue]="10">10 / page</option>
            <option [ngValue]="20">20 / page</option>
          </select>
        </div>
      </div>

      @if (loading()) {
        <div style="padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem">
          <div class="skeleton-row"></div>
          <div class="skeleton-row"></div>
          <div class="skeleton-row"></div>
          <div class="skeleton-row"></div>
        </div>
      } @else if (filteredAccounts().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22">
              <rect width="20" height="14" x="2" y="5" rx="2" />
              <path d="M2 10h20" />
            </svg>
          </div>
          <h4>Aucun compte bancaire</h4>
          <p>
            {{
              activeTab() === 'activated'
                ? 'Aucun compte au statut ACTIVATED n’a été retourné.'
                : 'Créez un premier compte bancaire associé à un client.'
            }}
          </p>
          <button type="button" class="btn btn-primary btn-sm" (click)="openCreate()">
            Ouvrir un compte
          </button>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Identifiant</th>
                <th>Titulaire</th>
                <th>Statut</th>
                <th>Date de création</th>
                <th class="text-right">Solde</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (acc of filteredAccounts(); track acc.id ?? $index) {
                <tr>
                  <td>
                    <a [routerLink]="['/accounts', acc.id]" class="mono id-chip">
                      {{ acc.id || '—' }}
                    </a>
                  </td>
                  <td>
                    @if (acc.customer) {
                      <a [routerLink]="['/customers', acc.customer.id]" class="holder-link">
                        <div class="holder-name">{{ acc.customer.name }}</div>
                        <div class="holder-email">{{ acc.customer.email }}</div>
                      </a>
                    } @else {
                      <span style="color: var(--ink-faint)">Non attribué</span>
                    }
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
                    <div class="row-actions">
                      <a [routerLink]="['/accounts', acc.id]" class="btn btn-sm btn-secondary">
                        Détails
                      </a>
                      <button
                        type="button"
                        class="btn-icon"
                        title="Modifier"
                        aria-label="Modifier"
                        (click)="openEdit(acc)"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        class="btn-icon danger"
                        title="Supprimer"
                        aria-label="Supprimer"
                        (click)="askDelete(acc)"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                          <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="pagination-bar">
          <div class="pagination-info">
            Page <strong>{{ currentPage() + 1 }}</strong> sur
            <strong>{{ Math.max(totalPages(), 1) }}</strong> ·
            <strong>{{ totalElements() }}</strong> compte(s)
          </div>
          <div class="pagination-controls">
            <button
              type="button"
              class="btn btn-sm btn-secondary"
              [disabled]="currentPage() === 0"
              (click)="goToPage(currentPage() - 1)"
            >
              Précédent
            </button>
            <button
              type="button"
              class="btn btn-sm btn-secondary"
              [disabled]="currentPage() + 1 >= totalPages()"
              (click)="goToPage(currentPage() + 1)"
            >
              Suivant
            </button>
          </div>
        </div>
      }
    </div>

    <app-account-form-modal
      [open]="modalOpen()"
      [account]="editingAccount()"
      (close)="modalOpen.set(false)"
      (saved)="onSaved()"
    />

    <app-confirm-dialog
      [open]="!!deletingAccount()"
      title="Supprimer le compte bancaire"
      [message]="
        'Confirmer la suppression du compte ' +
        (deletingAccount()?.id ?? '') +
        ' via DELETE /bankaccount/{id} ?'
      "
      [busy]="deleting()"
      (cancel)="deletingAccount.set(null)"
      (confirm)="confirmDelete()"
    />
  `,
  styles: `
    .tabs-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }

    .tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.55rem 0.9rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      color: var(--ink-secondary);
      font-weight: 600;
      font-size: 0.84375rem;
      cursor: pointer;
      transition: all 0.15s ease;

      &:hover {
        border-color: var(--border-strong);
        color: var(--ink-primary);
      }

      &.active {
        background: var(--brand-accent);
        color: #ffffff;
        border-color: var(--brand-accent);

        .tab-endpoint {
          background: rgba(255, 255, 255, 0.14);
          color: #e2e8f0;
        }
      }
    }

    .tab-endpoint {
      font-size: 0.7rem;
      font-weight: 500;
      padding: 0.12rem 0.4rem;
      border-radius: 5px;
      background: var(--bg-subtle);
      color: var(--ink-muted);
    }

    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .compact-select {
      width: auto;
      height: 36px;
      padding: 0 0.65rem;
      font-size: 0.8125rem;
    }

    .id-chip {
      display: inline-block;
      max-width: 170px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--brand-primary);
      padding: 0.2rem 0.5rem;
      border-radius: 6px;
      background: var(--brand-primary-soft);

      &:hover {
        text-decoration: underline;
      }
    }

    .holder-link {
      display: inline-block;

      &:hover .holder-name {
        color: var(--brand-primary);
      }
    }

    .holder-name {
      font-weight: 600;
    }

    .holder-email {
      font-size: 0.78rem;
      color: var(--ink-muted);
    }

    .row-actions {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
    }
  `,
})
export class AccountsPage implements OnInit {
  private readonly accountService = inject(BankAccountService);
  private readonly toast = inject(ToastService);
  protected readonly Math = Math;

  readonly activeTab = signal<AccountFilterTab>('all');
  readonly loading = signal(true);
  readonly accounts = signal<BankAccountDTO[]>([]);
  readonly currentPage = signal(0);
  readonly pageSize = signal(10);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly sortField = signal('createdAt,desc');
  readonly searchTerm = signal('');

  readonly modalOpen = signal(false);
  readonly editingAccount = signal<BankAccountDTO | null>(null);
  readonly deletingAccount = signal<BankAccountDTO | null>(null);
  readonly deleting = signal(false);

  readonly filteredAccounts = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    if (!q) return this.accounts();
    return this.accounts().filter(
      (a) =>
        (a.id ?? '').toLowerCase().includes(q) ||
        (a.currency ?? '').toLowerCase().includes(q) ||
        (a.status ?? '').toLowerCase().includes(q) ||
        (a.customer?.name ?? '').toLowerCase().includes(q) ||
        (a.customer?.email ?? '').toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    this.loadAccounts();
  }

  switchTab(tab: AccountFilterTab): void {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    this.currentPage.set(0);
    this.loadAccounts();
  }

  loadAccounts(): void {
    this.loading.set(true);
    const pageable = {
      page: this.currentPage(),
      size: this.pageSize(),
      sort: [this.sortField()],
    };

    const req$ =
      this.activeTab() === 'activated'
        ? this.accountService.getActivatedBankAccounts(pageable)
        : this.accountService.getBankAccounts(pageable);

    req$.subscribe({
      next: (page) => {
        this.accounts.set(page.content ?? []);
        this.totalPages.set(page.totalPages ?? 0);
        this.totalElements.set(page.totalElements ?? 0);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error('Erreur de chargement des comptes', extractApiErrorMessage(err));
      },
    });
  }

  goToPage(page: number): void {
    if (page < 0) return;
    this.currentPage.set(page);
    this.loadAccounts();
  }

  onSizeChange(size: number): void {
    this.pageSize.set(Number(size));
    this.currentPage.set(0);
    this.loadAccounts();
  }

  onSortChange(sort: string): void {
    this.sortField.set(sort);
    this.currentPage.set(0);
    this.loadAccounts();
  }

  openCreate(): void {
    this.editingAccount.set(null);
    this.modalOpen.set(true);
  }

  openEdit(account: BankAccountDTO): void {
    this.editingAccount.set(account);
    this.modalOpen.set(true);
  }

  onSaved(): void {
    this.modalOpen.set(false);
    this.loadAccounts();
  }

  askDelete(account: BankAccountDTO): void {
    this.deletingAccount.set(account);
  }

  confirmDelete(): void {
    const target = this.deletingAccount();
    if (!target?.id || this.deleting()) return;

    this.deleting.set(true);
    this.accountService.deleteBankAccount(target.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.deletingAccount.set(null);
        this.toast.success('Compte supprimé', `Le compte ${target.id} a été supprimé.`);
        this.loadAccounts();
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.error('Suppression impossible', extractApiErrorMessage(err));
      },
    });
  }
}

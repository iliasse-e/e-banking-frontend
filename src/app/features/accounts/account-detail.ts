import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import {
  AccountHistoryDTO,
  AccountOperationDTO,
  AccountStatus,
  BankAccountDTO,
} from '../../core/models/banking.models';
import { BankAccountService } from '../../core/services/bank-account.service';
import { OperationService } from '../../core/services/operation.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/http.utils';
import { AccountModifyFormModalComponent } from '../../shared/components/account-modify-form-modal/account-modify-form-modal';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog';
import { OperationFormModalComponent } from '../../shared/components/operation-form-modal/operation-form-modal';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge';

type HistoryMode = 'paged' | 'full';

@Component({
  selector: 'app-account-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    CurrencyPipe,
    DatePipe,
    StatusBadgeComponent,
    AccountModifyFormModalComponent,
    OperationFormModalComponent,
    ConfirmDialogComponent,
  ],
  template: `
    <div class="breadcrumb">
      <a routerLink="/accounts">← Retour aux comptes bancaires</a>
    </div>

    @if (loadingAccount()) {
      <div class="card" style="padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem">
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
      </div>
    } @else {
      <div class="vault-grid">
        <!-- Signature Account Vault Card -->
        <div class="vault-card">
          <div class="vault-top">
            <div>
              <span class="vault-eyebrow">Compte bancaire</span>
              <div class="vault-id mono">{{ account()?.id ?? id() }}</div>
            </div>
            <app-status-badge [status]="account()?.status" />
          </div>

          <div class="vault-balance">
            <span class="vault-balance-label">Solde disponible</span>
            <div class="vault-balance-amount mono tabular">
              {{
                (historyPage()?.balance ?? account()?.balance ?? 0)
                  | currency: account()?.currency || 'EUR' : 'symbol' : '1.2-2'
              }}
            </div>
          </div>

          <div class="vault-meta">
            <div>
              <span class="meta-label">Titulaire</span>
              @if (account()?.customer) {
                <a [routerLink]="['/customers', account()!.customer!.id]" class="meta-link">
                  {{ account()!.customer!.name }}
                </a>
              } @else {
                <span class="meta-val">Non renseigné</span>
              }
            </div>
            <div>
              <span class="meta-label">Devise</span>
              <span class="meta-val mono">{{ account()?.currency || 'EUR' }}</span>
            </div>
            <div>
              <span class="meta-label">Ouvert le</span>
              <span class="meta-val">
                {{
                  account()?.createdAt ? (account()!.createdAt | date: 'dd MMM yyyy') : '—'
                }}
              </span>
            </div>
          </div>
        </div>

        <!-- Account Controls Card -->
        <div class="card controls-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Actions sur le compte</h2>
              <p class="card-subtitle">Administration rapide & opérations</p>
            </div>
          </div>

          <div class="controls-body">
            <div class="quick-actions-grid">
              <button type="button" class="btn btn-primary" (click)="openCreateOperation()">
                + Nouvelle opération
              </button>
              <button type="button" class="btn btn-secondary" (click)="editAccountOpen.set(true)">
                Modifier le compte
              </button>
            </div>

            @if (account()) {
              <div class="status-switch-box">
                <span class="status-switch-label">Changer le statut rapidement :</span>
                <div class="status-pills">
                  <button
                    type="button"
                    class="btn btn-sm"
                    [class.btn-primary]="account()!.status === 'ACTIVATED'"
                    [class.btn-secondary]="account()!.status !== 'ACTIVATED'"
                    [disabled]="updatingStatus() || account()!.status === 'ACTIVATED'"
                    (click)="changeStatus('ACTIVATED')"
                  >
                    Activer
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm"
                    [class.btn-primary]="account()!.status === 'SUSPENDED'"
                    [class.btn-secondary]="account()!.status !== 'SUSPENDED'"
                    [disabled]="updatingStatus() || account()!.status === 'SUSPENDED'"
                    (click)="changeStatus('SUSPENDED')"
                  >
                    Suspendre
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm btn-ghost"
                    style="color: var(--status-danger-ink); margin-left: auto"
                    (click)="confirmDeleteAccount.set(true)"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Account Operations History -->
      <div class="card" style="margin-top: 1.25rem">
        <div class="card-header">
          <div>
            <h2 class="card-title">Historique des opérations</h2>
            <p class="card-subtitle">
              {{
                historyMode() === 'paged'
                  ? 'Pagination serveur via GET /operations/{accountId}/pageOperation'
                  : 'Historique complet via GET /operations/{accountId}/history'
              }}
            </p>
          </div>

          <div class="history-controls">
            <div class="mode-switch">
              <button
                type="button"
                class="mode-btn"
                [class.active]="historyMode() === 'paged'"
                (click)="setHistoryMode('paged')"
              >
                Paginé
              </button>
              <button
                type="button"
                class="mode-btn"
                [class.active]="historyMode() === 'full'"
                (click)="setHistoryMode('full')"
              >
                Complet
              </button>
            </div>

            @if (historyMode() === 'paged') {
              <select
                class="form-control compact-select"
                aria-label="Taille de page"
                [ngModel]="pageSize()"
                (ngModelChange)="onPageSizeChange($event)"
              >
                <option [ngValue]="5">5 / page</option>
                <option [ngValue]="10">10 / page</option>
                <option [ngValue]="20">20 / page</option>
              </select>
            }
          </div>
        </div>

        @if (loadingHistory()) {
          <div style="padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem">
            <div class="skeleton-row"></div>
            <div class="skeleton-row"></div>
            <div class="skeleton-row"></div>
          </div>
        } @else if (displayedOperations().length === 0) {
          <div class="empty-state">
            <h4>Aucune opération pour ce compte</h4>
            <p>
              L’API n’a retourné aucune opération pour l’identifiant
              <span class="mono">{{ id() }}</span
              >.
            </p>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Date</th>
                  <th class="text-right">Montant</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (op of displayedOperations(); track op.id ?? $index) {
                  <tr>
                    <td class="mono" style="color: var(--ink-muted)">#{{ op.id ?? '—' }}</td>
                    <td>
                      <app-status-badge [status]="op.operationType" />
                    </td>
                    <td style="font-weight: 500">
                      {{ op.description || 'Opération sans libellé' }}
                    </td>
                    <td style="color: var(--ink-secondary)">
                      {{
                        op.operationDate ? (op.operationDate | date: 'dd MMM yyyy, HH:mm') : '—'
                      }}
                    </td>
                    <td
                      class="text-right mono tabular"
                      style="font-weight: 700"
                      [style.color]="
                        op.operationType === 'DEBIT'
                          ? 'var(--status-danger-ink)'
                          : 'var(--status-success-ink)'
                      "
                    >
                      {{ op.operationType === 'DEBIT' ? '−' : '+' }}
                      {{
                        op.amount ?? 0
                          | currency: account()?.currency || 'EUR' : 'symbol' : '1.2-2'
                      }}
                    </td>
                    <td class="text-right">
                      <div class="row-actions">
                        <button
                          type="button"
                          class="btn-icon"
                          title="Modifier"
                          (click)="openEditOperation(op)"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                          >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          class="btn-icon danger"
                          title="Supprimer"
                          (click)="deletingOperation.set(op)"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                          >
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

          @if (historyMode() === 'paged' && historyPage()) {
            <div class="pagination-bar">
              <div class="pagination-info">
                Page <strong>{{ (historyPage()!.currentPage ?? 0) + 1 }}</strong> sur
                <strong>{{ Math.max(historyPage()!.totalPages ?? 1, 1) }}</strong>
              </div>
              <div class="pagination-controls">
                <button
                  type="button"
                  class="btn btn-sm btn-secondary"
                  [disabled]="currentPage() === 0"
                  (click)="goToHistoryPage(currentPage() - 1)"
                >
                  Précédent
                </button>
                <button
                  type="button"
                  class="btn btn-sm btn-secondary"
                  [disabled]="currentPage() + 1 >= (historyPage()!.totalPages ?? 1)"
                  (click)="goToHistoryPage(currentPage() + 1)"
                >
                  Suivant
                </button>
              </div>
            </div>
          }
        }
      </div>
    }

    <app-account-modify-form-modal
      [open]="editAccountOpen()"
      [account]="account()"
      (close)="editAccountOpen.set(false)"
      (saved)="onAccountSaved()"
    />

    <app-operation-form-modal
      [open]="operationModalOpen()"
      [operation]="editingOperation()"
      (close)="operationModalOpen.set(false)"
      (saved)="onOperationSaved()"
    />

    <app-confirm-dialog
      [open]="confirmDeleteAccount()"
      title="Supprimer le compte bancaire"
      [message]="'Confirmer la suppression du compte ' + (account()?.id ?? id()) + ' ?'"
      [busy]="deletingAccount()"
      (cancel)="confirmDeleteAccount.set(false)"
      (confirm)="deleteAccount()"
    />

    <app-confirm-dialog
      [open]="!!deletingOperation()"
      title="Supprimer l’opération"
      [message]="'Confirmer la suppression de l’opération #' + (deletingOperation()?.id ?? '') + ' ?'"
      [busy]="deletingOpBusy()"
      (cancel)="deletingOperation.set(null)"
      (confirm)="confirmDeleteOperation()"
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

    .vault-grid {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 1.25rem;
    }

    @media (max-width: 960px) {
      .vault-grid {
        grid-template-columns: 1fr;
      }
    }

    .vault-card {
      background: linear-gradient(135deg, #0f2942 0%, #0b4f4a 62%, #0b6e56 100%);
      color: #ffffff;
      border-radius: var(--radius-xl);
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1.5rem;
      box-shadow: var(--shadow-md);
    }

    .vault-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
    }

    .vault-eyebrow {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: rgba(255, 255, 255, 0.7);
      font-weight: 600;
    }

    .vault-id {
      font-size: 0.92rem;
      font-weight: 600;
      margin-top: 0.25rem;
      color: #e2e8f0;
      word-break: break-all;
    }

    .vault-balance-label {
      font-size: 0.8125rem;
      color: rgba(255, 255, 255, 0.74);
    }

    .vault-balance-amount {
      font-size: 2.15rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      margin-top: 0.2rem;
    }

    .vault-meta {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
      padding-top: 1rem;
      border-top: 1px solid rgba(255, 255, 255, 0.16);
    }

    .meta-label {
      display: block;
      font-size: 0.72rem;
      color: rgba(255, 255, 255, 0.65);
      margin-bottom: 0.2rem;
    }

    .meta-val {
      font-size: 0.875rem;
      font-weight: 600;
    }

    .meta-link {
      font-size: 0.875rem;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .controls-card {
      display: flex;
      flex-direction: column;
    }

    .controls-body {
      padding: 1.25rem 1.375rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      flex: 1;
      justify-content: space-between;
    }

    .quick-actions-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
    }

    .status-switch-box {
      padding: 0.875rem 1rem;
      background: var(--bg-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
    }

    .status-switch-label {
      font-size: 0.78125rem;
      font-weight: 600;
      color: var(--ink-secondary);
    }

    .status-pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }

    .history-controls {
      display: flex;
      align-items: center;
      gap: 0.625rem;
    }

    .mode-switch {
      display: inline-flex;
      padding: 3px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
    }

    .mode-btn {
      border: none;
      background: transparent;
      padding: 0.35rem 0.7rem;
      border-radius: 7px;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--ink-secondary);
      cursor: pointer;

      &.active {
        background: var(--bg-surface);
        color: var(--ink-primary);
        box-shadow: var(--shadow-xs);
      }
    }

    .compact-select {
      width: auto;
      height: 34px;
      padding: 0 0.6rem;
      font-size: 0.8rem;
    }

    .row-actions {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
    }
  `,
})
export class AccountDetailPage implements OnInit {
  private readonly accountService = inject(BankAccountService);
  private readonly operationService = inject(OperationService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly Math = Math;

  readonly id = input.required<string>();

  readonly loadingAccount = signal(true);
  readonly loadingHistory = signal(true);
  readonly account = signal<BankAccountDTO | null>(null);

  readonly historyMode = signal<HistoryMode>('paged');
  readonly currentPage = signal(0);
  readonly pageSize = signal(5);
  readonly historyPage = signal<AccountHistoryDTO | null>(null);
  readonly fullHistory = signal<AccountOperationDTO[]>([]);

  readonly updatingStatus = signal(false);
  readonly editAccountOpen = signal(false);
  readonly operationModalOpen = signal(false);
  readonly editingOperation = signal<AccountOperationDTO | null>(null);
  readonly confirmDeleteAccount = signal(false);
  readonly deletingAccount = signal(false);
  readonly deletingOperation = signal<AccountOperationDTO | null>(null);
  readonly deletingOpBusy = signal(false);

  displayedOperations(): AccountOperationDTO[] {
    if (this.historyMode() === 'full') {
      return this.fullHistory();
    }
    return this.historyPage()?.accountOperationDTOList ?? [];
  }

  ngOnInit(): void {
    this.loadAccount();
    this.loadHistory();
  }

  loadAccount(): void {
    this.loadingAccount.set(true);
    this.accountService
      .getBankAccount(this.id())
      .pipe(catchError(() => of(null)))
      .subscribe((acc) => {
        this.account.set(acc);
        this.loadingAccount.set(false);
      });
  }

  loadHistory(): void {
    this.loadingHistory.set(true);
    if (this.historyMode() === 'paged') {
      this.operationService
        .getAccountHistoryPage(this.id(), this.currentPage(), this.pageSize())
        .subscribe({
          next: (res) => {
            this.historyPage.set(res);
            this.loadingHistory.set(false);
          },
          error: (err) => {
            this.loadingHistory.set(false);
            this.toast.error('Historique indisponible', extractApiErrorMessage(err));
          },
        });
    } else {
      this.operationService.getAccountHistory(this.id()).subscribe({
        next: (list) => {
          this.fullHistory.set(list ?? []);
          this.loadingHistory.set(false);
        },
        error: (err) => {
          this.loadingHistory.set(false);
          this.toast.error('Historique indisponible', extractApiErrorMessage(err));
        },
      });
    }
  }

  setHistoryMode(mode: HistoryMode): void {
    if (this.historyMode() === mode) return;
    this.historyMode.set(mode);
    this.currentPage.set(0);
    this.loadHistory();
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(Number(size));
    this.currentPage.set(0);
    this.loadHistory();
  }

  goToHistoryPage(page: number): void {
    if (page < 0) return;
    this.currentPage.set(page);
    this.loadHistory();
  }

  changeStatus(status: AccountStatus): void {
    const acc = this.account();
    if (!acc?.id || this.updatingStatus()) return;
    this.updatingStatus.set(true);

    this.accountService.updateBankAccount(acc.id, { ...acc, status }).subscribe({
      next: (updated) => {
        this.account.set(updated);
        this.updatingStatus.set(false);
        this.toast.success('Statut mis à jour', `Le compte est maintenant ${status}.`);
      },
      error: (err) => {
        this.updatingStatus.set(false);
        this.toast.error('Mise à jour échouée', extractApiErrorMessage(err));
      },
    });
  }

  onAccountSaved(): void {
    this.editAccountOpen.set(false);
    this.loadAccount();
  }

  openCreateOperation(): void {
    this.editingOperation.set(null);
    this.operationModalOpen.set(true);
  }

  openEditOperation(op: AccountOperationDTO): void {
    this.editingOperation.set(op);
    this.operationModalOpen.set(true);
  }

  onOperationSaved(): void {
    this.operationModalOpen.set(false);
    this.loadAccount();
    this.loadHistory();
  }

  deleteAccount(): void {
    const accId = this.account()?.id ?? this.id();
    if (this.deletingAccount()) return;
    this.deletingAccount.set(true);

    this.accountService.deleteBankAccount(accId).subscribe({
      next: () => {
        this.deletingAccount.set(false);
        this.toast.success('Compte supprimé', `Le compte ${accId} a été supprimé.`);
        this.router.navigate(['/accounts']);
      },
      error: (err) => {
        this.deletingAccount.set(false);
        this.toast.error('Suppression impossible', extractApiErrorMessage(err));
      },
    });
  }

  confirmDeleteOperation(): void {
    const target = this.deletingOperation();
    if (!target?.id || this.deletingOpBusy()) return;
    this.deletingOpBusy.set(true);

    this.operationService.deleteOperation(target.id).subscribe({
      next: () => {
        this.deletingOpBusy.set(false);
        this.deletingOperation.set(null);
        this.toast.success('Opération supprimée', `Opération #${target.id} supprimée.`);
        this.loadHistory();
      },
      error: (err) => {
        this.deletingOpBusy.set(false);
        this.toast.error('Suppression impossible', extractApiErrorMessage(err));
      },
    });
  }
}

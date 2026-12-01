import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CustomerDTO } from '../../core/models/banking.models';
import { CustomerService } from '../../core/services/customer.service';
import { ToastService } from '../../core/services/toast.service';
import { extractApiErrorMessage } from '../../core/utils/http.utils';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog';
import { CustomerFormModalComponent } from '../../shared/components/customer-form-modal/customer-form-modal';

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [FormsModule, RouterLink, CustomerFormModalComponent, ConfirmDialogComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Clients</h1>
        <p class="page-description">
          Répertoire des titulaires de comptes — création, modification et consultation.
        </p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-secondary" (click)="loadCustomers()">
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
          Nouveau client
        </button>
      </div>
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
            placeholder="Filtrer par nom, e-mail ou ID..."
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
          />
        </div>

        <div class="toolbar-right">
          <label class="sort-label" for="customer-sort">Tri :</label>
          <select
            id="customer-sort"
            class="form-control compact-select"
            [ngModel]="sortField()"
            (ngModelChange)="onSortChange($event)"
          >
            <option value="id,asc">ID croissant</option>
            <option value="id,desc">ID décroissant</option>
            <option value="name,asc">Nom (A → Z)</option>
            <option value="name,desc">Nom (Z → A)</option>
            <option value="email,asc">E-mail (A → Z)</option>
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
      } @else if (filteredCustomers().length === 0) {
        <div class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
          </div>
          <h4>Aucun client trouvé</h4>
          <p>
            {{
              searchTerm()
                ? 'Aucun résultat ne correspond à votre recherche sur cette page.'
                : 'Ajoutez votre premier client pour commencer à ouvrir des comptes bancaires.'
            }}
          </p>
          <button type="button" class="btn btn-primary btn-sm" (click)="openCreate()">
            Ajouter un client
          </button>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Client</th>
                <th>Adresse e-mail</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (customer of filteredCustomers(); track customer.id ?? $index) {
                <tr>
                  <td class="mono" style="color: var(--ink-muted)">#{{ customer.id }}</td>
                  <td>
                    <a [routerLink]="['/customers', customer.id]" class="customer-link">
                      <span class="avatar">{{ initials(customer.name) }}</span>
                      <span class="customer-name">{{ customer.name }}</span>
                    </a>
                  </td>
                  <td>
                    <span class="email-text">{{ customer.email }}</span>
                  </td>
                  <td class="text-right">
                    <div class="row-actions">
                      <a
                        [routerLink]="['/customers', customer.id]"
                        class="btn btn-sm btn-secondary"
                      >
                        Fiche
                      </a>
                      <button
                        type="button"
                        class="btn-icon"
                        title="Modifier"
                        aria-label="Modifier"
                        (click)="openEdit(customer)"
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
                        (click)="askDelete(customer)"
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
            <strong>{{ totalElements() }}</strong> client(s) au total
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

    <app-customer-form-modal
      [open]="modalOpen()"
      [customer]="editingCustomer()"
      (close)="modalOpen.set(false)"
      (saved)="onSaved()"
    />

    <app-confirm-dialog
      [open]="!!deletingCustomer()"
      title="Supprimer le client"
      [message]="
        'Voulez-vous vraiment supprimer « ' +
        (deletingCustomer()?.name ?? '') +
        ' » ? Cette action supprimera la fiche client via DELETE /customers/{id}.'
      "
      [busy]="deleting()"
      (cancel)="deletingCustomer.set(null)"
      (confirm)="confirmDelete()"
    />
  `,
  styles: `
    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .sort-label {
      font-size: 0.8125rem;
      color: var(--ink-muted);
      font-weight: 500;
    }

    .compact-select {
      width: auto;
      height: 36px;
      padding: 0 0.65rem;
      font-size: 0.8125rem;
    }

    .customer-link {
      display: inline-flex;
      align-items: center;
      gap: 0.65rem;
      font-weight: 600;

      &:hover .customer-name {
        color: var(--brand-primary);
        text-decoration: underline;
      }
    }

    .avatar {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: var(--brand-primary-soft);
      color: var(--brand-primary);
      font-size: 0.72rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .email-text {
      color: var(--ink-secondary);
    }

    .row-actions {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
    }
  `,
})
export class CustomersPage implements OnInit {
  private readonly customerService = inject(CustomerService);
  private readonly toast = inject(ToastService);
  protected readonly Math = Math;

  readonly loading = signal(true);
  readonly customers = signal<CustomerDTO[]>([]);
  readonly currentPage = signal(0);
  readonly pageSize = signal(10);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly sortField = signal('id,asc');
  readonly searchTerm = signal('');

  readonly modalOpen = signal(false);
  readonly editingCustomer = signal<CustomerDTO | null>(null);
  readonly deletingCustomer = signal<CustomerDTO | null>(null);
  readonly deleting = signal(false);

  readonly filteredCustomers = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    if (!q) {
      return this.customers();
    }
    return this.customers().filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        String(c.id ?? '').includes(q),
    );
  });

  ngOnInit(): void {
    this.loadCustomers();
  }

  loadCustomers(): void {
    this.loading.set(true);
    this.customerService
      .getCustomers({
        page: this.currentPage(),
        size: this.pageSize(),
        sort: [this.sortField()],
      })
      .subscribe({
        next: (page) => {
          this.customers.set(page.content ?? []);
          this.totalPages.set(page.totalPages ?? 0);
          this.totalElements.set(page.totalElements ?? 0);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.toast.error('Erreur de chargement des clients', extractApiErrorMessage(err));
        },
      });
  }

  goToPage(page: number): void {
    if (page < 0) return;
    this.currentPage.set(page);
    this.loadCustomers();
  }

  onSizeChange(size: number): void {
    this.pageSize.set(Number(size));
    this.currentPage.set(0);
    this.loadCustomers();
  }

  onSortChange(sort: string): void {
    this.sortField.set(sort);
    this.currentPage.set(0);
    this.loadCustomers();
  }

  openCreate(): void {
    this.editingCustomer.set(null);
    this.modalOpen.set(true);
  }

  openEdit(customer: CustomerDTO): void {
    this.editingCustomer.set(customer);
    this.modalOpen.set(true);
  }

  onSaved(): void {
    this.modalOpen.set(false);
    this.loadCustomers();
  }

  askDelete(customer: CustomerDTO): void {
    this.deletingCustomer.set(customer);
  }

  confirmDelete(): void {
    const target = this.deletingCustomer();
    if (!target?.id || this.deleting()) return;

    this.deleting.set(true);
    this.customerService.deleteCustomer(target.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.deletingCustomer.set(null);
        this.toast.success('Client supprimé', `${target.name} a été supprimé.`);
        this.loadCustomers();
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

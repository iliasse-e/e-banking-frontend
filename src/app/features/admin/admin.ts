import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-admin-page',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Administration</h1>
        <p class="page-description">
          Espace réservé aux administrateurs (<span class="mono">ROLE_ADMIN</span>).
        </p>
      </div>
      <div class="page-actions">
        <a routerLink="/customers" class="btn btn-secondary">Gérer les clients</a>
        <a routerLink="/accounts" class="btn btn-primary">Gérer les comptes</a>
      </div>
    </div>

    <div class="admin-grid">
      <div class="card admin-card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Session active</h2>
            <p class="card-subtitle">Informations extraites du jeton JWT Keycloak</p>
          </div>
          <span class="badge badge-success">
            <span class="badge-dot"></span>
            ROLE_ADMIN vérifié
          </span>
        </div>

        <div class="admin-body">
          <div class="detail-row">
            <span class="detail-label">Utilisateur connecté</span>
            <span class="detail-value mono">{{ authService.username() }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Rôles actifs</span>
            <div class="roles-list">
              @for (role of authService.roles(); track role) {
                <span class="badge badge-info mono">{{ role }}</span>
              }
            </div>
          </div>
          <div class="detail-row">
            <span class="detail-label">Expiration du jeton</span>
            <span class="detail-value mono">
              {{
                authService.currentUser()?.expiresAt
                  ? (authService.currentUser()!.expiresAt | date: 'dd/MM/yyyy HH:mm:ss')
                  : 'Non spécifiée'
              }}
            </span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: `
    .admin-grid {
      display: grid;
      grid-template-columns: minmax(0, 640px);
      gap: 1.25rem;
    }

    .admin-body {
      padding: 1.25rem 1.375rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .detail-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding-bottom: 0.75rem;
      border-bottom: 1px solid var(--border-subtle);

      &:last-child {
        padding-bottom: 0;
        border-bottom: none;
      }
    }

    .detail-label {
      font-size: 0.84375rem;
      color: var(--ink-muted);
      font-weight: 500;
    }

    .detail-value {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--ink-primary);
    }

    .roles-list {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
  `,
})
export class AdminPage {
  readonly authService = inject(AuthService);
}

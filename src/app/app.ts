import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ApiStatusService } from './core/services/api-status.service';
import { AuthService } from './core/services/auth.service';
import { ErrorBannerService } from './core/services/error-banner.service';
import { ToastContainerComponent } from './shared/components/toast-container/toast-container';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ToastContainerComponent],
  selector: 'app-root',
  styleUrl: './app.scss',
  template: `
    <app-toast-container />

    @if (authService.isAuthenticated()) {
      <header class="app-topbar">
        <div class="topbar-inner">
          <a routerLink="/dashboard" class="topbar-brand">
            <span class="topbar-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path
                  d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3"
                />
              </svg>
            </span>
            <span class="topbar-name">Valence Bank</span>
          </a>

          <nav class="topbar-nav" aria-label="Navigation principale">
            <a
              routerLink="/dashboard"
              routerLinkActive="active"
              class="nav-link"
            >
              Tableau de bord
            </a>
            <a
              routerLink="/customers"
              routerLinkActive="active"
              class="nav-link"
            >
              Clients
            </a>
            <a
              routerLink="/accounts"
              routerLinkActive="active"
              class="nav-link"
            >
              Comptes
            </a>
            @if (authService.isAdmin()) {
              <a
                routerLink="/admin"
                routerLinkActive="active"
                class="nav-link"
              >
                Administration
              </a>
            }
          </nav>

          <div class="topbar-user">
            <div class="user-pill">
              <span class="user-name">{{ authService.username() }}</span>
              @for (role of authService.roles(); track role) {
                <span class="role-chip mono">{{ role }}</span>
              }
            </div>
            <button
              type="button"
              class="btn btn-sm btn-secondary"
              (click)="authService.logout()"
            >
              Déconnexion
            </button>
          </div>
        </div>
      </header>
    }

    @if (errorBanner.banner(); as banner) {
      <div class="global-error-banner" role="alert">
        <div class="banner-inner">
          <div class="banner-text">
            <strong>{{ banner.title }}</strong>
            <span>{{ banner.message }}</span>
          </div>
          <button
            type="button"
            class="banner-close"
            (click)="errorBanner.clear()"
            aria-label="Fermer le bandeau d’erreur"
          >
            ✕
          </button>
        </div>
      </div>
    } @else if (apiStatus.isOffline()) {
      <div class="global-error-banner" role="alert">
        <div class="banner-inner">
          <div class="banner-text">
            <strong>API hors ligne</strong>
            <span>{{ apiStatus.lastError() }}</span>
          </div>
        </div>
      </div>
    }

    <main [class.app-container]="authService.isAuthenticated()">
      <router-outlet />
    </main>
  `,
})
export class App {
  protected readonly title = signal('digital-bank');
  readonly authService = inject(AuthService);
  readonly errorBanner = inject(ErrorBannerService);
  readonly apiStatus = inject(ApiStatusService);
}

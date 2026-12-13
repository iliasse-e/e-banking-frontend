import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  template: `
    <div class="login-shell">
      <div class="login-card card">
        <div class="login-brand">
          <div class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3" />
            </svg>
          </div>
          <div>
            <h1 class="login-title">Valence Bank</h1>
            <p class="login-subtitle">Authentification centralisée via Keycloak</p>
          </div>
        </div>

        @if (authService.sessionMessage(); as sessionMsg) {
          <div class="alert alert-warning" role="status">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
            <span>{{ sessionMsg }}</span>
          </div>
        }

        @if (errorMessage() || authService.authError(); as errMsg) {
          <div class="alert alert-danger" role="alert">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <path d="m15 9-6 6M9 9l6 6" />
            </svg>
            <span>{{ errMsg }}</span>
          </div>
        }

        <div class="sso-box">
          <p class="sso-description">
            Connectez-vous avec votre compte Keycloak pour accéder à la console de gestion
            bancaire.
          </p>
          <div class="sso-meta">
            <span class="sso-label">Royaume</span>
            <span class="sso-value mono">{{ realm }}</span>
          </div>
        </div>

        <button
          type="button"
          class="btn btn-primary login-submit"
          [disabled]="redirecting()"
          (click)="connectWithKeycloak()"
        >
          {{ redirecting() ? 'Redirection vers Keycloak...' : 'Se connecter avec Keycloak' }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .login-shell {
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      background:
        radial-gradient(circle at top right, rgba(11, 110, 86, 0.08), transparent 45%),
        var(--bg-canvas);
    }

    .login-card {
      width: 100%;
      max-width: 420px;
      padding: 2rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      box-shadow: var(--shadow-md);
    }

    .login-brand {
      display: flex;
      align-items: center;
      gap: 0.875rem;
    }

    .brand-mark {
      width: 44px;
      height: 44px;
      border-radius: var(--radius-md);
      background: var(--brand-primary);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;

      svg {
        width: 22px;
        height: 22px;
      }
    }

    .login-title {
      font-size: 1.35rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--ink-primary);
    }

    .login-subtitle {
      font-size: 0.8125rem;
      color: var(--ink-muted);
    }

    .sso-box {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding: 0.875rem 1rem;
      border-radius: var(--radius-md);
      background: var(--bg-subtle, rgba(15, 23, 42, 0.03));
      border: 1px solid var(--border-subtle);
    }

    .sso-description {
      margin: 0;
      font-size: 0.84375rem;
      line-height: 1.5;
      color: var(--ink-secondary, var(--ink-muted));
    }

    .sso-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      font-size: 0.78125rem;
    }

    .sso-label {
      color: var(--ink-muted);
      font-weight: 500;
    }

    .sso-value {
      color: var(--ink-primary);
      font-weight: 600;
    }

    .login-submit {
      width: 100%;
      height: 42px;
    }

    .alert {
      display: flex;
      align-items: flex-start;
      gap: 0.625rem;
      padding: 0.75rem 0.875rem;
      border-radius: var(--radius-md);
      font-size: 0.8125rem;
      font-weight: 500;
      border: 1px solid transparent;

      svg {
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        margin-top: 2px;
      }
    }

    .alert-warning {
      background: var(--status-warning-bg);
      color: var(--status-warning-ink);
      border-color: var(--status-warning-border);
    }

    .alert-danger {
      background: var(--status-danger-bg);
      color: var(--status-danger-ink);
      border-color: var(--status-danger-border);
    }
  `,
})
export class LoginPage {
  private readonly route = inject(ActivatedRoute);
  readonly authService = inject(AuthService);

  readonly realm = environment.keycloak.realm;
  readonly redirecting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  async connectWithKeycloak(): Promise<void> {
    if (this.redirecting()) {
      return;
    }

    this.errorMessage.set(null);
    this.redirecting.set(true);

    try {
      await this.authService.login(this.resolveSafeReturnUrl());
    } catch (err: unknown) {
      this.redirecting.set(false);
      if (err instanceof Error && err.message) {
        this.errorMessage.set(err.message);
      } else {
        this.errorMessage.set('Impossible d’initialiser la connexion Keycloak.');
      }
    }
  }

  private resolveSafeReturnUrl(): string {
    const raw = this.route.snapshot.queryParamMap.get('returnUrl');
    if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/login')) {
      return raw;
    }
    return '/dashboard';
  }
}

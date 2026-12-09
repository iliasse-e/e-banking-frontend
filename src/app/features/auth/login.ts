import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { normalizeHttpError } from '../../core/utils/http.utils';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule],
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
            <p class="login-subtitle">Console de gestion bancaire sécurisée</p>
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

        @if (errorMessage(); as errMsg) {
          <div class="alert alert-danger" role="alert">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10" />
              <path d="m15 9-6 6M9 9l6 6" />
            </svg>
            <span>{{ errMsg }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="form-group">
            <label class="form-label" for="login-username">
              Identifiant <span class="required">*</span>
            </label>
            <input
              id="login-username"
              type="text"
              class="form-control"
              [class.is-invalid]="isInvalid('username')"
              formControlName="username"
              placeholder="Ex: admin ou client"
              autocomplete="username"
            />
            @if (isInvalid('username')) {
              <span class="form-error">Veuillez saisir votre nom d’utilisateur.</span>
            }
          </div>

          <div class="form-group">
            <label class="form-label" for="login-password">
              Mot de passe <span class="required">*</span>
            </label>
            <div class="password-field">
              <input
                id="login-password"
                [type]="showPassword() ? 'text' : 'password'"
                class="form-control"
                [class.is-invalid]="isInvalid('password')"
                formControlName="password"
                placeholder="••••••••"
                autocomplete="current-password"
              />
              <button
                type="button"
                class="password-toggle"
                (click)="showPassword.set(!showPassword())"
                [attr.aria-label]="
                  showPassword() ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                "
              >
                {{ showPassword() ? 'Masquer' : 'Afficher' }}
              </button>
            </div>
            @if (isInvalid('password')) {
              <span class="form-error">Veuillez saisir votre mot de passe.</span>
            }
          </div>

          <button
            type="submit"
            class="btn btn-primary login-submit"
            [disabled]="submitting()"
          >
            {{ submitting() ? 'Connexion en cours...' : 'Se connecter' }}
          </button>
        </form>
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

    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .password-field {
      position: relative;
      display: flex;
      align-items: center;

      input {
        padding-right: 4.75rem;
      }
    }

    .password-toggle {
      position: absolute;
      right: 0.5rem;
      background: transparent;
      border: none;
      color: var(--ink-muted);
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      padding: 0.25rem 0.5rem;
      border-radius: var(--radius-sm);

      &:hover {
        color: var(--ink-primary);
        background: var(--bg-hover);
      }
    }

    .login-submit {
      width: 100%;
      height: 42px;
      margin-top: 0.25rem;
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
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  readonly authService = inject(AuthService);

  readonly submitting = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  isInvalid(controlName: 'username' | 'password'): boolean {
    const ctrl = this.form.controls[controlName];
    return ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.submitting.set(true);

    const { username, password } = this.form.getRawValue();
    this.authService.login({ username: username.trim(), password }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.toast.success(
          'Connexion réussie',
          `Bienvenue ${this.authService.username() ?? username.trim()}`,
        );
        const returnUrl = this.resolveSafeReturnUrl();
        void this.router.navigateByUrl(returnUrl);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        if (err instanceof HttpErrorResponse) {
          if (err.status === 401) {
            this.errorMessage.set('Nom d’utilisateur ou mot de passe incorrect.');
            return;
          }
          this.errorMessage.set(normalizeHttpError(err).message);
          return;
        }
        if (err instanceof Error) {
          this.errorMessage.set(err.message);
          return;
        }
        this.errorMessage.set('Impossible de finaliser la connexion.');
      },
    });
  }

  private resolveSafeReturnUrl(): string {
    const raw = this.route.snapshot.queryParamMap.get('returnUrl');
    if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/login')) {
      return raw;
    }
    return '/dashboard';
  }
}

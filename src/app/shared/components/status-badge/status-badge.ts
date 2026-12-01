import { Component, computed, input } from '@angular/core';
import { AccountStatus, OperationType } from '../../../core/models/banking.models';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span [class]="badgeClass()">
      <span class="badge-dot"></span>
      {{ label() }}
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly status = input<AccountStatus | OperationType | undefined>(undefined);

  readonly badgeClass = computed(() => {
    switch (this.status()) {
      case 'ACTIVATED':
      case 'CREDIT':
        return 'badge badge-success';
      case 'CREATED':
        return 'badge badge-info';
      case 'SUSPENDED':
        return 'badge badge-warning';
      case 'DEBIT':
        return 'badge badge-danger';
      default:
        return 'badge badge-neutral';
    }
  });

  readonly label = computed(() => {
    switch (this.status()) {
      case 'ACTIVATED':
        return 'Activé';
      case 'CREATED':
        return 'Créé';
      case 'SUSPENDED':
        return 'Suspendu';
      case 'CREDIT':
        return 'Crédit';
      case 'DEBIT':
        return 'Débit';
      default:
        return 'Inconnu';
    }
  });
}

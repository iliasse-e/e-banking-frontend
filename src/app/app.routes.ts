import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/dashboard',
    pathMatch: 'full',
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: async () => (await import('./features/auth/login')).LoginPage,
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: async () => (await import('./features/dashboard/dashboard')).DashboardPage,
  },
  {
    path: 'customers',
    canActivate: [authGuard],
    loadComponent: async () => (await import('./features/customers/customers')).CustomersPage,
  },
  {
    path: 'customers/:id',
    canActivate: [authGuard],
    loadComponent: async () =>
      (await import('./features/customers/customer-detail')).CustomerDetailPage,
  },
  {
    path: 'accounts',
    canActivate: [authGuard],
    loadComponent: async () => (await import('./features/accounts/accounts')).AccountsPage,
  },
  {
    path: 'accounts/:id',
    canActivate: [authGuard],
    loadComponent: async () =>
      (await import('./features/accounts/account-detail')).AccountDetailPage,
  },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard('ROLE_ADMIN')],
    data: { roles: ['ROLE_ADMIN'] },
    loadComponent: async () => (await import('./features/admin/admin')).AdminPage,
  },
  {
    path: '**',
    redirectTo: '/dashboard',
  },
];

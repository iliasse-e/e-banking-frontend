import { Routes } from '@angular/router';

export const routes: Routes = [
    {
        path: '', redirectTo: '/dashboard', pathMatch: 'full'
    },
    {
        path: 'dashboard',
        loadComponent: async () => (await import("./features/dashboard/dashboard")).DashboardPage
    },
    {
        path: 'customers',
        loadComponent: async () => (await import("./features/customers/customers")).CustomersPage
    },
    {
        path: 'accounts',
        loadComponent: async () => (await import("./features/accounts/accounts")).AccountsPage
    },
];

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/auth.models';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';

/**
 * Route guard factory enforcing at least one expected role (e.g. ROLE_ADMIN).
 * Also reads `route.data['roles']` when invoked with no arguments.
 */
export function roleGuard(...expectedRoles: UserRole[]): CanActivateFn {
  return (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);
    const toast = inject(ToastService);

    if (!authService.hasValidSession()) {
      return router.createUrlTree(['/login'], {
        queryParams: state.url ? { returnUrl: state.url } : undefined,
      });
    }

    const routeRoles = route.data?.['roles'];
    const requiredRoles: UserRole[] =
      expectedRoles.length > 0
        ? expectedRoles
        : Array.isArray(routeRoles)
          ? (routeRoles as UserRole[])
          : [];

    if (requiredRoles.length === 0 || authService.hasAnyRole(requiredRoles)) {
      return true;
    }

    toast.error(
      'Accès refusé',
      "Vous n'avez pas les droits nécessaires pour cette action",
    );
    return router.createUrlTree(['/dashboard']);
  };
}

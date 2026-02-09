import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const authGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);

  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');

  if (token && user) {
    try {
      const userData = JSON.parse(user);
      if (userData) {
        return true;
      }
    } catch (e) {
      // Si hay error al parsear, el usuario no está autenticado
    }
  }

  // No autenticado, redirigir a login
  router.navigate(['/login'], { replaceUrl: true });
  return false;
};

// Guard para la página de login - redirige a tabs si ya está autenticado
export const loginGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);

  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');

  if (token && user) {
    try {
      const userData = JSON.parse(user);
      if (userData) {
        // Ya está autenticado, redirigir a tabs
        router.navigate(['/tabs'], { replaceUrl: true });
        return false;
      }
    } catch (e) {
      // Error al parsear, permitir acceso al login
    }
  }

  return true;
};

import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { AuthStore } from '../application/auth.store';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const injector = inject(Injector);
  const token = localStorage.getItem('token');
  const isSignIn = req.url.includes('/authentication/sign-in');
  const skipUnauthorizedRedirect = isSignIn || req.url.includes('/security/2fa/disable');

  const authReq = token && !isSignIn && !req.url.includes('/i18n/')
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !skipUnauthorizedRedirect) {
        injector.get(AuthStore).clearSession();
        injector.get(Router).navigate(['/login'], { queryParams: { sessionExpired: 'true' } });
      }
      return throwError(() => error);
    })
  );
};

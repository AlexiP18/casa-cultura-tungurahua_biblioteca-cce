import { Injectable } from '@angular/core';
import {
  HttpEvent,
  HttpInterceptor,
  HttpHandler,
  HttpRequest,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { NavController } from '@ionic/angular';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private navCtrl: NavController) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        // Si el token expiró o es inválido, redirigir al login
        if (error.status === 401) {
          // Limpiar sesión
          localStorage.removeItem('token');
          localStorage.removeItem('user');

          // Redirigir a login
          this.navCtrl.navigateRoot(['/login'], { replaceUrl: true });
        }

        return throwError(() => error);
      })
    );
  }
}

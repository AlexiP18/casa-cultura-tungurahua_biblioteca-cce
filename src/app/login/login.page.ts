import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { NavController, ToastController } from '@ionic/angular';
import { ApiService } from '../services/api.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage implements OnInit {
  loginForm: FormGroup;

  fb = inject(FormBuilder)
  navCtrl = inject(NavController)
  toastCtrl = inject(ToastController)
  apiService = inject(ApiService)

  showPassword: boolean = false;
  type: string = 'password';
  icon = 'eye-outline';
  isLoading = false;

  togglePasswordVisibility() {
    this.showPassword = !this.showPassword;
    if (this.showPassword) {
      this.icon = 'eye-off-outline';
      this.type = 'text';
    } else {
      this.icon = 'eye-outline';
      this.type = 'password';
    }
  }

  constructor() {
    this.loginForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(5)]],
      password: ['', [Validators.required, Validators.minLength(5)]],
    });
   }

  ngOnInit() {
    // Verificar si ya hay sesión activa
    const token = localStorage.getItem('token');
    if (token) {
      this.navCtrl.navigateRoot(['/tabs'], {replaceUrl: true});
    }
  }

  async onSubmit() {
    if (this.loginForm.valid && !this.isLoading) {
      this.isLoading = true;
      const { username, password } = this.loginForm.value;

      try {
        const response = await this.apiService.login(username, password);

        if (response.success) {
          // Guardar token y usuario
          localStorage.setItem('token', response.token);
          localStorage.setItem('user', JSON.stringify(response.user));

          const toast = await this.toastCtrl.create({
            message: 'Inicio de sesión exitoso',
            duration: 2000,
            color: 'success'
          });
          await toast.present();

          this.navCtrl.navigateRoot(['/tabs'], {replaceUrl: true});
        } else {
          let message = response.message || 'Credenciales inválidas';
          if (response.remainingAttempts !== undefined) {
            message += `. ${response.remainingAttempts} intentos restantes`;
          }

          const toast = await this.toastCtrl.create({
            message: message,
            duration: 3000,
            color: 'danger'
          });
          await toast.present();
        }
      } catch (err: any) {
        console.error('Error en login:', err);

        let message = 'Error de conexión con el servidor';

        if (err.status === 429) {
          message = err.error?.message || 'Demasiados intentos. Intente más tarde';
        } else if (err.status === 401) {
          message = err.error?.message || 'Credenciales inválidas';
        }

        const toast = await this.toastCtrl.create({
          message: message,
          duration: 3000,
          color: 'danger'
        });
        await toast.present();
      } finally {
        this.isLoading = false;
      }
    }
  }
}

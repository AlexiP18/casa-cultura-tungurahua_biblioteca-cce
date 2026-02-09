import { Component, inject, Input, OnInit } from '@angular/core';
import { ModalController, NavController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { UtilsService } from 'src/app/services/utils.service';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  standalone: false,
})
export class HeaderComponent  implements OnInit {

  @Input() title: string = '';
  @Input() showBackButton: boolean = false;
  @Input() showCloseSessionButton: boolean = false;
  @Input() isModal: boolean = false;


  navigateCtrl = inject(NavController);
  toastCtrl = inject(ToastController);
  router = inject(Router);
  utils = inject(UtilsService);

  constructor() { }

  ngOnInit() {}

  goBack() {
    window.history.back();
  }

  async closeSession() {
    // Limpiar todos los datos de sesión
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    sessionStorage.clear();

    // Mostrar mensaje de éxito
    const toast = await this.toastCtrl.create({
      message: 'Sesión cerrada exitosamente',
      duration: 2000,
      color: 'success',
    });
    await toast.present();

    // Navegar al login reemplazando el historial para evitar volver atrás
    this.router.navigate(['/login'], { replaceUrl: true });
  }

  dismissModal()
  {
    this.utils.dismissModal()
  }


}

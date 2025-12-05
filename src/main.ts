import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { initializeElectronAPIAdapter } from './electron-api-adapter';
import { AppModule } from './app/app.module';
import { ApiService } from './app/services/api.service';

platformBrowserDynamic().bootstrapModule(AppModule)
  .then(moduleRef => {
    // Inicializar adaptador para compatibilidad con código Electron
    const apiService = moduleRef.injector.get(ApiService);
    initializeElectronAPIAdapter(apiService);
    console.log('✅ Aplicación web iniciada correctamente');
  })
  .catch(err => console.error('❌ Error al iniciar la aplicación:', err));


import { Component, inject, ViewChild, OnInit, ChangeDetectorRef, ElementRef } from '@angular/core';
import { AlertController, IonContent, ToastController, LoadingController } from '@ionic/angular';
import { UtilsService } from '../services/utils.service';
import { Book } from '../models/book.model';
import { AddUpdateBookComponent } from '../shared/modals/add-update-book/add-update-book.component';

@Component({
  selector: 'app-tab2',
  templateUrl: 'tab2.page.html',
  styleUrls: ['tab2.page.scss'],
  standalone: false,
})
export class Tab2Page{

  @ViewChild(IonContent, { static: false }) content!: IonContent;
  @ViewChild('fileInput', { static: false }) fileInput!: ElementRef<HTMLInputElement>;

  constructor(
    private utils: UtilsService,
    private toastCtrl: ToastController,
    private alertCtrl: AlertController,
    private cdr: ChangeDetectorRef,
    private loadingCtrl: LoadingController
  ) {
    this.loadMore();
  }

  showScrollToTop = false;

  onScroll(event: CustomEvent) {
    const scrollTop = event.detail.scrollTop;
    this.showScrollToTop = scrollTop > 150; // muestra si se ha scrolleado más de 150px
  }

  scrollToTop() {
    this.content.scrollToTop(300);
  }

  books: Book[] = [];
  filteredBooks: Book[] = [];
  searchTerm: string = '';
  offset = 0;
  limit = 25; // Número de libros a cargar por petición
  loading = false;
  selectedFilter: string = 'id'; // Filtro por defecto
  viewMode: 'cards' | 'table' = 'cards'; // Vista por defecto en móvil

  toggleView() {
    this.viewMode = this.viewMode === 'cards' ? 'table' : 'cards';
  }



  async editBook(book: Book) {
    let success = await this.utils.presentModal({
      component: AddUpdateBookComponent,
      cssClass: 'add-update-modal',
      componentProps: { book }
    })
    if (success) {
      const toast = await this.toastCtrl.create({
          message: 'Libro editado con exito',
          duration: 3000,
          color: 'success'
        });
      toast.present()
      this.offset = 0;
      this.books = [];
      this.filteredBooks = [];
      await this.loadMore();
      this.cdr.detectChanges();
    };
  }

  async addBook(){
    let success = await this.utils.presentModal({
      component: AddUpdateBookComponent,
      cssClass: 'add-update-modal',
      componentProps: {  }
    })
    if (success){
      this.offset = 0;
      this.books = [];
      this.filteredBooks = [];
      await this.loadMore();
      this.cdr.detectChanges();
    }
  }

  async loadMore(event?: any) {
    if (this.loading) return;

    this.loading = true;

    const result = await window.electronAPI.getBooks(this.offset, this.limit);
    this.books = [...this.books, ...result.books];
    this.filteredBooks = this.books
    this.offset += this.limit;
    this.loading = false;

    if (event) {
      event.target.complete();
      if (result.books.length < this.limit) {
        event.target.disabled = true;
      }
    }
  }

  async confirmDelete(book: Book) {
    if (book.prestados > 0) {
    const toast = await this.toastCtrl.create({
      message: `No se puede eliminar el libro "${book.titulo}" porque tiene ejemplares prestados.`,
      duration: 3000,
      color: 'warning'
    });
    await toast.present();
    return;
    }
    const alert = await this.alertCtrl.create({
      header: '¿Eliminar libro?',
      message: `¿Estás seguro de eliminar el libro ${book.titulo}?`,
      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel'
        },
        {
          text: 'Eliminar',
          handler: () => {
            this.deleteBook(book.id);
          }
        }
      ]
    });
    await alert.present();
  }

  async deleteBook(bookId: number) {
    try {
      const result = await window.electronAPI.deleteBook(bookId);
      if (result.success) {
        this.loadMore();
        const toast = await this.toastCtrl.create({
          message: 'Libro Eliminado exitosamente',
          duration: 3000,
          color: 'success'
        });
        await toast.present();
        this.offset = 0;
        this.books = [];
        this.filteredBooks = [];
        await this.loadMore();
        this.cdr.detectChanges();
      } else {
        const toast = await this.toastCtrl.create({
          message: result.message || 'Error al eliminar el libro',
          duration: 2000,
          color: 'danger'
        });
        await toast.present();
      }
    } catch (err) {
      const toast = await this.toastCtrl.create({
          message: 'Error al eliminar el libro: ' + err,
          duration: 2000,
          color: 'danger'
        });
        await toast.present();
    }
  }

  async filterBooks(reset: boolean = true) {
  console.log('Filtrando libros con término:', this.searchTerm, 'y filtro:', this.selectedFilter);

  const searchTerm = this.searchTerm.trim().toLowerCase();

  if (reset) {
    this.offset = 0;       // Reinicia offset si es un nuevo término de búsqueda
    this.books = [];       // Reinicia resultados
    this.filteredBooks = [];
  }

  if (searchTerm === '') {
    this.loadMore(); // Si no hay término de búsqueda, cargar todos
    return;
  }

  if (this.loading) return;

  this.loading = true;

  try {
    const result = await window.electronAPI.getBook(this.offset, this.limit, this.selectedFilter, searchTerm);

    const newBooks = result.books || [];

    // Concatenar si no es reset
    this.books = reset ? newBooks : [...this.books, ...newBooks];
    this.filteredBooks = this.books;

    // Aumenta el offset para la próxima carga
    this.offset += this.limit;
  } catch (error) {
    const toast = await this.toastCtrl.create({
      message: 'Error al buscar libro: ' + error,
      duration: 2000,
      color: 'danger'
    });
    toast.present();
  } finally {
    this.loading = false;
  }
}

  // Método para abrir el selector de archivos
  importBooks() {
    this.fileInput.nativeElement.click();
  }

  // Método que se ejecuta cuando se selecciona un archivo
  async onFileSelected(event: any) {
    const file: File = event.target.files[0];

    if (!file) return;

    // Validar extensión
    const validExtensions = ['.csv', '.xlsx', '.xls'];
    const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!validExtensions.includes(fileExtension)) {
      const toast = await this.toastCtrl.create({
        message: 'Por favor selecciona un archivo CSV o Excel (.csv, .xlsx, .xls)',
        duration: 3000,
        color: 'warning'
      });
      await toast.present();
      return;
    }

    // Mostrar loading
    const loading = await this.loadingCtrl.create({
      message: 'Importando libros...',
      spinner: 'crescent'
    });
    await loading.present();

    try {
      // Leer el archivo como texto (para CSV)
      const fileContent = await this.readFileAsText(file);

      // Parsear CSV
      const books = this.parseCSV(fileContent);

      if (books.length === 0) {
        throw new Error('No se encontraron libros válidos en el archivo');
      }

      // Enviar al backend
      const result = await window.electronAPI.importBooks(books);

      await loading.dismiss();

      if (result.success) {
        const toast = await this.toastCtrl.create({
          message: `${result.imported} libros importados exitosamente`,
          duration: 3000,
          color: 'success'
        });
        await toast.present();

        // Recargar la lista
        this.offset = 0;
        this.books = [];
        this.filteredBooks = [];
        await this.loadMore();
        this.cdr.detectChanges();
      } else {
        throw new Error(result.message || 'Error al importar libros');
      }
    } catch (error: any) {
      await loading.dismiss();
      const toast = await this.toastCtrl.create({
        message: 'Error al importar: ' + error.message,
        duration: 4000,
        color: 'danger'
      });
      await toast.present();
    }

    // Limpiar el input
    event.target.value = '';
  }

  // Método para leer archivo como texto
  private readFileAsText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e: any) => resolve(e.target.result);
      reader.onerror = (e) => reject(e);
      reader.readAsText(file, 'UTF-8');
    });
  }

  // Método para parsear CSV
  private parseCSV(content: string): any[] {
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];

    // Obtener headers
    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));

    const books: any[] = [];
    const bookMap = new Map<number, any>();

    // Procesar cada línea (empezando desde 1, saltando el header)
    for (let i = 1; i < lines.length; i++) {
      const values = this.parseCSVLine(lines[i]);

      if (values.length < 5) continue; // Validar que tenga al menos los campos necesarios

      const codigo = parseInt(values[0]) || 0;
      const titulo = values[1] || '';
      const autor = values[2] || '';
      const editorial = values[3] || '';
      const disponible = values[4] || 'Si';

      if (!codigo || !titulo) continue; // Saltar si no tiene código o título

      // Si el libro ya existe en el mapa, incrementar ejemplares
      if (bookMap.has(codigo)) {
        bookMap.get(codigo).ejemplares++;
      } else {
        // Crear nuevo libro
        bookMap.set(codigo, {
          id: codigo,
          titulo: titulo,
          autor: autor,
          estanteria: editorial || 'N/A',
          fila: 'N/A',
          caja: 'N/A',
          ejemplares: 1,
          prestados: 0
        });
      }
    }

    // Convertir el mapa a array
    return Array.from(bookMap.values());
  }

  // Método auxiliar para parsear una línea CSV respetando comillas
  private parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }

    result.push(current.trim());
    return result;
  }
}

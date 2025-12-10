// Adaptador para compatibilidad con código que usaba window.electronAPI
// Este archivo crea un objeto global que simula la API de Electron pero usa el ApiService

import { ApiService } from './app/services/api.service';

// Esta función debe llamarse al inicio de la aplicación
export function initializeElectronAPIAdapter(apiService: ApiService) {
  // Crear objeto que simula window.electronAPI
  (window as any).electronAPI = {
    // Auth
    login: (username: string, password: string) =>
      apiService.login(username, password),

    changePassword: (passwordActual: string, passwordNueva: string) =>
      apiService.changePassword(passwordActual, passwordNueva),

    // Books
    getBooks: (offset: number, limit: number) =>
      apiService.getBooks(offset, limit),

    getBook: (offset: number, limit: number, filterField: string, filterValue: string) =>
      apiService.getBook(offset, limit, filterField, filterValue),

    insertBook: (libro: any) =>
      apiService.insertBook(libro),

    updateBook: (book: any) =>
      apiService.updateBook(book),

    deleteBook: (id: number) =>
      apiService.deleteBook(id),

    // Users
    getUsers: (offset: number, limit: number) =>
      apiService.getUsers(offset, limit),

    getUser: (offset: number, limit: number, filterField: string, filterValue: string) =>
      apiService.getUser(offset, limit, filterField, filterValue),

    insertUser: (user: any) =>
      apiService.insertUser(user),

    updateUser: (user: any) =>
      apiService.updateUser(user),

    deleteUser: (id: number) =>
      apiService.deleteUser(id),

    // Prestamos
    getPrestamos: (offset: number, limit: number) =>
      apiService.getPrestamos(offset, limit),

    getPrestamo: (offset: number, limit: number, filterColumn: string, searchTerm: string) =>
      apiService.getPrestamo(offset, limit, filterColumn, searchTerm),

    insertPrestamo: (prestamo: any) =>
      apiService.insertPrestamo(prestamo),

    updatePrestamo: (fechaDevolucion: string, id: number) =>
      apiService.updatePrestamo(fechaDevolucion, id),

    deletePrestamo: (prestamoId: number) =>
      apiService.deletePrestamo(prestamoId),

    // Funciones no disponibles en web
    exportDatabase: () =>
      apiService.exportDatabase(),

    importDatabase: () =>
      apiService.importDatabase(),

    // Importar libros desde CSV
    importBooks: (books: any[]) =>
      apiService.importBooks(books)
  };

  console.log('✅ Adaptador de API Electron inicializado (usando API REST)');
}

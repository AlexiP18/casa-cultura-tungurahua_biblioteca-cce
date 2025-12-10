import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` })
    });
  }

  // ============ AUTH ============

  async login(username: string, password: string): Promise<any> {
    return firstValueFrom(
      this.http.post(`${this.apiUrl}/auth/login`, { username, password })
    );
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<any> {
    return firstValueFrom(
      this.http.post(
        `${this.apiUrl}/auth/change-password`,
        { currentPassword, newPassword },
        { headers: this.getHeaders() }
      )
    );
  }

  // ============ BOOKS ============

  async getBooks(offset: number, limit: number): Promise<any> {
    const params = new HttpParams()
      .set('offset', offset.toString())
      .set('limit', limit.toString());

    return firstValueFrom(
      this.http.get(`${this.apiUrl}/books`, {
        headers: this.getHeaders(),
        params
      })
    );
  }

  async getBook(offset: number, limit: number, filterField: string, filterValue: string): Promise<any> {
    const params = new HttpParams()
      .set('field', filterField)
      .set('value', filterValue)
      .set('offset', offset.toString())
      .set('limit', limit.toString());

    return firstValueFrom(
      this.http.get(`${this.apiUrl}/books/search`, {
        headers: this.getHeaders(),
        params
      })
    );
  }

  async insertBook(libro: any): Promise<any> {
    return firstValueFrom(
      this.http.post(`${this.apiUrl}/books`, libro, {
        headers: this.getHeaders()
      })
    );
  }

  async updateBook(book: any): Promise<any> {
    return firstValueFrom(
      this.http.put(`${this.apiUrl}/books/${book.id}`, book, {
        headers: this.getHeaders()
      })
    );
  }

  async deleteBook(id: number): Promise<any> {
    return firstValueFrom(
      this.http.delete(`${this.apiUrl}/books/${id}`, {
        headers: this.getHeaders()
      })
    );
  }

  async importBooks(books: any[]): Promise<any> {
    return firstValueFrom(
      this.http.post(`${this.apiUrl}/books/import`, { books }, {
        headers: this.getHeaders()
      })
    );
  }

  // ============ USERS ============

  async getUsers(offset: number, limit: number): Promise<any> {
    const params = new HttpParams()
      .set('offset', offset.toString())
      .set('limit', limit.toString());

    return firstValueFrom(
      this.http.get(`${this.apiUrl}/users`, {
        headers: this.getHeaders(),
        params
      })
    );
  }

  async getUser(offset: number, limit: number, filterField: string, filterValue: string): Promise<any> {
    const params = new HttpParams()
      .set('field', filterField)
      .set('value', filterValue)
      .set('offset', offset.toString())
      .set('limit', limit.toString());

    return firstValueFrom(
      this.http.get(`${this.apiUrl}/users/search`, {
        headers: this.getHeaders(),
        params
      })
    );
  }

  async insertUser(user: any): Promise<any> {
    return firstValueFrom(
      this.http.post(`${this.apiUrl}/users`, user, {
        headers: this.getHeaders()
      })
    );
  }

  async updateUser(user: any): Promise<any> {
    return firstValueFrom(
      this.http.put(`${this.apiUrl}/users/${user.id}`, user, {
        headers: this.getHeaders()
      })
    );
  }

  async deleteUser(id: number): Promise<any> {
    return firstValueFrom(
      this.http.delete(`${this.apiUrl}/users/${id}`, {
        headers: this.getHeaders()
      })
    );
  }

  // ============ PRESTAMOS ============

  async getPrestamos(offset: number, limit: number): Promise<any> {
    const params = new HttpParams()
      .set('offset', offset.toString())
      .set('limit', limit.toString());

    return firstValueFrom(
      this.http.get(`${this.apiUrl}/prestamos`, {
        headers: this.getHeaders(),
        params
      })
    );
  }

  async getPrestamo(offset: number, limit: number, filterColumn: string, searchTerm: string): Promise<any> {
    const params = new HttpParams()
      .set('field', filterColumn)
      .set('value', searchTerm)
      .set('offset', offset.toString())
      .set('limit', limit.toString());

    return firstValueFrom(
      this.http.get(`${this.apiUrl}/prestamos/search`, {
        headers: this.getHeaders(),
        params
      })
    );
  }

  async insertPrestamo(prestamo: any): Promise<any> {
    return firstValueFrom(
      this.http.post(`${this.apiUrl}/prestamos`, prestamo, {
        headers: this.getHeaders()
      })
    );
  }

  async updatePrestamo(fechaDevolucion: string, id: number): Promise<any> {
    return firstValueFrom(
      this.http.put(`${this.apiUrl}/prestamos/${id}`, { fechaDevolucion }, {
        headers: this.getHeaders()
      })
    );
  }

  async deletePrestamo(prestamoId: number): Promise<any> {
    return firstValueFrom(
      this.http.delete(`${this.apiUrl}/prestamos/${prestamoId}`, {
        headers: this.getHeaders()
      })
    );
  }

  // ============ HELPERS ============

  async exportDatabase(): Promise<any> {
    // Esta funcionalidad no aplica para web
    return { success: false, message: 'Función no disponible en versión web' };
  }

  async importDatabase(): Promise<any> {
    // Esta funcionalidad no aplica para web
    return { success: false, message: 'Función no disponible en versión web' };
  }
}

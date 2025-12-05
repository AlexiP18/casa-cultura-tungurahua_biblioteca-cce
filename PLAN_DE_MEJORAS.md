# 🚀 PLAN DE MEJORAS - BIBLIOTECA CCN TUNGURAHUA
## Seguridad y Escalabilidad

**Fecha de creación**: 24 de Noviembre, 2025  
**Versión actual**: 0.0.1  
**Objetivo**: Transformar el MVP en una aplicación de producción robusta y escalable

---

## 📋 RESUMEN EJECUTIVO

Este plan aborda las vulnerabilidades de seguridad críticas y las limitaciones de escalabilidad identificadas en el análisis del proyecto. Se estructura en 5 fases progresivas con estimaciones de tiempo y esfuerzo.

**Tiempo total estimado**: 8-12 semanas  
**Complejidad**: Media-Alta  
**ROI**: Alto (mejora crítica de seguridad y UX)

---

## 🎯 FASE 1: SEGURIDAD CRÍTICA
**Prioridad**: 🔴 CRÍTICA  
**Duración estimada**: 1-2 semanas  
**Objetivo**: Eliminar vulnerabilidades de seguridad inmediatas

### 1.1 Encriptación de Contraseñas ⚠️ URGENTE
**Problema**: Contraseñas almacenadas en texto plano en SQLite

**Solución**:
```bash
npm install bcryptjs @types/bcryptjs
```

**Cambios requeridos**:

#### `db.js` - Modificar creación de admin
```javascript
const bcrypt = require('bcryptjs');

// En lugar de:
// db.run(`INSERT INTO users (username, password) VALUES (?, ?)`, ['admin', 'admin'])

// Hacer:
const hashedPassword = bcrypt.hashSync('admin', 10);
db.run(`INSERT INTO users (username, password) VALUES (?, ?)`, ['admin', hashedPassword]);
```

#### `main.js` - Modificar handler de login
```javascript
const bcrypt = require('bcryptjs');

ipcMain.handle('login', async (event, username, password) => {
  return new Promise((resolve, reject) => {
    db.get(
      'SELECT * FROM users WHERE username = ?',
      [username],
      (err, row) => {
        if (err) {
          reject(err);
        } else if (!row) {
          resolve({ success: false });
        } else {
          // Comparar contraseña hasheada
          const isValid = bcrypt.compareSync(password, row.password);
          resolve(isValid ? { success: true, user: row } : { success: false });
        }
      }
    );
  });
});
```

#### `main.js` - Modificar changePassword
```javascript
ipcMain.handle('changePassword', async (event, passwordActual, passwordNueva) => {
  return new Promise((resolve, reject) => {
    db.get('SELECT password FROM users WHERE username = ?', ['admin'], (err, row) => {
      if (err) return reject({ success: false, message: 'Error al buscar usuario', error: err });
      if (!row) return resolve({ success: false, message: 'Usuario no encontrado' });
      
      // Verificar contraseña actual con bcrypt
      if (!bcrypt.compareSync(passwordActual, row.password)) {
        return resolve({ success: false, message: 'Contraseña actual incorrecta' });
      }

      // Hashear nueva contraseña
      const hashedPassword = bcrypt.hashSync(passwordNueva, 10);
      db.run('UPDATE users SET password = ? WHERE username = ?', [hashedPassword, 'admin'], (err) => {
        if (err) return reject({ success: false, message: 'Error al actualizar contraseña', error: err });
        resolve({ success: true, message: 'Contraseña cambiada correctamente' });
      });
    });
  });
});
```

**Resultado**: Contraseñas seguras con hash bcrypt (salt rounds: 10)

---

### 1.2 Límite de Intentos de Login
**Problema**: Posibilidad de ataques de fuerza bruta

**Solución**:

#### Crear nuevo archivo `src/app/services/auth.service.ts`
```typescript
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly MAX_ATTEMPTS = 5;
  private readonly LOCKOUT_TIME = 5 * 60 * 1000; // 5 minutos
  private attempts = 0;
  private lockedUntil: number | null = null;

  isLocked(): boolean {
    if (this.lockedUntil && Date.now() < this.lockedUntil) {
      return true;
    }
    if (this.lockedUntil && Date.now() >= this.lockedUntil) {
      this.reset();
    }
    return false;
  }

  getRemainingAttempts(): number {
    return Math.max(0, this.MAX_ATTEMPTS - this.attempts);
  }

  getLockedTimeRemaining(): number {
    if (!this.lockedUntil) return 0;
    return Math.max(0, Math.ceil((this.lockedUntil - Date.now()) / 1000));
  }

  recordFailedAttempt(): void {
    this.attempts++;
    if (this.attempts >= this.MAX_ATTEMPTS) {
      this.lockedUntil = Date.now() + this.LOCKOUT_TIME;
    }
  }

  reset(): void {
    this.attempts = 0;
    this.lockedUntil = null;
  }
}
```

#### Modificar `login.page.ts`
```typescript
import { AuthService } from '../services/auth.service';

constructor(private authService: AuthService) { }

async onSubmit() {
  if (this.authService.isLocked()) {
    const remaining = this.authService.getLockedTimeRemaining();
    const toast = await this.toastCtrl.create({
      message: `Cuenta bloqueada. Intente en ${remaining} segundos`,
      duration: 3000,
      color: 'danger'
    });
    await toast.present();
    return;
  }

  if (this.loginForm.valid) {
    const { username, password } = this.loginForm.value;
    try {
      const response = await window.electronAPI.login(username, password);
      if (response.success) {
        this.authService.reset();
        // ... resto del código de login exitoso
      } else {
        this.authService.recordFailedAttempt();
        const remaining = this.authService.getRemainingAttempts();
        const toast = await this.toastCtrl.create({
          message: `Credenciales inválidas. ${remaining} intentos restantes`,
          duration: 2000,
          color: 'danger'
        });
        await toast.present();
      }
    } catch (err) {
      // ... manejo de errores
    }
  }
}
```

**Resultado**: Bloqueo temporal tras 5 intentos fallidos

---

### 1.3 Validación y Sanitización de Inputs
**Problema**: Posible inyección SQL en búsquedas

**Solución**: Implementar validación estricta en backend

#### Crear archivo `validators.js` en raíz
```javascript
/**
 * Validadores y sanitizadores para inputs del usuario
 */

function sanitizeSearchTerm(term) {
  if (!term || typeof term !== 'string') return '';
  // Remover caracteres especiales peligrosos
  return term.replace(/[;'"\\]/g, '').trim();
}

function validateFilterField(field, allowedFields) {
  if (!allowedFields.includes(field)) {
    throw new Error(`Campo de filtrado no permitido: ${field}`);
  }
  return field;
}

function validatePagination(offset, limit) {
  const numOffset = parseInt(offset, 10);
  const numLimit = parseInt(limit, 10);
  
  if (isNaN(numOffset) || numOffset < 0) {
    throw new Error('Offset inválido');
  }
  if (isNaN(numLimit) || numLimit < 1 || numLimit > 100) {
    throw new Error('Limit inválido (debe estar entre 1 y 100)');
  }
  
  return { offset: numOffset, limit: numLimit };
}

function validateId(id) {
  const numId = parseInt(id, 10);
  if (isNaN(numId) || numId < 1) {
    throw new Error('ID inválido');
  }
  return numId;
}

module.exports = {
  sanitizeSearchTerm,
  validateFilterField,
  validatePagination,
  validateId
};
```

#### Modificar `main.js` - Usar validadores
```javascript
const validators = require('./validators');

ipcMain.handle('getBook', async (event, offset, limit, filterField, filterValue) => {
  return new Promise((resolve, reject) => {
    try {
      const allowedFields = ['id', 'titulo', 'autor'];
      const validField = validators.validateFilterField(filterField, allowedFields);
      const { offset: validOffset, limit: validLimit } = validators.validatePagination(offset, limit);
      const sanitizedValue = validators.sanitizeSearchTerm(filterValue);

      // ... resto de la consulta con valores validados
    } catch (err) {
      resolve({ success: false, error: err.message });
    }
  });
});
```

**Resultado**: Protección contra inyección SQL y validación robusta

---

### 1.4 Encriptación de Base de Datos
**Problema**: Base de datos SQLite sin encriptar

**Solución**: Migrar a SQLCipher (SQLite con encriptación)

```bash
npm install @journeyapps/sqlcipher
npm uninstall sqlite3
```

#### Modificar `db.js`
```javascript
const sqlite3 = require('@journeyapps/sqlcipher').verbose();
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Generar o leer clave de encriptación
const keyPath = path.join(app.getPath('userData'), '.dbkey');
let dbKey;

if (fs.existsSync(keyPath)) {
  dbKey = fs.readFileSync(keyPath, 'utf8');
} else {
  dbKey = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(keyPath, dbKey, { mode: 0o600 }); // Solo lectura para owner
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Error al conectar a la base de datos:', err);
  } else {
    // Configurar encriptación
    db.run(`PRAGMA key = '${dbKey}'`);
    db.run(`PRAGMA cipher_page_size = 4096`);
    console.log('✅ Base de datos encriptada conectada:', dbPath);
    // ... resto del código
  }
});
```

**Nota**: SQLCipher requiere recompilación nativa. Alternativa más simple:

#### Opción B: Encriptación a nivel de aplicación (más simple)
```bash
npm install crypto-js
```

```javascript
const CryptoJS = require('crypto-js');
const SECRET_KEY = process.env.DB_SECRET || 'CHANGE_THIS_IN_PRODUCTION';

function encryptData(data) {
  return CryptoJS.AES.encrypt(JSON.stringify(data), SECRET_KEY).toString();
}

function decryptData(encrypted) {
  const bytes = CryptoJS.AES.decrypt(encrypted, SECRET_KEY);
  return JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
}
```

**Resultado**: Datos sensibles protegidos en disco

---

### 1.5 Logs de Auditoría
**Problema**: Sin trazabilidad de acciones

**Solución**: Sistema de logs

#### Crear archivo `logger.js`
```javascript
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const logDir = path.join(app.getPath('userData'), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const logFile = path.join(logDir, `app-${new Date().toISOString().split('T')[0]}.log`);

function log(level, action, details, username = 'system') {
  const timestamp = new Date().toISOString();
  const logEntry = JSON.stringify({
    timestamp,
    level,
    username,
    action,
    details
  });
  
  fs.appendFileSync(logFile, logEntry + '\n');
  
  if (level === 'error') {
    console.error(`[${timestamp}] ERROR:`, action, details);
  } else {
    console.log(`[${timestamp}] ${level.toUpperCase()}:`, action);
  }
}

module.exports = {
  info: (action, details, username) => log('info', action, details, username),
  warn: (action, details, username) => log('warn', action, details, username),
  error: (action, details, username) => log('error', action, details, username),
  audit: (action, details, username) => log('audit', action, details, username)
};
```

#### Integrar en `main.js`
```javascript
const logger = require('./logger');

ipcMain.handle('login', async (event, username, password) => {
  const result = // ... lógica de login
  
  if (result.success) {
    logger.audit('LOGIN_SUCCESS', { username }, username);
  } else {
    logger.warn('LOGIN_FAILED', { username }, username);
  }
  
  return result;
});

ipcMain.handle('deleteBook', async (event, bookId) => {
  // ...
  logger.audit('DELETE_BOOK', { bookId }, getCurrentUser());
  // ...
});
```

**Resultado**: Trazabilidad completa de acciones críticas

---

### 1.6 Variables de Entorno para Secretos
**Problema**: Secretos hardcodeados en código

**Solución**: Usar dotenv

```bash
npm install dotenv
```

#### Crear `.env` en raíz (NO commitear)
```env
# Base de datos
DB_ENCRYPTION_KEY=tu_clave_super_secreta_aqui_32_caracteres_minimo

# Configuración de aplicación
MAX_LOGIN_ATTEMPTS=5
LOCKOUT_TIME_MINUTES=5

# Entorno
NODE_ENV=production
```

#### Crear `.env.example` (SÍ commitear)
```env
DB_ENCRYPTION_KEY=change_me
MAX_LOGIN_ATTEMPTS=5
LOCKOUT_TIME_MINUTES=5
NODE_ENV=development
```

#### Modificar `main.js`
```javascript
require('dotenv').config();

const MAX_ATTEMPTS = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
const DB_KEY = process.env.DB_ENCRYPTION_KEY;

if (!DB_KEY || DB_KEY === 'change_me') {
  console.error('⚠️ ADVERTENCIA: Clave de encriptación no configurada');
}
```

#### Actualizar `.gitignore`
```gitignore
.env
.dbkey
logs/
```

**Resultado**: Configuración segura y portable

---

## 🏗️ FASE 2: ARQUITECTURA BACKEND
**Prioridad**: 🟠 ALTA  
**Duración estimada**: 2-3 semanas  
**Objetivo**: Refactorizar backend para mantenibilidad y escalabilidad

### 2.1 Separación en Capas (MVC)

#### Estructura propuesta:
```
backend/
├── controllers/
│   ├── auth.controller.js
│   ├── books.controller.js
│   ├── users.controller.js
│   └── prestamos.controller.js
├── services/
│   ├── auth.service.js
│   ├── books.service.js
│   ├── users.service.js
│   └── prestamos.service.js
├── repositories/
│   ├── books.repository.js
│   ├── users.repository.js
│   └── prestamos.repository.js
├── models/
│   ├── book.model.js
│   ├── user.model.js
│   └── prestamo.model.js
├── middlewares/
│   ├── validator.middleware.js
│   └── error-handler.middleware.js
├── database/
│   ├── connection.js
│   ├── migrations/
│   └── seeds/
└── utils/
    ├── logger.js
    ├── validators.js
    └── crypto.js
```

### 2.2 Ejemplo de Refactorización

#### `backend/repositories/books.repository.js`
```javascript
class BooksRepository {
  constructor(db) {
    this.db = db;
  }

  async findAll(offset, limit) {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM books ORDER BY id DESC LIMIT ? OFFSET ?',
        [limit, offset],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  async findById(id) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM books WHERE id = ?',
        [id],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  async create(book) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO books (id, titulo, autor, estanteria, fila, caja, ejemplares, prestados) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [book.id, book.titulo, book.autor, book.estanteria, book.fila, book.caja, book.ejemplares, 0],
        function(err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  }

  async update(id, book) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE books SET titulo = ?, autor = ?, estanteria = ?, fila = ?, caja = ?, ejemplares = ? 
         WHERE id = ?`,
        [book.titulo, book.autor, book.estanteria, book.fila, book.caja, book.ejemplares, id],
        function(err) {
          if (err) reject(err);
          else resolve({ changes: this.changes });
        }
      );
    });
  }

  async delete(id) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'DELETE FROM books WHERE id = ?',
        [id],
        function(err) {
          if (err) reject(err);
          else resolve({ changes: this.changes });
        }
      );
    });
  }

  async search(field, value, offset, limit) {
    const query = field === 'id'
      ? 'SELECT * FROM books WHERE id = ? ORDER BY id DESC LIMIT ? OFFSET ?'
      : `SELECT * FROM books WHERE ${field} LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?`;
    
    const params = field === 'id' 
      ? [value, limit, offset]
      : [`%${value}%`, limit, offset];

    return new Promise((resolve, reject) => {
      this.db.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }
}

module.exports = BooksRepository;
```

#### `backend/services/books.service.js`
```javascript
const logger = require('../utils/logger');

class BooksService {
  constructor(booksRepository) {
    this.booksRepository = booksRepository;
  }

  async getAllBooks(offset, limit) {
    try {
      const books = await this.booksRepository.findAll(offset, limit);
      return { success: true, books };
    } catch (error) {
      logger.error('GET_ALL_BOOKS_ERROR', error);
      return { success: false, error: error.message };
    }
  }

  async getBookById(id) {
    try {
      const book = await this.booksRepository.findById(id);
      if (!book) {
        return { success: false, error: 'Libro no encontrado' };
      }
      return { success: true, book };
    } catch (error) {
      logger.error('GET_BOOK_BY_ID_ERROR', error);
      return { success: false, error: error.message };
    }
  }

  async createBook(bookData, username) {
    try {
      // Validar que no existe el libro
      const existing = await this.booksRepository.findById(bookData.id);
      if (existing) {
        return { success: false, error: 'DUPLICATE_PRIMARY_KEY' };
      }

      // Validar datos
      if (bookData.ejemplares < 1) {
        return { success: false, error: 'Ejemplares debe ser mayor a 0' };
      }

      const result = await this.booksRepository.create(bookData);
      logger.audit('CREATE_BOOK', { bookId: bookData.id, titulo: bookData.titulo }, username);
      return { success: true, id: result.id };
    } catch (error) {
      logger.error('CREATE_BOOK_ERROR', error);
      return { success: false, error: error.message };
    }
  }

  async updateBook(id, bookData, username) {
    try {
      const existing = await this.booksRepository.findById(id);
      if (!existing) {
        return { success: false, error: 'Libro no encontrado' };
      }

      // Validar que ejemplares >= prestados
      if (bookData.ejemplares < existing.prestados) {
        return { 
          success: false, 
          error: 'No puede reducir ejemplares por debajo de los prestados' 
        };
      }

      const result = await this.booksRepository.update(id, bookData);
      logger.audit('UPDATE_BOOK', { bookId: id }, username);
      return { success: true, changes: result.changes };
    } catch (error) {
      logger.error('UPDATE_BOOK_ERROR', error);
      return { success: false, error: error.message };
    }
  }

  async deleteBook(id, username) {
    try {
      const book = await this.booksRepository.findById(id);
      if (!book) {
        return { success: false, error: 'Libro no encontrado' };
      }

      if (book.prestados > 0) {
        return { 
          success: false, 
          error: 'No se puede eliminar libro con ejemplares prestados' 
        };
      }

      await this.booksRepository.delete(id);
      logger.audit('DELETE_BOOK', { bookId: id }, username);
      return { success: true };
    } catch (error) {
      logger.error('DELETE_BOOK_ERROR', error);
      return { success: false, error: error.message };
    }
  }

  async searchBooks(field, value, offset, limit) {
    try {
      const books = await this.booksRepository.search(field, value, offset, limit);
      return { success: true, books };
    } catch (error) {
      logger.error('SEARCH_BOOKS_ERROR', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = BooksService;
```

#### `backend/controllers/books.controller.js`
```javascript
const validators = require('../utils/validators');

class BooksController {
  constructor(booksService) {
    this.booksService = booksService;
  }

  async getBooks(offset, limit) {
    try {
      const { offset: validOffset, limit: validLimit } = 
        validators.validatePagination(offset, limit);
      
      return await this.booksService.getAllBooks(validOffset, validLimit);
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getBook(offset, limit, filterField, filterValue) {
    try {
      const allowedFields = ['id', 'titulo', 'autor'];
      const validField = validators.validateFilterField(filterField, allowedFields);
      const { offset: validOffset, limit: validLimit } = 
        validators.validatePagination(offset, limit);
      const sanitizedValue = validators.sanitizeSearchTerm(filterValue);

      return await this.booksService.searchBooks(
        validField, 
        sanitizedValue, 
        validOffset, 
        validLimit
      );
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async insertBook(bookData, username = 'admin') {
    return await this.booksService.createBook(bookData, username);
  }

  async updateBook(bookData, username = 'admin') {
    return await this.booksService.updateBook(bookData.id, bookData, username);
  }

  async deleteBook(bookId, username = 'admin') {
    return await this.booksService.deleteBook(bookId, username);
  }
}

module.exports = BooksController;
```

#### Modificar `main.js` para usar controllers
```javascript
const db = require('./backend/database/connection');
const BooksRepository = require('./backend/repositories/books.repository');
const BooksService = require('./backend/services/books.service');
const BooksController = require('./backend/controllers/books.controller');

// Inicializar
const booksRepository = new BooksRepository(db);
const booksService = new BooksService(booksRepository);
const booksController = new BooksController(booksService);

// IPC Handlers
ipcMain.handle('getBooks', async (event, offset, limit) => {
  return await booksController.getBooks(offset, limit);
});

ipcMain.handle('getBook', async (event, offset, limit, filterField, filterValue) => {
  return await booksController.getBook(offset, limit, filterField, filterValue);
});

ipcMain.handle('insertBook', async (event, libro) => {
  const username = getCurrentUser(); // función helper
  return await booksController.insertBook(libro, username);
});

ipcMain.handle('updateBook', async (event, book) => {
  const username = getCurrentUser();
  return await booksController.updateBook(book, username);
});

ipcMain.handle('deleteBook', async (event, bookId) => {
  const username = getCurrentUser();
  return await booksController.deleteBook(bookId, username);
});
```

**Beneficios**:
- ✅ Código organizado y mantenible
- ✅ Separación de responsabilidades
- ✅ Fácil testing unitario
- ✅ Reutilización de lógica de negocio

---

### 2.3 Sistema de Migraciones
**Problema**: Sin control de versiones de esquema DB

**Solución**: Sistema de migraciones

```bash
npm install knex
```

#### `backend/database/knexfile.js`
```javascript
module.exports = {
  development: {
    client: 'sqlite3',
    connection: {
      filename: './data/app.db'
    },
    useNullAsDefault: true,
    migrations: {
      directory: './migrations'
    },
    seeds: {
      directory: './seeds'
    }
  },
  production: {
    client: 'sqlite3',
    connection: {
      filename: './app.db'
    },
    useNullAsDefault: true,
    migrations: {
      directory: './migrations'
    }
  }
};
```

#### Crear migraciones
```bash
npx knex migrate:make create_users_table
npx knex migrate:make create_books_table
npx knex migrate:make create_usuarios_table
npx knex migrate:make create_prestamos_table
```

#### Ejemplo `migrations/001_create_users_table.js`
```javascript
exports.up = function(knex) {
  return knex.schema.createTable('users', (table) => {
    table.increments('id').primary();
    table.string('username', 50).unique().notNullable();
    table.string('password', 255).notNullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('users');
};
```

**Comandos**:
```bash
npx knex migrate:latest    # Aplicar migraciones
npx knex migrate:rollback  # Revertir última migración
npx knex migrate:status    # Ver estado
```

---

## 🎨 FASE 3: MEJORAS FRONTEND
**Prioridad**: 🟡 MEDIA  
**Duración estimada**: 2 semanas  
**Objetivo**: Mejorar UX y reducir código duplicado

### 3.1 Servicio Genérico de Datos

#### `src/app/services/data.service.ts`
```typescript
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total?: number;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class DataService<T> {
  private dataSubject = new BehaviorSubject<T[]>([]);
  public data$: Observable<T[]> = this.dataSubject.asObservable();

  private loadingSubject = new BehaviorSubject<boolean>(false);
  public loading$: Observable<boolean> = this.loadingSubject.asObservable();

  constructor() {}

  async loadData(
    apiMethod: (offset: number, limit: number) => Promise<PaginatedResponse<T>>,
    offset: number,
    limit: number,
    append: boolean = true
  ): Promise<T[]> {
    this.loadingSubject.next(true);
    
    try {
      const response = await apiMethod(offset, limit);
      
      if (response.success) {
        const currentData = append ? this.dataSubject.value : [];
        const newData = [...currentData, ...response.data];
        this.dataSubject.next(newData);
        return response.data;
      } else {
        throw new Error(response.error || 'Error al cargar datos');
      }
    } catch (error) {
      console.error('Error en loadData:', error);
      throw error;
    } finally {
      this.loadingSubject.next(false);
    }
  }

  async searchData(
    apiMethod: (offset: number, limit: number, field: string, value: string) => Promise<PaginatedResponse<T>>,
    offset: number,
    limit: number,
    filterField: string,
    searchTerm: string
  ): Promise<T[]> {
    this.loadingSubject.next(true);
    
    try {
      const response = await apiMethod(offset, limit, filterField, searchTerm);
      
      if (response.success) {
        this.dataSubject.next(response.data);
        return response.data;
      } else {
        throw new Error(response.error || 'Error al buscar datos');
      }
    } catch (error) {
      console.error('Error en searchData:', error);
      throw error;
    } finally {
      this.loadingSubject.next(false);
    }
  }

  reset(): void {
    this.dataSubject.next([]);
  }

  getData(): T[] {
    return this.dataSubject.value;
  }
}
```

#### Refactorizar Tab2 para usar DataService
```typescript
export class Tab2Page implements OnInit {
  dataService = new DataService<Book>();
  books$ = this.dataService.data$;
  loading$ = this.dataService.loading$;
  
  offset = 0;
  limit = 25;
  searchTerm = '';
  selectedFilter = 'id';

  async ngOnInit() {
    await this.loadMore();
  }

  async loadMore(event?: any) {
    try {
      const result = await this.dataService.loadData(
        window.electronAPI.getBooks,
        this.offset,
        this.limit
      );
      
      this.offset += this.limit;
      
      if (event) {
        event.target.complete();
        if (result.length < this.limit) {
          event.target.disabled = true;
        }
      }
    } catch (error) {
      // manejar error
    }
  }

  async filterBooks() {
    if (!this.searchTerm.trim()) {
      this.reset();
      return;
    }

    this.offset = 0;
    await this.dataService.searchData(
      window.electronAPI.getBook,
      this.offset,
      this.limit,
      this.selectedFilter,
      this.searchTerm
    );
  }

  reset() {
    this.offset = 0;
    this.dataService.reset();
    this.loadMore();
  }
}
```

### 3.2 Componente Base Reutilizable

#### `src/app/shared/components/data-table/data-table.component.ts`
```typescript
import { Component, Input, Output, EventEmitter, TemplateRef } from '@angular/core';

@Component({
  selector: 'app-data-table',
  templateUrl: './data-table.component.html',
  styleUrls: ['./data-table.component.scss'],
  standalone: false
})
export class DataTableComponent<T> {
  @Input() data: T[] = [];
  @Input() columns: TableColumn[] = [];
  @Input() loading = false;
  @Input() showActions = true;
  @Input() actionsTemplate?: TemplateRef<any>;
  
  @Output() edit = new EventEmitter<T>();
  @Output() delete = new EventEmitter<T>();
  @Output() loadMore = new EventEmitter<void>();

  onEdit(item: T) {
    this.edit.emit(item);
  }

  onDelete(item: T) {
    this.delete.emit(item);
  }

  onLoadMore(event: any) {
    this.loadMore.emit(event);
  }
}

export interface TableColumn {
  key: string;
  label: string;
  size?: string;
  template?: TemplateRef<any>;
}
```

### 3.3 Debounce en Búsqueda
**Problema**: Búsqueda se ejecuta en cada tecla

**Solución**: Debounce con RxJS

```typescript
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

export class Tab2Page implements OnInit, OnDestroy {
  private searchSubject = new Subject<string>();
  
  ngOnInit() {
    this.searchSubject.pipe(
      debounceTime(500),
      distinctUntilChanged()
    ).subscribe(searchTerm => {
      this.performSearch(searchTerm);
    });
  }

  onSearchInput(event: any) {
    this.searchSubject.next(event.detail.value);
  }

  async performSearch(searchTerm: string) {
    if (!searchTerm.trim()) {
      this.reset();
      return;
    }
    // ... lógica de búsqueda
  }

  ngOnDestroy() {
    this.searchSubject.complete();
  }
}
```

### 3.4 Guard de Autenticación

#### `src/app/guards/auth.guard.ts`
```typescript
import { inject } from '@angular/core';
import { Router } from '@angular/router';

export const authGuard = () => {
  const router = inject(Router);
  
  const user = localStorage.getItem('user');
  
  if (!user) {
    router.navigate(['/login']);
    return false;
  }
  
  return true;
};
```

#### Aplicar en `app-routing.module.ts`
```typescript
const routes: Routes = [
  {
    path: 'tabs',
    loadChildren: () => import('./tabs/tabs.module').then(m => m.TabsPageModule),
    canActivate: [authGuard]
  },
  // ...
];
```

---

## 🚀 FASE 4: FUNCIONALIDADES AVANZADAS
**Prioridad**: 🟡 MEDIA  
**Duración estimada**: 2-3 semanas  
**Objetivo**: Agregar features que mejoren la productividad

### 4.1 Sistema de Notificaciones de Préstamos Vencidos

#### Agregar campo a tabla prestamos
```sql
ALTER TABLE prestamos ADD COLUMN fechaLimite TEXT;
```

#### `backend/services/notifications.service.js`
```javascript
class NotificationsService {
  constructor(prestamosRepository) {
    this.prestamosRepository = prestamosRepository;
  }

  async getOverdueLoans() {
    const today = new Date().toISOString().split('T')[0];
    const overdue = await this.prestamosRepository.findOverdue(today);
    return overdue;
  }

  async checkOverdueLoans() {
    const overdue = await this.getOverdueLoans();
    return {
      count: overdue.length,
      loans: overdue
    };
  }
}
```

#### Frontend: Badge en Tab1
```html
<ion-tab-button tab="tab1" href="/tabs/tab1">
  <ion-icon aria-hidden="true" name="bookmarks"></ion-icon>
  <ion-label>Préstamos</ion-label>
  <ion-badge color="danger" *ngIf="overdueCount > 0">
    {{ overdueCount }}
  </ion-badge>
</ion-tab-button>
```

### 4.2 Reportes y Estadísticas

#### Nueva página `reports/`
```bash
ionic generate page reports
```

#### `reports.page.ts`
```typescript
export class ReportsPage implements OnInit {
  stats = {
    totalBooks: 0,
    totalUsers: 0,
    activeLoans: 0,
    overdueLoans: 0,
    topBooks: [],
    topUsers: []
  };

  async ngOnInit() {
    this.stats = await window.electronAPI.getStatistics();
  }

  async generateReport(type: 'books' | 'users' | 'loans') {
    const data = await window.electronAPI.getReportData(type);
    this.exportToExcel(data);
  }

  exportToExcel(data: any[]) {
    // Implementar exportación con xlsx o similar
  }
}
```

#### Backend: Handler de estadísticas
```javascript
ipcMain.handle('getStatistics', async () => {
  const totalBooks = await db.get('SELECT COUNT(*) as count FROM books');
  const totalUsers = await db.get('SELECT COUNT(*) as count FROM usuarios');
  const activeLoans = await db.get('SELECT COUNT(*) as count FROM prestamos WHERE fechaDevolucion IS NULL');
  
  const topBooks = await db.all(`
    SELECT b.titulo, COUNT(*) as count
    FROM prestamos p
    JOIN books b ON p.libroId = b.id
    GROUP BY p.libroId
    ORDER BY count DESC
    LIMIT 10
  `);

  return {
    totalBooks: totalBooks.count,
    totalUsers: totalUsers.count,
    activeLoans: activeLoans.count,
    topBooks
  };
});
```

### 4.3 Exportación a Excel/PDF

```bash
npm install exceljs jspdf jspdf-autotable
```

#### `backend/services/export.service.js`
```javascript
const ExcelJS = require('exceljs');
const path = require('path');
const { dialog } = require('electron');

class ExportService {
  async exportBooksToExcel(books) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Libros');

    worksheet.columns = [
      { header: 'Código', key: 'id', width: 10 },
      { header: 'Título', key: 'titulo', width: 40 },
      { header: 'Autor', key: 'autor', width: 30 },
      { header: 'Ejemplares', key: 'ejemplares', width: 12 },
      { header: 'Prestados', key: 'prestados', width: 12 }
    ];

    worksheet.addRows(books);

    // Estilo del header
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4472C4' }
    };

    const { filePath } = await dialog.showSaveDialog({
      title: 'Guardar reporte de libros',
      defaultPath: `libros-${new Date().toISOString().split('T')[0]}.xlsx`,
      filters: [{ name: 'Excel', extensions: ['xlsx'] }]
    });

    if (filePath) {
      await workbook.xlsx.writeFile(filePath);
      return { success: true, path: filePath };
    }

    return { success: false };
  }

  async exportLoansToPDF(loans) {
    // Implementar con jspdf
  }
}

module.exports = ExportService;
```

### 4.4 Búsqueda Avanzada con Múltiples Filtros

#### Nuevo modal `advanced-search.component.ts`
```typescript
export class AdvancedSearchComponent {
  searchForm = this.fb.group({
    titulo: [''],
    autor: [''],
    estanteriaFrom: [''],
    estanteriaTo: [''],
    ejemplaresMin: [0],
    ejemplaresMax: [999]
  });

  async search() {
    const filters = this.searchForm.value;
    const results = await window.electronAPI.advancedSearch(filters);
    this.modalCtrl.dismiss(results);
  }
}
```

---

## ☁️ FASE 5: ESCALABILIDAD Y NUBE
**Prioridad**: 🟢 BAJA (Futuro)  
**Duración estimada**: 4-6 semanas  
**Objetivo**: Migrar a arquitectura web escalable

### 5.1 Migración a Base de Datos Remota

**Opción A: PostgreSQL local/remoto**
```bash
npm install pg
```

**Opción B: Supabase (PostgreSQL + Auth + Storage)**
```bash
npm install @supabase/supabase-js
```

### 5.2 API REST con NestJS

```bash
npm install -g @nestjs/cli
nest new biblioteca-api
```

#### Estructura API
```
biblioteca-api/
├── src/
│   ├── auth/
│   ├── books/
│   ├── users/
│   ├── loans/
│   ├── common/
│   │   ├── filters/
│   │   ├── guards/
│   │   ├── interceptors/
│   │   └── pipes/
│   └── main.ts
```

### 5.3 Autenticación JWT

```typescript
// auth.service.ts
@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService
  ) {}

  async login(username: string, password: string) {
    const user = await this.usersService.findByUsername(username);
    
    if (!user || !bcrypt.compareSync(password, user.password)) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const payload = { sub: user.id, username: user.username };
    return {
      access_token: this.jwtService.sign(payload),
      user: { id: user.id, username: user.username }
    };
  }
}
```

### 5.4 Frontend Web Separado

```bash
ng new biblioteca-web
cd biblioteca-web
npm install @angular/material
```

#### Consumir API REST
```typescript
@Injectable()
export class BooksService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getBooks(page: number, limit: number): Observable<Book[]> {
    return this.http.get<Book[]>(`${this.apiUrl}/books`, {
      params: { page: page.toString(), limit: limit.toString() }
    });
  }

  createBook(book: Book): Observable<Book> {
    return this.http.post<Book>(`${this.apiUrl}/books`, book);
  }
}
```

### 5.5 Deploy en la Nube

**Opción A: Vercel + Supabase (Gratis)**
- Frontend: Vercel
- Backend API: Vercel Serverless Functions
- Database: Supabase PostgreSQL

**Opción B: AWS**
- Frontend: S3 + CloudFront
- Backend: EC2 o ECS
- Database: RDS PostgreSQL

**Opción C: Google Cloud**
- Frontend: Firebase Hosting
- Backend: Cloud Run
- Database: Cloud SQL

---

## 📊 CRONOGRAMA SUGERIDO

| Fase | Duración | Inicio | Fin | Recursos |
|------|----------|--------|-----|----------|
| Fase 1 | 1-2 semanas | Semana 1 | Semana 2 | 1 dev |
| Fase 2 | 2-3 semanas | Semana 3 | Semana 5 | 1-2 devs |
| Fase 3 | 2 semanas | Semana 6 | Semana 7 | 1 dev |
| Fase 4 | 2-3 semanas | Semana 8 | Semana 10 | 1-2 devs |
| Fase 5 | 4-6 semanas | Semana 11 | Semana 16 | 2-3 devs |

**Total**: 11-16 semanas (3-4 meses)

---

## 💰 ESTIMACIÓN DE COSTOS

### Desarrollo
- **Fase 1-2 (Crítico)**: 200-300 horas
- **Fase 3-4 (Mejoras)**: 150-200 horas
- **Fase 5 (Escalabilidad)**: 300-400 horas

**Total horas**: 650-900 horas

### Infraestructura (Fase 5)
- **Supabase Free**: $0/mes (hasta cierto límite)
- **Vercel Free**: $0/mes (proyectos pequeños)
- **AWS**: $50-200/mes (depende de tráfico)
- **Google Cloud**: $50-150/mes

---

## 🎯 MÉTRICAS DE ÉXITO

### Fase 1 (Seguridad)
- ✅ 0 contraseñas en texto plano
- ✅ 100% de acciones críticas loggeadas
- ✅ Protección contra fuerza bruta implementada
- ✅ Validación de inputs en todos los endpoints

### Fase 2 (Arquitectura)
- ✅ Reducción de 70% en líneas por archivo
- ✅ Cobertura de tests > 60%
- ✅ Tiempo de respuesta < 200ms promedio

### Fase 3 (Frontend)
- ✅ Reducción de 50% en código duplicado
- ✅ Tiempo de búsqueda con debounce mejorado
- ✅ UX score > 8/10

### Fase 4 (Features)
- ✅ Reportes funcionando
- ✅ Notificaciones activas
- ✅ Exportaciones implementadas

### Fase 5 (Escalabilidad)
- ✅ Soportar 100+ usuarios concurrentes
- ✅ Uptime > 99.5%
- ✅ API response time < 300ms

---

## 🚦 PRIORIZACIÓN RECOMENDADA

### 🔴 INMEDIATO (Semana 1-2)
1. Encriptación de contraseñas con bcrypt
2. Límite de intentos de login
3. Logs de auditoría básicos
4. Validación de inputs

### 🟠 CORTO PLAZO (Semana 3-7)
1. Refactorización de arquitectura backend
2. Separación en capas (MVC)
3. Servicio genérico frontend
4. Guards de autenticación

### 🟡 MEDIANO PLAZO (Semana 8-10)
1. Reportes y estadísticas
2. Notificaciones de vencimientos
3. Exportación Excel/PDF
4. Búsqueda avanzada

### 🟢 LARGO PLAZO (Semana 11+)
1. Migración a PostgreSQL
2. API REST con NestJS
3. Autenticación JWT
4. Deploy en nube

---

## 📚 RECURSOS Y DOCUMENTACIÓN

### Librerías Clave
- **bcryptjs**: https://www.npmjs.com/package/bcryptjs
- **dotenv**: https://www.npmjs.com/package/dotenv
- **knex**: http://knexjs.org/
- **exceljs**: https://github.com/exceljs/exceljs
- **NestJS**: https://nestjs.com/

### Tutoriales Recomendados
- Seguridad en Electron: https://www.electronjs.org/docs/latest/tutorial/security
- Clean Architecture: https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
- RxJS Operators: https://rxjs.dev/guide/operators

---

## ✅ CHECKLIST DE IMPLEMENTACIÓN

### Fase 1: Seguridad
- [ ] Instalar bcryptjs
- [ ] Modificar db.js para hashear admin
- [ ] Actualizar handler de login con bcrypt.compare
- [ ] Actualizar changePassword con hashing
- [ ] Crear AuthService con límite de intentos
- [ ] Integrar AuthService en login.page.ts
- [ ] Crear validators.js
- [ ] Integrar validadores en todos los handlers
- [ ] Crear logger.js
- [ ] Agregar logs en operaciones críticas
- [ ] Crear .env y .env.example
- [ ] Cargar variables con dotenv
- [ ] Actualizar .gitignore

### Fase 2: Arquitectura
- [ ] Crear estructura de carpetas backend/
- [ ] Crear BooksRepository
- [ ] Crear BooksService
- [ ] Crear BooksController
- [ ] Migrar handlers de books a controllers
- [ ] Repetir para Users, Prestamos
- [ ] Instalar knex
- [ ] Crear knexfile.js
- [ ] Crear migraciones para todas las tablas
- [ ] Ejecutar migraciones

### Fase 3: Frontend
- [ ] Crear DataService genérico
- [ ] Refactorizar Tab1 con DataService
- [ ] Refactorizar Tab2 con DataService
- [ ] Refactorizar Tab3 con DataService
- [ ] Crear componente DataTable reutilizable
- [ ] Implementar debounce en búsquedas
- [ ] Crear AuthGuard
- [ ] Aplicar guards en rutas protegidas

### Fase 4: Features
- [ ] Agregar campo fechaLimite a prestamos
- [ ] Crear NotificationsService
- [ ] Implementar badge de vencidos
- [ ] Crear página de reportes
- [ ] Implementar getStatistics
- [ ] Instalar exceljs
- [ ] Crear ExportService
- [ ] Implementar exportación de libros
- [ ] Implementar exportación de préstamos
- [ ] Crear modal AdvancedSearch

### Fase 5: Escalabilidad
- [ ] Instalar PostgreSQL / Supabase
- [ ] Migrar esquema de SQLite a PostgreSQL
- [ ] Crear proyecto NestJS
- [ ] Implementar módulos REST (books, users, loans)
- [ ] Implementar autenticación JWT
- [ ] Crear frontend web separado
- [ ] Migrar componentes a nueva app
- [ ] Configurar servicios HTTP
- [ ] Deploy en Vercel/AWS
- [ ] Configurar CI/CD

---

## 🎓 CONCLUSIÓN

Este plan proporciona una ruta clara para transformar la aplicación actual en un sistema robusto, seguro y escalable. Se recomienda:

1. **Comenzar inmediatamente con Fase 1** (seguridad crítica)
2. **Ejecutar Fase 2 en paralelo** con desarrollo de nuevas features
3. **Evaluar necesidad de Fase 5** basado en crecimiento real de usuarios

**Siguiente paso recomendado**: Implementar encriptación de contraseñas (2-3 horas de trabajo).

---

**Documento creado**: 24 de Noviembre, 2025  
**Autor**: Análisis del proyecto Biblioteca CCN Tungurahua  
**Versión**: 1.0

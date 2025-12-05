cd# 🌐 GUÍA DE MIGRACIÓN: De Electron a Web con CPanel

**Proyecto**: Biblioteca CCN Tungurahua  
**Fecha**: 24 de Noviembre, 2025  
**Objetivo**: Migrar aplicación de escritorio (Electron) a aplicación web para hosting CPanel

---

## 📊 ANÁLISIS DE LA SITUACIÓN ACTUAL

### ❌ Componentes que NO funcionarán en web:
- **Electron**: Todo el proceso principal (main.js, preload.js, db.js)
- **SQLite local**: Base de datos de archivo local
- **IPC (Inter-Process Communication)**: `ipcMain`, `ipcRenderer`
- **Node.js integrado**: Acceso directo a filesystem, dialog, etc.
- **window.electronAPI**: Bridge personalizado de Electron

### ✅ Componentes que SÍ se pueden reutilizar:
- **Frontend Angular/Ionic completo** (95% del código)
- **Modelos TypeScript** (Book, User, Prestamo)
- **Componentes, páginas y estilos**
- **Lógica de validación de formularios**
- **Estructura de la aplicación**

---

## 🎯 ARQUITECTURA PROPUESTA PARA WEB

```
┌─────────────────────────────────────────────────────────┐
│                   CPANEL HOSTING                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────────────────┐    ┌────────────────────┐   │
│  │  FRONTEND (Angular)  │◄──►│  BACKEND (Node.js) │   │
│  │  /public_html        │    │  /api o /node_app  │   │
│  │  - Ionic UI          │    │  - Express REST    │   │
│  │  - Componentes       │    │  - Controllers     │   │
│  │  - Páginas           │    │  - Auth middleware │   │
│  └──────────────────────┘    └────────────────────┘   │
│                                        │               │
│                                        ▼               │
│                              ┌────────────────────┐   │
│                              │  MySQL/MariaDB     │   │
│                              │  Base de datos     │   │
│                              └────────────────────┘   │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## 🚀 PLAN DE MIGRACIÓN PASO A PASO

## PARTE 1: CREAR BACKEND API REST CON EXPRESS

### Paso 1.1: Crear estructura del backend

```bash
# Crear carpeta para el backend
mkdir backend-api
cd backend-api
npm init -y
```

### Paso 1.2: Instalar dependencias del backend

```bash
npm install express cors dotenv bcryptjs mysql2 express-validator
npm install express-session connect-session-sequelize
npm install sequelize sequelize-cli
npm install -D nodemon
```

### Paso 1.3: Estructura de carpetas del backend

```
backend-api/
├── src/
│   ├── config/
│   │   ├── database.js          # Configuración MySQL
│   │   └── app.config.js        # Config general
│   ├── models/
│   │   ├── User.js
│   │   ├── Book.js
│   │   ├── Usuario.js
│   │   └── Prestamo.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── books.routes.js
│   │   ├── users.routes.js
│   │   └── prestamos.routes.js
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── books.controller.js
│   │   ├── users.controller.js
│   │   └── prestamos.controller.js
│   ├── middlewares/
│   │   ├── auth.middleware.js
│   │   ├── validator.middleware.js
│   │   └── error.middleware.js
│   ├── services/
│   │   ├── auth.service.js
│   │   └── logger.service.js
│   └── app.js                   # Express app
├── .env
├── .env.example
├── package.json
└── server.js                    # Entry point
```

---

## 📝 CÓDIGO DEL BACKEND API

### `backend-api/server.js`

```javascript
require('dotenv').config();
const app = require('./src/app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en puerto ${PORT}`);
  console.log(`📍 Entorno: ${process.env.NODE_ENV || 'development'}`);
});
```

### `backend-api/src/app.js`

```javascript
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const authRoutes = require('./routes/auth.routes');
const booksRoutes = require('./routes/books.routes');
const usersRoutes = require('./routes/users.routes');
const prestamosRoutes = require('./routes/prestamos.routes');
const errorMiddleware = require('./middlewares/error.middleware');

const app = express();

// Middlewares básicos
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS - Permitir frontend
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:4200',
  credentials: true, // Permitir cookies
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// Sesiones
app.use(session({
  secret: process.env.SESSION_SECRET || 'biblioteca-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production', // true en HTTPS
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 horas
  }
}));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/books', booksRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/prestamos', prestamosRoutes);

// Middleware de errores (debe ir al final)
app.use(errorMiddleware);

// Ruta 404
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint no encontrado' });
});

module.exports = app;
```

### `backend-api/src/config/database.js`

```javascript
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'biblioteca_ccn',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test de conexión
pool.getConnection()
  .then(connection => {
    console.log('✅ Conexión a MySQL exitosa');
    connection.release();
  })
  .catch(err => {
    console.error('❌ Error al conectar a MySQL:', err.message);
  });

module.exports = pool;
```

### `backend-api/src/routes/auth.routes.js`

```javascript
const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { body } = require('express-validator');
const validatorMiddleware = require('../middlewares/validator.middleware');

router.post('/login', [
  body('username').trim().notEmpty().withMessage('Usuario requerido'),
  body('password').notEmpty().withMessage('Contraseña requerida'),
  validatorMiddleware
], authController.login);

router.post('/logout', authController.logout);

router.get('/check', authController.checkAuth);

router.post('/change-password', [
  body('passwordActual').notEmpty().withMessage('Contraseña actual requerida'),
  body('passwordNueva').isLength({ min: 5 }).withMessage('Nueva contraseña debe tener al menos 5 caracteres'),
  validatorMiddleware
], authController.changePassword);

module.exports = router;
```

### `backend-api/src/controllers/auth.controller.js`

```javascript
const bcrypt = require('bcryptjs');
const db = require('../config/database');

class AuthController {
  async login(req, res, next) {
    try {
      const { username, password } = req.body;

      // Buscar usuario
      const [users] = await db.query(
        'SELECT * FROM users WHERE username = ?',
        [username]
      );

      if (users.length === 0) {
        return res.status(401).json({ 
          success: false, 
          message: 'Credenciales inválidas' 
        });
      }

      const user = users[0];

      // Verificar contraseña
      const isValid = await bcrypt.compare(password, user.password);
      
      if (!isValid) {
        return res.status(401).json({ 
          success: false, 
          message: 'Credenciales inválidas' 
        });
      }

      // Crear sesión
      req.session.userId = user.id;
      req.session.username = user.username;

      res.json({
        success: true,
        user: {
          id: user.id,
          username: user.username
        }
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req, res, next) {
    try {
      req.session.destroy((err) => {
        if (err) {
          return res.status(500).json({ 
            success: false, 
            message: 'Error al cerrar sesión' 
          });
        }
        res.clearCookie('connect.sid');
        res.json({ success: true, message: 'Sesión cerrada' });
      });
    } catch (error) {
      next(error);
    }
  }

  async checkAuth(req, res) {
    if (req.session && req.session.userId) {
      res.json({
        authenticated: true,
        user: {
          id: req.session.userId,
          username: req.session.username
        }
      });
    } else {
      res.status(401).json({ authenticated: false });
    }
  }

  async changePassword(req, res, next) {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ 
          success: false, 
          message: 'No autenticado' 
        });
      }

      const { passwordActual, passwordNueva } = req.body;
      const username = req.session.username;

      // Obtener usuario
      const [users] = await db.query(
        'SELECT * FROM users WHERE username = ?',
        [username]
      );

      if (users.length === 0) {
        return res.status(404).json({ 
          success: false, 
          message: 'Usuario no encontrado' 
        });
      }

      const user = users[0];

      // Verificar contraseña actual
      const isValid = await bcrypt.compare(passwordActual, user.password);
      
      if (!isValid) {
        return res.status(401).json({ 
          success: false, 
          message: 'Contraseña actual incorrecta' 
        });
      }

      // Hash de nueva contraseña
      const hashedPassword = await bcrypt.hash(passwordNueva, 10);

      // Actualizar
      await db.query(
        'UPDATE users SET password = ? WHERE id = ?',
        [hashedPassword, user.id]
      );

      res.json({ 
        success: true, 
        message: 'Contraseña cambiada correctamente' 
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new AuthController();
```

### `backend-api/src/routes/books.routes.js`

```javascript
const express = require('express');
const router = express.Router();
const booksController = require('../controllers/books.controller');
const authMiddleware = require('../middlewares/auth.middleware');

// Todas las rutas requieren autenticación
router.use(authMiddleware);

router.get('/', booksController.getBooks);
router.get('/search', booksController.searchBooks);
router.post('/', booksController.createBook);
router.put('/:id', booksController.updateBook);
router.delete('/:id', booksController.deleteBook);

module.exports = router;
```

### `backend-api/src/controllers/books.controller.js`

```javascript
const db = require('../config/database');

class BooksController {
  async getBooks(req, res, next) {
    try {
      const offset = parseInt(req.query.offset) || 0;
      const limit = parseInt(req.query.limit) || 25;

      const [books] = await db.query(
        'SELECT * FROM books ORDER BY id DESC LIMIT ? OFFSET ?',
        [limit, offset]
      );

      res.json({ success: true, books });
    } catch (error) {
      next(error);
    }
  }

  async searchBooks(req, res, next) {
    try {
      const { filterField, filterValue, offset = 0, limit = 25 } = req.query;
      
      const allowedFields = ['id', 'titulo', 'autor'];
      if (!allowedFields.includes(filterField)) {
        return res.status(400).json({ 
          success: false, 
          error: 'Campo de filtrado no permitido' 
        });
      }

      let query, params;
      
      if (filterField === 'id') {
        query = 'SELECT * FROM books WHERE id = ? ORDER BY id DESC LIMIT ? OFFSET ?';
        params = [filterValue, parseInt(limit), parseInt(offset)];
      } else {
        query = `SELECT * FROM books WHERE ${filterField} LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?`;
        params = [`%${filterValue}%`, parseInt(limit), parseInt(offset)];
      }

      const [books] = await db.query(query, params);
      res.json({ success: true, books });
    } catch (error) {
      next(error);
    }
  }

  async createBook(req, res, next) {
    try {
      const { id, titulo, autor, estanteria, fila, caja, ejemplares } = req.body;

      // Verificar si ya existe
      const [existing] = await db.query('SELECT id FROM books WHERE id = ?', [id]);
      
      if (existing.length > 0) {
        return res.status(409).json({ 
          success: false, 
          error: 'DUPLICATE_PRIMARY_KEY',
          message: 'Ya existe un libro con ese código' 
        });
      }

      await db.query(
        `INSERT INTO books (id, titulo, autor, estanteria, fila, caja, ejemplares, prestados) 
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
        [id, titulo, autor, estanteria || '0', fila || '0', caja || '0', ejemplares]
      );

      res.status(201).json({ success: true, message: 'Libro creado' });
    } catch (error) {
      next(error);
    }
  }

  async updateBook(req, res, next) {
    try {
      const { id } = req.params;
      const { titulo, autor, estanteria, fila, caja, ejemplares } = req.body;

      // Verificar que ejemplares >= prestados
      const [book] = await db.query('SELECT prestados FROM books WHERE id = ?', [id]);
      
      if (book.length === 0) {
        return res.status(404).json({ 
          success: false, 
          error: 'Libro no encontrado' 
        });
      }

      if (ejemplares < book[0].prestados) {
        return res.status(400).json({ 
          success: false, 
          error: 'No puede reducir ejemplares por debajo de los prestados' 
        });
      }

      await db.query(
        `UPDATE books SET titulo = ?, autor = ?, estanteria = ?, fila = ?, caja = ?, ejemplares = ? 
         WHERE id = ?`,
        [titulo, autor, estanteria, fila, caja, ejemplares, id]
      );

      res.json({ success: true, message: 'Libro actualizado' });
    } catch (error) {
      next(error);
    }
  }

  async deleteBook(req, res, next) {
    try {
      const { id } = req.params;

      // Verificar si tiene préstamos
      const [prestamos] = await db.query(
        'SELECT COUNT(*) as count FROM prestamos WHERE libroId = ?',
        [id]
      );

      if (prestamos[0].count > 0) {
        return res.status(400).json({ 
          success: false, 
          message: 'No se puede eliminar libro con préstamos registrados' 
        });
      }

      await db.query('DELETE FROM books WHERE id = ?', [id]);
      res.json({ success: true, message: 'Libro eliminado' });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new BooksController();
```

### `backend-api/src/middlewares/auth.middleware.js`

```javascript
module.exports = (req, res, next) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ 
      success: false, 
      message: 'No autenticado' 
    });
  }
  next();
};
```

### `backend-api/src/middlewares/validator.middleware.js`

```javascript
const { validationResult } = require('express-validator');

module.exports = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      errors: errors.array() 
    });
  }
  
  next();
};
```

### `backend-api/src/middlewares/error.middleware.js`

```javascript
module.exports = (err, req, res, next) => {
  console.error('Error:', err);

  const status = err.status || 500;
  const message = err.message || 'Error interno del servidor';

  res.status(status).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};
```

### `backend-api/.env.example`

```env
# Servidor
NODE_ENV=production
PORT=3000
FRONTEND_URL=https://tudominio.com

# Base de datos MySQL
DB_HOST=localhost
DB_USER=tu_usuario_mysql
DB_PASSWORD=tu_password_mysql
DB_NAME=biblioteca_ccn

# Sesiones
SESSION_SECRET=cambia_este_secreto_por_uno_aleatorio_largo
```

### `backend-api/package.json` - Scripts

```json
{
  "name": "biblioteca-api",
  "version": "1.0.0",
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js",
    "setup-db": "node scripts/setup-database.js"
  }
}
```

---

## 💾 PARTE 2: MIGRAR BASE DE DATOS A MYSQL

### Paso 2.1: Script de migración SQLite → MySQL

Crear `backend-api/scripts/migrate-sqlite-to-mysql.js`:

```javascript
const sqlite3 = require('sqlite3').verbose();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function migrate() {
  // Conectar a SQLite
  const sqliteDb = new sqlite3.Database('../data/app.db');
  
  // Conectar a MySQL
  const mysqlConn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  console.log('🔄 Iniciando migración...');

  try {
    // Migrar users
    sqliteDb.all('SELECT * FROM users', async (err, users) => {
      if (err) throw err;
      
      for (const user of users) {
        // Re-hashear contraseña si está en texto plano
        const hashedPassword = user.password.startsWith('$2') 
          ? user.password 
          : await bcrypt.hash(user.password, 10);
        
        await mysqlConn.query(
          'INSERT INTO users (id, username, password) VALUES (?, ?, ?)',
          [user.id, user.username, hashedPassword]
        );
      }
      console.log(`✅ ${users.length} usuarios migrados`);
    });

    // Migrar books
    sqliteDb.all('SELECT * FROM books', async (err, books) => {
      if (err) throw err;
      
      for (const book of books) {
        await mysqlConn.query(
          `INSERT INTO books (id, titulo, autor, estanteria, fila, caja, ejemplares, prestados) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [book.id, book.titulo, book.autor, book.estanteria, book.fila, book.caja, book.ejemplares, book.prestados]
        );
      }
      console.log(`✅ ${books.length} libros migrados`);
    });

    // Migrar usuarios
    sqliteDb.all('SELECT * FROM usuarios', async (err, usuarios) => {
      if (err) throw err;
      
      for (const usuario of usuarios) {
        await mysqlConn.query(
          `INSERT INTO usuarios (id, nombres, apellidos, cedula, profesion, lugarTrabajo, tipoUsuario, edad, direccion, canton, celular, correo) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [usuario.id, usuario.nombres, usuario.apellidos, usuario.cedula, usuario.profesion, usuario.lugarTrabajo, usuario.tipoUsuario, usuario.edad, usuario.direccion, usuario.canton, usuario.celular, usuario.correo]
        );
      }
      console.log(`✅ ${usuarios.length} usuarios de biblioteca migrados`);
    });

    // Migrar prestamos
    sqliteDb.all('SELECT * FROM prestamos', async (err, prestamos) => {
      if (err) throw err;
      
      for (const prestamo of prestamos) {
        await mysqlConn.query(
          `INSERT INTO prestamos (id, usuarioId, libroId, fechaPrestamo, fechaDevolucion) 
           VALUES (?, ?, ?, ?, ?)`,
          [prestamo.id, prestamo.usuarioId, prestamo.libroId, prestamo.fechaPrestamo, prestamo.fechaDevolucion]
        );
      }
      console.log(`✅ ${prestamos.length} préstamos migrados`);
    });

  } catch (error) {
    console.error('❌ Error en migración:', error);
  } finally {
    sqliteDb.close();
    await mysqlConn.end();
    console.log('🎉 Migración completada');
  }
}

migrate();
```

### Paso 2.2: Script SQL para crear schema MySQL

Crear `backend-api/scripts/schema.sql`:

```sql
-- Crear base de datos
CREATE DATABASE IF NOT EXISTS biblioteca_ccn CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE biblioteca_ccn;

-- Tabla users
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Tabla books
CREATE TABLE IF NOT EXISTS books (
  id INT PRIMARY KEY,
  titulo VARCHAR(255) NOT NULL,
  autor VARCHAR(255) NOT NULL,
  estanteria VARCHAR(50),
  fila VARCHAR(50),
  caja VARCHAR(50),
  ejemplares INT NOT NULL DEFAULT 1,
  prestados INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_titulo (titulo),
  INDEX idx_autor (autor)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Tabla usuarios
CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombres VARCHAR(100) NOT NULL,
  apellidos VARCHAR(100) NOT NULL,
  cedula VARCHAR(20) NOT NULL,
  profesion VARCHAR(100),
  lugarTrabajo VARCHAR(150),
  tipoUsuario INT,
  edad INT,
  direccion VARCHAR(200),
  canton VARCHAR(100),
  celular VARCHAR(20),
  correo VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_cedula (cedula),
  INDEX idx_apellidos (apellidos)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Tabla prestamos
CREATE TABLE IF NOT EXISTS prestamos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuarioId INT NOT NULL,
  libroId INT NOT NULL,
  fechaPrestamo DATE NOT NULL,
  fechaDevolucion DATE NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (usuarioId) REFERENCES usuarios(id),
  FOREIGN KEY (libroId) REFERENCES books(id),
  INDEX idx_usuario (usuarioId),
  INDEX idx_libro (libroId),
  INDEX idx_fecha_devolucion (fechaDevolucion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Triggers para mantener contador de prestados
DELIMITER $$

CREATE TRIGGER trg_prestamo_insert AFTER INSERT ON prestamos
FOR EACH ROW
BEGIN
  UPDATE books SET prestados = prestados + 1 WHERE id = NEW.libroId;
END$$

CREATE TRIGGER trg_prestamo_delete AFTER DELETE ON prestamos
FOR EACH ROW
BEGIN
  UPDATE books SET prestados = prestados - 1 WHERE id = OLD.libroId;
END$$

CREATE TRIGGER trg_prestamo_devuelto AFTER UPDATE ON prestamos
FOR EACH ROW
BEGIN
  IF NEW.fechaDevolucion IS NOT NULL AND OLD.fechaDevolucion IS NULL THEN
    UPDATE books SET prestados = prestados - 1 WHERE id = NEW.libroId;
  END IF;
END$$

CREATE TRIGGER trg_prestamo_update AFTER UPDATE ON prestamos
FOR EACH ROW
BEGIN
  IF NEW.libroId != OLD.libroId THEN
    UPDATE books SET prestados = prestados - 1 WHERE id = OLD.libroId;
    UPDATE books SET prestados = prestados + 1 WHERE id = NEW.libroId;
  END IF;
END$$

DELIMITER ;

-- Insertar usuario admin por defecto (contraseña: admin)
INSERT INTO users (username, password) VALUES ('admin', '$2a$10$CwTycUXWue0Thq9StjUM0uJ8.Q5V2J3qhJ1.7xGGMBVqG3xI6V/f6')
ON DUPLICATE KEY UPDATE username = username;
```

---

## 🎨 PARTE 3: ADAPTAR FRONTEND PARA CONSUMIR API REST

### Paso 3.1: Crear servicio HTTP para API

Crear `src/app/services/api.service.ts`:

```typescript
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl = environment.apiUrl;
  private authSubject = new BehaviorSubject<boolean>(false);
  public isAuthenticated$ = this.authSubject.asObservable();

  constructor(private http: HttpClient) {
    this.checkAuth();
  }

  // AUTH
  login(username: string, password: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/auth/login`, { username, password }, { withCredentials: true })
      .pipe(
        tap((response: any) => {
          if (response.success) {
            this.authSubject.next(true);
            localStorage.setItem('user', JSON.stringify(response.user));
          }
        }),
        catchError(this.handleError)
      );
  }

  logout(): Observable<any> {
    return this.http.post(`${this.baseUrl}/auth/logout`, {}, { withCredentials: true })
      .pipe(
        tap(() => {
          this.authSubject.next(false);
          localStorage.removeItem('user');
        }),
        catchError(this.handleError)
      );
  }

  checkAuth(): void {
    this.http.get(`${this.baseUrl}/auth/check`, { withCredentials: true })
      .subscribe({
        next: (response: any) => {
          this.authSubject.next(response.authenticated);
        },
        error: () => {
          this.authSubject.next(false);
        }
      });
  }

  changePassword(passwordActual: string, passwordNueva: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/auth/change-password`, 
      { passwordActual, passwordNueva }, 
      { withCredentials: true }
    ).pipe(catchError(this.handleError));
  }

  // BOOKS
  getBooks(offset: number, limit: number): Observable<any> {
    const params = new HttpParams()
      .set('offset', offset.toString())
      .set('limit', limit.toString());

    return this.http.get(`${this.baseUrl}/books`, { params, withCredentials: true })
      .pipe(catchError(this.handleError));
  }

  searchBooks(offset: number, limit: number, filterField: string, filterValue: string): Observable<any> {
    const params = new HttpParams()
      .set('offset', offset.toString())
      .set('limit', limit.toString())
      .set('filterField', filterField)
      .set('filterValue', filterValue);

    return this.http.get(`${this.baseUrl}/books/search`, { params, withCredentials: true })
      .pipe(catchError(this.handleError));
  }

  createBook(book: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/books`, book, { withCredentials: true })
      .pipe(catchError(this.handleError));
  }

  updateBook(book: any): Observable<any> {
    return this.http.put(`${this.baseUrl}/books/${book.id}`, book, { withCredentials: true })
      .pipe(catchError(this.handleError));
  }

  deleteBook(id: number): Observable<any> {
    return this.http.delete(`${this.baseUrl}/books/${id}`, { withCredentials: true })
      .pipe(catchError(this.handleError));
  }

  // USERS (agregar métodos similares)
  getUsers(offset: number, limit: number): Observable<any> { /* ... */ }
  createUser(user: any): Observable<any> { /* ... */ }
  updateUser(user: any): Observable<any> { /* ... */ }
  deleteUser(id: number): Observable<any> { /* ... */ }

  // PRESTAMOS (agregar métodos similares)
  getPrestamos(offset: number, limit: number): Observable<any> { /* ... */ }
  createPrestamo(prestamo: any): Observable<any> { /* ... */ }
  updatePrestamo(id: number, fechaDevolucion: string): Observable<any> { /* ... */ }
  deletePrestamo(id: number): Observable<any> { /* ... */ }

  // Manejo de errores
  private handleError(error: HttpErrorResponse) {
    let errorMessage = 'Error desconocido';
    
    if (error.error instanceof ErrorEvent) {
      // Error del cliente
      errorMessage = `Error: ${error.error.message}`;
    } else {
      // Error del servidor
      errorMessage = error.error?.message || error.error?.error || `Error ${error.status}`;
    }

    console.error('API Error:', errorMessage);
    return throwError(() => new Error(errorMessage));
  }
}
```

### Paso 3.2: Actualizar environment

`src/environments/environment.ts`:

```typescript
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api'
};
```

`src/environments/environment.prod.ts`:

```typescript
export const environment = {
  production: true,
  apiUrl: 'https://tudominio.com/api'  // Cambiar por tu dominio real
};
```

### Paso 3.3: Agregar HttpClient al app.module

```typescript
import { HttpClientModule } from '@angular/common/http';

@NgModule({
  // ...
  imports: [
    BrowserModule, 
    HttpClientModule,  // ← Agregar esto
    IonicModule.forRoot(),
    RouterModule.forRoot([], {useHash: false}),  // ← Cambiar a false
    AppRoutingModule
  ],
  // ...
})
export class AppModule {}
```

### Paso 3.4: Refactorizar login.page.ts

```typescript
import { ApiService } from '../services/api.service';

export class LoginPage implements OnInit {
  // ... resto del código

  constructor(
    private apiService: ApiService,  // ← Inyectar ApiService
    // ... otros servicios
  ) {
    this.loginForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(5)]],
      password: ['', [Validators.required, Validators.minLength(5)]],
    });
  }

  async onSubmit() {
    if (this.loginForm.valid) {
      const { username, password } = this.loginForm.value;
      
      this.apiService.login(username, password).subscribe({
        next: async (response) => {
          if (response.success) {
            const toast = await this.toastCtrl.create({
              message: 'Inicio de sesión exitoso',
              duration: 2000,
              color: 'success'
            });
            await toast.present();
            this.navCtrl.navigateRoot(['/tabs'], { replaceUrl: true });
          }
        },
        error: async (error) => {
          const toast = await this.toastCtrl.create({
            message: error.message || 'Error al iniciar sesión',
            duration: 2000,
            color: 'danger'
          });
          await toast.present();
        }
      });
    }
  }
}
```

### Paso 3.5: Refactorizar tab2.page.ts (ejemplo)

```typescript
import { ApiService } from '../services/api.service';

export class Tab2Page {
  constructor(
    private apiService: ApiService,  // ← Usar ApiService
    // ... otros servicios
  ) {
    this.loadMore();
  }

  async loadMore(event?: any) {
    if (this.loading) return;
    this.loading = true;

    this.apiService.getBooks(this.offset, this.limit).subscribe({
      next: (result) => {
        if (result.success) {
          this.books = [...this.books, ...result.books];
          this.filteredBooks = this.books;
          this.offset += this.limit;
        }
        
        this.loading = false;
        
        if (event) {
          event.target.complete();
          if (result.books.length < this.limit) {
            event.target.disabled = true;
          }
        }
      },
      error: (error) => {
        console.error('Error cargando libros:', error);
        this.loading = false;
        if (event) event.target.complete();
      }
    });
  }

  async addBook() {
    let success = await this.utils.presentModal({
      component: AddUpdateBookComponent,
      cssClass: 'add-update-modal',
      componentProps: {}
    });
    
    if (success) {
      this.offset = 0;
      this.books = [];
      this.filteredBooks = [];
      await this.loadMore();
      this.cdr.detectChanges();
    }
  }

  // Refactorizar otros métodos de forma similar...
}
```

### Paso 3.6: Refactorizar add-update-book.component.ts

```typescript
import { ApiService } from 'src/app/services/api.service';

export class AddUpdateBookComponent implements OnInit {
  constructor(
    private modalController: ModalController,
    private apiService: ApiService,  // ← Inyectar ApiService
    // ...
  ) { }

  async addBook(book: Book) {
    this.apiService.createBook(book).subscribe({
      next: async (response) => {
        if (response.success) {
          const toast = await this.toastCtrl.create({
            message: 'Libro agregado exitosamente',
            duration: 3000,
            color: 'success'
          });
          await toast.present();
          this.modalController.dismiss(true);
        }
      },
      error: async (error) => {
        const toast = await this.toastCtrl.create({
          message: error.message || 'Error al agregar el libro',
          duration: 2000,
          color: 'danger'
        });
        await toast.present();
      }
    });
  }

  async editBook(book: any) {
    this.apiService.updateBook(book).subscribe({
      next: async (response) => {
        if (response.success) {
          const toast = await this.toastCtrl.create({
            message: 'Libro editado exitosamente',
            duration: 3000,
            color: 'success'
          });
          await toast.present();
          this.modalController.dismiss(true);
        }
      },
      error: async (error) => {
        const toast = await this.toastCtrl.create({
          message: error.message || 'Error al editar el libro',
          duration: 2000,
          color: 'danger'
        });
        await toast.present();
      }
    });
  }
}
```

---

## 📦 PARTE 4: BUILD Y PREPARACIÓN PARA CPANEL

### Paso 4.1: Actualizar package.json

```json
{
  "scripts": {
    "ng": "ng",
    "start": "ng serve",
    "build": "ng build",
    "build:prod": "ng build --configuration production --base-href /",
    "watch": "ng build --watch --configuration development",
    "test": "ng test",
    "lint": "ng lint"
  }
}
```

**Eliminar** scripts relacionados con Electron:
- ❌ `electron-dev`
- ❌ `postbuild` (fix-base.js)
- ❌ `dist`
- ❌ `dist:win`

### Paso 4.2: Eliminar dependencias de Electron

```bash
npm uninstall electron electron-builder electron-reload sqlite3
npm uninstall @capacitor/android @capacitor/ios @capacitor/cli @capacitor-community/sqlite
```

### Paso 4.3: Actualizar angular.json

Asegurarse que el output sea correcto:

```json
{
  "projects": {
    "app": {
      "architect": {
        "build": {
          "options": {
            "outputPath": "dist",  // ← Cambiar de 'www' a 'dist'
            // ... resto de configuración
          }
        }
      }
    }
  }
}
```

### Paso 4.4: Eliminar archivos innecesarios

Después de la migración, eliminar:
- ❌ `main.js`
- ❌ `preload.js`
- ❌ `db.js`
- ❌ `fix-base.js`
- ❌ `capacitor.config.ts`
- ❌ `ionic.config.json` (opcional)

### Paso 4.5: Generar build de producción

```bash
cd tu-proyecto-frontend
npm run build:prod
```

Esto generará la carpeta `dist/` con todos los archivos estáticos listos para subir.

---

## 🚀 PARTE 5: DESPLIEGUE EN CPANEL

### Paso 5.1: Configurar MySQL en CPanel

1. **Acceder a CPanel** → phpMyAdmin
2. **Crear nueva base de datos**: `biblioteca_ccn`
3. **Crear usuario MySQL** con todos los privilegios
4. **Importar schema**:
   - Usar el archivo `schema.sql` creado anteriormente
   - O ejecutar las queries manualmente

5. **Anotar credenciales**:
   ```
   Host: localhost
   Usuario: tu_usuario_cpanel_db
   Password: tu_password_seguro
   Base de datos: biblioteca_ccn
   ```

### Paso 5.2: Subir Backend (Node.js)

**Opción A: CPanel con Node.js App (recomendado)**

1. Acceder a CPanel → **"Setup Node.js App"**
2. Crear nueva aplicación:
   - **Node.js version**: 18.x o superior
   - **Application mode**: Production
   - **Application root**: `backend-api`
   - **Application URL**: `tudominio.com` o subdomain `api.tudominio.com`
   - **Application startup file**: `server.js`

3. Subir código del backend via FTP/File Manager a la carpeta especificada

4. Conectar por SSH y ejecutar:
   ```bash
   cd backend-api
   npm install --production
   ```

5. Configurar variables de entorno en CPanel o crear archivo `.env`:
   ```env
   NODE_ENV=production
   PORT=3000
   DB_HOST=localhost
   DB_USER=tu_usuario_mysql
   DB_PASSWORD=tu_password_mysql
   DB_NAME=biblioteca_ccn
   SESSION_SECRET=genera_un_secreto_aleatorio_muy_largo_aqui
   FRONTEND_URL=https://tudominio.com
   ```

6. Reiniciar aplicación desde CPanel

**Opción B: Si CPanel no tiene Node.js nativo**

Considerar usar subdomain con servidor Node.js externo (Heroku, Railway, Render)

### Paso 5.3: Subir Frontend

1. Acceder a **File Manager** en CPanel
2. Navegar a `public_html/` (o carpeta del dominio)
3. **Subir todo el contenido** de la carpeta `dist/` (NO la carpeta dist en sí, sino su contenido)

Estructura final en servidor:
```
public_html/
├── index.html
├── main.*.js
├── polyfills.*.js
├── runtime.*.js
├── styles.*.css
├── assets/
│   └── ...
└── .htaccess  (crear este archivo)
```

### Paso 5.4: Configurar .htaccess para SPA

Crear `public_html/.htaccess`:

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  
  # Si es un archivo o directorio existente, servirlo directamente
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  
  # Todas las demás rutas redirigir a index.html
  RewriteRule ^ index.html [L]
</IfModule>

# Habilitar compresión
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/plain text/xml text/css application/javascript application/json
</IfModule>

# Cache para assets estáticos
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType image/jpg "access plus 1 year"
  ExpiresByType image/jpeg "access plus 1 year"
  ExpiresByType image/gif "access plus 1 year"
  ExpiresByType image/png "access plus 1 year"
  ExpiresByType text/css "access plus 1 month"
  ExpiresByType application/javascript "access plus 1 month"
</IfModule>
```

### Paso 5.5: Configurar CORS en backend

Si frontend y backend están en dominios diferentes, actualizar `backend-api/src/app.js`:

```javascript
const corsOptions = {
  origin: [
    'https://tudominio.com',
    'https://www.tudominio.com',
    'http://localhost:4200'  // Solo para desarrollo
  ],
  credentials: true,
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));
```

### Paso 5.6: Configurar SSL (HTTPS)

1. En CPanel → **SSL/TLS Status**
2. Activar **AutoSSL** (Let's Encrypt gratuito)
3. O instalar certificado SSL manualmente

4. Forzar HTTPS en `.htaccess`:
```apache
# Forzar HTTPS
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

---

## ✅ CHECKLIST DE MIGRACIÓN

### Backend
- [ ] Crear proyecto backend-api con Express
- [ ] Implementar rutas y controllers
- [ ] Configurar conexión MySQL
- [ ] Crear schema en MySQL (schema.sql)
- [ ] Migrar datos de SQLite a MySQL
- [ ] Implementar autenticación con sesiones
- [ ] Configurar CORS correctamente
- [ ] Agregar middlewares de seguridad
- [ ] Crear archivo .env con credenciales
- [ ] Testear todos los endpoints localmente
- [ ] Subir código a CPanel
- [ ] Instalar dependencias en servidor
- [ ] Configurar variables de entorno en producción
- [ ] Verificar logs del servidor

### Frontend
- [ ] Instalar HttpClientModule
- [ ] Crear ApiService con métodos HTTP
- [ ] Configurar environments (dev y prod)
- [ ] Refactorizar login.page.ts
- [ ] Refactorizar tab1.page.ts (Préstamos)
- [ ] Refactorizar tab2.page.ts (Libros)
- [ ] Refactorizar tab3.page.ts (Usuarios)
- [ ] Refactorizar config.page.ts
- [ ] Refactorizar todos los modales
- [ ] Eliminar referencias a window.electronAPI
- [ ] Cambiar useHash: false en router
- [ ] Actualizar package.json (eliminar scripts Electron)
- [ ] Eliminar dependencias de Electron
- [ ] Eliminar archivos: main.js, preload.js, db.js, fix-base.js
- [ ] Generar build de producción
- [ ] Subir dist/ a public_html
- [ ] Crear .htaccess
- [ ] Verificar que carga correctamente

### Base de Datos
- [ ] Crear base de datos MySQL en CPanel
- [ ] Ejecutar schema.sql
- [ ] Migrar datos de SQLite
- [ ] Verificar triggers funcionan
- [ ] Crear usuario admin
- [ ] Backup de base de datos

### Testing
- [ ] Probar login
- [ ] Probar CRUD de libros
- [ ] Probar CRUD de usuarios
- [ ] Probar CRUD de préstamos
- [ ] Verificar búsquedas
- [ ] Probar cambio de contraseña
- [ ] Verificar sesiones persisten
- [ ] Probar cierre de sesión
- [ ] Verificar responsive design
- [ ] Test en diferentes navegadores

---

## ⚠️ CONSIDERACIONES IMPORTANTES

### 1. **Sesiones vs JWT**

Actualmente uso sesiones con `express-session`. Para mejor escalabilidad considera JWT:

```bash
npm install jsonwebtoken
```

### 2. **Rate Limiting**

Agregar protección contra abuso:

```bash
npm install express-rate-limit
```

```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100 // límite de 100 requests
});

app.use('/api/', limiter);
```

### 3. **Helmet para seguridad**

```bash
npm install helmet
```

```javascript
const helmet = require('helmet');
app.use(helmet());
```

### 4. **Logs en producción**

```bash
npm install morgan
```

```javascript
const morgan = require('morgan');
app.use(morgan('combined'));
```

### 5. **Variables de Entorno en CPanel**

Si no puedes crear archivo `.env`, configurar desde CPanel:
- Setup Node.js App → Environment Variables

### 6. **Backup automático**

Configurar cron job en CPanel para backup diario de MySQL:
```bash
0 2 * * * mysqldump -u usuario -p'password' biblioteca_ccn > /home/usuario/backups/biblioteca_$(date +\%Y\%m\%d).sql
```

### 7. **Monitoreo**

Considerar usar PM2 para mantener Node.js corriendo:
```bash
npm install -g pm2
pm2 start server.js --name biblioteca-api
pm2 startup
pm2 save
```

---

## 📊 COMPARACIÓN: ANTES vs DESPUÉS

| Característica | Electron (Antes) | Web (Después) |
|----------------|------------------|---------------|
| **Plataforma** | Solo Windows | Multiplataforma (navegador) |
| **Instalación** | Descarga de .exe | Solo URL |
| **Actualizaciones** | Manual por usuario | Instantánea en servidor |
| **Base de datos** | SQLite local | MySQL centralizado |
| **Acceso** | 1 PC a la vez | Múltiples usuarios simultáneos |
| **Backups** | Manual | Automático en servidor |
| **Escalabilidad** | Limitada | Alta |
| **Costos** | $0 (local) | Hosting ~$5-20/mes |

---

## 🎯 PRÓXIMOS PASOS RECOMENDADOS

1. **Implementar backend completo** (~3-5 días)
2. **Migrar datos a MySQL** (~1 día)
3. **Refactorizar frontend** (~2-3 días)
4. **Testing exhaustivo** (~1-2 días)
5. **Deploy en CPanel** (~1 día)
6. **Configurar SSL y seguridad** (~1 día)

**Total estimado**: 8-12 días de trabajo

---

## 📚 RECURSOS ÚTILES

- **Express.js**: https://expressjs.com/
- **MySQL con Node.js**: https://github.com/mysqljs/mysql
- **Angular HttpClient**: https://angular.io/guide/http
- **CPanel Node.js**: https://docs.cpanel.net/knowledge-base/web-services/how-to-install-a-node.js-application/
- **PM2 Process Manager**: https://pm2.keymetrics.io/

---

**Documento creado**: 24 de Noviembre, 2025  
**Autor**: Plan de migración Biblioteca CCN Tungurahua  
**Versión**: 1.0

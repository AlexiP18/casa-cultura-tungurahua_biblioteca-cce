# 🌐 API REST - Biblioteca CCN Tungurahua

API REST construida con Node.js + Express + MySQL para el sistema de gestión bibliotecaria.

## 📋 Requisitos

- Node.js 18+ o superior
- MySQL 5.7+ o MariaDB 10+
- npm o yarn

## 🚀 Instalación

1. **Instalar dependencias**
```bash
cd server
npm install
```

2. **Configurar variables de entorno**
```bash
cp .env.example .env
```

Editar `.env` con tus credenciales de MySQL:
```env
DB_HOST=localhost
DB_USER=tu_usuario
DB_PASSWORD=tu_password
DB_NAME=biblioteca_ccn
JWT_SECRET=genera_una_clave_segura_aqui
```

3. **Crear base de datos en MySQL**
```sql
CREATE DATABASE biblioteca_ccn CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## 🏃 Ejecutar

### Modo desarrollo (con nodemon)
```bash
npm run dev
```

### Modo producción
```bash
npm start
```

El servidor se iniciará en `http://localhost:3000`

## 📡 Endpoints

### Autenticación

#### POST `/api/auth/login`
Login de usuario
```json
{
  "username": "admin",
  "password": "admin"
}
```

**Respuesta exitosa:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "username": "admin"
  }
}
```

#### POST `/api/auth/change-password`
Cambiar contraseña (requiere autenticación)
```json
{
  "currentPassword": "admin",
  "newPassword": "nueva_contraseña"
}
```

Headers requeridos:
```
Authorization: Bearer <token>
```

### Libros

**Todos los endpoints requieren autenticación (header Authorization: Bearer <token>)**

#### GET `/api/books?offset=0&limit=25`
Obtener lista de libros paginada

#### GET `/api/books/search?field=titulo&value=quijote&offset=0&limit=25`
Buscar libros por campo (id, titulo, autor)

#### POST `/api/books`
Crear libro
```json
{
  "id": 123,
  "titulo": "Don Quijote",
  "autor": "Cervantes",
  "estanteria": "A1",
  "fila": "2",
  "caja": "5",
  "ejemplares": 3
}
```

#### PUT `/api/books/:id`
Actualizar libro

#### DELETE `/api/books/:id`
Eliminar libro

### Usuarios

#### GET `/api/users?offset=0&limit=25`
Obtener lista de usuarios

#### GET `/api/users/search?field=cedula&value=1234567890`
Buscar usuarios

#### POST `/api/users`
Crear usuario
```json
{
  "nombres": "Juan",
  "apellidos": "Pérez",
  "cedula": "1234567890",
  "profesion": "Ingeniero",
  "lugarTrabajo": "Empresa XYZ",
  "tipoUsuario": 1,
  "edad": 30,
  "direccion": "Calle Principal 123",
  "canton": "Ambato",
  "celular": "0987654321",
  "correo": "juan@example.com"
}
```

#### PUT `/api/users/:id`
Actualizar usuario

#### DELETE `/api/users/:id`
Eliminar usuario

### Préstamos

#### GET `/api/prestamos?offset=0&limit=25`
Obtener lista de préstamos

#### GET `/api/prestamos/search?field=cedula&value=1234567890`
Buscar préstamos

#### POST `/api/prestamos`
Crear préstamo
```json
{
  "usuarioId": 1,
  "libroId": 123,
  "fechaPrestamo": "2025-11-24"
}
```

#### PUT `/api/prestamos/:id`
Finalizar préstamo (marcar devolución)
```json
{
  "fechaDevolucion": "2025-12-01"
}
```

#### DELETE `/api/prestamos/:id`
Eliminar préstamo

## 🔒 Seguridad

- ✅ Contraseñas hasheadas con bcrypt
- ✅ Autenticación JWT
- ✅ Rate limiting (100 req/15min general, 10 req/15min para login)
- ✅ Helmet para headers de seguridad
- ✅ CORS configurado
- ✅ Validación de inputs con express-validator
- ✅ Protección contra inyección SQL (prepared statements)

## 🗄️ Base de Datos

El servidor crea automáticamente:
- Tablas (users, books, usuarios, prestamos)
- Triggers para mantener contadores de préstamos
- Usuario admin por defecto (username: admin, password: admin)

**⚠️ IMPORTANTE:** Cambiar la contraseña del admin después del primer login.

## 📦 Deploy en CPanel

Ver archivo `DEPLOY_CPANEL.md` para instrucciones de deploy.

## 🐛 Troubleshooting

### Error de conexión a MySQL
- Verificar credenciales en `.env`
- Verificar que MySQL esté corriendo
- Verificar permisos del usuario MySQL

### Error "JWT secret not configured"
- Configurar `JWT_SECRET` en `.env` con una cadena segura

### Error "CORS blocked"
- Configurar `CORS_ORIGIN` en `.env` con la URL del frontend

## 📝 Logs

Los logs se muestran en consola:
- Modo desarrollo: formato detallado
- Modo producción: formato combinado

## 🔧 Variables de Entorno

| Variable | Descripción | Default |
|----------|-------------|---------|
| PORT | Puerto del servidor | 3000 |
| NODE_ENV | Entorno (development/production) | development |
| DB_HOST | Host de MySQL | localhost |
| DB_USER | Usuario de MySQL | - |
| DB_PASSWORD | Contraseña de MySQL | - |
| DB_NAME | Nombre de base de datos | biblioteca_ccn |
| DB_PORT | Puerto de MySQL | 3306 |
| JWT_SECRET | Clave secreta para JWT | - |
| JWT_EXPIRES_IN | Expiración del token | 24h |
| CORS_ORIGIN | Origen permitido para CORS | * |
| MAX_LOGIN_ATTEMPTS | Intentos máximos de login | 5 |
| LOCKOUT_TIME_MINUTES | Tiempo de bloqueo tras fallos | 5 |

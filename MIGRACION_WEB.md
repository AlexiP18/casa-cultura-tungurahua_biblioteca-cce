# 📚 BIBLIOTECA CCN TUNGURAHUA - GUÍA RÁPIDA DE MIGRACIÓN WEB

## 🎯 RESUMEN DE CAMBIOS

La aplicación ha sido migrada de **Electron (escritorio)** a una **aplicación web completa** que puede desplegarse en cualquier hosting con CPanel.

### Arquitectura Anterior (Electron)
```
┌─────────────────────┐
│   Electron App      │
│  ┌──────────────┐   │
│  │   Angular    │   │
│  │  (Frontend)  │   │
│  └──────────────┘   │
│  ┌──────────────┐   │
│  │   SQLite     │   │
│  │  (Backend)   │   │
│  └──────────────┘   │
└─────────────────────┘
```

### Arquitectura Nueva (Web)
```
┌─────────────────┐         ┌──────────────────┐
│   Angular SPA   │  HTTP   │   Express API    │
│   (Frontend)    │ ◄─────► │    (Backend)     │
│  Static Files   │         │   + MySQL DB     │
└─────────────────┘         └──────────────────┘
      CPanel                      CPanel
```

---

## 📦 QUÉ SE CREÓ/MODIFICÓ

### ✅ Archivos Nuevos Creados

#### Backend (carpeta `/server`)
- `server/package.json` - Dependencias del servidor
- `server/server.js` - Servidor Express principal
- `server/database.js` - Conexión y configuración MySQL
- `server/.env.example` - Plantilla de variables de entorno
- `server/routes/auth.js` - Rutas de autenticación
- `server/routes/books.js` - API REST de libros
- `server/routes/users.js` - API REST de usuarios
- `server/routes/prestamos.js` - API REST de préstamos
- `server/middleware/auth.js` - Middleware de autenticación JWT
- `server/middleware/validate.js` - Validación de inputs
- `server/README.md` - Documentación del servidor

#### Frontend (modificaciones)
- `src/app/services/api.service.ts` - Servicio HTTP para consumir API
- `src/app/interceptors/auth.interceptor.ts` - Interceptor para manejar tokens
- `src/electron-api-adapter.ts` - Adaptador de compatibilidad
- `src/types/electron.d.ts` - Tipos TypeScript

#### Documentación
- `DEPLOY_CPANEL.md` - Guía completa de deploy en CPanel
- `MIGRACION_WEB.md` - Este archivo

### 🔄 Archivos Modificados
- `src/app/app.module.ts` - Agregado HttpClientModule y interceptor
- `src/app/login/login.page.ts` - Usa ApiService en lugar de Electron
- `src/app/config/config.page.ts` - Adaptado para web
- `src/environments/environment.ts` - Agregada URL de API
- `src/environments/environment.prod.ts` - URL de producción
- `package.json` - Scripts actualizados para web

---

## 🚀 INICIO RÁPIDO LOCAL

### 1. Instalar Dependencias

#### Frontend
```bash
npm install
```

#### Backend
```bash
cd server
npm install
```

### 2. Configurar Base de Datos

#### Crear base de datos MySQL local
```sql
CREATE DATABASE biblioteca_ccn;
```

#### Configurar variables de entorno
```bash
cd server
cp .env.example .env
```

Editar `server/.env`:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=biblioteca_ccn
JWT_SECRET=genera_una_clave_segura_aqui
CORS_ORIGIN=http://localhost:4200
```

### 3. Iniciar Aplicación

#### Terminal 1 - Backend
```bash
cd server
npm run dev
```

El servidor se iniciará en `http://localhost:3000`

#### Terminal 2 - Frontend
```bash
npm run dev
```

La aplicación se abrirá en `http://localhost:4200`

### 4. Login
- Usuario: `admin`
- Password: `admin`

---

## 📝 DIFERENCIAS CLAVE

### Base de Datos
| Antes (Electron) | Ahora (Web) |
|-----------------|-------------|
| SQLite (archivo local) | MySQL (servidor) |
| Sin triggers automáticos | Triggers implementados |
| Usuario admin sin hash | Password con bcrypt |

### Autenticación
| Antes (Electron) | Ahora (Web) |
|-----------------|-------------|
| Sin tokens | JWT tokens |
| Sin expiración | Expira en 24h (configurable) |
| Sin rate limiting | Rate limiting implementado |

### API
| Antes (Electron) | Ahora (Web) |
|-----------------|-------------|
| IPC (Inter-Process Communication) | REST API HTTP |
| `window.electronAPI.method()` | `ApiService.method()` |
| Sin CORS | CORS configurado |

---

## 🔒 SEGURIDAD MEJORADA

✅ **Contraseñas hasheadas** con bcrypt  
✅ **JWT para autenticación** (tokens con expiración)  
✅ **Rate limiting** (previene fuerza bruta)  
✅ **Helmet** para headers de seguridad  
✅ **Validación de inputs** con express-validator  
✅ **Prepared statements** (previene SQL injection)  
✅ **HTTPS** obligatorio en producción  

---

## 🛠️ COMANDOS ÚTILES

### Desarrollo
```bash
# Frontend con hot-reload
npm run dev

# Backend con nodemon
npm run dev:server

# Ambos en terminales separadas
```

### Producción
```bash
# Compilar frontend
npm run build:web

# Los archivos estarán en www/

# Iniciar servidor
npm run start:server
```

### Tests
```bash
# Verificar que el servidor esté corriendo
curl http://localhost:3000/api/health

# Debería responder:
# {"success":true,"message":"API funcionando correctamente"}
```

---

## 📚 PRÓXIMOS PASOS

### Para Desarrollo Local
1. ✅ Instalar dependencias (frontend y backend)
2. ✅ Configurar MySQL local
3. ✅ Configurar variables de entorno
4. ✅ Iniciar backend y frontend
5. ✅ Probar funcionalidades

### Para Deploy en CPanel
1. ✅ Leer `DEPLOY_CPANEL.md` completo
2. ✅ Crear base de datos MySQL en CPanel
3. ✅ Compilar frontend (`npm run build:web`)
4. ✅ Configurar variables de entorno de producción
5. ✅ Subir archivos al servidor
6. ✅ Configurar aplicación Node.js en CPanel
7. ✅ Configurar .htaccess
8. ✅ Activar SSL/HTTPS
9. ✅ Probar todo
10. ✅ Cambiar contraseña admin

---

## 🆘 SOPORTE Y TROUBLESHOOTING

### Frontend no se conecta al backend
```bash
# Verificar que el backend esté corriendo
curl http://localhost:3000/api/health

# Verificar la URL en environment.ts
# Debe ser: http://localhost:3000/api
```

### Error de CORS
```env
# En server/.env, configurar:
CORS_ORIGIN=http://localhost:4200

# Para desarrollo local
```

### Error "Cannot connect to database"
```bash
# Verificar MySQL esté corriendo
mysql -u root -p

# Verificar credenciales en server/.env
```

### Token expirado constantemente
```env
# En server/.env, aumentar tiempo:
JWT_EXPIRES_IN=7d  # 7 días en lugar de 24h
```

---

## 📖 DOCUMENTACIÓN ADICIONAL

- **API REST**: Ver `server/README.md`
- **Deploy CPanel**: Ver `DEPLOY_CPANEL.md`
- **Plan de Mejoras**: Ver `PLAN_DE_MEJORAS.md`

---

## ✨ FUNCIONALIDADES MANTENIDAS

✅ Gestión completa de libros  
✅ Gestión completa de usuarios  
✅ Gestión completa de préstamos  
✅ Búsquedas avanzadas  
✅ Paginación infinita  
✅ Validaciones de negocio  
✅ Triggers automáticos  
✅ Cambio de contraseña  

## 🚫 FUNCIONALIDADES REMOVIDAS (no aplicables en web)

❌ Export/Import de base de datos (usar backups de MySQL del hosting)  
❌ Ventana de escritorio (ahora es navegador)  
❌ Instalador Windows (ahora es URL web)  

---

## 🎉 BENEFICIOS DE LA MIGRACIÓN

✅ **Acceso desde cualquier dispositivo** (PC, tablet, móvil)  
✅ **Múltiples usuarios concurrentes** posibles  
✅ **Backups automáticos** del hosting  
✅ **Actualizaciones centralizadas** (solo en servidor)  
✅ **Mayor seguridad** con JWT y HTTPS  
✅ **Escalable** para más usuarios en el futuro  
✅ **Sin instalación** para usuarios  
✅ **Acceso remoto** desde cualquier lugar  

---

**Migrado el**: 24 de Noviembre, 2025  
**Versión Web**: 1.0.0  
**Compatible con**: CPanel, hosting compartido con Node.js y MySQL

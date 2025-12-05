# 📦 GUÍA DE DEPLOY EN CPANEL

Instrucciones paso a paso para desplegar la aplicación Biblioteca CCN Tungurahua en un hosting con CPanel.

---

## 📋 REQUISITOS PREVIOS

### En tu hosting CPanel necesitas:
- ✅ Node.js instalado (versión 18+ recomendada)
- ✅ MySQL database disponible
- ✅ Acceso SSH (recomendado pero opcional)
- ✅ Espacio en disco: mínimo 500MB

### Verifica tu CPanel:
1. Ingresar a CPanel
2. Buscar **"Setup Node.js App"** o **"Node.js Selector"**
3. Buscar **"MySQL Databases"**
4. Buscar **"Terminal"** (para acceso SSH)

---

## 🗄️ PASO 1: CONFIGURAR BASE DE DATOS MYSQL

### 1.1 Crear Base de Datos
1. En CPanel, ir a **"MySQL Databases"**
2. Crear nueva base de datos:
   - Nombre: `biblioteca_ccn` (o el que prefieras)
   - Click en **"Create Database"**

### 1.2 Crear Usuario MySQL
1. En la misma sección, crear usuario:
   - Username: `biblioteca_user`
   - Password: **Genera una contraseña segura**
   - Click en **"Create User"**

### 1.3 Asignar Permisos
1. Ir a **"Add User To Database"**
2. Seleccionar usuario y base de datos
3. Marcar **"ALL PRIVILEGES"**
4. Click en **"Make Changes"**

### 1.4 Anotar Credenciales
```
DB_HOST: localhost (o el que te proporcione el hosting)
DB_USER: nombre_usuario_completo (ej: miusuario_biblioteca_user)
DB_PASSWORD: tu_password_seguro
DB_NAME: nombre_bd_completo (ej: miusuario_biblioteca_ccn)
DB_PORT: 3306
```

---

## 📁 PASO 2: PREPARAR ARCHIVOS LOCALMENTE

### 2.1 Compilar Frontend
En tu computadora local, en la carpeta raíz del proyecto:

```bash
# Instalar dependencias si no lo has hecho
npm install

# Compilar frontend para producción
npm run build
```

Esto creará la carpeta `www/` con los archivos estáticos.

### 2.2 Preparar Backend
```bash
cd server

# Instalar dependencias
npm install

# Crear archivo .env (NO subir .env.example)
```

Editar `server/.env` con las credenciales de tu base de datos:
```env
PORT=3000
NODE_ENV=production

# Credenciales de MySQL de CPanel
DB_HOST=localhost
DB_USER=miusuario_biblioteca_user
DB_PASSWORD=tu_password_aqui
DB_NAME=miusuario_biblioteca_ccn
DB_PORT=3306

# JWT Secret (genera uno seguro)
JWT_SECRET=cambia_esto_por_algo_muy_seguro_y_aleatorio_32_caracteres_minimo

# CORS - tu dominio real
CORS_ORIGIN=https://tudominio.com

MAX_LOGIN_ATTEMPTS=5
LOCKOUT_TIME_MINUTES=5
```

### 2.3 Actualizar environment.prod.ts
Editar `src/environments/environment.prod.ts`:
```typescript
export const environment = {
  production: true,
  apiUrl: 'https://tudominio.com/api'  // Tu URL real
};
```

Recompilar frontend después de este cambio:
```bash
npm run build
```

---

## ⬆️ PASO 3: SUBIR ARCHIVOS A CPANEL

### Opción A: Usando File Manager (Más Simple)

1. **Comprimir archivos localmente**
   - Comprimir carpeta `server/` completa → `server.zip`
   - Comprimir carpeta `www/` completa → `www.zip`

2. **Subir a CPanel**
   - Ir a **"File Manager"**
   - Navegar a `public_html/` (o la carpeta que uses)
   - Subir ambos ZIP
   - Extraer los archivos

3. **Estructura final en servidor:**
```
public_html/
├── api/              (aquí va el contenido de server/)
│   ├── database.js
│   ├── server.js
│   ├── package.json
│   ├── .env
│   ├── routes/
│   └── middleware/
├── index.html        (del build de www/)
├── assets/
├── main.js
└── ... (otros archivos de www/)
```

### Opción B: Usando SSH/SCP (Más Avanzado)

```bash
# Desde tu computadora local
scp -r server/ usuario@tudominio.com:~/public_html/api/
scp -r www/* usuario@tudominio.com:~/public_html/
```

---

## ⚙️ PASO 4: CONFIGURAR NODE.JS EN CPANEL

### 4.1 Crear Aplicación Node.js
1. En CPanel, ir a **"Setup Node.js App"**
2. Click en **"Create Application"**
3. Configurar:
   - **Node.js version**: 18.x o superior
   - **Application mode**: Production
   - **Application root**: `api` (o donde pusiste el servidor)
   - **Application URL**: `api` (o subdominio)
   - **Application startup file**: `server.js`
   - **Environment variables**: Agregar desde tu `.env`

4. Click en **"Create"**

### 4.2 Configurar Variables de Entorno
Si no puedes subir el `.env`, agregar manualmente en CPanel:
```
PORT=3000
NODE_ENV=production
DB_HOST=localhost
DB_USER=tu_usuario
DB_PASSWORD=tu_password
DB_NAME=tu_database
JWT_SECRET=tu_secret_seguro
CORS_ORIGIN=https://tudominio.com
```

### 4.3 Instalar Dependencias
1. En la misma pantalla de "Setup Node.js App"
2. Click en **"Run NPM Install"**
3. Esperar a que termine (puede tomar varios minutos)

### 4.4 Iniciar Aplicación
1. Click en **"Restart"** o **"Start App"**
2. Verificar que el estado sea **"Running"**

---

## 🌐 PASO 5: CONFIGURAR .HTACCESS

### 5.1 Crear .htaccess en public_html
Esto redirige las peticiones API al servidor Node.js y el resto al frontend:

```apache
# En public_html/.htaccess

RewriteEngine On

# Redirigir peticiones /api al servidor Node.js
RewriteCond %{REQUEST_URI} ^/api
RewriteRule ^api/(.*) http://localhost:3000/api/$1 [P,L]

# Para el frontend (SPA - Single Page Application)
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteCond %{REQUEST_URI} !^/api
RewriteRule ^ index.html [L]

# CORS headers
<IfModule mod_headers.c>
    Header set Access-Control-Allow-Origin "*"
    Header set Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS"
    Header set Access-Control-Allow-Headers "Content-Type, Authorization"
</IfModule>
```

### 5.2 Alternativa: Usar Proxy Reverso
Si tu hosting tiene configurado Node.js con puerto específico:

```apache
RewriteEngine On
RewriteCond %{REQUEST_URI} ^/api
RewriteRule ^api/(.*) http://localhost:PUERTO_ASIGNADO/api/$1 [P,L]
```

---

## 🔒 PASO 6: CONFIGURAR SSL (HTTPS)

### 6.1 Activar SSL en CPanel
1. Ir a **"SSL/TLS Status"**
2. Seleccionar tu dominio
3. Click en **"Run AutoSSL"**
4. Esperar a que se genere el certificado

### 6.2 Forzar HTTPS
Agregar al inicio de `.htaccess`:
```apache
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

---

## ✅ PASO 7: VERIFICAR INSTALACIÓN

### 7.1 Verificar Backend
```
https://tudominio.com/api/health
```

Deberías ver:
```json
{
  "success": true,
  "message": "API funcionando correctamente",
  "timestamp": "2025-11-24T..."
}
```

### 7.2 Verificar Frontend
```
https://tudominio.com
```

Deberías ver la pantalla de login.

### 7.3 Probar Login
- Usuario: `admin`
- Password: `admin`

**⚠️ IMPORTANTE**: Cambiar la contraseña del admin inmediatamente después del primer login.

---

## 🐛 TROUBLESHOOTING

### Problema: "Cannot connect to API"
**Solución**:
1. Verificar que la app Node.js esté running en CPanel
2. Verificar logs en CPanel → Node.js App → View Logs
3. Verificar que `environment.prod.ts` tenga la URL correcta
4. Verificar `.htaccess` esté configurado correctamente

### Problema: "Database connection error"
**Solución**:
1. Verificar credenciales en `.env` o variables de entorno
2. Verificar que el usuario MySQL tenga permisos
3. Intentar conectar manualmente desde terminal:
```bash
mysql -u usuario -p -h localhost nombre_bd
```

### Problema: "CORS error"
**Solución**:
1. Verificar `CORS_ORIGIN` en `.env` del servidor
2. Verificar headers en `.htaccess`
3. Limpiar caché del navegador

### Problema: "404 en rutas del frontend"
**Solución**:
1. Verificar que `.htaccess` tenga las reglas de rewrite para SPA
2. Verificar que todos los archivos de `www/` se hayan subido

### Problema: "Token expired constantemente"
**Solución**:
1. Verificar que `JWT_SECRET` sea el mismo en servidor
2. Ajustar `JWT_EXPIRES_IN` en `.env` (ej: `24h`, `7d`)

### Problema: "App Node.js no inicia"
**Solución**:
1. Ver logs en CPanel
2. Verificar `package.json` tenga script start correcto
3. Verificar permisos de archivos (755 para carpetas, 644 para archivos)
4. Reinstalar dependencias con NPM Install

---

## 📊 MONITOREO Y MANTENIMIENTO

### Ver Logs del Servidor
```bash
# Si tienes SSH
cd ~/public_html/api
pm2 logs

# O desde CPanel → Node.js App → View Logs
```

### Reiniciar Aplicación
1. CPanel → Setup Node.js App
2. Click en **"Restart"**

### Actualizar Aplicación
1. Compilar nuevamente en local: `npm run build`
2. Subir archivos actualizados
3. Si hay cambios en backend:
   - Subir archivos del servidor
   - Ejecutar NPM Install si cambiaron dependencias
   - Restart app

---

## 🔐 SEGURIDAD POST-DEPLOY

### 1. Cambiar Contraseña Admin
Inmediatamente después del primer login, cambiar desde Configuración.

### 2. Cambiar JWT_SECRET
Generar uno seguro:
```bash
# En terminal
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Configurar Backups Automáticos
En CPanel → Backup Wizard → Configurar backup automático de MySQL

### 4. Monitorear Logs
Revisar logs regularmente en busca de:
- Intentos de login fallidos masivos
- Errores recurrentes
- Problemas de rendimiento

### 5. Actualizar Dependencias
Cada mes, verificar actualizaciones de seguridad:
```bash
npm audit
npm audit fix
```

---

## 📞 SOPORTE

Si encuentras problemas:
1. Revisar logs del servidor Node.js
2. Revisar console del navegador (F12)
3. Verificar error_log de Apache en CPanel
4. Contactar soporte del hosting si es problema de configuración

---

## ✨ EXTRAS: OPTIMIZACIONES

### Comprimir Respuestas
Ya implementado en el servidor con `compression`.

### Caché de Archivos Estáticos
Agregar a `.htaccess`:
```apache
<IfModule mod_expires.c>
    ExpiresActive On
    ExpiresByType image/jpg "access plus 1 year"
    ExpiresByType image/jpeg "access plus 1 year"
    ExpiresByType image/png "access plus 1 year"
    ExpiresByType text/css "access plus 1 month"
    ExpiresByType application/javascript "access plus 1 month"
</IfModule>
```

### Gzip Compression
```apache
<IfModule mod_deflate.c>
    AddOutputFilterByType DEFLATE text/html text/plain text/xml text/css application/javascript
</IfModule>
```

---

**Fecha de actualización**: 24 de Noviembre, 2025  
**Versión**: 1.0 Web Migration

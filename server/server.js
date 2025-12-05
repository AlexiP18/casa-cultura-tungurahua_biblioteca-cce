const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { testConnection, initDatabase } = require('./database');

// Importar rutas
const authRoutes = require('./routes/auth');
const booksRoutes = require('./routes/books');
const usersRoutes = require('./routes/users');
const prestamosRoutes = require('./routes/prestamos');

const app = express();
const PORT = process.env.PORT || 3000;

// ============ MIDDLEWARES ============

// Seguridad
app.use(helmet());

// CORS
const corsOptions = {
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};
app.use(cors(corsOptions));

// Rate limiting - prevenir ataques de fuerza bruta
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // límite de 100 peticiones por ventana
  message: { success: false, message: 'Demasiadas peticiones, intente más tarde' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Rate limiting más estricto para login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Demasiados intentos de login' }
});
app.use('/api/auth/login', loginLimiter);

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compresión
app.use(compression());

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// ============ RUTAS ============

// Ruta de health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'API funcionando correctamente',
    timestamp: new Date().toISOString()
  });
});

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/books', booksRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/prestamos', prestamosRoutes);

// Servir archivos estáticos del frontend (después del build)
app.use(express.static('public'));

// Ruta catch-all para SPA (enviar index.html para cualquier ruta no API)
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(__dirname + '/public/index.html');
  } else {
    res.status(404).json({
      success: false,
      message: 'Endpoint no encontrado'
    });
  }
});

// ============ MANEJO DE ERRORES ============

// Error 404 para rutas API no encontradas
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint no encontrado'
  });
});

// Manejador de errores global
app.use((err, req, res, next) => {
  console.error('Error:', err);

  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'development'
      ? err.message
      : 'Error interno del servidor',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// ============ INICIAR SERVIDOR ============

const startServer = async () => {
  try {
    // Verificar conexión a base de datos
    const isConnected = await testConnection();

    if (!isConnected) {
      console.error('❌ No se pudo conectar a la base de datos');
      process.exit(1);
    }

    // Inicializar base de datos (crear tablas, triggers, etc.)
    await initDatabase();

    // Iniciar servidor
    app.listen(PORT, () => {
      console.log('');
      console.log('╔══════════════════════════════════════════════╗');
      console.log('║   🚀 Servidor API iniciado exitosamente     ║');
      console.log('╠══════════════════════════════════════════════╣');
      console.log(`║   🌐 URL: http://localhost:${PORT}            ║`);
      console.log(`║   📊 Entorno: ${process.env.NODE_ENV || 'development'}              ║`);
      console.log(`║   🔒 CORS: ${process.env.CORS_ORIGIN || '*'}       ║`);
      console.log('╚══════════════════════════════════════════════╝');
      console.log('');
      console.log('Endpoints disponibles:');
      console.log(`  GET    /api/health           - Health check`);
      console.log(`  POST   /api/auth/login       - Login`);
      console.log(`  POST   /api/auth/change-password - Cambiar contraseña`);
      console.log(`  GET    /api/books            - Listar libros`);
      console.log(`  GET    /api/books/search     - Buscar libros`);
      console.log(`  POST   /api/books            - Crear libro`);
      console.log(`  PUT    /api/books/:id        - Actualizar libro`);
      console.log(`  DELETE /api/books/:id        - Eliminar libro`);
      console.log(`  GET    /api/users            - Listar usuarios`);
      console.log(`  GET    /api/prestamos        - Listar préstamos`);
      console.log('');
    });

  } catch (error) {
    console.error('❌ Error al iniciar el servidor:', error);
    process.exit(1);
  }
};

// Manejo de cierre graceful
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM recibido, cerrando servidor...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT recibido, cerrando servidor...');
  process.exit(0);
});

// Iniciar
startServer();

module.exports = app;

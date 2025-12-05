const mysql = require('mysql2/promise');
require('dotenv').config();

// Configuración de conexión
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
};

// Crear pool de conexiones
const pool = mysql.createPool(dbConfig);

// Verificar conexión
const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Conexión exitosa a MySQL');
    connection.release();
    return true;
  } catch (error) {
    console.error('❌ Error de conexión a MySQL:', error.message);
    return false;
  }
};

// Inicializar base de datos (crear tablas si no existen)
const initDatabase = async () => {
  try {
    const connection = await pool.getConnection();

    // Crear tabla users
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Crear tabla books
    await connection.query(`
      CREATE TABLE IF NOT EXISTS books (
        id INT PRIMARY KEY,
        titulo VARCHAR(255) NOT NULL,
        autor VARCHAR(255) NOT NULL,
        estanteria VARCHAR(50),
        fila VARCHAR(50),
        caja VARCHAR(50),
        ejemplares INT NOT NULL DEFAULT 0,
        prestados INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_titulo (titulo),
        INDEX idx_autor (autor)
      )
    `);

    // Crear tabla usuarios (lectores)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombres VARCHAR(100) NOT NULL,
        apellidos VARCHAR(100) NOT NULL,
        cedula VARCHAR(20) NOT NULL,
        profesion VARCHAR(100),
        lugarTrabajo VARCHAR(200),
        tipoUsuario INT,
        edad INT,
        direccion VARCHAR(255),
        canton VARCHAR(100),
        celular VARCHAR(20),
        correo VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_cedula (cedula),
        INDEX idx_apellidos (apellidos)
      )
    `);

    // Crear tabla prestamos
    await connection.query(`
      CREATE TABLE IF NOT EXISTS prestamos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        usuarioId INT NOT NULL,
        libroId INT NOT NULL,
        fechaPrestamo DATE NOT NULL,
        fechaDevolucion DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (usuarioId) REFERENCES usuarios(id),
        FOREIGN KEY (libroId) REFERENCES books(id),
        INDEX idx_usuario (usuarioId),
        INDEX idx_libro (libroId),
        INDEX idx_fechas (fechaPrestamo, fechaDevolucion)
      )
    `);

    // Crear triggers para mantener contador de prestados
    await connection.query(`
      DROP TRIGGER IF EXISTS trg_prestamo_insert
    `);

    await connection.query(`
      CREATE TRIGGER trg_prestamo_insert
      AFTER INSERT ON prestamos
      FOR EACH ROW
      BEGIN
        UPDATE books
        SET prestados = prestados + 1
        WHERE id = NEW.libroId;
      END
    `);

    await connection.query(`
      DROP TRIGGER IF EXISTS trg_prestamo_delete
    `);

    await connection.query(`
      CREATE TRIGGER trg_prestamo_delete
      AFTER DELETE ON prestamos
      FOR EACH ROW
      BEGIN
        UPDATE books
        SET prestados = prestados - 1
        WHERE id = OLD.libroId;
      END
    `);

    await connection.query(`
      DROP TRIGGER IF EXISTS trg_prestamo_devuelto
    `);

    await connection.query(`
      CREATE TRIGGER trg_prestamo_devuelto
      AFTER UPDATE ON prestamos
      FOR EACH ROW
      BEGIN
        IF NEW.fechaDevolucion IS NOT NULL AND OLD.fechaDevolucion IS NULL THEN
          UPDATE books
          SET prestados = prestados - 1
          WHERE id = NEW.libroId;
        END IF;
      END
    `);

    console.log('✅ Tablas y triggers creados correctamente');

    // Crear usuario admin por defecto si no existe
    const bcrypt = require('bcryptjs');
    const hashedPassword = bcrypt.hashSync('admin', 10);

    await connection.query(`
      INSERT IGNORE INTO users (username, password)
      VALUES ('admin', ?)
    `, [hashedPassword]);

    console.log('✅ Usuario admin verificado');

    connection.release();
  } catch (error) {
    console.error('❌ Error al inicializar la base de datos:', error);
    throw error;
  }
};

module.exports = {
  pool,
  testConnection,
  initDatabase
};

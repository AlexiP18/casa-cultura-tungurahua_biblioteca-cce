const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { pool } = require('../database');
const validate = require('../middleware/validate');

const router = express.Router();

// Almacenamiento temporal de intentos fallidos (en producción usar Redis)
const loginAttempts = new Map();

// Limpiar intentos antiguos cada 10 minutos
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of loginAttempts.entries()) {
    if (now - data.lastAttempt > 10 * 60 * 1000) {
      loginAttempts.delete(key);
    }
  }
}, 10 * 60 * 1000);

// POST /api/auth/login
router.post('/login', [
  body('username').trim().notEmpty().withMessage('Usuario requerido'),
  body('password').notEmpty().withMessage('Contraseña requerida')
], validate, async (req, res) => {
  try {
    const { username, password } = req.body;
    const clientIp = req.ip;
    const attemptKey = `${username}-${clientIp}`;

    // Verificar intentos fallidos
    const attempts = loginAttempts.get(attemptKey);
    const maxAttempts = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
    const lockoutTime = (parseInt(process.env.LOCKOUT_TIME_MINUTES) || 5) * 60 * 1000;

    if (attempts && attempts.count >= maxAttempts) {
      const timeRemaining = lockoutTime - (Date.now() - attempts.lastAttempt);

      if (timeRemaining > 0) {
        return res.status(429).json({
          success: false,
          message: `Cuenta bloqueada. Intente en ${Math.ceil(timeRemaining / 1000)} segundos`,
          remainingTime: Math.ceil(timeRemaining / 1000)
        });
      } else {
        // Reiniciar contador si ya pasó el tiempo
        loginAttempts.delete(attemptKey);
      }
    }

    // Buscar usuario
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE username = ?',
      [username]
    );

    if (rows.length === 0) {
      // Registrar intento fallido
      const currentAttempts = loginAttempts.get(attemptKey) || { count: 0, lastAttempt: 0 };
      loginAttempts.set(attemptKey, {
        count: currentAttempts.count + 1,
        lastAttempt: Date.now()
      });

      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas',
        remainingAttempts: Math.max(0, maxAttempts - (currentAttempts.count + 1))
      });
    }

    const user = rows[0];

    // Verificar contraseña
    const isValidPassword = bcrypt.compareSync(password, user.password);

    if (!isValidPassword) {
      // Registrar intento fallido
      const currentAttempts = loginAttempts.get(attemptKey) || { count: 0, lastAttempt: 0 };
      loginAttempts.set(attemptKey, {
        count: currentAttempts.count + 1,
        lastAttempt: Date.now()
      });

      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas',
        remainingAttempts: Math.max(0, maxAttempts - (currentAttempts.count + 1))
      });
    }

    // Login exitoso - limpiar intentos fallidos
    loginAttempts.delete(attemptKey);

    // Generar JWT
    const token = jwt.sign(
      { id: user.id, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username
      }
    });

  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/auth/change-password
router.post('/change-password', [
  body('currentPassword').notEmpty().withMessage('Contraseña actual requerida'),
  body('newPassword').isLength({ min: 5 }).withMessage('La nueva contraseña debe tener al menos 5 caracteres')
], validate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Obtener token del header
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ success: false, message: 'No autenticado' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Buscar usuario
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE id = ?',
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    const user = rows[0];

    // Verificar contraseña actual
    const isValidPassword = bcrypt.compareSync(currentPassword, user.password);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Contraseña actual incorrecta'
      });
    }

    // Hashear nueva contraseña
    const hashedPassword = bcrypt.hashSync(newPassword, 10);

    // Actualizar en BD
    await pool.query(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedPassword, decoded.id]
    );

    res.json({
      success: true,
      message: 'Contraseña cambiada correctamente'
    });

  } catch (error) {
    console.error('Error al cambiar contraseña:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;

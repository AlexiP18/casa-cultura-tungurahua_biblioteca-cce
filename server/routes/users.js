const express = require('express');
const { body, query } = require('express-validator');
const { pool } = require('../database');
const authMiddleware = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(authMiddleware);

// GET /api/users - Obtener usuarios con paginación
router.get('/', [
  query('offset').optional().isInt({ min: 0 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], validate, async (req, res) => {
  try {
    const offset = parseInt(req.query.offset) || 0;
    const limit = parseInt(req.query.limit) || 25;

    const [rows] = await pool.query(
      'SELECT * FROM usuarios ORDER BY id DESC LIMIT ? OFFSET ?',
      [limit, offset]
    );

    res.json({
      success: true,
      users: rows
    });
  } catch (error) {
    console.error('Error al obtener usuarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener usuarios'
    });
  }
});

// GET /api/users/search - Buscar usuarios
router.get('/search', [
  query('field').isIn(['id', 'cedula', 'apellidos', 'nombres']).withMessage('Campo de búsqueda inválido'),
  query('value').notEmpty().withMessage('Valor de búsqueda requerido'),
  query('offset').optional().isInt({ min: 0 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], validate, async (req, res) => {
  try {
    const { field, value } = req.query;
    const offset = parseInt(req.query.offset) || 0;
    const limit = parseInt(req.query.limit) || 25;

    let query, params;

    if (field === 'id') {
      query = 'SELECT * FROM usuarios WHERE id = ? ORDER BY id DESC LIMIT ? OFFSET ?';
      params = [value, limit, offset];
    } else {
      query = `SELECT * FROM usuarios WHERE ${field} LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?`;
      params = [`%${value}%`, limit, offset];
    }

    const [rows] = await pool.query(query, params);

    res.json({
      success: true,
      users: rows
    });
  } catch (error) {
    console.error('Error al buscar usuarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error al buscar usuarios'
    });
  }
});

// POST /api/users - Crear usuario
router.post('/', [
  body('nombres').trim().notEmpty().withMessage('Nombres requeridos'),
  body('apellidos').trim().notEmpty().withMessage('Apellidos requeridos'),
  body('cedula').trim().notEmpty().withMessage('Cédula requerida')
], validate, async (req, res) => {
  try {
    const {
      nombres, apellidos, cedula, profesion, lugarTrabajo,
      tipoUsuario, edad, direccion, canton, celular, correo
    } = req.body;

    await pool.query(
      `INSERT INTO usuarios
       (nombres, apellidos, cedula, profesion, lugarTrabajo, tipoUsuario, edad, direccion, canton, celular, correo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [nombres, apellidos, cedula, profesion, lugarTrabajo, tipoUsuario, edad, direccion, canton, celular, correo]
    );

    res.status(201).json({
      success: true,
      message: 'Usuario creado exitosamente'
    });
  } catch (error) {
    console.error('Error al crear usuario:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear usuario'
    });
  }
});

// PUT /api/users/:id - Actualizar usuario
router.put('/:id', [
  body('nombres').trim().notEmpty().withMessage('Nombres requeridos'),
  body('apellidos').trim().notEmpty().withMessage('Apellidos requeridos'),
  body('cedula').trim().notEmpty().withMessage('Cédula requerida')
], validate, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombres, apellidos, cedula, profesion, lugarTrabajo,
      tipoUsuario, edad, direccion, canton, celular, correo
    } = req.body;

    const [result] = await pool.query(
      `UPDATE usuarios
       SET nombres = ?, apellidos = ?, cedula = ?, profesion = ?, lugarTrabajo = ?,
           tipoUsuario = ?, edad = ?, direccion = ?, canton = ?, celular = ?, correo = ?
       WHERE id = ?`,
      [nombres, apellidos, cedula, profesion, lugarTrabajo, tipoUsuario, edad, direccion, canton, celular, correo, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Usuario actualizado exitosamente'
    });
  } catch (error) {
    console.error('Error al actualizar usuario:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar usuario'
    });
  }
});

// DELETE /api/users/:id - Eliminar usuario
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar si tiene préstamos
    const [prestamos] = await pool.query(
      'SELECT COUNT(*) as count FROM prestamos WHERE usuarioId = ?',
      [id]
    );

    if (prestamos[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: 'No se puede eliminar el usuario porque tiene préstamos registrados'
      });
    }

    const [result] = await pool.query('DELETE FROM usuarios WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Usuario eliminado exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar usuario:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar usuario'
    });
  }
});

module.exports = router;

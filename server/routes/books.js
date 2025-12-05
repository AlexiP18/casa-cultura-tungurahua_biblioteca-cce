const express = require('express');
const { body, query } = require('express-validator');
const { pool } = require('../database');
const authMiddleware = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// Aplicar autenticación a todas las rutas de books
router.use(authMiddleware);

// GET /api/books - Obtener libros con paginación
router.get('/', [
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset debe ser un número >= 0'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit debe estar entre 1 y 100')
], validate, async (req, res) => {
  try {
    const offset = parseInt(req.query.offset) || 0;
    const limit = parseInt(req.query.limit) || 25;

    const [rows] = await pool.query(
      'SELECT * FROM books ORDER BY id DESC LIMIT ? OFFSET ?',
      [limit, offset]
    );

    res.json({
      success: true,
      books: rows
    });
  } catch (error) {
    console.error('Error al obtener libros:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener libros'
    });
  }
});

// GET /api/books/search - Buscar libros
router.get('/search', [
  query('field').isIn(['id', 'titulo', 'autor']).withMessage('Campo de búsqueda inválido'),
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
      query = 'SELECT * FROM books WHERE id = ? ORDER BY id DESC LIMIT ? OFFSET ?';
      params = [value, limit, offset];
    } else {
      query = `SELECT * FROM books WHERE ${field} LIKE ? ORDER BY id DESC LIMIT ? OFFSET ?`;
      params = [`%${value}%`, limit, offset];
    }

    const [rows] = await pool.query(query, params);

    res.json({
      success: true,
      books: rows
    });
  } catch (error) {
    console.error('Error al buscar libros:', error);
    res.status(500).json({
      success: false,
      message: 'Error al buscar libros'
    });
  }
});

// POST /api/books - Crear libro
router.post('/', [
  body('id').isInt({ min: 1 }).withMessage('ID debe ser un número mayor a 0'),
  body('titulo').trim().notEmpty().withMessage('Título requerido'),
  body('autor').trim().notEmpty().withMessage('Autor requerido'),
  body('ejemplares').isInt({ min: 1 }).withMessage('Ejemplares debe ser mayor a 0')
], validate, async (req, res) => {
  try {
    const { id, titulo, autor, estanteria, fila, caja, ejemplares } = req.body;

    // Verificar si ya existe
    const [existing] = await pool.query('SELECT id FROM books WHERE id = ?', [id]);

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        error: 'DUPLICATE_PRIMARY_KEY',
        message: 'Ya existe un libro con ese código'
      });
    }

    await pool.query(
      `INSERT INTO books (id, titulo, autor, estanteria, fila, caja, ejemplares, prestados)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [id, titulo, autor, estanteria || '0', fila || '0', caja || '0', ejemplares]
    );

    res.status(201).json({
      success: true,
      message: 'Libro creado exitosamente'
    });
  } catch (error) {
    console.error('Error al crear libro:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear libro'
    });
  }
});

// PUT /api/books/:id - Actualizar libro
router.put('/:id', [
  body('titulo').trim().notEmpty().withMessage('Título requerido'),
  body('autor').trim().notEmpty().withMessage('Autor requerido'),
  body('ejemplares').isInt({ min: 1 }).withMessage('Ejemplares debe ser mayor a 0')
], validate, async (req, res) => {
  try {
    const { id } = req.params;
    const { titulo, autor, estanteria, fila, caja, ejemplares } = req.body;

    // Verificar que existe
    const [existing] = await pool.query('SELECT prestados FROM books WHERE id = ?', [id]);

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Libro no encontrado'
      });
    }

    // Validar que ejemplares >= prestados
    if (ejemplares < existing[0].prestados) {
      return res.status(400).json({
        success: false,
        message: 'No puede reducir ejemplares por debajo de los prestados'
      });
    }

    await pool.query(
      `UPDATE books
       SET titulo = ?, autor = ?, estanteria = ?, fila = ?, caja = ?, ejemplares = ?
       WHERE id = ?`,
      [titulo, autor, estanteria || '0', fila || '0', caja || '0', ejemplares, id]
    );

    res.json({
      success: true,
      message: 'Libro actualizado exitosamente'
    });
  } catch (error) {
    console.error('Error al actualizar libro:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar libro'
    });
  }
});

// DELETE /api/books/:id - Eliminar libro
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar si tiene préstamos
    const [prestamos] = await pool.query(
      'SELECT COUNT(*) as count FROM prestamos WHERE libroId = ?',
      [id]
    );

    if (prestamos[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: 'No se puede eliminar el libro porque tiene préstamos registrados'
      });
    }

    const [result] = await pool.query('DELETE FROM books WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Libro no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Libro eliminado exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar libro:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar libro'
    });
  }
});

module.exports = router;

const express = require('express');
const { body, query } = require('express-validator');
const { pool } = require('../database');
const authMiddleware = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(authMiddleware);

// GET /api/prestamos - Obtener préstamos con paginación
router.get('/', [
  query('offset').optional().isInt({ min: 0 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], validate, async (req, res) => {
  try {
    const offset = parseInt(req.query.offset) || 0;
    const limit = parseInt(req.query.limit) || 25;

    const [rows] = await pool.query(
      `SELECT
        p.id as prestamoId,
        p.fechaPrestamo,
        p.fechaDevolucion,
        u.*,
        u.id as usuarioId,
        b.*,
        b.id as libroId
       FROM prestamos p
       JOIN usuarios u ON p.usuarioId = u.id
       JOIN books b ON p.libroId = b.id
       ORDER BY p.id DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    // Transformar el resultado al formato esperado por el frontend
    const prestamos = rows.map(row => ({
      id: row.prestamoId,
      fechaPrestamo: row.fechaPrestamo,
      fechaDevolucion: row.fechaDevolucion,
      usuario: {
        id: row.usuarioId,
        nombres: row.nombres,
        apellidos: row.apellidos,
        cedula: row.cedula,
        profesion: row.profesion,
        lugarTrabajo: row.lugarTrabajo,
        tipoUsuario: row.tipoUsuario,
        edad: row.edad,
        direccion: row.direccion,
        canton: row.canton,
        celular: row.celular,
        correo: row.correo
      },
      libro: {
        id: row.libroId,
        titulo: row.titulo,
        autor: row.autor,
        estanteria: row.estanteria,
        fila: row.fila,
        caja: row.caja,
        ejemplares: row.ejemplares,
        prestados: row.prestados
      }
    }));

    res.json({
      success: true,
      prestamos
    });
  } catch (error) {
    console.error('Error al obtener préstamos:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener préstamos'
    });
  }
});

// GET /api/prestamos/search - Buscar préstamos
router.get('/search', [
  query('field').isIn(['id', 'cedula', 'nombres', 'apellidos', 'libro']).withMessage('Campo de búsqueda inválido'),
  query('value').notEmpty().withMessage('Valor de búsqueda requerido'),
  query('offset').optional().isInt({ min: 0 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], validate, async (req, res) => {
  try {
    const { field, value } = req.query;
    const offset = parseInt(req.query.offset) || 0;
    const limit = parseInt(req.query.limit) || 25;

    let column;
    switch (field) {
      case 'id': column = 'p.id'; break;
      case 'cedula': column = 'u.cedula'; break;
      case 'nombres': column = 'u.nombres'; break;
      case 'apellidos': column = 'u.apellidos'; break;
      case 'libro': column = 'b.titulo'; break;
      default: column = 'p.id';
    }

    const [rows] = await pool.query(
      `SELECT
        p.id as prestamoId,
        p.fechaPrestamo,
        p.fechaDevolucion,
        u.*,
        u.id as usuarioId,
        b.*,
        b.id as libroId
       FROM prestamos p
       JOIN usuarios u ON p.usuarioId = u.id
       JOIN books b ON p.libroId = b.id
       WHERE ${column} LIKE ?
       ORDER BY p.id DESC
       LIMIT ? OFFSET ?`,
      [`%${value}%`, limit, offset]
    );

    const prestamos = rows.map(row => ({
      id: row.prestamoId,
      fechaPrestamo: row.fechaPrestamo,
      fechaDevolucion: row.fechaDevolucion,
      usuario: {
        id: row.usuarioId,
        nombres: row.nombres,
        apellidos: row.apellidos,
        cedula: row.cedula,
        profesion: row.profesion,
        lugarTrabajo: row.lugarTrabajo,
        tipoUsuario: row.tipoUsuario,
        edad: row.edad,
        direccion: row.direccion,
        canton: row.canton,
        celular: row.celular,
        correo: row.correo
      },
      libro: {
        id: row.libroId,
        titulo: row.titulo,
        autor: row.autor,
        estanteria: row.estanteria,
        fila: row.fila,
        caja: row.caja,
        ejemplares: row.ejemplares,
        prestados: row.prestados
      }
    }));

    res.json({
      success: true,
      prestamos
    });
  } catch (error) {
    console.error('Error al buscar préstamos:', error);
    res.status(500).json({
      success: false,
      message: 'Error al buscar préstamos'
    });
  }
});

// POST /api/prestamos - Crear préstamo
router.post('/', [
  body('usuarioId').isInt({ min: 1 }).withMessage('Usuario ID requerido'),
  body('libroId').isInt({ min: 1 }).withMessage('Libro ID requerido'),
  body('fechaPrestamo').isISO8601().withMessage('Fecha de préstamo inválida')
], validate, async (req, res) => {
  try {
    const { usuarioId, libroId, fechaPrestamo } = req.body;

    // Verificar que el libro tiene ejemplares disponibles
    const [libro] = await pool.query(
      'SELECT ejemplares, prestados FROM books WHERE id = ?',
      [libroId]
    );

    if (libro.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Libro no encontrado'
      });
    }

    if (libro[0].prestados >= libro[0].ejemplares) {
      return res.status(400).json({
        success: false,
        message: 'No hay ejemplares disponibles para préstamo'
      });
    }

    // Crear préstamo
    const [result] = await pool.query(
      'INSERT INTO prestamos (usuarioId, libroId, fechaPrestamo) VALUES (?, ?, ?)',
      [usuarioId, libroId, fechaPrestamo]
    );

    res.status(201).json({
      success: true,
      id: result.insertId,
      message: 'Préstamo creado exitosamente'
    });
  } catch (error) {
    console.error('Error al crear préstamo:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear préstamo'
    });
  }
});

// PUT /api/prestamos/:id - Finalizar préstamo (marcar devolución)
router.put('/:id', [
  body('fechaDevolucion').isISO8601().withMessage('Fecha de devolución inválida')
], validate, async (req, res) => {
  try {
    const { id } = req.params;
    const { fechaDevolucion } = req.body;

    const [result] = await pool.query(
      'UPDATE prestamos SET fechaDevolucion = ? WHERE id = ?',
      [fechaDevolucion, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Préstamo no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Préstamo finalizado correctamente'
    });
  } catch (error) {
    console.error('Error al finalizar préstamo:', error);
    res.status(500).json({
      success: false,
      message: 'Error al finalizar préstamo'
    });
  }
});

// DELETE /api/prestamos/:id - Eliminar préstamo
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await pool.query('DELETE FROM prestamos WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Préstamo no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Préstamo eliminado correctamente'
    });
  } catch (error) {
    console.error('Error al eliminar préstamo:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar préstamo'
    });
  }
});

module.exports = router;

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

// Función para limpiar caracteres mal codificados
function cleanText(text) {
  if (!text) return '';

  const replacements = {
    '\u00C3\u00A1': 'á', '\u00C3\u00A9': 'é', '\u00C3\u00AD': 'í', '\u00C3\u00B3': 'ó', '\u00C3\u00BA': 'ú',
    '\u00C3\u0081': 'Á', '\u00C3\u0089': 'É', '\u00C3\u008D': 'Í', '\u00C3\u0093': 'Ó', '\u00C3\u009A': 'Ú',
    '\u00C3\u00B1': 'ñ', '\u00C3\u0091': 'Ñ',
    '\u00C3\u00BC': 'ü', '\u00C3\u009C': 'Ü',
    '\u00C2\u00B0': '°', '\u00C2\u00BA': 'º', '\u00C2\u00AA': 'ª'
  };

  let cleaned = text;
  for (const [bad, good] of Object.entries(replacements)) {
    cleaned = cleaned.split(bad).join(good);
  }

  return cleaned.trim();
}

// Función para parsear CSV manualmente
function parseCSV(content) {
  const lines = content.split('\n');
  const headers = lines[0].split(',').map(h => h.trim());
  const data = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    if (values.length === headers.length) {
      const row = {};
      headers.forEach((header, index) => {
        row[header] = cleanText(values[index]);
      });
      data.push(row);
    }
  }

  return data;
}

// Función para agrupar libros y contar ejemplares
function groupBooks(records) {
  const bookMap = new Map();

  records.forEach(record => {
    const key = `${record.CODIGO}-${record.EJEMPLAR}-${record.AUTOR}-${record.EDITORIAL}`;

    if (bookMap.has(key)) {
      bookMap.get(key).ejemplares++;
    } else {
      bookMap.set(key, {
        codigo: record.CODIGO,
        titulo: record.EJEMPLAR,
        autor: record.AUTOR,
        editorial: record.EDITORIAL,
        ejemplares: 1,
        prestados: 0
      });
    }
  });

  return Array.from(bookMap.values());
}

async function importBooks() {
  let connection;

  try {
    console.log('📚 Iniciando importación de libros...\n');

    // Conectar a la base de datos
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'biblioteca'
    });

    console.log('✅ Conexión a MySQL establecida\n');

    // Leer el archivo CSV
    const csvPath = path.join(__dirname, '..', 'libros-disponibles-csv (1).csv');

    if (!fs.existsSync(csvPath)) {
      console.error('❌ Error: No se encontró el archivo CSV');
      console.log('Por favor, coloca el archivo "libros-disponibles-csv (1).csv" en la raíz del proyecto');
      process.exit(1);
    }

    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    const records = parseCSV(csvContent);

    console.log(`📖 Registros leídos del CSV: ${records.length}`);

    // Agrupar libros por código y título
    const books = groupBooks(records);

    console.log(`📚 Libros únicos encontrados: ${books.length}\n`);

    // Mostrar resumen de algunos libros
    console.log('📋 Primeros 5 libros a importar:');
    books.slice(0, 5).forEach(book => {
      console.log(`  - [${book.codigo}] "${book.titulo}" por ${book.autor} (${book.ejemplares} ejemplares)`);
    });
    console.log('');

    // Preguntar confirmación
    console.log('⚠️  Se importarán los libros a la base de datos');
    console.log('   Presiona Ctrl+C para cancelar o espera 5 segundos para continuar...\n');

    await new Promise(resolve => setTimeout(resolve, 5000));

    // Insertar libros
    let insertados = 0;
    let actualizados = 0;
    let errores = 0;

    for (const book of books) {
      try {
        // Verificar si el libro ya existe por código
        const [existing] = await connection.query(
          'SELECT id, ejemplares, prestados FROM books WHERE id = ?',
          [book.codigo]
        );

        if (existing.length > 0) {
          // Actualizar ejemplares existentes
          const currentEjemplares = existing[0].ejemplares;
          const currentPrestados = existing[0].prestados;

          await connection.query(
            'UPDATE books SET ejemplares = ?, prestados = ? WHERE id = ?',
            [currentEjemplares + book.ejemplares, currentPrestados, existing[0].id]
          );

          actualizados++;
          console.log(`✏️  Actualizado: [${book.codigo}] "${book.titulo}" (+${book.ejemplares} ejemplares)`);
        } else {
          // Insertar nuevo libro
          await connection.query(
            `INSERT INTO books (id, titulo, autor, ejemplares, prestados)
             VALUES (?, ?, ?, ?, ?)`,
            [book.codigo, book.titulo, book.autor, book.ejemplares, book.prestados]
          );

          insertados++;
          console.log(`✅ Insertado: [${book.codigo}] "${book.titulo}" (${book.ejemplares} ejemplares)`);
        }
      } catch (error) {
        errores++;
        console.error(`❌ Error al importar [${book.codigo}] "${book.titulo}":`, error.message);
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 RESUMEN DE IMPORTACIÓN');
    console.log('='.repeat(60));
    console.log(`✅ Libros insertados:   ${insertados}`);
    console.log(`✏️  Libros actualizados: ${actualizados}`);
    console.log(`❌ Errores:             ${errores}`);
    console.log(`📚 Total procesados:    ${books.length}`);
    console.log('='.repeat(60) + '\n');

    // Mostrar estadísticas finales
    const [stats] = await connection.query(`
      SELECT
        COUNT(*) as total_libros,
        SUM(ejemplares) as total_ejemplares,
        SUM(prestados) as total_prestados
      FROM books
    `);

    const disponibles = stats[0].total_ejemplares - stats[0].total_prestados;

    console.log('📈 ESTADÍSTICAS DE LA BIBLIOTECA:');
    console.log(`   Total de títulos:       ${stats[0].total_libros}`);
    console.log(`   Total de ejemplares:    ${stats[0].total_ejemplares}`);
    console.log(`   Ejemplares prestados:   ${stats[0].total_prestados}`);
    console.log(`   Ejemplares disponibles: ${disponibles}`);
    console.log('');

  } catch (error) {
    console.error('❌ Error durante la importación:', error);
  } finally {
    if (connection) {
      await connection.end();
      console.log('🔌 Conexión cerrada');
    }
  }
}

// Ejecutar importación
importBooks().catch(console.error);

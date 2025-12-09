const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'www/index.html');

try {
  let html = fs.readFileSync(filePath, 'utf8');

  // Verificar qué base href tiene el archivo
  if (html.includes('<base href="/">')) {
    // Para Electron: cambiar / por ./
    html = html.replace('<base href="/">', '<base href="./">');
    fs.writeFileSync(filePath, html, 'utf8');
    console.log('✅ Reemplazo de <base href="/"> por <base href="./"> realizado con éxito.');
  } else if (html.includes('<base href="/biblioteca_cce/">')) {
    // Para Web: ya está correctamente configurado para CPanel
    console.log('✅ Base href configurado para web (/biblioteca_cce/). No se requieren cambios.');
  } else {
    console.warn('⚠️ No se encontró <base href="/"> ni <base href="/biblioteca_cce/"> en www/index.html');
  }
} catch (err) {
  console.error('❌ Error al procesar www/index.html:', err);
}

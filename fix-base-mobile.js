const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'www/index.html');

try {
  let html = fs.readFileSync(filePath, 'utf8');

  // Para móvil: necesitamos base href="./" para rutas relativas
  if (html.includes('<base href="/biblioteca_cce/">')) {
    html = html.replace('<base href="/biblioteca_cce/">', '<base href="./">');
    fs.writeFileSync(filePath, html, 'utf8');
    console.log('✅ Base href cambiado de /biblioteca_cce/ a ./ para móvil.');
  } else if (html.includes('<base href="/">')) {
    html = html.replace('<base href="/">', '<base href="./">');
    fs.writeFileSync(filePath, html, 'utf8');
    console.log('✅ Base href cambiado de / a ./ para móvil.');
  } else if (html.includes('<base href="./">')) {
    console.log('✅ Base href ya está configurado para móvil (./).');
  } else {
    console.warn('⚠️ No se encontró un base href reconocido en www/index.html');
  }
} catch (err) {
  console.error('❌ Error al procesar www/index.html:', err);
}

const fs = require('fs');

['personas.js', 'gestiones.js', 'encuestas.js', 'responder-encuesta.js', 'campanas.js'].forEach(file => {
    let code = fs.readFileSync('public/js/views/' + file, 'utf8');
    // Strip imports/exports
    code = code.replace(/import\s+[\s\S]*?\s+from\s+['"].*?['"];?/g, '');
    code = code.replace(/export\s+/g, '');

    try {
        new Function(code);
        console.log(file + ' syntax: OK');
    } catch (err) {
        console.error(file + ' syntax error:', err.message);
        console.error(err.stack);
    }
});


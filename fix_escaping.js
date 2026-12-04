const fs = require('fs');
const file = 'd:/XAMPP/htdocs/crm_territorial/public/js/views/punteros.js';
let content = fs.readFileSync(file, 'utf8');

// Replace \${ with ${
content = content.replace(/\\\$\\\{/g, '${');
content = content.replace(/\\\$\{/g, '${');

// Replace \` with `
content = content.replace(/\\\`/g, '`');

fs.writeFileSync(file, content);
console.log('Fixed escaping');

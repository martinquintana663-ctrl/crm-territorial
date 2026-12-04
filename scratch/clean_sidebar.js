const fs = require('fs');
const path = require('path');

const viewsDir = path.join('d:\\XAMPP\\htdocs\\crm_territorial', 'public', 'js', 'views');
const files = fs.readdirSync(viewsDir).filter(f => f.endsWith('.js'));

files.forEach(file => {
    const filePath = path.join(viewsDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Use regex to find the <a> tag with href="/usuarios" and remove it along with its content
    // It spans multiple lines
    const regex = /<a href="\/usuarios"[\s\S]*?<\/a>/g;
    
    if (regex.test(content)) {
        content = content.replace(regex, '');
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Updated ${file}`);
    }
});
console.log('Sidebar cleanup complete.');

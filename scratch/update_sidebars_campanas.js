const fs = require('fs');
const path = require('path');

const viewsDir = path.join(__dirname, '../public/js/views');

const files = fs.readdirSync(viewsDir);

files.forEach(file => {
    if (!file.endsWith('.js')) return;
    if (file === 'login.js' || file === 'responder-encuesta.js' || file === 'superadmin.js') return;
    
    const filePath = path.join(viewsDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Check if sidebar has encuestas link but not campanas link
    if (content.includes('href="/encuestas"') && !content.includes('href="/campanas"')) {
        console.log(`Updating sidebar in: ${file}`);
        
        // Find encuestas block
        const targetStr = `<a href="/encuestas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">\n                        <i data-lucide="bar-chart-3"></i>\n                        <span>Encuestas y Sondeos</span>\n                    </a>`;
        
        const activeTargetStr = `<a href="/encuestas" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">\n                        <i data-lucide="bar-chart-3"></i>\n                        <span>Encuestas y Sondeos</span>\n                    </a>`;
        
        // We will insert campanas link after encuestas link
        const campanasLink = `\n                    <a href="/campanas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">\n                        <i data-lucide="flag"></i>\n                        <span>Campañas Políticas</span>\n                    </a>`;
        
        if (content.includes(targetStr)) {
            content = content.replace(targetStr, targetStr + campanasLink);
        } else if (content.includes(activeTargetStr)) {
            content = content.replace(activeTargetStr, activeTargetStr + campanasLink);
        } else {
            // Generic replacement if spaces differ
            content = content.replace(
                /href="\/encuestas"[\s\S]*?<\/a>/,
                match => match + `\n                    <a href="/campanas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">\n                        <i data-lucide="flag"></i>\n                        <span>Campañas Políticas</span>\n                    </a>`
            );
        }
        
        fs.writeFileSync(filePath, content, 'utf8');
    }
});

console.log('Sidebar campanas update complete!');

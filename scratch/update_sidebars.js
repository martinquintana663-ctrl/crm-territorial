const fs = require('fs');
const path = require('path');

const viewsDir = path.join(__dirname, '../public/js/views');

const files = fs.readdirSync(viewsDir);

files.forEach(file => {
    if (!file.endsWith('.js')) return;
    
    const filePath = path.join(viewsDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Check if sidebar has agenda link but not encuestas link
    if (content.includes('href="/agenda"') && !content.includes('href="/encuestas"')) {
        console.log(`Updating sidebar in: ${file}`);
        
        // Find agenda block
        const targetStr = `<a href="/agenda" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">\n                        <i data-lucide="calendar"></i>\n                        <span>Agenda y Actividades</span>\n                    </a>`;
        
        const activeTargetStr = `<a href="/agenda" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">\n                        <i data-lucide="calendar"></i>\n                        <span>Agenda y Actividades</span>\n                    </a>`;
        
        // We will insert encuestas link after agenda link
        const encuestasLink = `\n                    <a href="/encuestas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">\n                        <i data-lucide="bar-chart-3"></i>\n                        <span>Encuestas y Sondeos</span>\n                    </a>`;
        
        if (content.includes(targetStr)) {
            content = content.replace(targetStr, targetStr + encuestasLink);
        } else if (content.includes(activeTargetStr)) {
            content = content.replace(activeTargetStr, activeTargetStr + encuestasLink);
        } else {
            // Generic replacement if spaces differ
            content = content.replace(
                /href="\/agenda"[\s\S]*?<\/a>/,
                match => match + `\n                    <a href="/encuestas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">\n                        <i data-lucide="bar-chart-3"></i>\n                        <span>Encuestas y Sondeos</span>\n                    </a>`
            );
        }
        
        fs.writeFileSync(filePath, content, 'utf8');
    }
});

console.log('Sidebar update complete!');

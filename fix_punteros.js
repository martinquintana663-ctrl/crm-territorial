const fs = require('fs');

const path = 'd:/XAMPP/htdocs/crm_territorial/public/js/views/punteros.js';
let code = fs.readFileSync(path, 'utf8');

// Split the file into lines
let lines = code.split('\n');

// Find the line where handlePromotePunteroModal ends. It should be line 637 approximately.
// We look for '    });\n}' inside handlePromotePunteroModal.
let endIndex = lines.findIndex((line, index) => line.trim() === '}' && lines[index-1] && lines[index-1].trim() === '});' && lines[index-2] && lines[index-2].trim() === '}');
// Wait, the end of handlePromotePunteroModal is:
/*
635:         }
636:     });
637: }
*/

let cutIndex = lines.findIndex((line, i) => lines[i] === '}' && lines[i-1] === '    });' && lines[i-2] === '        }');

if (cutIndex !== -1) {
    // Keep up to cutIndex (inclusive)
    lines = lines.slice(0, cutIndex + 1);
    code = lines.join('\n');
    console.log('Cut file at line ' + (cutIndex + 1));
} else {
    console.error('Could not find cut index');
}

// Now replace the missing puntero-row logic inside renderPunterosTable
code = code.replace(/tbody\.querySelectorAll\('\.btn-demote-puntero'\)\.forEach/g, 
    `document.querySelectorAll('.puntero-row').forEach(row => {
        row.addEventListener('click', (e) => {
            // Ignore clicks on action buttons
            if (e.target.closest('.btn-demote-puntero') || e.target.closest('.btn-view-puntero')) return;
            
            window.pendingDetailPunteroId = row.getAttribute('data-id');
            window.pendingDetailPunteroName = row.getAttribute('data-name');
            if (window.router) window.router.navigate('/puntero-detalle');
        });
    });

    tbody.querySelectorAll('.btn-demote-puntero').forEach`);

// Also clean up the dead querySelectors for .btn-show-votantes and .btn-link-votante just in case
code = code.replace(/tbody\.querySelectorAll\('\.btn-show-votantes'\)\.forEach\([\s\S]*?\}\);\n\n/g, '');
code = code.replace(/tbody\.querySelectorAll\('\.btn-link-votante'\)\.forEach\([\s\S]*?\}\);\n\n/g, '');


fs.writeFileSync(path, code);
console.log('Fixed punteros.js');

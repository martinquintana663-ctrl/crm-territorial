const fs = require('fs');

const configPath = 'd:\\XAMPP\\htdocs\\crm_territorial\\public\\js\\views\\configuracion.js';
const usuariosPath = 'd:\\XAMPP\\htdocs\\crm_territorial\\public\\js\\views\\usuarios.js';

const configContent = fs.readFileSync(configPath, 'utf8');
const usuariosContent = fs.readFileSync(usuariosPath, 'utf8');

// 1. Extract tabs HTML from usuarios
const panelUsuariosMatch = usuariosContent.match(/<!-- Panel 1: Usuarios -->([\s\S]*?)<!-- Panel 2: Roles y Accesos -->/);
const panelRolesMatch = usuariosContent.match(/<!-- Panel 2: Roles y Accesos -->([\s\S]*?)<\/main>/);

let panelUsuarios = panelUsuariosMatch ? panelUsuariosMatch[1] : '';
let panelRoles = panelRolesMatch ? panelRolesMatch[1] : '';

// Convert their IDs to classes for configuracion tab system if needed, 
// wait, configuracion uses id="tab-content-xxx"
panelUsuarios = panelUsuarios.replace('id="panel-usuarios"', 'id="tab-content-usuarios" class="tab-content" style="display: none;"');
panelRoles = panelRoles.replace('id="panel-roles"', 'id="tab-content-roles" class="tab-content" style="display: none;"');

// 2. Extract Javascript logic from usuarios (everything after `if (window.lucide) window.lucide.createIcons();`)
const jsLogicMatch = usuariosContent.match(/if \(window\.lucide\) window\.lucide\.createIcons\(\);\s*([\s\S]*?)function handleLogout/);
let jsLogic = jsLogicMatch ? jsLogicMatch[1] : '';

// 3. Extract top level variables from usuarios
const topVarsMatch = usuariosContent.match(/let usuariosPagination = null;\s*let rolesPagination = null;\s*let allUsuarios = \[\];\s*let allRoles = \[\];/);

// 4. Inject into configuracion.js
let newConfigContent = configContent;

// A. Inject top level variables
newConfigContent = newConfigContent.replace('let allTipos = [];', 'let allTipos = [];\nlet usuariosPagination = null;\nlet rolesPagination = null;\nlet allUsuarios = [];\nlet allRoles = [];');

// B. Inject Tab Buttons
const tabButtonsHtml = `
                    <button class="tab-btn" id="tab-btn-usuarios" style="padding: 10px 16px; background: none; border: none; border-bottom: 2px solid transparent; color: var(--text-secondary); font-weight: 500; font-family: 'Outfit'; cursor: pointer; font-size: 14px;">
                        <i data-lucide="users" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i>Usuarios
                    </button>
                    <button class="tab-btn" id="tab-btn-roles" style="padding: 10px 16px; background: none; border: none; border-bottom: 2px solid transparent; color: var(--text-secondary); font-weight: 500; font-family: 'Outfit'; cursor: pointer; font-size: 14px;">
                        <i data-lucide="shield" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i>Roles y Permisos
                    </button>
                </div>
`;
newConfigContent = newConfigContent.replace('</div>\n\n                <!-- Tab Contents -->', tabButtonsHtml + '\n                <!-- Tab Contents -->');

// C. Inject Tab Contents
const tabContentsInsertion = `<!-- Tab: Usuarios -->\n${panelUsuarios}\n<!-- Tab: Roles -->\n${panelRoles}\n`;
newConfigContent = newConfigContent.replace('<!-- Tab 2: Organización -->', tabContentsInsertion + '<!-- Tab 2: Organización -->');

// D. Inject JS logic inside render()
// We'll insert it right before `setupTabs();` inside `render()`
newConfigContent = newConfigContent.replace('setupTabs();', jsLogic + '\n    setupTabs();\n    // Load initial data for new tabs\n    if(store.getState().user.permisos?.includes("usuarios.ver")) {\n        loadUsers();\n        loadRoles();\n    }\n');

// Remove the `document.getElementById('tab-usuarios').addEventListener` from jsLogic because configuracion uses `setupTabs()` which automatically binds all `.tab-btn` elements!
// Wait, in jsLogic there is a tab switching logic for usuarios.js. We need to remove it.
newConfigContent = newConfigContent.replace(/document\.getElementById\('tab-usuarios'\)[\s\S]*?\}\);/g, '');

// Save new configuracion
fs.writeFileSync(configPath, newConfigContent, 'utf8');
console.log('Merged usuarios into configuracion.');

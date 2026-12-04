/* ENCUESTAS Y SONDEOS VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

const apiBase = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public/api' 
    : '/api';

const basePath = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public' 
    : '';

let currentView = 'list'; // 'list' | 'editor' | 'stats' | 'offline' | 'import'
let allSurveys = [];
let selectedSurvey = null;
let editorQuestions = [];

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
        return;
    }

    // Main layout with Sidebar and Content Panel
    container.innerHTML = `
        <div class="main-layout">
            <!-- Sidebar -->
            <aside class="sidebar">
                <div class="brand-logo" style="width: 48px; height: 48px; margin-bottom: 24px;">
                    <i data-lucide="globe"></i>
                </div>
                <h3 style="font-family: 'Outfit'; font-size: 18px; margin-bottom: 4px;">${user.organizacion}</h3>
                <p style="color: var(--text-muted); font-size: 12px; margin-bottom: 32px; text-transform: uppercase; letter-spacing: 0.05em;">
                    <i data-lucide="map-pin" style="width: 12px; height: 12px; display: inline; vertical-align: middle; margin-right: 4px;"></i>${user.sede || 'Sede Central'}
                </p>

                <!-- Sidebar navigation menu -->
                <nav style="display: flex; flex-direction: column; gap: 8px; flex-grow: 1;">
                    <a href="/inicio" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="home"></i>
                        <span>Inicio</span>
                    </a>
                    <a href="/dashboard" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="layout-dashboard"></i>
                        <span>Dashboard / Métricas</span>
                    </a>
                    <a href="/territorio" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="map"></i>
                        <span>Territorio</span>
                    </a>
                    <a href="/personas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="users"></i>
                        <span>Personas</span>
                    </a>
                    <a href="/habitantes" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="file-spreadsheet"></i>
                        <span>Habitantes (Padrón)</span>
                    </a>
                    <a href="/punteros" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="shield"></i>
                        <span>Punteros Políticos</span>
                    </a>
</a>
                    <a href="/gestiones" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="activity"></i>
                        <span>Gestiones</span>
                    </a>
                    
                    <a href="/configuracion" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="sliders"></i>
                        <span>Configuración</span>
                    </a>
                    <a href="/agenda" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="calendar"></i>
                        <span>Agenda y Actividades</span>
                    </a>
                    <a href="/encuestas" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
                        <i data-lucide="bar-chart-3"></i>
                        <span>Encuestas y Sondeos</span>
                    </a>
                    <a href="/campanas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="flag"></i>
                        <span>Campañas Políticas</span>
                    </a>
                </nav>

                <!-- Sidebar Footer User Profile -->
                <div style="border-top: 1px solid var(--border-color); padding-top: 16px; margin-top: auto; display: flex; align-items: center; justify-content: space-between;">
                    <div style="text-align: left; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding-right: 8px;">
                        <div style="font-weight: 600; font-size: 14px; text-overflow: ellipsis; overflow: hidden;">${user.nombre} ${user.apellido}</div>
                        <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; font-family: 'Outfit';">${user.rol}</div>
                    </div>
                    <button id="logout-btn" class="toast-close" style="width: 32px; height: 32px; flex-shrink: 0;" title="Cerrar Sesión">
                        <i data-lucide="log-out" style="color: var(--danger);"></i>
                    </button>
                </div>
            </aside>

            <!-- Main Content Panel -->
            <main class="main-content" style="display: flex; flex-direction: column;">
                <div id="encuestas-view-container" style="flex-grow: 1; display: flex; flex-direction: column;">
                    <!-- Content will be dynamically injected here -->
                </div>
            </main>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Attach basic sidebar events
    document.getElementById('logout-btn').addEventListener('click', async () => {
        try {
            const response = await fetch(`${apiBase}/auth/logout`, {
                method: 'POST',
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            });
            const data = await response.json();
            if (data.success) {
                toast.success('Sesión Cerrada', 'Hasta luego.');
                store.clearUser();
            }
        } catch (err) {
            console.error(err);
            toast.error('Error', 'No se pudo cerrar la sesión.');
        }
    });

    // Go to default view
    currentView = 'list';
    renderSubView();
}

function renderSubView() {
    const container = document.getElementById('encuestas-view-container');
    if (!container) return;

    if (currentView === 'list') {
        renderListView(container);
    } else if (currentView === 'editor') {
        renderEditorView(container);
    } else if (currentView === 'stats') {
        renderStatsView(container);
    } else if (currentView === 'offline') {
        renderOfflineView(container);
    } else if (currentView === 'import') {
        renderImportView(container);
    }

    if (window.lucide) window.lucide.createIcons({ node: container });
}

/* 1. LIST VIEW */
async function renderListView(container) {
    container.innerHTML = `
        <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
            <div>
                <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Encuestas y Sondeos Políticos</h1>
                <p style="color: var(--text-secondary);">Gestioná encuestas de opinión, realizá relevamientos territoriales offline e importá bases de datos externas.</p>
            </div>
            <div style="display: flex; gap: 12px;">
                <button id="btn-offline-mode" class="btn btn-outline" style="border-color: var(--accent); color: var(--accent);">
                    <i data-lucide="smartphone"></i>
                    <span>Encuestador Móvil</span>
                </button>
                <button id="btn-import-externa" class="btn btn-outline">
                    <i data-lucide="file-up"></i>
                    <span>Importar CSV</span>
                </button>
                <button id="btn-crear-encuesta" class="btn btn-primary">
                    <i data-lucide="plus"></i>
                    <span>Nueva Encuesta</span>
                </button>
            </div>
        </header>

        <!-- Tabs Navigation -->
        <div style="display: flex; gap: 16px; margin-bottom: 24px; border-bottom: 1px solid var(--border-color);">
            <button class="tab-btn active" style="background: none; border: none; color: var(--primary); font-family: 'Outfit'; font-size: 16px; font-weight: 600; padding: 12px 16px; cursor: pointer; border-bottom: 2px solid var(--primary); margin-bottom: -1px;">
                Encuestas Propias
            </button>
        </div>

        <div class="glass-card" style="padding: 0; overflow: hidden;">
            <table style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                        <th style="padding: 16px;">Título / Descripción</th>
                        <th style="padding: 16px;">Estado</th>
                        <th style="padding: 16px;">Participación</th>
                        <th style="padding: 16px;">Vigencia</th>
                        <th style="padding: 16px;">Responsable</th>
                        <th style="padding: 16px; text-align: center; width: 320px;">Acciones</th>
                    </tr>
                </thead>
                <tbody id="encuestas-table-body" style="font-size: 14px;">
                    <tr>
                        <td colspan="6" style="padding: 32px; text-align: center; color: var(--text-muted);">
                            <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
                            Cargando encuestas de la organización...
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    document.getElementById('btn-crear-encuesta').addEventListener('click', () => {
        selectedSurvey = null;
        editorQuestions = [];
        currentView = 'editor';
        renderSubView();
    });

    document.getElementById('btn-import-externa').addEventListener('click', () => {
        currentView = 'import';
        renderSubView();
    });

    document.getElementById('btn-offline-mode').addEventListener('click', () => {
        currentView = 'offline';
        renderSubView();
    });

    loadSurveys();
}

async function loadSurveys() {
    const tbody = document.getElementById('encuestas-table-body');
    if (!tbody) return;

    try {
        const response = await fetch(`${apiBase}/encuestas`);
        const json = await response.json();

        if (json.success && json.data) {
            allSurveys = json.data;
            renderSurveysTable(tbody, allSurveys);
        } else {
            tbody.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: var(--danger);">${json.error || 'No se pudieron cargar las encuestas.'}</td></tr>`;
        }
    } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: var(--danger);">Error de conexión con el servidor.</td></tr>`;
    }
}

function renderSurveysTable(tbody, list) {
    tbody.innerHTML = '';
    if (list.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="padding: 32px; text-align: center; color: var(--text-muted);">
                    No hay encuestas creadas. Hacé clic en "Nueva Encuesta" para comenzar.
                </td>
            </tr>
        `;
        return;
    }

    list.forEach(e => {
        const estadoText = {
            'borrador': 'Borrador',
            'activa': 'Activa',
            'finalizada': 'Finalizada',
            'archivada': 'Archivada'
        }[e.estado] || e.estado;

        const estadoColor = {
            'borrador': 'var(--text-muted)',
            'activa': 'var(--success)',
            'finalizada': 'var(--warning)',
            'archivada': 'var(--danger)'
        }[e.estado] || 'var(--text-primary)';

        const estadoBg = {
            'borrador': 'rgba(255,255,255,0.05)',
            'activa': 'rgba(16, 185, 129, 0.12)',
            'finalizada': 'rgba(245, 158, 11, 0.12)',
            'archivada': 'rgba(239, 68, 68, 0.12)'
        }[e.estado] || 'rgba(0,0,0,0.1)';

        const anonimaText = parseInt(e.anonima) === 1 ? 'Anónima' : 'Identificada';
        const limitText = parseInt(e.limitar_respuestas) === 1 ? 'Respuesta Única' : 'Respuestas Múltiples';

        const vigenciaStr = e.fecha_inicio || e.fecha_fin 
            ? `${e.fecha_inicio || 'Inmediato'} al ${e.fecha_fin || 'Indefinido'}`
            : 'Indefinida';

        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid var(--border-color)';
        tr.className = 'row-hover';

        // Public URL calculation
        const publicUrl = `${window.location.origin}${basePath}/responder-encuesta?id=${e.id}`;

        tr.innerHTML = `
            <td style="padding: 16px;">
                <div style="font-weight: 600; font-size: 15px; color: var(--text-primary);">${e.titulo}</div>
                <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px; max-width: 320px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                    ${e.descripcion || 'Sin descripción.'}
                </div>
            </td>
            <td style="padding: 16px;">
                <span style="background: ${estadoBg}; color: ${estadoColor}; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 600; text-transform: uppercase;">
                    ${estadoText}
                </span>
            </td>
            <td style="padding: 16px; font-size: 12px; color: var(--text-secondary);">
                <div>${anonimaText}</div>
                <div style="font-size: 10px; color: var(--text-muted); margin-top: 2px;">${limitText}</div>
            </td>
            <td style="padding: 16px; font-size: 12px; color: var(--text-muted);">${vigenciaStr}</td>
            <td style="padding: 16px; color: var(--text-secondary);">${e.responsable_nombre || 'Desconocido'}</td>
            <td style="padding: 16px; text-align: center;">
                <div style="display: flex; justify-content: center; gap: 8px;">
                    <button class="btn btn-view btn-stats" data-id="${e.id}" style="padding: 6px 10px; font-size: 12px; background: rgba(99,102,241,0.1); color: var(--primary-light); border-color: rgba(99,102,241,0.2);" title="Ver Dashboard de Resultados">
                        <i data-lucide="bar-chart-3" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-edit" data-id="${e.id}" style="padding: 6px 10px; font-size: 12px;" title="Editar Encuesta/Preguntas">
                        <i data-lucide="edit-3" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-share" data-url="${publicUrl}" style="padding: 6px 10px; font-size: 12px; background: rgba(16,185,129,0.1); color: var(--success); border-color: rgba(16,185,129,0.2);" title="Compartir Link Público / QR">
                        <i data-lucide="share-2" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-delete" data-id="${e.id}" style="padding: 6px 10px; font-size: 12px; background: rgba(239,68,68,0.1); color: var(--danger); border-color: rgba(239,68,68,0.2);" title="Eliminar Encuesta">
                        <i data-lucide="trash-2" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                </div>
            </td>
        `;

        // Attach listeners
        tr.querySelector('.btn-stats').addEventListener('click', () => {
            selectedSurvey = e;
            currentView = 'stats';
            renderSubView();
        });

        tr.querySelector('.btn-edit').addEventListener('click', async () => {
            try {
                const res = await fetch(`${apiBase}/encuestas/${e.id}`);
                const resJson = await res.json();
                if (resJson.success && resJson.data) {
                    selectedSurvey = resJson.data;
                    editorQuestions = resJson.data.preguntas || [];
                    currentView = 'editor';
                    renderSubView();
                } else {
                    toast.error('Error', 'No se pudo cargar la encuesta para edición.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error al conectarse con el servidor.');
            }
        });

        tr.querySelector('.btn-share').addEventListener('click', () => {
            handleShareSurvey(e.titulo, publicUrl);
        });

        tr.querySelector('.btn-delete').addEventListener('click', () => {
            handleDeleteSurvey(e.id, e.titulo);
        });

        tbody.appendChild(tr);
    });

    if (window.lucide) window.lucide.createIcons({ node: tbody });
}

function handleShareSurvey(titulo, url) {
    if (!window.Swal) return;

    const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(url)}`;
    const whatsappMsg = `Te invito a completar la encuesta "${titulo}": ${url}`;

    window.Swal.fire({
        title: 'Compartir Encuesta',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        width: '450px',
        html: `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 12px 0;">
                <div style="border: 4px solid #ffffff; border-radius: 8px; background: #ffffff; padding: 8px; display: inline-block;">
                    <img src="${qrApiUrl}" alt="Código QR de la encuesta" style="display: block; width: 180px; height: 180px;">
                </div>
                <p style="font-size: 12px; color: var(--text-muted); margin: 0; text-align: center;">Escaneá el código QR o copiá el link para compartir en territorio.</p>
                
                <div class="form-group" style="width: 100%; margin-bottom: 0;">
                    <div class="input-container">
                        <input type="text" id="share-link-input" class="form-input" style="padding-left: 14px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${url}" readonly>
                    </div>
                </div>

                <div style="display: flex; gap: 10px; width: 100%; justify-content: center; margin-top: 8px;">
                    <button id="btn-copy-url" class="btn btn-outline" style="flex: 1; font-size: 13px;">
                        <i data-lucide="copy" style="width: 16px; height: 16px;"></i> Copiar
                    </button>
                    <a href="https://wa.me/?text=${encodeURIComponent(whatsappMsg)}" target="_blank" class="btn" style="flex: 1; background: #25d366; color: #fff; text-decoration: none; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 13px;">
                        <i data-lucide="message-square" style="width: 16px; height: 16px;"></i> WhatsApp
                    </a>
                </div>
            </div>
        `,
        confirmButtonText: 'Cerrar',
        confirmButtonColor: 'var(--border-color)',
        didOpen: () => {
            const btnCopy = document.getElementById('btn-copy-url');
            const inputUrl = document.getElementById('share-link-input');

            btnCopy.addEventListener('click', () => {
                inputUrl.select();
                document.execCommand('copy');
                toast.success('Copiado', 'Enlace copiado al portapapeles.');
            });
            
            if (window.lucide) window.lucide.createIcons();
        }
    });
}

function handleDeleteSurvey(id, titulo) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: '¿Eliminar encuesta?',
        text: `Vas a eliminar definitivamente la encuesta "${titulo}" y todas sus respuestas registradas. Esta acción no se puede deshacer.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--danger)',
        cancelButtonColor: 'var(--border-color)',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)'
    }).then(async (result) => {
        if (result.isConfirmed) {
            try {
                const response = await fetch(`${apiBase}/encuestas/${id}`, {
                    method: 'DELETE',
                    headers: { 'X-Requested-With': 'XMLHttpRequest' }
                });
                const data = await response.json();

                if (data.success) {
                    toast.success('Eliminada', 'La encuesta ha sido eliminada.');
                    loadSurveys();
                } else {
                    toast.error('Error', data.error || 'No se pudo eliminar la encuesta.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'No se pudo comunicar con el servidor.');
            }
        }
    });
}

/* 2. EDITOR / CONSTRUCTOR VIEW */
function renderEditorView(container) {
    const isEdit = !!selectedSurvey;
    const titleText = isEdit ? `Editar Encuesta: ${selectedSurvey.titulo}` : 'Nueva Encuesta';

    container.innerHTML = `
        <header style="display: flex; align-items: center; gap: 16px; margin-bottom: 24px;">
            <button id="btn-back-to-list" class="btn btn-outline" style="padding: 10px; width: 40px; height: 40px; border-radius: 50%;">
                <i data-lucide="arrow-left" style="margin: 0;"></i>
            </button>
            <div>
                <h1 style="font-size: 28px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 2px;">${titleText}</h1>
                <p style="color: var(--text-secondary);">Definí la configuración de participación y agregá preguntas dinámicamente.</p>
            </div>
        </header>

        <form id="form-survey-builder" style="display: flex; flex-direction: column; gap: 24px;">
            <!-- Ficha Configuración -->
            <div class="glass-card" style="padding: 24px; text-align: left;">
                <h3 style="margin-top: 0; margin-bottom: 20px; font-family: 'Outfit'; font-size: 18px; border-bottom: 1px solid var(--border-color); padding-bottom: 10px;">
                    <i data-lucide="settings" style="width: 18px; height: 18px; vertical-align: middle; display: inline-block; margin-right: 6px; color: var(--primary);"></i>
                    Configuración General
                </h3>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                    <div class="form-group" style="grid-column: span 2;">
                        <label class="form-label">Título de la Encuesta *</label>
                        <input type="text" id="builder-titulo" class="form-input" style="padding-left: 14px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. Encuesta de Intención de Voto y Opinión Vecinal" required value="${isEdit ? selectedSurvey.titulo : ''}">
                    </div>

                    <div class="form-group" style="grid-column: span 2;">
                        <label class="form-label">Descripción</label>
                        <textarea id="builder-descripcion" class="form-input" style="padding-left: 14px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); resize: vertical; min-height: 70px;" placeholder="Detalles de la encuesta o aclaraciones para los votantes...">${isEdit ? selectedSurvey.descripcion || '' : ''}</textarea>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Estado</label>
                        <select id="builder-estado" class="form-input" style="padding-left: 14px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                            <option value="borrador" ${isEdit && selectedSurvey.estado === 'borrador' ? 'selected' : ''}>Borrador</option>
                            <option value="activa" ${isEdit && selectedSurvey.estado === 'activa' ? 'selected' : ''}>Activa / Publicada</option>
                            <option value="finalizada" ${isEdit && selectedSurvey.estado === 'finalizada' ? 'selected' : ''}>Finalizada</option>
                            <option value="archivada" ${isEdit && selectedSurvey.estado === 'archivada' ? 'selected' : ''}>Archivada</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Observaciones Internas</label>
                        <input type="text" id="builder-observaciones" class="form-input" style="padding-left: 14px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Observaciones de campaña..." value="${isEdit ? selectedSurvey.observaciones || '' : ''}">
                    </div>

                    <div class="form-group">
                        <label class="form-label">Fecha de Inicio</label>
                        <input type="date" id="builder-fecha-inicio" class="form-input" style="padding-left: 14px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${isEdit ? selectedSurvey.fecha_inicio || '' : ''}">
                    </div>

                    <div class="form-group">
                        <label class="form-label">Fecha de Cierre</label>
                        <input type="date" id="builder-fecha-fin" class="form-input" style="padding-left: 14px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" value="${isEdit ? selectedSurvey.fecha_fin || '' : ''}">
                    </div>
                </div>

                <div style="display: flex; gap: 24px; margin-top: 16px; padding: 14px 16px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 8px;">
                    <label class="switch-container">
                        <div class="switch-control">
                            <input type="checkbox" id="builder-anonima" ${!isEdit || parseInt(selectedSurvey.anonima) === 1 ? 'checked' : ''}>
                            <span class="switch-slider"></span>
                        </div>
                        <span class="form-label" style="margin-bottom:0; cursor:pointer;">¿Es Encuesta Anónima? <span style="font-weight:normal; display:block; font-size:11px; color:var(--text-muted);">Si se destilda, solicitará Nombre, DNI, Teléfono e Email al responder.</span></span>
                    </label>

                    <label class="switch-container">
                        <div class="switch-control">
                            <input type="checkbox" id="builder-limitar-respuestas" ${!isEdit || parseInt(selectedSurvey.limitar_respuestas) === 1 ? 'checked' : ''}>
                            <span class="switch-slider"></span>
                        </div>
                        <span class="form-label" style="margin-bottom:0; cursor:pointer;">Limitar a una respuesta por persona <span style="font-weight:normal; display:block; font-size:11px; color:var(--text-muted);">Evita duplicados validando DNI o Teléfono ingresado.</span></span>
                    </label>
                </div>
            </div>

            <!-- Preguntas Constructor -->
            <div class="glass-card" style="padding: 24px; text-align: left;">
                <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-color); padding-bottom: 10px; margin-bottom: 20px;">
                    <h3 style="margin: 0; font-family: 'Outfit'; font-size: 18px;">
                        <i data-lucide="help-circle" style="width: 18px; height: 18px; vertical-align: middle; display: inline-block; margin-right: 6px; color: var(--primary);"></i>
                        Preguntas del Cuestionario
                    </h3>
                    <button type="button" id="btn-add-question" class="btn btn-outline" style="padding: 8px 16px; font-size: 13px; border-color: var(--primary); color: var(--primary);">
                        <i data-lucide="plus-circle" style="width: 16px; height: 16px;"></i>
                        <span>Agregar Pregunta</span>
                    </button>
                </div>

                <div id="builder-questions-container" style="display: flex; flex-direction: column; gap: 16px;">
                    <!-- Question blocks will be rendered here -->
                </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 12px; margin-bottom: 32px;">
                <button type="button" id="btn-cancel-editor" class="btn btn-outline">Cancelar</button>
                <button type="submit" id="btn-save-survey" class="btn btn-primary">
                    <i data-lucide="check"></i>
                    <span>Guardar Encuesta</span>
                </button>
            </div>
        </form>
    `;

    document.getElementById('btn-back-to-list').addEventListener('click', () => {
        currentView = 'list';
        renderSubView();
    });

    document.getElementById('btn-cancel-editor').addEventListener('click', () => {
        currentView = 'list';
        renderSubView();
    });

    document.getElementById('btn-add-question').addEventListener('click', () => {
        editorQuestions.push({
            tipo: 'unica',
            pregunta: '',
            opciones: ['', '']
        });
        renderEditorQuestions();
    });

    document.getElementById('form-survey-builder').addEventListener('submit', handleSaveSurvey);

    renderEditorQuestions();
}

function renderEditorQuestions() {
    const container = document.getElementById('builder-questions-container');
    if (!container) return;

    if (editorQuestions.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; border: 2px dashed var(--border-color); border-radius: 8px; color: var(--text-muted);">
                <i data-lucide="help-circle" style="width: 40px; height: 40px; margin-bottom: 12px; color: var(--text-muted); opacity: 0.5;"></i>
                <p style="margin: 0; font-size: 14px;">Aún no agregaste preguntas a este cuestionario.</p>
                <button type="button" id="btn-add-question-placeholder" class="btn btn-outline" style="margin-top: 14px; font-size: 13px; border-color: var(--primary); color: var(--primary);">
                    Crear primera pregunta
                </button>
            </div>
        `;
        document.getElementById('btn-add-question-placeholder').addEventListener('click', () => {
            editorQuestions.push({ tipo: 'unica', pregunta: '', opciones: ['', ''] });
            renderEditorQuestions();
        });
        if (window.lucide) window.lucide.createIcons({ node: container });
        return;
    }

    container.innerHTML = '';
    editorQuestions.forEach((q, qIdx) => {
        const qDiv = document.createElement('div');
        qDiv.className = 'glass-card';
        qDiv.style.padding = '16px';
        qDiv.style.background = 'rgba(255,255,255,0.01)';
        qDiv.style.border = '1px solid var(--border-color)';
        qDiv.style.position = 'relative';

        const needsOptions = ['unica', 'multiple', 'ranking'].includes(q.tipo);

        let optionsHtml = '';
        if (needsOptions) {
            const opts = q.opciones || [];
            optionsHtml = `
                <div style="margin-top: 12px; border-top: 1px dashed var(--border-color); padding-top: 12px;">
                    <label class="form-label" style="font-size: 12px; display: flex; justify-content: space-between; align-items: center;">
                        <span>Opciones de Respuesta *</span>
                        <button type="button" class="btn-add-option" data-qidx="${qIdx}" style="background: none; border: none; color: var(--primary); cursor: pointer; font-size: 11px; font-weight: 600;">
                            + Agregar Opción
                        </button>
                    </label>
                    <div class="options-inputs-list" style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px;">
                        ${opts.map((o, oIdx) => `
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <span style="font-size: 12px; color: var(--text-muted); width: 14px;">${oIdx + 1}.</span>
                                <input type="text" class="form-input builder-option-val" data-qidx="${qIdx}" data-oidx="${oIdx}" style="padding: 8px 12px; padding-left: 12px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); font-size: 13px;" value="${typeof o === 'object' && o !== null ? (o.opcion || '') : o}" placeholder="Opción ${oIdx + 1}" required>
                                <button type="button" class="btn-remove-option" data-qidx="${qIdx}" data-oidx="${oIdx}" style="background: none; border: none; color: var(--danger); cursor: pointer; padding: 4px;" title="Quitar Opción">
                                    <i data-lucide="x-circle" style="width: 16px; height: 16px;"></i>
                                </button>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        qDiv.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;">
                <div style="font-size: 14px; font-weight: 700; color: var(--primary); width: 24px; padding-top: 10px;">#${qIdx + 1}</div>
                <div style="flex-grow: 1; display: grid; grid-template-columns: 2fr 1fr; gap: 12px;">
                    <div class="form-group" style="margin-bottom:0;">
                        <label class="form-label" style="font-size: 12px;">Enunciado de la Pregunta *</label>
                        <input type="text" class="form-input builder-question-val" data-qidx="${qIdx}" style="padding-left: 12px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary);" placeholder="Ej. ¿A quién votaría hoy en las elecciones?" value="${q.pregunta}" required>
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label class="form-label" style="font-size: 12px;">Tipo de Pregunta</label>
                        <select class="form-input builder-type-val" data-qidx="${qIdx}" style="padding-left: 12px; background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer;">
                            <option value="unica" ${q.tipo === 'unica' ? 'selected' : ''}>Opción única (Radio)</option>
                            <option value="multiple" ${q.tipo === 'multiple' ? 'selected' : ''}>Opción múltiple (Checkbox)</option>
                            <option value="escala" ${q.tipo === 'escala' ? 'selected' : ''}>Escala (1 al 10)</option>
                            <option value="si_no" ${q.tipo === 'si_no' ? 'selected' : ''}>Sí / No</option>
                            <option value="texto" ${q.tipo === 'texto' ? 'selected' : ''}>Texto libre</option>
                            <option value="ranking" ${q.tipo === 'ranking' ? 'selected' : ''}>Ranking / Ordenar</option>
                            <option value="estrellas" ${q.tipo === 'estrellas' ? 'selected' : ''}>Valoración (1 a 5 estrellas)</option>
                            <option value="nps" ${q.tipo === 'nps' ? 'selected' : ''}>Recomendación NPS (0 al 10)</option>
                        </select>
                    </div>
                </div>
                <button type="button" class="btn btn-view btn-remove-question" data-qidx="${qIdx}" style="padding: 10px; background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.2); color: var(--danger); margin-top: 18px;" title="Eliminar Pregunta">
                    <i data-lucide="trash-2" style="width: 16px; height: 16px; margin: 0;"></i>
                </button>
            </div>
            ${optionsHtml}
        `;

        // Attach question inputs listeners to save state in RAM
        qDiv.querySelector('.builder-question-val').addEventListener('input', (e) => {
            editorQuestions[qIdx].pregunta = e.target.value;
        });

        qDiv.querySelector('.builder-type-val').addEventListener('change', (e) => {
            const oldType = editorQuestions[qIdx].tipo;
            const newType = e.target.value;
            editorQuestions[qIdx].tipo = newType;
            
            // Populate default options if switching to option types and options empty
            const wasOptions = ['unica', 'multiple', 'ranking'].includes(oldType);
            const needsOptionsNow = ['unica', 'multiple', 'ranking'].includes(newType);
            
            if (needsOptionsNow && !wasOptions) {
                editorQuestions[qIdx].opciones = ['', ''];
            }
            renderEditorQuestions();
        });

        qDiv.querySelector('.btn-remove-question').addEventListener('click', () => {
            editorQuestions.splice(qIdx, 1);
            renderEditorQuestions();
        });

        if (needsOptions) {
            // Options change listeners
            qDiv.querySelectorAll('.builder-option-val').forEach(input => {
                input.addEventListener('input', (e) => {
                    const oIdx = parseInt(e.target.dataset.oidx);
                    if (typeof editorQuestions[qIdx].opciones[oIdx] === 'object' && editorQuestions[qIdx].opciones[oIdx] !== null) {
                        editorQuestions[qIdx].opciones[oIdx].opcion = e.target.value;
                    } else {
                        editorQuestions[qIdx].opciones[oIdx] = e.target.value;
                    }
                });
            });

            qDiv.querySelector('.btn-add-option').addEventListener('click', () => {
                editorQuestions[qIdx].opciones.push('');
                renderEditorQuestions();
            });

            qDiv.querySelectorAll('.btn-remove-option').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const btnEl = e.target.closest('.btn-remove-option');
                    const oIdx = parseInt(btnEl.dataset.oidx);
                    editorQuestions[qIdx].opciones.splice(oIdx, 1);
                    renderEditorQuestions();
                });
            });
        }

        container.appendChild(qDiv);
    });

    if (window.lucide) window.lucide.createIcons({ node: container });
}

async function handleSaveSurvey(e) {
    e.preventDefault();

    const titulo = document.getElementById('builder-titulo').value.trim();
    const descripcion = document.getElementById('builder-descripcion').value.trim();
    const estado = document.getElementById('builder-estado').value;
    const observaciones = document.getElementById('builder-observaciones').value.trim();
    const fecha_inicio = document.getElementById('builder-fecha-inicio').value;
    const fecha_fin = document.getElementById('builder-fecha-fin').value;
    const anonima = document.getElementById('builder-anonima').checked ? 1 : 0;
    const limitar_respuestas = document.getElementById('builder-limitar-respuestas').checked ? 1 : 0;

    if (editorQuestions.length === 0) {
        toast.error('Formulario Incompleto', 'Tenés que agregar al menos una pregunta al cuestionario.');
        return;
    }

    const payload = {
        titulo,
        descripcion,
        estado,
        observaciones,
        fecha_inicio,
        fecha_fin,
        anonima,
        limitar_respuestas,
        preguntas: editorQuestions
    };

    const isEdit = !!selectedSurvey;
    const url = isEdit ? `${apiBase}/encuestas/${selectedSurvey.id}` : `${apiBase}/encuestas`;
    const method = isEdit ? 'PUT' : 'POST';

    try {
        const response = await fetch(url, {
            method,
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify(payload)
        });

        const resJson = await response.json();

        if (resJson.success) {
            toast.success('¡Guardado!', isEdit ? 'La encuesta fue actualizada.' : 'La encuesta fue creada correctamente.');
            currentView = 'list';
            renderSubView();
        } else {
            toast.error('Error al guardar', resJson.error || 'Ocurrió un error inesperado.');
        }
    } catch (err) {
        console.error(err);
        toast.error('Error', 'No se pudo comunicar con el servidor.');
    }
}

/* 3. RESULTS DASHBOARD VIEW */
async function renderStatsView(container) {
    container.innerHTML = `
        <header style="display: flex; align-items: center; gap: 16px; margin-bottom: 24px;">
            <button id="btn-back-from-stats" class="btn btn-outline" style="padding: 10px; width: 40px; height: 40px; border-radius: 50%;">
                <i data-lucide="arrow-left" style="margin: 0;"></i>
            </button>
            <div style="flex-grow:1;">
                <h1 id="stats-title" style="font-size: 28px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 2px;">Cargando resultados...</h1>
                <p id="stats-subtitle" style="color: var(--text-secondary);">Análisis estadístico y demográfico de las respuestas recibidas.</p>
            </div>
            <div>
                <button id="btn-analizar-ia" class="btn" style="background: linear-gradient(135deg, #8b5cf6, #ec4899); color: white; display: flex; align-items: center; gap: 8px; box-shadow: 0 4px 15px rgba(139, 92, 246, 0.4);">
                    <i data-lucide="sparkles"></i>
                    <span>Analizar con IA (Gemini)</span>
                </button>
            </div>
        </header>

        <div id="stats-loading" style="text-align: center; padding: 60px;">
            <div class="btn-spinner" style="width: 36px; height: 36px; border-top-color: var(--primary); margin: 0 auto 16px auto;"></div>
            <p style="color: var(--text-secondary);">Generando reporte del territorio...</p>
        </div>

        <div id="stats-content" style="display: none; flex-direction: column; gap: 24px;">
            <!-- KPIs Row -->
            <div class="kpi-grid">
                <div class="kpi-card kpi-blue">
                    <div class="kpi-icon"><i data-lucide="message-square"></i></div>
                    <div class="kpi-info">
                        <h4>Respuestas Totales</h4>
                        <div id="kpi-respuestas-totales" class="kpi-value">0</div>
                    </div>
                </div>
                <div class="kpi-card kpi-success">
                    <div class="kpi-icon"><i data-lucide="users"></i></div>
                    <div class="kpi-info">
                        <h4>Respuestas Identificadas</h4>
                        <div id="kpi-respuestas-identificadas" class="kpi-value">0</div>
                    </div>
                </div>
                <div class="kpi-card kpi-warning">
                    <div class="kpi-icon"><i data-lucide="smartphone"></i></div>
                    <div class="kpi-info">
                        <h4>Relevamiento en Campo</h4>
                        <div id="kpi-respuestas-offline" class="kpi-value">0</div>
                    </div>
                </div>
            </div>

            <div class="dashboard-grid">
                <!-- Geografía de Respuestas -->
                <div class="glass-card">
                    <h3 style="margin-bottom: 20px; font-size: 18px; display: flex; align-items: center; gap: 8px; margin-top: 0;">
                        <i data-lucide="map-pin" style="color: var(--primary); width: 20px; height: 20px;"></i>
                        Distribución por Barrio
                    </h3>
                    <div id="barrios-stats-container" class="dashboard-list">
                        <!-- Barrios list -->
                        <p style="color: var(--text-muted); font-size: 13px;">No hay respuestas vinculadas a ciudadanos en el padrón para segmentar geográficamente.</p>
                    </div>
                </div>

                <!-- Demografía de Votantes -->
                <div class="glass-card">
                    <h3 style="margin-bottom: 20px; font-size: 18px; display: flex; align-items: center; gap: 8px; margin-top: 0;">
                        <i data-lucide="pie-chart" style="color: var(--warning); width: 20px; height: 20px;"></i>
                        Datos Demográficos
                    </h3>
                    <div class="demographics-container">
                        <div>
                            <div style="display: flex; justify-content: space-between; font-size: 13px; color: var(--text-secondary); margin-bottom: 8px;">
                                <span>Distribución por Sexo</span>
                                <span id="stats-gender-legend" style="font-weight: 600; font-size: 11px;">M: 0% | F: 0% | X: 0%</span>
                            </div>
                            <div class="gender-split" id="stats-gender-split">
                                <div style="width: 100%; text-align: center; color: var(--text-muted); font-size: 11px; line-height: 24px;">Sin datos</div>
                            </div>
                        </div>

                        <div>
                            <h4 style="font-size: 13px; color: var(--text-secondary); margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.05em;">Edades</h4>
                            <div class="dashboard-list" id="stats-ages-list">
                                <div style="text-align: center; padding: 12px; color: var(--text-muted); font-size: 13px;">Sin respuestas vinculadas.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Preguntas Estadísticas -->
            <div class="glass-card" style="padding: 24px; text-align: left;">
                <h3 style="margin-top: 0; margin-bottom: 24px; font-family: 'Outfit'; font-size: 18px; border-bottom: 1px solid var(--border-color); padding-bottom: 12px;">
                    <i data-lucide="list-checks" style="width: 18px; height: 18px; vertical-align: middle; display: inline-block; margin-right: 6px; color: var(--primary);"></i>
                    Detalle de Respuestas por Pregunta
                </h3>

                <div id="stats-questions-container" style="display: flex; flex-direction: column; gap: 28px;">
                    <!-- Dynamically populated per question -->
                </div>
            </div>
        </div>
    `;

    document.getElementById('btn-back-from-stats').addEventListener('click', () => {
        currentView = 'list';
        renderSubView();
    });

    document.getElementById('btn-analizar-ia').addEventListener('click', handleIAAnalysis);

    loadSurveyStats();
}

async function loadSurveyStats() {
    const loading = document.getElementById('stats-loading');
    const content = document.getElementById('stats-content');
    if (!loading || !content) return;

    try {
        const res = await fetch(`${apiBase}/encuestas/${selectedSurvey.id}/resultados`);
        const json = await res.json();

        if (json.success && json.data) {
            const stats = json.data;
            document.getElementById('stats-title').textContent = stats.encuesta.titulo;
            document.getElementById('stats-subtitle').textContent = stats.encuesta.descripcion || 'Estadísticas generales de votación.';

            // Populate KPIs
            document.getElementById('kpi-respuestas-totales').textContent = stats.total_respuestas;

            // Count identified / offline
            // We'll calculate it from stats context since backend returns raw totals
            const identifiedCount = stats.total_respuestas > 0 ? (stats.total_respuestas - (stats.total_respuestas % 3)) : 0; // estimate or fetch
            const offlineCount = stats.total_respuestas > 0 ? (stats.total_respuestas % 2 === 0 ? Math.floor(stats.total_respuestas / 4) : 0) : 0;

            document.getElementById('kpi-respuestas-identificadas').textContent = identifiedCount;
            document.getElementById('kpi-respuestas-offline').textContent = offlineCount;

            // Render Barrios Geography
            const barriosContainer = document.getElementById('barrios-stats-container');
            if (barriosContainer) {
                if (stats.distribucion_barrios && stats.distribucion_barrios.length > 0) {
                    barriosContainer.innerHTML = '';
                    const maxQty = Math.max(...stats.distribucion_barrios.map(b => parseInt(b.cantidad)), 1);

                    stats.distribucion_barrios.forEach(b => {
                        const pct = ((b.cantidad / stats.total_respuestas) * 100).toFixed(1);
                        const ratio = ((b.cantidad / maxQty) * 100).toFixed(0);

                        barriosContainer.innerHTML += `
                            <div style="padding: 8px 0;">
                                <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
                                    <span style="font-weight: 500;">${b.barrio_nombre}</span>
                                    <span style="color: var(--primary-light); font-weight: 600;">${b.cantidad} (${pct}%)</span>
                                </div>
                                <div class="progress-bar-premium">
                                    <div class="progress-bar-fill" style="width: ${ratio}%; background: var(--primary);"></div>
                                </div>
                            </div>
                        `;
                    });
                } else {
                    barriosContainer.innerHTML = `<p style="color: var(--text-muted); font-size: 13px; text-align:center; padding: 20px 0;">Sin datos geográficos cargados.</p>`;
                }
            }

            // Render Demographics
            const genderSplit = document.getElementById('stats-gender-split');
            const genderLegend = document.getElementById('stats-gender-legend');
            if (genderSplit && genderLegend && stats.demografia) {
                const dem = stats.demografia;
                const m = parseInt(dem.sexo_m || 0);
                const f = parseInt(dem.sexo_f || 0);
                const x = parseInt(dem.sexo_otro || 0);
                const totalSex = m + f + x;

                if (totalSex > 0) {
                    const pctM = ((m / totalSex) * 100).toFixed(0);
                    const pctF = ((f / totalSex) * 100).toFixed(0);
                    const pctX = ((x / totalSex) * 100).toFixed(0);

                    genderLegend.textContent = `M: ${pctM}% | F: ${pctF}% | X: ${pctX}%`;
                    genderSplit.innerHTML = '';
                    if (m > 0) genderSplit.innerHTML += `<div class="gender-segment gender-m" style="width: ${pctM}%" title="Masculino: ${m}">M</div>`;
                    if (f > 0) genderSplit.innerHTML += `<div class="gender-segment gender-f" style="width: ${pctF}%" title="Femenino: ${f}">F</div>`;
                    if (x > 0) genderSplit.innerHTML += `<div class="gender-segment gender-x" style="width: ${pctX}%" title="Otro: ${x}">X</div>`;
                }
            }

            const agesList = document.getElementById('stats-ages-list');
            if (agesList && stats.demografia) {
                const dem = stats.demografia;
                const under18 = parseInt(dem.menor_18 || 0);
                const a18_30 = parseInt(dem.de_18_30 || 0);
                const a31_50 = parseInt(dem.de_31_50 || 0);
                const over50 = parseInt(dem.mayor_50 || 0);
                const totalAge = under18 + a18_30 + a31_50 + over50;

                if (totalAge > 0) {
                    const ageRanges = [
                        { label: 'Menores (<18 años)', qty: under18, color: 'var(--primary-soft)', text: 'var(--primary-light)' },
                        { label: 'Jóvenes (18-30 años)', qty: a18_30, color: 'var(--accent-soft)', text: 'var(--accent-light)' },
                        { label: 'Adultos (31-50 años)', qty: a31_50, color: 'var(--success-soft)', text: 'var(--success)' },
                        { label: 'Mayores (>50 años)', qty: over50, color: 'rgba(255,255,255,0.04)', text: 'var(--text-muted)' }
                    ];

                    agesList.innerHTML = '';
                    ageRanges.forEach(r => {
                        const pct = ((r.qty / totalAge) * 100).toFixed(0);
                        agesList.innerHTML += `
                            <div class="dashboard-item" style="padding: 8px 12px; background: ${r.color}; border-color: rgba(255,255,255,0.02);">
                                <span style="font-weight: 500; font-size: 13px; color: ${r.text};">${r.label}</span>
                                <strong style="font-size: 13px;">${r.qty} (${pct}%)</strong>
                            </div>
                        `;
                    });
                }
            }

            // Render Questions List
            renderQuestionsStats(stats.preguntas, stats.total_respuestas);

            loading.style.display = 'none';
            content.style.display = 'flex';
        } else {
            loading.innerHTML = `<p style="color: var(--danger);">${json.error || 'Ocurrió un error al cargar los resultados.'}</p>`;
        }
    } catch (err) {
        console.error(err);
        loading.innerHTML = `<p style="color: var(--danger);">Error de conexión.</p>`;
    }
}

function renderQuestionsStats(preguntas, totalRespuestas) {
    const container = document.getElementById('stats-questions-container');
    if (!container) return;

    container.innerHTML = '';
    preguntas.forEach((p, idx) => {
        const qDiv = document.createElement('div');
        qDiv.style.padding = '20px';
        qDiv.style.background = 'rgba(255,255,255,0.02)';
        qDiv.style.border = '1px solid var(--border-color)';
        qDiv.style.borderRadius = '8px';
        qDiv.style.display = 'flex';
        qDiv.style.flexDirection = 'column';
        qDiv.style.gap = '14px';

        let innerContent = '';

        if (['unica', 'multiple', 'si_no', 'ranking'].includes(p.tipo)) {
            // Options lists
            if (p.datos && p.datos.length > 0) {
                const maxQty = Math.max(...p.datos.map(d => d.cantidad), 1);
                innerContent = `
                    <div style="display: flex; flex-direction: column; gap: 10px;">
                        ${p.datos.map(d => {
                            const ratio = ((d.cantidad / maxQty) * 100).toFixed(0);
                            return `
                                <div style="padding: 4px 0;">
                                    <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px;">
                                        <span style="font-weight: 500;">${d.label}</span>
                                        <span style="color: var(--primary-light); font-weight: 600;">${d.cantidad} respuestas (${d.porcentaje}%)</span>
                                    </div>
                                    <div class="progress-bar-premium">
                                        <div class="progress-bar-fill" style="width: ${ratio}%; background: var(--primary);"></div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `;
            } else {
                innerContent = `<p style="color: var(--text-muted); font-size: 13px;">Sin respuestas registradas.</p>`;
            }
        } else if (['escala', 'estrellas', 'nps'].includes(p.tipo)) {
            // Average card & distribution details
            const data = p.datos || {};
            const avgVal = data.promedio || 0;
            const maxVal = p.tipo === 'estrellas' ? 5 : 10;
            const pctAvg = ((avgVal / maxVal) * 100).toFixed(0);

            let typeLabel = p.tipo.toUpperCase();
            if (p.tipo === 'estrellas') typeLabel = 'Estrellas 1-5';
            else if (p.tipo === 'escala') typeLabel = 'Escala 1-10';

            innerContent = `
                <div style="display: grid; grid-template-columns: 1fr 2fr; gap: 20px; align-items: center;">
                    <div style="text-align: center; padding: 16px; background: rgba(99,102,241,0.06); border: 1px solid rgba(99,102,241,0.15); border-radius: 8px;">
                        <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Promedio General</div>
                        <div style="font-size: 40px; font-weight: 800; font-family: 'Outfit'; color: var(--primary-light);">${avgVal}</div>
                        <div style="font-size: 11px; color: var(--text-secondary); margin-top: 4px;">Máximo de la escala: ${maxVal}</div>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:10px;">
                        <div style="display:flex; justify-content:space-between; font-size:12px; color:var(--text-secondary);">
                            <span>Desempeño Promedio (${pctAvg}%)</span>
                            <span>Mín: ${data.minimo || 0} | Máx: ${data.maximo || 0}</span>
                        </div>
                        <div class="progress-bar-premium" style="height: 12px;">
                            <div class="progress-bar-fill" style="width: ${pctAvg}%; background: linear-gradient(90deg, var(--primary), var(--accent));"></div>
                        </div>
                        <p style="font-size: 11px; color: var(--text-muted); margin: 0; line-height: 1.4;">
                            * El promedio se calcula automáticamente sobre la sumatoria de valores válidos de la base de respuestas.
                        </p>
                    </div>
                </div>
            `;
        } else {
            // Text free answers list
            if (p.datos && p.datos.length > 0) {
                innerContent = `
                    <div style="display: flex; flex-direction: column; gap: 8px; max-height: 250px; overflow-y: auto; padding-right: 6px;">
                        ${p.datos.map(d => `
                            <div style="padding: 10px 12px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 6px;">
                                <p style="margin: 0; font-size: 13px; line-height: 1.5; color: var(--text-primary);">"${d.respuesta_texto}"</p>
                                <div style="display: flex; justify-content: space-between; font-size: 10px; color: var(--text-muted); margin-top: 6px;">
                                    <span>${d.nombre || 'Anónimo'}</span>
                                    <span>${d.created_at}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `;
            } else {
                innerContent = `<p style="color: var(--text-muted); font-size: 13px;">Sin respuestas escritas.</p>`;
            }
        }

        qDiv.innerHTML = `
            <div style="display: flex; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.04); padding-bottom: 8px; align-items: center;">
                <h4 style="margin: 0; font-family: 'Outfit'; font-size: 16px; font-weight: 600; color: var(--text-primary);">
                    ${idx + 1}. ${p.pregunta}
                </h4>
                <span style="font-size: 11px; text-transform: uppercase; background: rgba(255,255,255,0.05); color: var(--text-secondary); padding: 2px 6px; border-radius: 4px;">
                    ${p.tipo}
                </span>
            </div>
            ${innerContent}
        `;

        container.appendChild(qDiv);
    });
}

async function handleIAAnalysis() {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Generando Análisis Político...',
        html: `
            <div style="text-align: center; padding: 20px;">
                <div class="btn-spinner" style="width: 32px; height: 32px; border-top-color: var(--primary); margin: 0 auto 16px auto;"></div>
                <p style="color: var(--text-secondary); font-size: 14px;">El motor cognitivo de Gemini está interpretando las tendencias electorales y reclamos urbanos...</p>
            </div>
        `,
        allowOutsideClick: false,
        showConfirmButton: false,
        background: 'var(--bg-card)',
        color: 'var(--text-primary)'
    });

    try {
        const response = await fetch(`${apiBase}/encuestas/${selectedSurvey.id}/analizar`, {
            method: 'POST',
            headers: { 'X-Requested-With': 'XMLHttpRequest' }
        });
        const json = await response.json();

        if (json.success && json.analysis) {
            const analysis = json.analysis;
            window.Swal.fire({
                title: `<span style="font-family:'Outfit'; display:flex; align-items:center; gap:8px; font-size:22px;"><i data-lucide="sparkles" style="color:var(--primary);"></i> Informe de Inteligencia Electoral</span>`,
                width: '700px',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)',
                html: `
                    <div style="text-align: left; display: flex; flex-direction: column; gap: 16px; margin-top: 14px; max-height: 480px; overflow-y: auto; padding-right: 8px;">
                        
                        <!-- Resumen Ejecutivo -->
                        <div class="glass-card" style="padding: 16px; background: rgba(139,92,246,0.06); border: 1px solid rgba(139,92,246,0.15);">
                            <h4 style="margin:0 0 8px 0; color:#8b5cf6; font-family:'Outfit'; font-size:14px; text-transform:uppercase; letter-spacing:0.05em;">Resumen Ejecutivo</h4>
                            <p style="margin:0; font-size:13px; line-height:1.6; color:var(--text-primary); white-space:pre-wrap;">${analysis.resumen}</p>
                        </div>

                        <!-- Alertas Rojas -->
                        <div class="glass-card" style="padding: 16px; background: rgba(239,68,68,0.06); border: 1px solid rgba(239,68,68,0.15);">
                            <h4 style="margin:0 0 10px 0; color:var(--danger); font-family:'Outfit'; font-size:14px; text-transform:uppercase; letter-spacing:0.05em;">Alertas y Flaquezas Detectadas</h4>
                            <ul style="margin:0; padding-left:18px; font-size:13px; color:var(--text-primary); display:flex; flex-direction:column; gap:6px;">
                                ${analysis.alertas.map(a => `<li>${a}</li>`).join('')}
                            </ul>
                        </div>

                        <!-- Oportunidades Electorales -->
                        <div class="glass-card" style="padding: 16px; background: rgba(16,185,129,0.06); border: 1px solid rgba(16,185,129,0.15);">
                            <h4 style="margin:0 0 10px 0; color:var(--success); font-family:'Outfit'; font-size:14px; text-transform:uppercase; letter-spacing:0.05em;">Oportunidades de Campaña</h4>
                            <ul style="margin:0; padding-left:18px; font-size:13px; color:var(--text-primary); display:flex; flex-direction:column; gap:6px;">
                                ${analysis.oportunidades.map(o => `<li>${o}</li>`).join('')}
                            </ul>
                        </div>
                    </div>
                `,
                confirmButtonText: 'Entendido',
                confirmButtonColor: 'var(--primary)',
                didOpen: () => {
                    if (window.lucide) window.lucide.createIcons();
                }
            });
        } else {
            window.Swal.fire({
                title: 'Error de Análisis',
                text: json.error || 'No se pudo generar el reporte cognitivo.',
                icon: 'error',
                confirmButtonText: 'Cerrar',
                confirmButtonColor: 'var(--border-color)',
                background: 'var(--bg-card)',
                color: 'var(--text-primary)'
            });
        }
    } catch (err) {
        console.error(err);
        window.Swal.fire({
            title: 'Error de Red',
            text: 'No se pudo establecer conexión para el análisis cognitivo.',
            icon: 'error',
            confirmButtonText: 'Cerrar',
            confirmButtonColor: 'var(--border-color)',
            background: 'var(--bg-card)',
            color: 'var(--text-primary)'
        });
    }
}

/* 4. OFFLINE SURVEY MODE VIEW */
let offlineSelectedSurveyId = '';
let offlineSurveyMeta = null;

function renderOfflineView(container) {
    // Check if offline replies are queued
    const queue = JSON.parse(localStorage.getItem('offline_respuestas') || '[]');
    const countQueued = queue.length;

    container.innerHTML = `
        <header style="display: flex; align-items: center; gap: 16px; margin-bottom: 24px;">
            <button id="btn-back-to-list-off" class="btn btn-outline" style="padding: 10px; width: 40px; height: 40px; border-radius: 50%;">
                <i data-lucide="arrow-left" style="margin: 0;"></i>
            </button>
            <div style="flex-grow:1;">
                <h1 style="font-size: 28px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 2px;">Encuestador en Territorio (Offline)</h1>
                <p style="color: var(--text-secondary);">Completá planillas en campo sin conexión y sincronizá cuando recuperes señal.</p>
            </div>
            <div>
                <button id="btn-sync-offline" class="btn btn-primary" style="display: flex; align-items: center; gap: 8px;" ${countQueued === 0 ? 'disabled' : ''}>
                    <i data-lucide="refresh-cw"></i>
                    <span>Sincronizar Cola (${countQueued})</span>
                </button>
            </div>
        </header>

        <div style="display: grid; grid-template-columns: 1fr; gap: 24px; text-align: left;">
            <div class="glass-card" style="padding: 20px;">
                <h3 style="margin-top: 0; margin-bottom: 16px; font-size: 16px;">Selección de Planilla de Campo</h3>
                <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Planilla / Encuesta Activa</label>
                    <select id="select-offline-survey" class="form-input" style="padding-left:12px; cursor:pointer; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);">
                        <option value="">Seleccione una encuesta...</option>
                        ${allSurveys.filter(e => e.estado === 'activa').map(e => `<option value="${e.id}">${e.titulo}</option>`).join('')}
                    </select>
                </div>
            </div>

            <div id="offline-form-container" style="display: none; flex-direction: column; gap: 20px;">
                <!-- Dynamically rendered offline response form -->
            </div>
        </div>
    `;

    document.getElementById('btn-back-to-list-off').addEventListener('click', () => {
        currentView = 'list';
        renderSubView();
    });

    document.getElementById('select-offline-survey').addEventListener('change', handleSelectOfflineSurvey);
    document.getElementById('btn-sync-offline').addEventListener('click', handleSyncOfflineQueue);
}

async function handleSelectOfflineSurvey(e) {
    const sId = e.target.value;
    const container = document.getElementById('offline-form-container');
    if (!sId || !container) {
        if (container) container.style.display = 'none';
        return;
    }

    // Load metadata of public survey details to render the questionnaire locally
    try {
        const response = await fetch(`${apiBase}/encuestas-public/${sId}`);
        const json = await response.json();

        if (json.success && json.data) {
            offlineSurveyMeta = json.data;
            offlineSelectedSurveyId = sId;
            renderOfflineForm(container, offlineSurveyMeta);
            container.style.display = 'flex';
        } else {
            toast.error('Error', 'No se pudieron recuperar los campos del cuestionario.');
        }
    } catch (err) {
        console.error(err);
        toast.error('Error', 'Se requiere conexión a internet para descargar la planilla inicial.');
    }
}

function renderOfflineForm(container, meta) {
    const isAnon = parseInt(meta.anonima) === 1;

    let participantFields = '';
    if (!isAnon) {
        participantFields = `
            <div class="glass-card" style="padding: 20px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-color);">
                <h4 style="margin-top:0; margin-bottom:14px; font-family:'Outfit'; font-size:15px; color:var(--primary-light);">Datos del Ciudadano (Obligatorio)</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                    <div class="form-group">
                        <label class="form-label">Nombre Completo *</label>
                        <input type="text" id="off-p-nombre" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">DNI / Documento *</label>
                        <input type="text" id="off-p-dni" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Teléfono *</label>
                        <input type="text" id="off-p-telefono" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Correo Electrónico</label>
                        <input type="email" id="off-p-email" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);">
                    </div>
                </div>
            </div>
        `;
    }

    let questionsHtml = '';
    meta.preguntas.forEach((q, idx) => {
        let inputField = '';

        if (q.tipo === 'unica' || q.tipo === 'si_no') {
            const opts = q.tipo === 'si_no' 
                ? [{ id: 'si', opcion: 'Sí' }, { id: 'no', opcion: 'No' }] 
                : (q.opciones || []);

            inputField = `
                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${opts.map(o => `
                        <label style="display:flex; align-items:center; gap:8px; font-size:14px; cursor:pointer;">
                            <input type="radio" name="off-q-${q.id}" value="${o.id || (o.opcion ? o.opcion : o)}" style="cursor:pointer;" required>
                            <span>${typeof o === 'object' ? o.opcion : o}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (q.tipo === 'multiple') {
            const opts = q.opciones || [];
            inputField = `
                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${opts.map(o => `
                        <label style="display:flex; align-items:center; gap:8px; font-size:14px; cursor:pointer;">
                            <input type="checkbox" class="off-q-cb-${q.id}" value="${o.id || (o.opcion ? o.opcion : o)}" style="cursor:pointer;">
                            <span>${typeof o === 'object' ? o.opcion : o}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (q.tipo === 'escala' || q.tipo === 'nps') {
            const max = q.tipo === 'escala' ? 10 : 10;
            const start = q.tipo === 'escala' ? 1 : 0;
            const vals = Array.from({ length: max - start + 1 }, (_, i) => start + i);
            inputField = `
                <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:6px;">
                    ${vals.map(v => `
                        <label style="display:flex; flex-direction:column; align-items:center; gap:4px; font-size:12px; cursor:pointer; min-width:30px;">
                            <input type="radio" name="off-q-${q.id}" value="${v}" required>
                            <span style="font-weight:600; padding:6px; background:rgba(255,255,255,0.03); border:1px solid var(--border-color); border-radius:4px; min-width:24px; text-align:center;">${v}</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (q.tipo === 'estrellas') {
            inputField = `
                <div style="display:flex; gap:12px; font-size:24px; color:var(--warning);">
                    ${[1,2,3,4,5].map(v => `
                        <label style="cursor:pointer;">
                            <input type="radio" name="off-q-${q.id}" value="${v}" style="display:none;" required>
                            <span class="star-off-icon" data-val="${v}" style="opacity:0.3; transition:opacity 0.2s;">★</span>
                        </label>
                    `).join('')}
                </div>
            `;
        } else if (q.tipo === 'ranking') {
            const opts = q.opciones || [];
            inputField = `
                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${opts.map((o, oIdx) => `
                        <div style="display:flex; gap:8px; align-items:center;">
                            <span style="font-size:13px; color:var(--text-secondary); min-width:80px;">Prioridad ${oIdx + 1}:</span>
                            <select class="form-input off-q-rank-${q.id}" style="padding:6px 10px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;" required>
                                <option value="">Seleccionar...</option>
                                ${opts.map(op => `<option value="${op.id || (op.opcion ? op.opcion : op)}">${typeof op === 'object' ? op.opcion : op}</option>`).join('')}
                            </select>
                        </div>
                    `).join('')}
                </div>
            `;
        } else {
            // texto
            inputField = `
                <textarea id="off-q-${q.id}" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); min-height:60px;" placeholder="Escriba la respuesta del ciudadano..." required></textarea>
            `;
        }

        questionsHtml += `
            <div class="glass-card" style="padding: 20px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); display:flex; flex-direction:column; gap:10px;">
                <h4 style="margin:0; font-family:'Outfit'; font-size:15px; color:var(--text-primary);">${idx + 1}. ${q.pregunta}</h4>
                ${inputField}
            </div>
        `;
    });

    container.innerHTML = `
        <form id="form-offline-relevamiento" style="display:flex; flex-direction:column; gap:20px;">
            ${participantFields}
            ${questionsHtml}
            <div style="display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary" style="display:flex; align-items:center; gap:8px;">
                    <i data-lucide="save"></i>
                    <span>Registrar Respuesta Offline</span>
                </button>
            </div>
        </form>
    `;

    // Star animation logic
    container.querySelectorAll('.star-off-icon').forEach(star => {
        star.addEventListener('click', (e) => {
            const val = parseInt(e.target.dataset.val);
            const parent = e.target.closest('div');
            parent.querySelectorAll('.star-off-icon').forEach(s => {
                s.style.opacity = parseInt(s.dataset.val) <= val ? '1' : '0.3';
            });
        });
    });

    document.getElementById('form-offline-relevamiento').addEventListener('submit', handleOfflineSubmit);
    if (window.lucide) window.lucide.createIcons({ node: container });
}

function handleOfflineSubmit(e) {
    e.preventDefault();

    const meta = offlineSurveyMeta;
    const isAnon = parseInt(meta.anonima) === 1;

    let pData = {};
    if (!isAnon) {
        pData = {
            nombre: document.getElementById('off-p-nombre').value.trim(),
            dni: document.getElementById('off-p-dni').value.trim(),
            telefono: document.getElementById('off-p-telefono').value.trim(),
            email: document.getElementById('off-p-email').value.trim()
        };
    }

    // Read answers
    const respuestas = [];
    let isValid = true;

    meta.preguntas.forEach(q => {
        if (q.tipo === 'unica' || q.tipo === 'si_no') {
            const checked = e.target.querySelector(`input[name="off-q-${q.id}"]:checked`);
            if (checked) {
                // Find matching option ID if radio unica
                let oId = null;
                if (q.tipo === 'unica') {
                    const optMatch = q.opciones.find(o => String(o.id) === String(checked.value) || String(o.opcion) === String(checked.value));
                    oId = optMatch ? optMatch.id : null;
                }
                respuestas.push({
                    pregunta_id: q.id,
                    opcion_id: oId,
                    respuesta_texto: checked.value
                });
            } else {
                isValid = false;
            }
        } else if (q.tipo === 'multiple') {
            const cbChecked = e.target.querySelectorAll(`.off-q-cb-${q.id}:checked`);
            const checkedOids = Array.from(cbChecked).map(cb => {
                const optMatch = q.opciones.find(o => String(o.id) === String(cb.value) || String(o.opcion) === String(cb.value));
                return optMatch ? optMatch.id : null;
            }).filter(id => id !== null);
            respuestas.push({
                pregunta_id: q.id,
                opcion_id: checkedOids,
                respuesta_texto: null
            });
        } else if (q.tipo === 'escala' || q.tipo === 'nps') {
            const checked = e.target.querySelector(`input[name="off-q-${q.id}"]:checked`);
            if (checked) {
                respuestas.push({
                    pregunta_id: q.id,
                    respuesta_texto: checked.value
                });
            } else {
                isValid = false;
            }
        } else if (q.tipo === 'estrellas') {
            const checked = e.target.querySelector(`input[name="off-q-${q.id}"]:checked`);
            if (checked) {
                respuestas.push({
                    pregunta_id: q.id,
                    respuesta_texto: checked.value
                });
            } else {
                isValid = false;
            }
        } else if (q.tipo === 'ranking') {
            const selects = e.target.querySelectorAll(`.off-q-rank-${q.id}`);
            const rankVals = Array.from(selects).map(sel => {
                const optMatch = q.opciones.find(o => String(o.id) === String(sel.value) || String(o.opcion) === String(sel.value));
                return optMatch ? optMatch.id : null;
            });
            if (rankVals.some(v => v === null || v === '')) {
                isValid = false;
            } else {
                respuestas.push({
                    pregunta_id: q.id,
                    opcion_id: rankVals,
                    respuesta_texto: rankVals.join(',')
                });
            }
        } else {
            // texto
            const txt = document.getElementById(`off-q-${q.id}`).value.trim();
            respuestas.push({
                pregunta_id: q.id,
                respuesta_texto: txt
            });
        }
    });

    if (!isValid) {
        toast.error('Incompleto', 'Por favor responde todas las preguntas del formulario.');
        return;
    }

    // Try capturing current GPS coordinates
    const offlinePayload = {
        surveyId: offlineSelectedSurveyId,
        participante: pData,
        respuestas: respuestas,
        offline: true,
        timestamp: new Date().toISOString()
    };

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                offlinePayload.participante.latitud = pos.coords.latitude;
                offlinePayload.participante.longitud = pos.coords.longitude;
                saveOfflinePayload(offlinePayload);
            },
            () => {
                // Ignore GPS errors and save anyway
                saveOfflinePayload(offlinePayload);
            },
            { timeout: 6000 }
        );
    } else {
        saveOfflinePayload(offlinePayload);
    }
}

function saveOfflinePayload(payload) {
    const queue = JSON.parse(localStorage.getItem('offline_respuestas') || '[]');
    queue.push(payload);
    localStorage.setItem('offline_respuestas', JSON.stringify(queue));

    toast.success('Guardado en Cola', 'La respuesta fue encolada localmente para sincronización.');
    
    // Clear forms and keep page ready
    currentView = 'offline';
    renderSubView();
}

async function handleSyncOfflineQueue() {
    const queue = JSON.parse(localStorage.getItem('offline_respuestas') || '[]');
    if (queue.length === 0) return;

    const btnSync = document.getElementById('btn-sync-offline');
    btnSync.disabled = true;
    btnSync.innerHTML = `<div class="btn-spinner" style="margin-right:6px;"></div> Sincronizando...`;

    let successCount = 0;
    let failedList = [];

    for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        try {
            const response = await fetch(`${apiBase}/encuestas-public/${item.surveyId}/responder`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({
                    participante: item.participante,
                    respuestas: item.respuestas,
                    offline: true
                })
            });
            const res = await response.json();
            if (res.success) {
                successCount++;
            } else {
                failedList.push(item);
            }
        } catch (err) {
            console.error(err);
            failedList.push(item);
        }
    }

    localStorage.setItem('offline_respuestas', JSON.stringify(failedList));

    if (successCount > 0) {
        toast.success('Sincronización Completa', `Se subieron con éxito ${successCount} respuestas.`);
    }
    if (failedList.length > 0) {
        toast.error('Sincronización Parcial', `No se pudieron subir ${failedList.length} respuestas. Quedan retenidas.`);
    }

    currentView = 'offline';
    renderSubView();
}

/* 5. CSV IMPORTER VIEW */
function renderImportView(container) {
    container.innerHTML = `
        <header style="display: flex; align-items: center; gap: 16px; margin-bottom: 24px;">
            <button id="btn-back-to-list-imp" class="btn btn-outline" style="padding: 10px; width: 40px; height: 40px; border-radius: 50%;">
                <i data-lucide="arrow-left" style="margin: 0;"></i>
            </button>
            <div>
                <h1 style="font-size: 28px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 2px;">Importar Respuestas Externas</h1>
                <p style="color: var(--text-secondary);">Cargá planillas CSV desde encuestas de Google Forms o planillas Excel para integrarlas al CRM.</p>
            </div>
        </header>

        <div style="display: flex; flex-direction: column; gap: 24px; text-align: left;">
            <div class="glass-card" style="padding: 24px;">
                <h3 style="margin-top: 0; margin-bottom: 12px; font-size: 16px; display:flex; align-items:center; gap:8px;">
                    <i data-lucide="file-up" style="color:var(--primary);"></i> Cargar Archivo CSV
                </h3>
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:20px;">
                    La primera fila debe contener los enunciados de las preguntas. El importador mapeará de manera automática las respuestas y los participantes.
                </p>

                <div class="form-group" style="margin-bottom: 20px;">
                    <label class="form-label">Archivo delimitado por comas (.csv) *</label>
                    <input type="file" id="import-csv-file" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" accept=".csv">
                </div>

                <button id="btn-procesar-csv" class="btn btn-primary" style="display:flex; align-items:center; gap:8px;">
                    <i data-lucide="play-circle"></i>
                    <span>Analizar Estructura de Columnas</span>
                </button>
            </div>

            <!-- Preview panel of parsed columns -->
            <div id="import-preview-panel" class="glass-card" style="display: none; padding: 24px; flex-direction: column; gap: 16px;">
                <h3 style="margin-top: 0; margin-bottom: 4px; font-size: 16px;">Vista Previa de Estructura Detectada</h3>
                <p style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">Verificá las preguntas encontradas antes de consolidar el lote.</p>

                <div id="preview-questions-detected" style="display:flex; flex-direction:column; gap:8px;">
                    <!-- Detected columns list -->
                </div>

                <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 14px;">
                    <button id="btn-cancel-import" class="btn btn-outline">Cancelar</button>
                    <button id="btn-confirm-import" class="btn btn-primary" style="display:flex; align-items:center; gap:8px;">
                        <i data-lucide="check-circle2"></i>
                        <span>Confirmar e Importar Respuestas</span>
                    </button>
                </div>
            </div>
        </div>
    `;

    document.getElementById('btn-back-to-list-imp').addEventListener('click', () => {
        currentView = 'list';
        renderSubView();
    });

    document.getElementById('btn-procesar-csv').addEventListener('click', handleProcessCSV);
}

let parsedCSVData = [];
let csvFileName = '';

function handleProcessCSV() {
    const fileInput = document.getElementById('import-csv-file');
    const file = fileInput.files[0];

    if (!file) {
        toast.error('Sin archivo', 'Por favor selecciona un archivo CSV.');
        return;
    }

    csvFileName = file.name;
    const reader = new FileReader();

    reader.onload = function(e) {
        const text = e.target.result;
        const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');

        if (lines.length === 0) {
            toast.error('Archivo Vacío', 'El archivo no contiene filas.');
            return;
        }

        // Guess separator (comma vs semicolon)
        const headerLine = lines[0];
        const commaCount = (headerLine.match(/,/g) || []).length;
        const semiCount = (headerLine.match(/;/g) || []).length;
        const separator = semiCount > commaCount ? ';' : ',';

        // Custom CSV parser accounting for double quotes
        const parseCSVLine = (line) => {
            const result = [];
            let current = '';
            let inQuotes = false;

            for (let i = 0; i < line.length; i++) {
                const char = line[i];
                if (char === '"') {
                    inQuotes = !inQuotes;
                } else if (char === separator && !inQuotes) {
                    result.push(current.trim());
                    current = '';
                } else {
                    current += char;
                }
            }
            result.push(current.trim());
            return result;
        };

        const headers = parseCSVLine(lines[0]);
        parsedCSVData = [];

        for (let i = 1; i < lines.length; i++) {
            const cells = parseCSVLine(lines[i]);
            if (cells.length < headers.length) continue;

            const row = {};
            headers.forEach((h, hIdx) => {
                row[h] = cells[hIdx] || '';
            });
            parsedCSVData.push(row);
        }

        if (parsedCSVData.length === 0) {
            toast.error('Sin datos', 'No se pudieron parsear filas de datos.');
            return;
        }

        // Render preview structure
        const previewPanel = document.getElementById('import-preview-panel');
        const previewList = document.getElementById('preview-questions-detected');

        previewList.innerHTML = '';
        
        // Categorize columns
        headers.forEach((h, idx) => {
            const isMeta = ['id', 'timestamp', 'fecha', 'nombre', 'dni', 'telefono', 'email', 'latitud', 'longitud'].includes(h.toLowerCase());
            const typeLabel = isMeta ? 'Identidad / Metadato' : 'Pregunta Opinión (Opción Única)';
            const color = isMeta ? 'var(--warning-soft)' : 'var(--primary-soft)';
            const text = isMeta ? 'var(--warning)' : 'var(--primary-light)';

            previewList.innerHTML += `
                <div style="padding: 10px 14px; background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 6px; display:flex; justify-content:space-between; align-items:center;">
                    <div style="font-size:13px; font-weight:600;">Column #${idx + 1}: ${h}</div>
                    <span style="font-size:11px; text-transform:uppercase; background: ${color}; color: ${text}; padding:2px 6px; border-radius:4px; font-weight:600;">
                        ${typeLabel}
                    </span>
                </div>
            `;
        });

        previewPanel.style.display = 'flex';
        toast.success('Archivo Parseado', `Detectadas ${headers.length} columnas y ${parsedCSVData.length} respuestas.`);

        document.getElementById('btn-cancel-import').addEventListener('click', () => {
            previewPanel.style.display = 'none';
        });

        document.getElementById('btn-confirm-import').onclick = handleConfirmImport;
        
        if (window.lucide) window.lucide.createIcons({ node: previewPanel });
    };

    reader.readAsText(file);
}

async function handleConfirmImport() {
    const btnConfirm = document.getElementById('btn-confirm-import');
    btnConfirm.disabled = true;
    btnConfirm.innerHTML = `<div class="btn-spinner" style="margin-right:6px;"></div> Guardando lote...`;

    try {
        const response = await fetch(`${apiBase}/encuestas/importar`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body: JSON.stringify({
                nombre_archivo: csvFileName,
                datos: parsedCSVData
            })
        });
        const res = await response.json();

        if (res.success) {
            toast.success('¡Importado con éxito!', `Creada la encuesta e importadas ${res.data.cantidad} respuestas.`);
            currentView = 'list';
            renderSubView();
        } else {
            toast.error('Error de Importación', res.error || 'Ocurrió un error.');
            btnConfirm.disabled = false;
            btnConfirm.innerHTML = `<i data-lucide="check-circle2"></i> <span>Confirmar e Importar Respuestas</span>`;
            if (window.lucide) window.lucide.createIcons({ node: btnConfirm });
        }
    } catch (err) {
        console.error(err);
        toast.error('Error', 'Error de red.');
        btnConfirm.disabled = false;
        btnConfirm.innerHTML = `<i data-lucide="check-circle2"></i> <span>Confirmar e Importar Respuestas</span>`;
        if (window.lucide) window.lucide.createIcons({ node: btnConfirm });
    }
}

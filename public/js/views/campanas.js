/* CAMPAÑAS POLÍTICAS VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';

const apiBase = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public/api' 
    : '/api';

let activeView = 'list'; // 'list' | 'dashboard' | 'editor'
let currentTab = 'general'; // 'general' | 'objetivos' | 'equipos' | 'agenda' | 'segmentacion' | 'mapa' | 'ia_comparador'
let allCampanas = [];
let selectedCampana = null;
let campanaMap = null;
let markersGroup = null;

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
        return;
    }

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
                    <a href="/encuestas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="bar-chart-3"></i>
                        <span>Encuestas y Sondeos</span>
                    </a>
                    <a href="/campanas" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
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
                <div id="campanas-view-container" style="flex-grow: 1; display: flex; flex-direction: column;">
                    <!-- Sub-views will be dynamically injected here -->
                </div>
            </main>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Attach basic logout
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

    activeView = 'list';
    renderSubView();
}

function renderSubView() {
    const container = document.getElementById('campanas-view-container');
    if (!container) return;

    // Destroy leaflet maps context to prevent errors on mount/unmount
    if (campanaMap) {
        campanaMap.remove();
        campanaMap = null;
        markersGroup = null;
    }

    if (activeView === 'list') {
        renderListView(container);
    } else if (activeView === 'dashboard') {
        renderDashboardView(container);
    } else if (activeView === 'editor') {
        renderEditorView(container);
    }

    if (window.lucide) window.lucide.createIcons({ node: container });
}

/* 1. LIST SUB-VIEW */
async function renderListView(container) {
    container.innerHTML = `
        <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
            <div>
                <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Gestión de Campañas Políticas</h1>
                <p style="color: var(--text-secondary);">Planificá metas electorales, coordiná la militancia y proyectá resultados territoriales en tiempo real.</p>
            </div>
            <button id="btn-crear-campana" class="btn btn-primary">
                <i data-lucide="plus"></i>
                <span>Crear Campaña</span>
            </button>
        </header>

        <div class="glass-card" style="padding: 0; overflow: hidden;">
            <table style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 13px; text-transform: uppercase; background: rgba(0,0,0,0.1);">
                        <th style="padding: 16px;">Nombre / Identificador</th>
                        <th style="padding: 16px;">Estado</th>
                        <th style="padding: 16px;">Vigencia</th>
                        <th style="padding: 16px;">Actividades</th>
                        <th style="padding: 16px;">Responsable</th>
                        <th style="padding: 16px; text-align: center; width: 280px;">Acciones</th>
                    </tr>
                </thead>
                <tbody id="campanas-table-body" style="font-size: 14px;">
                    <tr>
                        <td colspan="6" style="padding: 32px; text-align: center; color: var(--text-muted);">
                            <div class="btn-spinner" style="margin: 0 auto 12px auto; border-top-color: var(--primary);"></div>
                            Cargando campañas de la organización...
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    document.getElementById('btn-crear-campana').addEventListener('click', () => {
        selectedCampana = null;
        activeView = 'editor';
        renderSubView();
    });

    loadCampanas();
}

async function loadCampanas() {
    const tbody = document.getElementById('campanas-table-body');
    if (!tbody) return;

    try {
        const response = await fetch(`${apiBase}/campanas`);
        const json = await response.json();

        if (json.success && json.data) {
            allCampanas = json.data;
            renderCampanasTable(tbody, allCampanas);
        } else {
            tbody.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: var(--danger);">${json.error || 'No se pudieron cargar las campañas.'}</td></tr>`;
        }
    } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="6" style="padding: 24px; text-align: center; color: var(--danger);">Error de conexión con el servidor.</td></tr>`;
    }
}

function renderCampanasTable(tbody, list) {
    tbody.innerHTML = '';
    if (list.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="padding: 32px; text-align: center; color: var(--text-muted);">
                    No hay campañas registradas. Hace click en "Crear Campaña" para comenzar.
                </td>
            </tr>
        `;
        return;
    }

    list.forEach(c => {
        const estadoText = {
            'planificacion': 'Planificación',
            'activa': 'Activa',
            'pausada': 'Pausada',
            'finalizada': 'Finalizada',
            'archivada': 'Archivada'
        }[c.estado] || c.estado;

        const estadoColor = {
            'planificacion': 'var(--text-muted)',
            'activa': 'var(--success)',
            'pausada': 'var(--warning)',
            'finalizada': 'var(--primary-light)',
            'archivada': 'var(--danger)'
        }[c.estado] || 'var(--text-primary)';

        const estadoBg = {
            'planificacion': 'rgba(255,255,255,0.05)',
            'activa': 'rgba(16, 185, 129, 0.12)',
            'pausada': 'rgba(245, 158, 11, 0.12)',
            'finalizada': 'rgba(99, 102, 241, 0.12)',
            'archivada': 'rgba(239, 68, 68, 0.12)'
        }[c.estado] || 'rgba(0,0,0,0.1)';

        const vigenciaStr = c.fecha_inicio || c.fecha_fin 
            ? `${c.fecha_inicio || 'Inmediato'} al ${c.fecha_fin || 'Indefinido'}`
            : 'Vigencia Indefinida';

        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid var(--border-color)';
        tr.className = 'row-hover';

        tr.innerHTML = `
            <td style="padding: 16px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <div style="width: 12px; height: 12px; border-radius: 50%; background: ${c.color_id || '#6366f1'}; box-shadow: 0 0 6px ${c.color_id || '#6366f1'};"></div>
                    <div style="font-weight: 600; font-size: 15px; color: var(--text-primary);">${c.nombre}</div>
                </div>
                <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px; max-width: 350px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-left: 20px;">
                    ${c.descripcion || 'Sin descripción.'}
                </div>
            </td>
            <td style="padding: 16px;">
                <span style="background: ${estadoBg}; color: ${estadoColor}; padding: 4px 10px; border-radius: 4px; font-size: 11px; font-weight: 600; text-transform: uppercase;">
                    ${estadoText}
                </span>
            </td>
            <td style="padding: 16px; font-size: 12px; color: var(--text-secondary);">${vigenciaStr}</td>
            <td style="padding: 16px; font-size: 13px; color: var(--text-muted);">
                <span style="display: flex; align-items: center; gap: 4px;">
                    <i data-lucide="activity" style="width: 14px; height: 14px;"></i>
                    ${c.total_actividades} registradas
                </span>
            </td>
            <td style="padding: 16px; color: var(--text-secondary); font-weight: 500;">${c.responsable_nombre || 'Sin responsable'}</td>
            <td style="padding: 16px; text-align: center;">
                <div style="display: flex; justify-content: center; gap: 8px;">
                    <button class="btn btn-view btn-dashboard" data-id="${c.id}" style="padding: 6px 10px; font-size: 12px; background: rgba(99,102,241,0.1); color: var(--primary-light); border-color: rgba(99,102,241,0.2);" title="Ver Tablero de Campaña">
                        <i data-lucide="layout-dashboard" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-edit" data-id="${c.id}" style="padding: 6px 10px; font-size: 12px;" title="Editar Campaña">
                        <i data-lucide="edit-3" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                    <button class="btn btn-view btn-delete" data-id="${c.id}" style="padding: 6px 10px; font-size: 12px; background: rgba(239,68,68,0.1); color: var(--danger); border-color: rgba(239,68,68,0.2);" title="Eliminar Campaña">
                        <i data-lucide="trash-2" style="width: 14px; height: 14px; margin: 0;"></i>
                    </button>
                </div>
            </td>
        `;

        // Attach listeners
        tr.querySelector('.btn-dashboard').addEventListener('click', async () => {
            selectedCampana = c;
            activeView = 'dashboard';
            currentTab = 'general';
            renderSubView();
        });

        tr.querySelector('.btn-edit').addEventListener('click', async () => {
            try {
                const res = await fetch(`${apiBase}/campanas/${c.id}`);
                const resJson = await res.json();
                if (resJson.success && resJson.data) {
                    selectedCampana = resJson.data;
                    activeView = 'editor';
                    renderSubView();
                } else {
                    toast.error('Error', 'No se pudo cargar la campaña para edición.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error al conectarse con el servidor.');
            }
        });

        tr.querySelector('.btn-delete').addEventListener('click', () => {
            handleDeleteCampana(c.id, c.nombre);
        });

        tbody.appendChild(tr);
    });

    if (window.lucide) window.lucide.createIcons({ node: tbody });
}

function handleDeleteCampana(id, nombre) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: '¿Eliminar campaña?',
        text: `Vas a eliminar definitivamente la campaña "${nombre}" y todo su historial. Esta acción no se puede deshacer.`,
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
                const response = await fetch(`${apiBase}/campanas/${id}`, {
                    method: 'DELETE',
                    headers: { 'X-Requested-With': 'XMLHttpRequest' }
                });
                const data = await response.json();

                if (data.success) {
                    toast.success('Eliminada', 'La campaña ha sido eliminada con éxito.');
                    loadCampanas();
                } else {
                    toast.error('Error', data.error || 'No se pudo eliminar la campaña.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'No se pudo comunicar con el servidor.');
            }
        }
    });
}

/* 2. EXECUTIVE DASHBOARD SUB-VIEW */
async function renderDashboardView(container) {
    container.innerHTML = `
        <header style="display: flex; align-items: center; gap: 16px; margin-bottom: 24px;">
            <button id="btn-back-from-dash" class="btn btn-outline" style="padding: 10px; width: 40px; height: 40px; border-radius: 50%;">
                <i data-lucide="arrow-left" style="margin: 0;"></i>
            </button>
            <div style="flex-grow:1; text-align: left;">
                <h1 style="font-size: 28px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 2px;">
                    Campaña: ${selectedCampana.nombre}
                </h1>
                <p style="color: var(--text-secondary);">Tablero general de control estratégico en tiempo real.</p>
            </div>
            <div style="display: flex; gap: 8px;">
                <button id="btn-registrar-contacto" class="btn btn-outline" style="border-color: var(--primary); color: var(--primary-light);">
                    <i data-lucide="user-plus"></i>
                    <span>Cargar Contacto</span>
                </button>
                <button id="btn-registrar-actividad" class="btn btn-outline" style="border-color: var(--warning); color: var(--warning);">
                    <i data-lucide="activity"></i>
                    <span>Cargar Actividad</span>
                </button>
            </div>
        </header>

        <!-- Sub Tabs Navigation -->
        <div style="display: flex; gap: 12px; margin-bottom: 24px; border-bottom: 1px solid var(--border-color); flex-wrap: wrap;">
            <button class="tab-btn subtab-btn ${currentTab === 'general' ? 'active' : ''}" data-tab="general" style="background:none; border:none; padding:12px 16px; cursor:pointer; font-weight:600; font-family:'Outfit'; font-size:14px; border-bottom:2px solid ${currentTab === 'general' ? 'var(--primary)' : 'transparent'}; color:${currentTab === 'general' ? 'var(--primary)' : 'var(--text-muted)'};">
                General
            </button>
            <button class="tab-btn subtab-btn ${currentTab === 'objetivos' ? 'active' : ''}" data-tab="objetivos" style="background:none; border:none; padding:12px 16px; cursor:pointer; font-weight:600; font-family:'Outfit'; font-size:14px; border-bottom:2px solid ${currentTab === 'objetivos' ? 'var(--primary)' : 'transparent'}; color:${currentTab === 'objetivos' ? 'var(--primary)' : 'var(--text-muted)'};">
                Objetivos
            </button>
            <button class="tab-btn subtab-btn ${currentTab === 'agenda' ? 'active' : ''}" data-tab="agenda" style="background:none; border:none; padding:12px 16px; cursor:pointer; font-weight:600; font-family:'Outfit'; font-size:14px; border-bottom:2px solid ${currentTab === 'agenda' ? 'var(--primary)' : 'transparent'}; color:${currentTab === 'agenda' ? 'var(--primary)' : 'var(--text-muted)'};">
                Actividades / Agenda
            </button>
            <button class="tab-btn subtab-btn ${currentTab === 'contactos' ? 'active' : ''}" data-tab="contactos" style="background:none; border:none; padding:12px 16px; cursor:pointer; font-weight:600; font-family:'Outfit'; font-size:14px; border-bottom:2px solid ${currentTab === 'contactos' ? 'var(--primary)' : 'transparent'}; color:${currentTab === 'contactos' ? 'var(--primary)' : 'var(--text-muted)'};">
                Contactos
            </button>
            <button class="tab-btn subtab-btn ${currentTab === 'segmentacion' ? 'active' : ''}" data-tab="segmentacion" style="background:none; border:none; padding:12px 16px; cursor:pointer; font-weight:600; font-family:'Outfit'; font-size:14px; border-bottom:2px solid ${currentTab === 'segmentacion' ? 'var(--primary)' : 'transparent'}; color:${currentTab === 'segmentacion' ? 'var(--primary)' : 'var(--text-muted)'};">
                Segmentar Padrón
            </button>
            <button class="tab-btn subtab-btn ${currentTab === 'mapa' ? 'active' : ''}" data-tab="mapa" style="background:none; border:none; padding:12px 16px; cursor:pointer; font-weight:600; font-family:'Outfit'; font-size:14px; border-bottom:2px solid ${currentTab === 'mapa' ? 'var(--primary)' : 'transparent'}; color:${currentTab === 'mapa' ? 'var(--primary)' : 'var(--text-muted)'};">
                Mapa Político
            </button>
            <button class="tab-btn subtab-btn ${currentTab === 'ia_comparador' ? 'active' : ''}" data-tab="ia_comparador" style="background:none; border:none; padding:12px 16px; cursor:pointer; font-weight:600; font-family:'Outfit'; font-size:14px; border-bottom:2px solid ${currentTab === 'ia_comparador' ? 'var(--primary)' : 'transparent'}; color:${currentTab === 'ia_comparador' ? 'var(--primary)' : 'var(--text-muted)'};">
                Estrategia IA & Histórico
            </button>
        </div>

        <div id="campana-tab-content" style="display:flex; flex-direction:column; gap:24px;">
            <!-- Tab contents will load here -->
        </div>
    `;

    document.getElementById('btn-back-from-dash').addEventListener('click', () => {
        activeView = 'list';
        renderSubView();
    });

    document.getElementById('btn-registrar-contacto').addEventListener('click', handleRegisterContactModal);
    document.getElementById('btn-registrar-actividad').addEventListener('click', handleRegisterActivityModal);

    // Tab switcher listeners
    container.querySelectorAll('.subtab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            currentTab = e.target.closest('.subtab-btn').dataset.tab;
            container.querySelectorAll('.subtab-btn').forEach(b => {
                b.classList.remove('active');
                b.style.borderBottom = '2px solid transparent';
                b.style.color = 'var(--text-muted)';
            });
            e.target.closest('.subtab-btn').classList.add('active');
            e.target.closest('.subtab-btn').style.borderBottom = '2px solid var(--primary)';
            e.target.closest('.subtab-btn').style.color = 'var(--primary)';
            
            const btnActividad = document.getElementById('btn-registrar-actividad');
            if (btnActividad) {
                btnActividad.style.display = (currentTab === 'agenda') ? 'inline-flex' : 'none';
            }
            const btnContacto = document.getElementById('btn-registrar-contacto');
            if (btnContacto) {
                btnContacto.style.display = (currentTab === 'contactos') ? 'inline-flex' : 'none';
            }
            
            loadTabContent();
        });
    });

    const btnActividad = document.getElementById('btn-registrar-actividad');
    if (btnActividad) {
        btnActividad.style.display = (currentTab === 'agenda') ? 'inline-flex' : 'none';
    }
    const btnContacto = document.getElementById('btn-registrar-contacto');
    if (btnContacto) {
        btnContacto.style.display = (currentTab === 'contactos') ? 'inline-flex' : 'none';
    }

    loadTabContent();
}

function loadTabContent() {
    const container = document.getElementById('campana-tab-content');
    if (!container) return;

    if (campanaMap) {
        campanaMap.remove();
        campanaMap = null;
        markersGroup = null;
    }

    container.innerHTML = `
        <div style="text-align: center; padding: 40px;">
            <div class="btn-spinner" style="width: 28px; height: 28px; border-top-color: var(--primary); margin: 0 auto 12px auto;"></div>
            <p style="color: var(--text-secondary); font-size: 13px;">Procesando datos territoriales...</p>
        </div>
    `;

    if (currentTab === 'general') {
        loadGeneralTab(container);
    } else if (currentTab === 'objetivos') {
        loadObjetivosTab(container);
    } else if (currentTab === 'agenda') {
        loadAgendaTab(container);
    } else if (currentTab === 'contactos') {
        loadContactosTab(container);
    } else if (currentTab === 'segmentacion') {
        loadSegmentacionTab(container);
    } else if (currentTab === 'mapa') {
        loadMapaTab(container);
    } else if (currentTab === 'ia_comparador') {
        loadIAComparadorTab(container);
    }
}

/* 2A. TAB GENERAL (EXECUTIVE VIEW) */
async function loadGeneralTab(container) {
    try {
        const response = await fetch(`${apiBase}/campanas/${selectedCampana.id}/dashboard`);
        const json = await response.json();

        if (!json.success || !json.data) {
            container.innerHTML = `<p style="color:var(--danger); text-align:center;">No se pudieron cargar los datos.</p>`;
            return;
        }

        const metrics = json.data;

        // Votos comprometidos totals
        let confirmado = 0, probable = 0, indeciso = 0, opositor = 0;
        metrics.votos_comprometidos.forEach(v => {
            if (v.voto_comprometido === 'confirmado') confirmado = parseInt(v.cantidad);
            else if (v.voto_comprometido === 'probable') probable = parseInt(v.cantidad);
            else if (v.voto_comprometido === 'indeciso') indeciso = parseInt(v.cantidad);
            else if (v.voto_comprometido === 'opositor') opositor = parseInt(v.cantidad);
        });
        const totalVotosComp = confirmado + probable + indeciso + opositor;

        container.innerHTML = `
            <!-- KPIs -->
            <div class="kpi-grid">
                <div class="kpi-card kpi-blue">
                    <div class="kpi-icon"><i data-lucide="check-square"></i></div>
                    <div class="kpi-info">
                        <h4>Votos Comprometidos</h4>
                        <div class="kpi-value">${confirmado}</div>
                    </div>
                </div>
                <div class="kpi-card kpi-success">
                    <div class="kpi-icon"><i data-lucide="phone-call"></i></div>
                    <div class="kpi-info">
                        <h4>Total Contactos</h4>
                        <div class="kpi-value">${metrics.total_contactos}</div>
                    </div>
                </div>
                <div class="kpi-card kpi-warning">
                    <div class="kpi-icon"><i data-lucide="map"></i></div>
                    <div class="kpi-info">
                        <h4>Barrios Alcanzados</h4>
                        <div class="kpi-value">${metrics.distribucion_barrios.length}</div>
                    </div>
                </div>
            </div>

            <div class="dashboard-grid" style="text-align: left;">
                <!-- Votos comprometidos Breakdown -->
                <div class="glass-card">
                    <h3 style="margin-top:0; margin-bottom:20px; font-size:17px; display:flex; align-items:center; gap:8px;">
                        <i data-lucide="pie-chart" style="color:var(--primary); width:18px; height:18px;"></i>
                        Intención de Voto (Contactados)
                    </h3>
                    <div style="display:flex; flex-direction:column; gap:12px;">
                        ${renderProgressItem('Voto Confirmado (Fidelizado)', confirmado, totalVotosComp, 'var(--success)')}
                        ${renderProgressItem('Voto Probable', probable, totalVotosComp, '#3b82f6')}
                        ${renderProgressItem('Indeciso / Por Conquistar', indeciso, totalVotosComp, 'var(--warning)')}
                        ${renderProgressItem('Opositor / No Insistir', opositor, totalVotosComp, 'var(--danger)')}
                    </div>
                </div>

                <!-- Actividades por Tipo -->
                <div class="glass-card">
                    <h3 style="margin-top:0; margin-bottom:20px; font-size:17px; display:flex; align-items:center; gap:8px;">
                        <i data-lucide="activity" style="color:var(--warning); width:18px; height:18px;"></i>
                        Resumen de Actividades Realizadas
                    </h3>
                    <div style="display:flex; flex-direction:column; gap:12px;">
                        ${metrics.actividades_resumen.length === 0 
                            ? '<p style="color:var(--text-muted); font-size:13px; text-align:center;">No hay registros de actividades en campo todavía.</p>'
                            : metrics.actividades_resumen.map(a => renderProgressItem(a.tipo.toUpperCase(), a.cantidad, metrics.actividades_resumen.reduce((acc, v) => acc + parseInt(v.cantidad), 0), 'var(--accent)')).join('')
                        }
                    </div>
                </div>
            </div>

            <div class="dashboard-grid" style="text-align: left;">
                <!-- Barrios con más llegada -->
                <div class="glass-card">
                    <h3 style="margin-top:0; margin-bottom:20px; font-size:17px; display:flex; align-items:center; gap:8px;">
                        <i data-lucide="map-pin" style="color:var(--primary); width:18px; height:18px;"></i>
                        Cobertura por Barrio
                    </h3>
                    <div style="display:flex; flex-direction:column; gap:10px;">
                        ${metrics.distribucion_barrios.length === 0
                            ? '<p style="color:var(--text-muted); font-size:13px; text-align:center;">Sin contactos registrados.</p>'
                            : metrics.distribucion_barrios.slice(0, 5).map(b => renderProgressItem(b.barrio_nombre, b.total_alcanzados, metrics.total_contactos, 'var(--primary)')).join('')
                        }
                    </div>
                </div>

                <!-- Rendimiento de Militantes -->
                <div class="glass-card">
                    <h3 style="margin-top:0; margin-bottom:20px; font-size:17px; display:flex; align-items:center; gap:8px;">
                        <i data-lucide="award" style="color:var(--success); width:18px; height:18px;"></i>
                        Militantes Más Activos (Contactos)
                    </h3>
                    <div style="display:flex; flex-direction:column; gap:10px;">
                        ${metrics.rendimiento_militantes.length === 0
                            ? '<p style="color:var(--text-muted); font-size:13px; text-align:center;">Sin reportes de campo de militantes.</p>'
                            : metrics.rendimiento_militantes.map(m => `
                                <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; background:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:6px; font-size:13px;">
                                    <strong style="color:var(--text-primary);">${m.nombre} ${m.apellido}</strong>
                                    <span style="color:var(--success); font-weight:700;">${m.contactos_realizados} cargados</span>
                                </div>
                            `).join('')
                        }
                    </div>
                </div>
            </div>
        `;

        if (window.lucide) window.lucide.createIcons({ node: container });
    } catch (err) {
        console.error(err);
        container.innerHTML = `<p style="color:var(--danger); text-align:center;">Error de comunicación.</p>`;
    }
}

function renderProgressItem(label, val, total, color) {
    const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
    return `
        <div style="padding: 4px 0;">
            <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;">
                <span style="font-weight:500;">${label}</span>
                <span style="color:var(--text-primary); font-weight:600;">${val} (${pct}%)</span>
            </div>
            <div class="progress-bar-premium">
                <div class="progress-bar-fill" style="width: ${pct}%; background: ${color};"></div>
            </div>
        </div>
    `;
}

/* 2B. TAB OBJETIVOS */
async function loadObjetivosTab(container) {
    try {
        const res = await fetch(`${apiBase}/campanas/${selectedCampana.id}`);
        const json = await res.json();

        if (!json.success || !json.data) {
            container.innerHTML = `<p style="color:var(--danger); text-align:center;">Error al cargar objetivos.</p>`;
            return;
        }

        const camp = json.data;
        const objs = camp.objetivos || [];

        let cardsHtml = '';
        if (objs.length === 0) {
            cardsHtml = `
                <div style="text-align:center; padding:40px; color:var(--text-muted); border: 2px dashed var(--border-color); border-radius:8px;">
                    <i data-lucide="target" style="width:40px; height:40px; margin-bottom:12px; opacity:0.5;"></i>
                    <p style="margin:0;">No se definieron objetivos específicos para esta campaña.</p>
                </div>
            `;
        } else {
            cardsHtml = `
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:16px; text-align:left;">
                    ${objs.map(o => {
                        const pct = o.meta_numerica > 0 ? Math.min(100, Math.round((o.avance_numerico / o.meta_numerica) * 100)) : 0;
                        const statusColor = {
                            'pendiente': 'var(--text-muted)',
                            'en_progreso': 'var(--warning)',
                            'cumplido': 'var(--success)',
                            'vencido': 'var(--danger)'
                        }[o.estado] || 'var(--text-primary)';

                        return `
                            <div class="glass-card" style="padding:16px; display:flex; flex-direction:column; gap:12px; position: relative;">
                                <div style="position: absolute; top: 12px; right: 12px; display: flex; gap: 4px;">
                                    <button class="btn-icon" onclick="handleEditObjetivo(${o.id})" style="color: var(--text-secondary); background: none; border: none; cursor: pointer; padding: 4px;">
                                        <i data-lucide="edit-2" style="width:14px; height:14px;"></i>
                                    </button>
                                    <button class="btn-icon" onclick="handleDeleteObjetivo(${o.id})" style="color: var(--danger); background: none; border: none; cursor: pointer; padding: 4px;">
                                        <i data-lucide="trash-2" style="width:14px; height:14px;"></i>
                                    </button>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; padding-right: 48px;">
                                    <span style="font-size:10px; font-weight:700; text-transform:uppercase; background:rgba(255,255,255,0.05); padding:2px 6px; border-radius:4px;">
                                        ${o.tipo}
                                    </span>
                                    <span style="font-size:11px; font-weight:600; text-transform:uppercase; color:${statusColor};">
                                        ● ${o.estado.replace('_', ' ')}
                                    </span>
                                </div>
                                <h4 style="margin:0; font-family:'Outfit'; font-size:16px; font-weight:700; color:var(--text-primary);">${o.nombre}</h4>
                                <div style="display:flex; justify-content:space-between; font-size:12px; color:var(--text-secondary); margin-top:8px;">
                                    <span>Progreso: ${o.avance_numerico} / ${o.meta_numerica}</span>
                                    <strong style="color:var(--primary-light);">${pct}%</strong>
                                </div>
                                <div class="progress-bar-premium" style="height:6px;">
                                    <div class="progress-bar-fill" style="width:${pct}%; background:var(--primary);"></div>
                                </div>
                                <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--text-muted); border-top:1px solid rgba(255,255,255,0.03); padding-top:8px; margin-top:4px;">
                                    <span>Vence: ${o.fecha_limite || 'Indefinido'}</span>
                                    <span>R: ${o.responsable_nombre || 'Sin asignar'}</span>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }

        container.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 16px;">
                <h3 style="margin:0; font-family:'Outfit'; font-size:18px; color:var(--text-primary); text-align:left;">Metas y Objetivos Planificados</h3>
                <button class="btn btn-primary" onclick="handleAddObjetivo()" style="padding: 6px 12px; font-size: 13px;">
                    <i data-lucide="plus"></i> Nuevo Objetivo
                </button>
            </div>
            ${cardsHtml}
        `;

        // Store current objectives globally so edit modal can access them
        window.currentObjetivos = objs;

        if (window.lucide) window.lucide.createIcons({ node: container });
    } catch (err) {
        console.error(err);
        container.innerHTML = `<p style="color:var(--danger); text-align:center;">Error al cargar objetivos.</p>`;
    }
}

async function handleAddObjetivo() {
    await renderObjetivoModal(null);
}
window.handleAddObjetivo = handleAddObjetivo;

async function handleEditObjetivo(objId) {
    const obj = window.currentObjetivos.find(o => o.id == objId);
    if (obj) {
        await renderObjetivoModal(obj);
    }
}
window.handleEditObjetivo = handleEditObjetivo;

async function handleDeleteObjetivo(objId) {
    window.Swal.fire({
        title: '¿Eliminar Objetivo?',
        text: "Esta acción no se puede deshacer.",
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
                const response = await fetch(`${apiBase}/campanas/${selectedCampana.id}/objetivos/${objId}`, {
                    method: 'DELETE'
                });
                const data = await response.json();
                if (data.success) {
                    toast.success('Eliminado', 'Objetivo eliminado correctamente.');
                    // Reload tab
                    const container = document.getElementById('campana-tab-content');
                    if (container) loadObjetivosTab(container);
                } else {
                    toast.error('Error', data.error || 'No se pudo eliminar el objetivo.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'No se pudo comunicar con el servidor.');
            }
        }
    });
}
window.handleDeleteObjetivo = handleDeleteObjetivo;

async function renderObjetivoModal(obj) {
    const isEdit = !!obj;
    const title = isEdit ? 'Editar Objetivo' : 'Nuevo Objetivo';
    
    // Fetch users for responsable dropdown
    let usersOptions = '<option value="">Sin Asignar</option>';
    try {
        const uRes = await fetch(`${apiBase}/tenant/usuarios`);
        const uJson = await uRes.json();
        if (uJson.success && uJson.data) {
            uJson.data.forEach(u => {
                const selected = (obj && obj.responsable_id == u.id) ? 'selected' : '';
                usersOptions += `<option value="${u.id}" ${selected}>${u.nombre} ${u.apellido}</option>`;
            });
        }
    } catch (e) {
        console.error("Error fetching users", e);
    }

    const { value: formValues } = await window.Swal.fire({
        title: title,
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        width: '500px',
        html: `
            <div style="text-align:left; display:flex; flex-direction:column; gap:12px; margin-top:10px;">
                <div class="form-group">
                    <label class="form-label">Nombre del Objetivo *</label>
                    <input type="text" id="obj-nombre" class="form-input" value="${obj ? obj.nombre : ''}" placeholder="Ej. Conseguir 500 firmas">
                </div>
                <div style="display:flex; gap:12px;">
                    <div class="form-group" style="flex:1;">
                        <label class="form-label">Tipo *</label>
                        <select id="obj-tipo" class="form-input">
                            <option value="Metrica" ${obj && obj.tipo === 'Metrica' ? 'selected' : ''}>Métrica</option>
                            <option value="Tarea" ${obj && obj.tipo === 'Tarea' ? 'selected' : ''}>Tarea</option>
                            <option value="Hito" ${obj && obj.tipo === 'Hito' ? 'selected' : ''}>Hito</option>
                        </select>
                    </div>
                    <div class="form-group" style="flex:1;">
                        <label class="form-label">Estado *</label>
                        <select id="obj-estado" class="form-input">
                            <option value="pendiente" ${obj && obj.estado === 'pendiente' ? 'selected' : ''}>Pendiente</option>
                            <option value="en_progreso" ${obj && obj.estado === 'en_progreso' ? 'selected' : ''}>En Progreso</option>
                            <option value="cumplido" ${obj && obj.estado === 'cumplido' ? 'selected' : ''}>Cumplido</option>
                            <option value="vencido" ${obj && obj.estado === 'vencido' ? 'selected' : ''}>Vencido</option>
                        </select>
                    </div>
                </div>
                <div style="display:flex; gap:12px;">
                    <div class="form-group" style="flex:1;">
                        <label class="form-label">Meta Numérica</label>
                        <input type="number" id="obj-meta" class="form-input" value="${obj ? obj.meta_numerica : '0'}" min="0">
                    </div>
                    <div class="form-group" style="flex:1;">
                        <label class="form-label">Avance Actual</label>
                        <input type="number" id="obj-avance" class="form-input" value="${obj ? obj.avance_numerico : '0'}" min="0">
                    </div>
                </div>
                <div style="display:flex; gap:12px;">
                    <div class="form-group" style="flex:1;">
                        <label class="form-label">Fecha Límite</label>
                        <input type="date" id="obj-fecha" class="form-input" value="${obj && obj.fecha_limite ? obj.fecha_limite : ''}">
                    </div>
                    <div class="form-group" style="flex:1;">
                        <label class="form-label">Responsable</label>
                        <select id="obj-responsable" class="form-input">
                            ${usersOptions}
                        </select>
                    </div>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: isEdit ? 'Actualizar' : 'Crear',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: 'var(--bg-surface)',
        preConfirm: () => {
            const nombre = document.getElementById('obj-nombre').value;
            const tipo = document.getElementById('obj-tipo').value;
            if (!nombre || !tipo) {
                Swal.showValidationMessage('Nombre y tipo son requeridos');
                return false;
            }
            return {
                nombre,
                tipo,
                estado: document.getElementById('obj-estado').value,
                meta_numerica: document.getElementById('obj-meta').value,
                avance_numerico: document.getElementById('obj-avance').value,
                fecha_limite: document.getElementById('obj-fecha').value,
                responsable_id: document.getElementById('obj-responsable').value
            };
        }
    });

    if (formValues) {
        try {
            const method = isEdit ? 'PUT' : 'POST';
            const url = isEdit ? `${apiBase}/campanas/${selectedCampana.id}/objetivos/${obj.id}` : `${apiBase}/campanas/${selectedCampana.id}/objetivos`;
            
            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formValues)
            });
            
            const data = await response.json();
            
            if (data.success) {
                toast.success('Guardado', isEdit ? 'Objetivo actualizado con éxito.' : 'Objetivo creado con éxito.');
                const container = document.getElementById('campana-tab-content');
                if (container) loadObjetivosTab(container);
            } else {
                toast.error('Error', data.error || 'Ocurrió un error al guardar.');
            }
        } catch (err) {
            console.error(err);
            toast.error('Error', 'No se pudo comunicar con el servidor.');
        }
    }
}


/* 2C. TAB AGENDA/TIMELINE */
async function loadAgendaTab(container) {
    try {
        const response = await fetch(`${apiBase}/campanas/${selectedCampana.id}/dashboard`);
        const json = await response.json();

        if (!json.success || !json.data) {
            container.innerHTML = `<p style="color:var(--danger); text-align:center;">Error al cargar cronograma.</p>`;
            return;
        }

        const metrics = json.data;
        const acts = metrics.actividades_recientes || [];
        const conts = metrics.contactos_recientes || [];

        let agendaHtml = '';
        if (acts.length === 0) {
            agendaHtml = `
                <div style="text-align:center; padding:40px; color:var(--text-muted); border: 2px dashed var(--border-color); border-radius:8px;">
                    <i data-lucide="calendar" style="width:40px; height:40px; margin-bottom:12px; opacity:0.5;"></i>
                    <p style="margin:0;">No se registraron actividades de campaña recientemente.</p>
                </div>
            `;
        } else {
            agendaHtml = `
                <div style="display:flex; flex-direction:column; gap:12px; position:relative; padding-left:20px; border-left:2px solid var(--border-color); text-align:left;">
                    ${acts.map(a => `
                        <div style="position:relative; padding:12px 16px; background:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:6px;">
                            <div style="position:absolute; left:-27px; top:16px; width:12px; height:12px; border-radius:50%; background:var(--primary); border:3px solid var(--bg-surface);"></div>
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                                <span style="font-size:10px; font-weight:700; text-transform:uppercase; background:rgba(99,102,241,0.15); color:var(--primary-light); padding:2px 6px; border-radius:4px;">
                                    ${a.tipo.replace('_', ' ')}
                                </span>
                                <span style="font-size:11px; color:var(--text-muted); font-family:'Outfit';">
                                    <i data-lucide="clock" style="width:10px; height:10px; display:inline; vertical-align:middle; margin-right:2px;"></i>
                                    ${a.fecha} ${a.hora || ''}
                                </span>
                            </div>
                            <h4 style="margin:0; font-family:'Outfit'; font-size:15px; font-weight:600; color:var(--text-primary);">${a.lugar ? '@ ' + a.lugar : 'Acción Territorial'}</h4>
                            <p style="margin:6px 0 0 0; font-size:13px; color:var(--text-secondary); line-height:1.5;">${a.descripcion || 'Sin descripción'}</p>
                            ${a.resultado ? `<div style="margin-top:6px; font-size:11px; color:var(--success); font-style:italic;">Resultado: ${a.resultado}</div>` : ''}
                            <div style="margin-top:8px; font-size:10px; color:var(--text-muted); text-align:right;">
                                Registrado por: ${a.responsable_nombre}
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        container.innerHTML = `
            <h3 style="margin:0; font-family:'Outfit'; font-size:18px; color:var(--text-primary); text-align:left;">Historial y Cronograma de Actividades</h3>
            ${agendaHtml}
        `;

        if (window.lucide) window.lucide.createIcons({ node: container });
    } catch (err) {
        console.error(err);
        container.innerHTML = `<p style="color:var(--danger); text-align:center;">Error de red.</p>`;
    }
}

/* 2C-bis. TAB CONTACTOS */
async function loadContactosTab(container) {
    try {
        const response = await fetch(`${apiBase}/campanas/${selectedCampana.id}/dashboard`);
        const json = await response.json();

        if (!json.success || !json.data) {
            container.innerHTML = `<p style="color:var(--danger); text-align:center;">Error al cargar contactos.</p>`;
            return;
        }

        const metrics = json.data;
        const conts = metrics.contactos_recientes || [];

        let contactosHtml = '';
        if (conts.length === 0) {
            contactosHtml = `
                <div style="text-align:center; padding:40px; color:var(--text-muted); border: 2px dashed var(--border-color); border-radius:8px;">
                    <i data-lucide="users" style="width:40px; height:40px; margin-bottom:12px; opacity:0.5;"></i>
                    <p style="margin:0;">No hay contactos recientes registrados.</p>
                </div>
            `;
        } else {
            contactosHtml = `
                <div style="display:flex; flex-direction:column; gap:12px; text-align:left;">
                    ${conts.map(c => {
                        const edad = c.fecha_nacimiento ? calculateAge(c.fecha_nacimiento) + ' años' : 'S/D';
                        const domicilio = c.barrio_nombre ? `${c.calle || ''} ${c.numero || ''} (${c.barrio_nombre})` : 'Domicilio no registrado';
                        return `
                        <div style="position:relative; padding:16px; background:var(--bg-card); border:1px solid var(--border-color); border-radius:8px; display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <h4 style="margin:0 0 6px 0; font-family:'Outfit'; font-size:16px; font-weight:600; color:var(--text-primary);">
                                    ${c.persona_nombre} <span style="font-size:12px; font-weight:400; color:var(--text-muted);">(DNI: ${c.dni})</span>
                                </h4>
                                <div style="display:flex; gap:12px; align-items:center; font-size:13px; color:var(--text-secondary); margin-bottom:8px;">
                                    <span style="display:flex; align-items:center; gap:4px;"><i data-lucide="map" style="width:14px; height:14px; color:var(--primary);"></i> Circuito: <strong style="color:var(--text-primary);">${c.circuito_votacion || 'S/D'}</strong></span>
                                    <span style="display:flex; align-items:center; gap:4px;"><i data-lucide="school" style="width:14px; height:14px; color:var(--primary);"></i> Escuela: <strong style="color:var(--text-primary);">${c.escuela_votacion || 'S/D'}</strong></span>
                                </div>
                                <div style="display:flex; gap:12px; align-items:center; font-size:13px; color:var(--text-secondary);">
                                    <span><i data-lucide="calendar" style="width:14px; height:14px; display:inline; vertical-align:middle;"></i> ${c.created_at.substring(0, 10)}</span>
                                    <span><i data-lucide="message-square" style="width:14px; height:14px; display:inline; vertical-align:middle;"></i> ${c.medio.replace('_', ' ')}</span>
                                    <span><i data-lucide="user" style="width:14px; height:14px; display:inline; vertical-align:middle;"></i> Puntero: ${c.responsable_nombre}</span>
                                </div>
                                ${c.observacion ? `<p style="margin:8px 0 0 0; font-size:13px; color:var(--text-muted); font-style:italic;">"${c.observacion}"</p>` : ''}
                            </div>
                            <div style="text-align:right;">
                                <div style="font-size:11px; text-transform:uppercase; color:var(--text-muted); margin-bottom:4px;">Intención de Voto</div>
                                <span style="font-size:14px; font-weight:600; padding:4px 10px; border-radius:4px; 
                                    background:${c.voto_comprometido === 'confirmado' ? 'rgba(16,185,129,0.15)' : c.voto_comprometido === 'opositor' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)'}; 
                                    color:${c.voto_comprometido === 'confirmado' ? 'var(--success)' : c.voto_comprometido === 'opositor' ? 'var(--danger)' : 'var(--warning)'};">
                                    ${c.voto_comprometido}
                                </span>
                            </div>
                        </div>
                    `}).join('')}
                </div>
            `;
        }

        container.innerHTML = `
            <h3 style="margin:0 0 16px 0; font-family:'Outfit'; font-size:18px; color:var(--text-primary); text-align:left;">Historial de Contactos</h3>
            ${contactosHtml}
        `;

        if (window.lucide) window.lucide.createIcons({ node: container });
    } catch (err) {
        console.error(err);
        container.innerHTML = `<p style="color:var(--danger); text-align:center;">Error de red.</p>`;
    }
}

/* 2D. TAB SEGMENTACIÓN DE PADRÓN */
async function loadSegmentacionTab(container) {
    container.innerHTML = `
        <div class="glass-card" style="text-align: left; padding:20px;">
            <h3 style="margin-top:0; margin-bottom:16px; font-family:'Outfit'; font-size:16px; color:var(--primary-light);">Segmentador Multicriterio de Ciudadanos</h3>
            <p style="font-size:13px; color:var(--text-secondary); margin-bottom:20px;">
                Filtrá la base del padrón en tiempo real para generar un padrón objetivo asignado a los militantes de esta campaña.
            </p>

            <form id="form-segmentador" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px; align-items:flex-end;">
                <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Barrio</label>
                    <select id="seg-barrio" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);">
                        <option value="all">Todos</option>
                    </select>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Afinidad Política</label>
                    <select id="seg-afinidad" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);">
                        <option value="all">Todos</option>
                        <option value="Simpatizante">Simpatizante</option>
                        <option value="Indeciso">Indeciso</option>
                        <option value="Opositor">Opositor</option>
                    </select>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Edad Min</label>
                    <input type="number" id="seg-edad-min" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="18" min="16">
                </div>
                <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Edad Max</label>
                    <input type="number" id="seg-edad-max" class="form-input" style="padding-left:12px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="99">
                </div>
                <button type="submit" class="btn btn-primary" style="height:40px;">
                    <i data-lucide="search"></i> Buscar
                </button>
            </form>
        </div>

        <div class="glass-card" style="padding:0; overflow:hidden;">
            <table style="width:100%; border-collapse:collapse; text-align:left;">
                <thead>
                    <tr style="border-bottom:1px solid var(--border-color); font-size:12px; text-transform:uppercase; background:rgba(0,0,0,0.1); color:var(--text-secondary);">
                        <th style="padding:12px 16px;">Nombre / DNI</th>
                        <th style="padding:12px 16px;">Barrio</th>
                        <th style="padding:12px 16px;">Afinidad</th>
                        <th style="padding:12px 16px; text-align:center;">Acciones</th>
                    </tr>
                </thead>
                <tbody id="segmentador-results-body" style="font-size:13px; color:var(--text-primary);">
                    <tr>
                        <td colspan="4" style="padding:24px; text-align:center; color:var(--text-muted);">
                            Utilizá los filtros para buscar ciudadanos.
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    // Populate barrios dropdown
    try {
        const resB = await fetch(`${apiBase}/territory/barrios-all`);
        const jsonB = await resB.json();
        const dBarrios = jsonB.data || [];
        const selectB = document.getElementById('seg-barrio');
        dBarrios.forEach(b => {
            selectB.innerHTML += `<option value="${b.id}">${b.nombre}</option>`;
        });
    } catch (_) {}

    document.getElementById('form-segmentador').addEventListener('submit', async (e) => {
        e.preventDefault();
        const barrio = document.getElementById('seg-barrio').value;
        const afinidad = document.getElementById('seg-afinidad').value;
        const emin = document.getElementById('seg-edad-min').value;
        const emax = document.getElementById('seg-edad-max').value;

        const tbody = document.getElementById('segmentador-results-body');
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:24px;"><div class="btn-spinner" style="margin:0 auto;"></div></td></tr>`;

        try {
            // Re-use core citizen search API with filtering params
            const res = await fetch(`${apiBase}/social/personas?q=`);
            const json = await res.json();
            let people = json.data || [];

            // Apply filters locally in Javascript to prevent writing highly complex backend filter bindings
            if (barrio !== 'all') {
                people = people.filter(p => parseInt(p.barrio_id) === parseInt(barrio));
            }
            if (afinidad !== 'all') {
                people = people.filter(p => p.afinidad === afinidad);
            }
            if (emin) {
                people = people.filter(p => {
                    const age = calculateAge(p.fecha_nacimiento);
                    return age >= parseInt(emin);
                });
            }
            if (emax) {
                people = people.filter(p => {
                    const age = calculateAge(p.fecha_nacimiento);
                    return age <= parseInt(emax);
                });
            }

            tbody.innerHTML = '';
            if (people.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--text-muted);">No se encontraron ciudadanos con esa combinación de filtros.</td></tr>`;
                return;
            }

            people.slice(0, 15).forEach(p => {
                const tr = document.createElement('tr');
                tr.style.borderBottom = '1px solid var(--border-color)';
                tr.innerHTML = `
                    <td style="padding:10px 16px;">
                        <strong style="color:var(--text-primary);">${p.apellido}, ${p.nombre}</strong>
                        <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">DNI: ${p.dni || 'sin dni'}</div>
                    </td>
                    <td style="padding:10px 16px;">${p.barrio_nombre || 'S/D'}</td>
                    <td style="padding:10px 16px; font-weight:600; color: ${p.afinidad === 'Simpatizante' ? 'var(--success)' : p.afinidad === 'Indeciso' ? 'var(--warning)' : 'var(--danger)'};">${p.afinidad || 'Indeciso'}</td>
                    <td style="padding:10px 16px; text-align:center;">
                        <button class="btn btn-view btn-log-quick-contact" data-id="${p.id}" data-name="${p.nombre} ${p.apellido}" style="padding:4px 8px; font-size:11px;">
                            Registrar Contacto
                        </button>
                    </td>
                `;

                tr.querySelector('.btn-log-quick-contact').addEventListener('click', () => {
                    handleQuickContactDialog(p.id, `${p.nombre} ${p.apellido}`);
                });

                tbody.appendChild(tr);
            });
        } catch (err) {
            console.error(err);
            tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--danger);">Error de conexión.</td></tr>`;
        }
    });

    if (window.lucide) window.lucide.createIcons({ node: container });
}

function calculateAge(birthdayStr) {
    if (!birthdayStr) return 0;
    const today = new Date();
    const birthDate = new Date(birthdayStr);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

function handleQuickContactDialog(personaId, fullName) {
    if (!window.Swal) return;

    window.Swal.fire({
        title: `Contactar a ${fullName}`,
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        html: `
            <div style="text-align:left; display:flex; flex-direction:column; gap:12px; margin-top:10px;">
                <div class="form-group">
                    <label class="form-label">Medio de Contacto *</label>
                    <select id="quick-c-medio" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;">
                        <option value="visita">Visita Domiciliaria</option>
                        <option value="llamada">Llamada Telefónica</option>
                        <option value="whatsapp">Mensaje WhatsApp</option>
                        <option value="redes">Redes Sociales</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Resultado del Contacto *</label>
                    <select id="quick-c-resultado" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;">
                        <option value="interesado">Interesado (Apoya)</option>
                        <option value="simpatizante">Simpatizante (Fidelizado)</option>
                        <option value="indeciso" selected>Indeciso (Requiere seguimiento)</option>
                        <option value="opositor">Opositor / Rechaza</option>
                        <option value="no_responde">No Responde / Ausente</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Compromiso de Voto</label>
                    <select id="quick-c-voto" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;">
                        <option value="confirmado">Confirmado (Fidelizado)</option>
                        <option value="probable">Probable</option>
                        <option value="indeciso" selected>Indeciso</option>
                        <option value="opositor">Opositor</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Observaciones</label>
                    <input type="text" id="quick-c-obs" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Comentarios del vecino...">
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Guardar Contacto',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: 'var(--border-color)',
        preConfirm: () => {
            const medio = document.getElementById('quick-c-medio').value;
            const resultado = document.getElementById('quick-c-resultado').value;
            const voto_comprometido = document.getElementById('quick-c-voto').value;
            const observacion = document.getElementById('quick-c-obs').value.trim();
            return { medio, resultado, voto_comprometido, observacion };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const data = result.value;
            try {
                const response = await fetch(`${apiBase}/campanas/${selectedCampana.id}/contactos`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: JSON.stringify({
                        persona_id: personaId,
                        medio: data.medio,
                        resultado: data.resultado,
                        voto_comprometido: data.voto_comprometido,
                        observacion: data.observacion
                    })
                });
                const resJson = await response.json();
                if (resJson.success) {
                    toast.success('¡Logueado!', 'El contacto ha sido guardado en la ficha de la campaña.');
                } else {
                    toast.error('Error', resJson.error || 'No se pudo guardar el contacto.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

/* 2E. TAB MAPA POLÍTICO */
async function loadMapaTab(container) {
    container.innerHTML = `
        <div class="glass-card" style="display:flex; flex-direction:column; min-height:480px; text-align:left;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <h3 style="font-family:'Outfit'; margin:0; font-size:16px; color:var(--primary-light);">Distribución Geográfica y Concentración del Voto</h3>
                <span style="font-size:11px; color:var(--text-muted);">
                    Círculos por intención: Verde (Confirmado), Azul (Probable), Amarillo (Indeciso), Rojo (Opositor)
                </span>
            </div>
            
            <div id="campanas-map-canvas" style="flex-grow:1; height:380px; border-radius:6px; border:1px solid var(--border-color); overflow:hidden; background:#0d1224;"></div>
        </div>
    `;

    // Wait for DOM layout to mount Leaflet safely
    setTimeout(async () => {
        const mapEl = document.getElementById('campanas-map-canvas');
        if (!mapEl) return;

        // Leaflet setup targeting Sede Central coordinates (default local map coords)
        campanaMap = L.map('campanas-map-canvas').setView([-34.6037, -58.3816], 12);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        }).addTo(campanaMap);

        markersGroup = L.featureGroup().addTo(campanaMap);

        // Fetch contacts geolocations from database
        try {
            const res = await fetch(`${apiBase}/social/personas?q=`);
            const json = await res.json();
            const people = json.data || [];

            let placedCount = 0;
            people.forEach(p => {
                if (p.latitud && p.longitud) {
                    const color = {
                        'Simpatizante': '#10b981', // Verde
                        'Indeciso': '#f59e0b',     // Amarillo
                        'Opositor': '#ef4444'      // Rojo
                    }[p.afinidad] || '#3b82f6'; // default probable/blue

                    const circle = L.circleMarker([p.latitud, p.longitud], {
                        radius: 7,
                        fillColor: color,
                        color: '#ffffff',
                        weight: 1,
                        opacity: 0.8,
                        fillOpacity: 0.7
                    });

                    circle.bindPopup(`
                        <div style="color:#111; font-family:'Inter'; font-size:12px; text-align:left;">
                            <strong>${p.nombre} ${p.apellido}</strong><br>
                            Barrio: ${p.barrio_nombre || 'S/D'}<br>
                            Afinidad: <strong>${p.afinidad || 'Indeciso'}</strong>
                        </div>
                    `);

                    markersGroup.addLayer(circle);
                    placedCount++;
                }
            });

            if (placedCount > 0) {
                campanaMap.fitBounds(markersGroup.getBounds(), { padding: [20, 20] });
            }
        } catch (err) {
            console.error("Map load error:", err);
        }
    }, 100);
}

/* 2F. TAB ESTRATEGIA IA & HISTÓRICO */
async function loadIAComparadorTab(container) {
    container.innerHTML = `
        <div style="display:flex; justify-content:flex-end; margin-bottom:12px;">
            <button id="btn-ia-estrategico" class="btn" style="background:linear-gradient(135deg,#8b5cf6,#ec4899); color:#fff; display:flex; align-items:center; gap:8px;">
                <i data-lucide="sparkles"></i>
                <span>Generar Recomendaciones Estratégicas</span>
            </button>
        </div>

        <div class="dashboard-grid" style="text-align:left;">
            <!-- Comparativa Histórica -->
            <div class="glass-card" style="display:flex; flex-direction:column; gap:16px;">
                <h3 style="margin-top:0; margin-bottom:4px; font-family:'Outfit'; font-size:17px; color:var(--primary-light);">Desempeño Frente a Campaña Anterior</h3>
                <p style="font-size:11px; color:var(--text-muted); margin-bottom:12px;">Variación y diferencias absolutas en los relevamientos territoriales.</p>
                
                <div id="comparador-historico-body" style="display:flex; flex-direction:column; gap:12px;">
                    <div style="text-align:center; padding:20px;"><div class="btn-spinner" style="margin:0 auto;"></div></div>
                </div>
            </div>

            <!-- AI Strategist Dashboard -->
            <div class="glass-card" style="display:flex; flex-direction:column; gap:16px;">
                <h3 style="margin-top:0; margin-bottom:4px; font-family:'Outfit'; font-size:17px; color:#a78bfa; display:flex; align-items:center; gap:6px;">
                    <i data-lucide="sparkles" style="color:#a78bfa;"></i> Asesoría de IA Estratégica
                </h3>
                <p style="font-size:11px; color:var(--text-muted); margin-bottom:12px;">Plan cognitivo de prioridades territoriales del asesor virtual.</p>

                <div id="ai-estrategico-body" style="display:flex; flex-direction:column; gap:12px;">
                    <p style="color:var(--text-muted); font-size:13px; text-align:center; padding:40px 0;">
                        Presioná "Generar Recomendaciones Estratégicas" para invocar el motor de Gemini.
                    </p>
                </div>
            </div>
        </div>
    `;

    document.getElementById('btn-ia-estrategico').addEventListener('click', handleIAStrategistSubmit);

    // Load comparative immediately
    try {
        const res = await fetch(`${apiBase}/campanas/${selectedCampana.id}/comparar`);
        const json = await res.json();
        const compBody = document.getElementById('comparador-historico-body');

        if (json.success && json.data && compBody) {
            const data = json.data;
            const curC = data.stats_actual.total_contactos;
            const prevC = data.stats_anterior ? data.stats_anterior.total_contactos : 0;
            const diffC = curC - prevC;
            const colorC = diffC >= 0 ? 'var(--success)' : 'var(--danger)';
            const signC = diffC >= 0 ? '+' : '';

            compBody.innerHTML = `
                <div style="padding:10px 14px; background:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:6px; display:flex; justify-content:space-between; align-items:center; font-size:13px;">
                    <div>
                        <strong>Campaña Comparada:</strong>
                        <div style="color:var(--text-secondary); font-size:11px; margin-top:2px;">${data.campana_comparada_titulo}</div>
                    </div>
                </div>

                <div style="display:flex; flex-direction:column; gap:12px; margin-top:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-size:13px; color:var(--text-secondary);">Contactos Realizados</span>
                        <div style="text-align:right;">
                            <strong style="font-size:14px; color:var(--text-primary);">${curC} vs ${prevC}</strong>
                            <div style="font-size:11px; font-weight:700; color:${colorC}; margin-top:2px;">${signC}${diffC} contactos</div>
                        </div>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.03); padding-top:10px;">
                        <span style="font-size:13px; color:var(--text-secondary);">Barrios Alcanzados</span>
                        <strong style="font-size:14px; color:var(--text-primary);">${data.stats_actual.distribucion_barrios.length} barrios</strong>
                    </div>
                </div>
            `;
        }
    } catch (_) {}

    if (window.lucide) window.lucide.createIcons({ node: container });
}

async function handleIAStrategistSubmit() {
    const body = document.getElementById('ai-estrategico-body');
    if (!body) return;

    body.innerHTML = `
        <div style="text-align: center; padding: 40px 0;">
            <div class="btn-spinner" style="width: 24px; height: 24px; border-top-color: var(--primary); margin: 0 auto 12px auto;"></div>
            <p style="color: var(--text-secondary); font-size: 13px;">El asesor de IA está interpretando los datos territoriales...</p>
        </div>
    `;

    try {
        const response = await fetch(`${apiBase}/campanas/${selectedCampana.id}/analizar`, {
            method: 'POST',
            headers: { 'X-Requested-With': 'XMLHttpRequest' }
        });
        const json = await response.json();

        if (json.success && json.analysis) {
            const analysis = json.analysis;
            body.innerHTML = `
                <!-- Resumen -->
                <div style="padding:12px; background:rgba(139,92,246,0.06); border:1px solid rgba(139,92,246,0.15); border-radius:6px; font-size:13px; line-height:1.6; color:var(--text-primary);">
                    <strong>Resumen Ejecutivo:</strong>
                    <div style="margin-top:6px; white-space:pre-wrap;">${analysis.resumen}</div>
                </div>

                <!-- Alertas -->
                <div style="padding:12px; background:rgba(239,68,68,0.06); border:1px solid rgba(239,68,68,0.15); border-radius:6px; font-size:13px; color:var(--text-primary);">
                    <strong style="color:var(--danger);">Alertas / Desvíos:</strong>
                    <ul style="margin:6px 0 0 0; padding-left:16px;">
                        ${analysis.alertas.map(a => `<li>${a}</li>`).join('')}
                    </ul>
                </div>

                <!-- Oportunidades -->
                <div style="padding:12px; background:rgba(16,185,129,0.06); border:1px solid rgba(16,185,129,0.15); border-radius:6px; font-size:13px; color:var(--text-primary);">
                    <strong style="color:var(--success);">Zonas de Oportunidad:</strong>
                    <ul style="margin:6px 0 0 0; padding-left:16px;">
                        ${analysis.oportunidades.map(o => `<li>${o}</li>`).join('')}
                    </ul>
                </div>

                <!-- Recomendaciones -->
                <div style="padding:12px; background:rgba(255,255,255,0.02); border:1px solid var(--border-color); border-radius:6px; font-size:13px; color:var(--text-primary);">
                    <strong>Planes de Acción Recomendados:</strong>
                    <ul style="margin:6px 0 0 0; padding-left:16px;">
                        ${analysis.recomendaciones.map(r => `<li>${r}</li>`).join('')}
                    </ul>
                </div>
            `;
        } else {
            body.innerHTML = `<p style="color:var(--danger); text-align:center;">Error: ${json.error || 'No se pudo generar el plan.'}</p>`;
        }
    } catch (err) {
        console.error(err);
        body.innerHTML = `<p style="color:var(--danger); text-align:center;">Error de red.</p>`;
    }
}

/* MODALS / DIALOGS REGISTRATION */
function handleRegisterContactModal() {
    if (!window.Swal) return;

    let foundPersonaId = null;

    window.Swal.fire({
        title: 'Registrar Contacto en Campaña',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        html: `
            <div style="text-align:left; display:flex; flex-direction:column; gap:12px; margin-top:10px;">
                <div class="form-group">
                    <label class="form-label">DNI del Ciudadano *</label>
                    <div style="display:flex; gap:8px;">
                        <input type="text" id="pop-c-dni" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); flex-grow:1;" placeholder="Ej. 33444555">
                        <button type="button" id="pop-c-btn-buscar" class="btn btn-outline" style="padding:0 12px; height:42px; display:flex; align-items:center;">
                            <i data-lucide="search" style="width:16px; height:16px;"></i>
                        </button>
                    </div>
                    <div id="pop-c-habitante-info" style="margin-top:8px; font-size:13px; font-weight:600; min-height:18px; color:var(--text-muted);">
                        Ingresá el DNI y presioná buscar.
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Medio de Contacto *</label>
                    <select id="pop-c-medio" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;">
                        <option value="visita">Visita Domiciliaria</option>
                        <option value="llamada">Llamada</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="redes">Redes Sociales</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Resultado *</label>
                    <select id="pop-c-resultado" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;">
                        <option value="interesado">Interesado</option>
                        <option value="simpatizante">Simpatizante</option>
                        <option value="indeciso" selected>Indeciso</option>
                        <option value="opositor">Opositor</option>
                        <option value="no_responde">No responde</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Voto Comprometido</label>
                    <select id="pop-c-voto" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;">
                        <option value="confirmado">Confirmado</option>
                        <option value="probable">Probable</option>
                        <option value="indeciso" selected>Indeciso</option>
                        <option value="opositor">Opositor</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Observaciones</label>
                    <input type="text" id="pop-c-obs" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Notas de la charla...">
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: 'var(--border-color)',
        didOpen: () => {
            if (window.lucide) window.lucide.createIcons({ root: document.querySelector('.swal2-container') });
            
            const btnBuscar = document.getElementById('pop-c-btn-buscar');
            const inputDni = document.getElementById('pop-c-dni');
            const infoDiv = document.getElementById('pop-c-habitante-info');

            const buscarHabitante = async () => {
                const dni = inputDni.value.trim();
                if (!dni) return;
                
                infoDiv.style.color = 'var(--text-muted)';
                infoDiv.innerHTML = 'Buscando...';
                foundPersonaId = null;

                try {
                    const res = await fetch(`${apiBase}/social/personas?q=${encodeURIComponent(dni)}`);
                    const json = await res.json();
                    const matched = json.data || [];
                    
                    if (matched.length > 0) {
                        const p = matched[0];
                        foundPersonaId = p.id;
                        infoDiv.style.color = 'var(--success)';
                        infoDiv.innerHTML = `<i data-lucide="check-circle" style="width:14px; height:14px; display:inline; vertical-align:middle;"></i> Encontrado: ${p.nombre} ${p.apellido}`;
                    } else {
                        infoDiv.style.color = 'var(--danger)';
                        infoDiv.innerHTML = `<i data-lucide="x-circle" style="width:14px; height:14px; display:inline; vertical-align:middle;"></i> DNI no encontrado en el padrón.`;
                    }
                    if (window.lucide) window.lucide.createIcons({ root: infoDiv });
                } catch (e) {
                    infoDiv.style.color = 'var(--danger)';
                    infoDiv.innerHTML = 'Error al buscar.';
                }
            };

            btnBuscar.addEventListener('click', buscarHabitante);
            inputDni.addEventListener('keyup', (e) => {
                if (e.key === 'Enter') buscarHabitante();
            });
        },
        preConfirm: () => {
            const medio = document.getElementById('pop-c-medio').value;
            const resultado = document.getElementById('pop-c-resultado').value;
            const voto_comprometido = document.getElementById('pop-c-voto').value;
            const observacion = document.getElementById('pop-c-obs').value.trim();

            if (!foundPersonaId) {
                window.Swal.showValidationMessage('Primero buscá un DNI válido y asegurate de que exista en el padrón.');
                return false;
            }

            return { persona_id: foundPersonaId, medio, resultado, voto_comprometido, observacion };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const data = result.value;
            try {
                const response = await fetch(`${apiBase}/campanas/${selectedCampana.id}/contactos`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: JSON.stringify(data)
                });
                const res = await response.json();
                if (res.success) {
                    toast.success('¡Guardado!', 'Contacto registrado en la campaña.');
                    loadTabContent();
                } else {
                    toast.error('Error', res.error || 'No se pudo guardar.');
                }
            } catch (_) {
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

function handleRegisterActivityModal() {
    if (!window.Swal) return;

    window.Swal.fire({
        title: 'Registrar Actividad de Campaña',
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        html: `
            <div style="text-align:left; display:flex; flex-direction:column; gap:12px; margin-top:10px;">
                <div class="form-group">
                    <label class="form-label">Tipo de Actividad *</label>
                    <select id="pop-a-tipo" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;">
                        <option value="timbreo">Timbreo</option>
                        <option value="caminata">Caminata Vecinal</option>
                        <option value="reunion">Reunión Vecinal</option>
                        <option value="acto">Acto / Convocatoria</option>
                        <option value="capacitacion">Capacitación de Fiscales</option>
                    </select>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
                    <div class="form-group">
                        <label class="form-label">Fecha *</label>
                        <input type="date" id="pop-a-fecha" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" value="${new Date().toISOString().split('T')[0]}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Hora</label>
                        <input type="time" id="pop-a-hora" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);">
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Lugar / Ubicación *</label>
                    <input type="text" id="pop-a-lugar" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Ej. Barrio Norte / Plaza San Martín" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Descripción</label>
                    <textarea id="pop-a-desc" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); resize:vertical; min-height:60px;" placeholder="Detalles de la acción..."></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label">Resultado / Balance</label>
                    <input type="text" id="pop-a-res" class="form-input" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Ej. Excelente recepción de propuestas...">
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Registrar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: 'var(--primary)',
        cancelButtonColor: 'var(--border-color)',
        preConfirm: () => {
            const tipo = document.getElementById('pop-a-tipo').value;
            const fecha = document.getElementById('pop-a-fecha').value;
            const hora = document.getElementById('pop-a-hora').value;
            const lugar = document.getElementById('pop-a-lugar').value.trim();
            const descripcion = document.getElementById('pop-a-desc').value.trim();
            const resultado = document.getElementById('pop-a-res').value.trim();

            if (!fecha || !lugar) {
                window.Swal.showValidationMessage('Fecha y lugar son campos obligatorios.');
                return false;
            }

            return { tipo, fecha, hora, lugar, descripcion, resultado };
        }
    }).then(async (result) => {
        if (result.isConfirmed) {
            const data = result.value;
            try {
                const response = await fetch(`${apiBase}/campanas/${selectedCampana.id}/actividades`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: JSON.stringify(data)
                });
                const res = await response.json();
                if (res.success) {
                    toast.success('¡Registrado!', 'La actividad ha sido guardada.');
                    loadTabContent();
                } else {
                    toast.error('Error', res.error || 'No se pudo guardar la actividad.');
                }
            } catch (_) {
                toast.error('Error', 'Error de red.');
            }
        }
    });
}

/* 3. EDITOR VIEW (PLANNING FORM) */
function renderEditorView(container) {
    const isEdit = !!selectedCampana;
    const titleText = isEdit ? `Editar Campaña: ${selectedCampana.nombre}` : 'Crear Nueva Campaña';

    container.innerHTML = `
        <header style="display: flex; align-items: center; gap: 16px; margin-bottom: 24px;">
            <button id="btn-back-to-list-edit" class="btn btn-outline" style="padding: 10px; width: 40px; height: 40px; border-radius: 50%;">
                <i data-lucide="arrow-left" style="margin: 0;"></i>
            </button>
            <div style="text-align: left;">
                <h1 style="font-size: 28px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 2px;">${titleText}</h1>
                <p style="color: var(--text-secondary);">Definí la planificación inicial, objetivos principales y colores de campaña.</p>
            </div>
        </header>

        <form id="form-campana-builder" style="display:flex; flex-direction:column; gap:24px; text-align:left;">
            <div class="glass-card" style="padding:24px;">
                <h3 style="margin-top: 0; margin-bottom: 20px; font-family: 'Outfit'; font-size: 18px; border-bottom: 1px solid var(--border-color); padding-bottom: 10px;">
                    Datos Generales
                </h3>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                    <div class="form-group" style="grid-column: span 2;">
                        <label class="form-label">Nombre de Campaña *</label>
                        <input type="text" id="c-nombre" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" placeholder="Ej. Campaña Legislativa Octubre 2026" required value="${isEdit ? selectedCampana.nombre : ''}">
                    </div>

                    <div class="form-group" style="grid-column: span 2;">
                        <label class="form-label">Descripción</label>
                        <textarea id="c-descripcion" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); resize:vertical; min-height:80px;" placeholder="Resumen o lema de la campaña...">${isEdit ? selectedCampana.descripcion || '' : ''}</textarea>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Estado</label>
                        <select id="c-estado" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); cursor:pointer;">
                            <option value="planificacion" ${isEdit && selectedCampana.estado === 'planificacion' ? 'selected' : ''}>Planificación</option>
                            <option value="activa" ${isEdit && selectedCampana.estado === 'activa' ? 'selected' : ''}>Activa</option>
                            <option value="pausada" ${isEdit && selectedCampana.estado === 'pausada' ? 'selected' : ''}>Pausada</option>
                            <option value="finalizada" ${isEdit && selectedCampana.estado === 'finalizada' ? 'selected' : ''}>Finalizada</option>
                            <option value="archivada" ${isEdit && selectedCampana.estado === 'archivada' ? 'selected' : ''}>Archivada</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Color Identificador</label>
                        <input type="color" id="c-color" class="form-input" style="padding:4px 10px; background:var(--bg-surface); border:1px solid var(--border-color); height:40px; cursor:pointer;" value="${isEdit ? selectedCampana.color_id : '#6366f1'}">
                    </div>

                    <div class="form-group">
                        <label class="form-label">Fecha de Inicio</label>
                        <input type="date" id="c-fecha-inicio" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" value="${isEdit ? selectedCampana.fecha_inicio || '' : ''}">
                    </div>

                    <div class="form-group">
                        <label class="form-label">Fecha de Cierre</label>
                        <input type="date" id="c-fecha-fin" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary);" value="${isEdit ? selectedCampana.fecha_fin || '' : ''}">
                    </div>

                    <div class="form-group" style="grid-column: span 2;">
                        <label class="form-label">Observaciones y Notas</label>
                        <textarea id="c-observaciones" class="form-input" style="padding-left:14px; background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-primary); resize:vertical; min-height:60px;" placeholder="Notas adicionales del comité de campaña...">${isEdit ? selectedCampana.observaciones || '' : ''}</textarea>
                    </div>
                </div>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:12px; margin-bottom:32px;">
                <button type="button" id="btn-cancel-builder" class="btn btn-outline">Cancelar</button>
                <button type="submit" class="btn btn-primary" style="display:flex; align-items:center; gap:8px;">
                    <i data-lucide="save"></i>
                    <span>Guardar Planificación</span>
                </button>
            </div>
        </form>
    `;

    document.getElementById('btn-back-to-list-edit').addEventListener('click', () => {
        activeView = 'list';
        renderSubView();
    });

    document.getElementById('btn-cancel-builder').addEventListener('click', () => {
        activeView = 'list';
        renderSubView();
    });

    document.getElementById('form-campana-builder').addEventListener('submit', handleSaveCampana);
}

async function handleSaveCampana(e) {
    e.preventDefault();

    const nombre = document.getElementById('c-nombre').value.trim();
    const descripcion = document.getElementById('c-descripcion').value.trim();
    const estado = document.getElementById('c-estado').value;
    const color_id = document.getElementById('c-color').value;
    const fecha_inicio = document.getElementById('c-fecha-inicio').value;
    const fecha_fin = document.getElementById('c-fecha-fin').value;
    const observaciones = document.getElementById('c-observaciones').value.trim();

    const payload = {
        nombre,
        descripcion,
        estado,
        color_id,
        fecha_inicio,
        fecha_fin,
        observaciones
    };

    const isEdit = !!selectedCampana;
    const url = isEdit ? `${apiBase}/campanas/${selectedCampana.id}` : `${apiBase}/campanas`;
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
        const res = await response.json();

        if (res.success) {
            toast.success('¡Plan Guardado!', isEdit ? 'La campaña ha sido actualizada.' : 'La campaña fue creada correctamente.');
            activeView = 'list';
            renderSubView();
        } else {
            toast.error('Error', res.error || 'Ocurrió un error inesperado.');
        }
    } catch (_) {
        toast.error('Error', 'Error de conexión.');
    }
}

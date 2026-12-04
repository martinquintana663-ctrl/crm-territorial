/* GESTIONES VIEW CONTROLLER - CRM TERRITORIAL */

import { store } from '../store.js';
import { toast } from '../components/toast.js';
import { Pagination } from '../components/pagination.js';
import { ensureStylesheet } from '../components/styles.js';

const basePath = window.location.pathname.startsWith('/crm_territorial/public') 
    ? '/crm_territorial/public' 
    : '';
const apiBase = `${basePath}/api`;

function normalizeText(str) {
    if (!str) return '';
    return String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[,.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getInitials(nombre, apellido) {
    const a = (apellido || '').trim().charAt(0).toUpperCase();
    const n = (nombre || '').trim().charAt(0).toUpperCase();
    return `${a}${n}` || 'CI';
}

function buildWhatsAppLink(g) {
    const tel = g.persona_telefono || '';
    if (!tel) return null;

    const stateId = parseInt(g.estado_id, 10);
    let message = '';
    if (stateId === 1) {
        message = `Hola ${g.persona_nombre}, te contactamos de la organización para informarte que tu solicitud de "${g.tipo_nombre}" ya fue recibida y se encuentra en estado Pendiente. Pronto iniciaremos la gestión.`;
    } else if (stateId === 2) {
        message = `Hola ${g.persona_nombre}, te informamos que tu solicitud de "${g.tipo_nombre}" está en En Proceso. Estamos trabajando para resolverla a la brevedad.`;
    } else if (stateId === 3) {
        message = `Hola ${g.persona_nombre}, nos alegra informarte que tu gestión de "${g.tipo_nombre}" ha sido Resuelta con éxito.`;
    }

    return `https://api.whatsapp.com/send?phone=${encodeURIComponent(tel)}&text=${encodeURIComponent(message)}`;
}

export async function render(container) {
    const { user } = store.getState();

    if (!user) {
        container.innerHTML = `<p>Cargando sesión...</p>`;
        return;
    }

    await Promise.all([
        ensureStylesheet('components.css?v=3'),
        ensureStylesheet('views.css?v=6')
    ]);

    container.innerHTML = `
        <div class="main-layout">
            <!-- Sidebar -->
            <aside class="sidebar">
                <div class="brand-logo" style="width: 48px; height: 48px; margin-bottom: 24px;">
                    <i data-lucide="globe"></i>
                </div>
                <h3 style="font-family: 'Outfit'; font-size: 18px; margin-bottom: 4px;">${escapeHtml(user.organizacion)}</h3>
                <p style="color: var(--text-muted); font-size: 12px; margin-bottom: 32px; text-transform: uppercase; letter-spacing: 0.05em;">
                    <i data-lucide="map-pin" style="width: 12px; height: 12px; display: inline; vertical-align: middle; margin-right: 4px;"></i>${escapeHtml(user.sede || 'Sede Central')}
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
                    <a href="/gestiones" data-link class="btn" style="justify-content: flex-start; background: var(--primary-soft); color: var(--primary); border: 1px solid var(--primary-soft);">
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
                    <a href="/campanas" data-link class="btn" style="justify-content: flex-start; color: var(--text-secondary);">
                        <i data-lucide="flag"></i>
                        <span>Campañas Políticas</span>
                    </a>
                </nav>

                <!-- Sidebar Footer User Profile -->
                <div style="border-top: 1px solid var(--border-color); padding-top: 16px; margin-top: auto; display: flex; align-items: center; justify-content: space-between;">
                    <div style="text-align: left; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding-right: 8px;">
                        <div style="font-weight: 600; font-size: 14px; text-overflow: ellipsis; overflow: hidden;">${escapeHtml(user.nombre)} ${escapeHtml(user.apellido)}</div>
                        <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; font-family: 'Outfit';">${escapeHtml(user.rol)}</div>
                    </div>
                    <button id="logout-btn" class="toast-close" style="width: 32px; height: 32px; flex-shrink: 0;" title="Cerrar Sesión">
                        <i data-lucide="log-out" style="color: var(--danger);"></i>
                    </button>
                </div>
            </aside>

            <!-- Main Content Panel -->
            <main class="main-content">
                <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; border-bottom: 1px solid var(--border-color); padding-bottom: 20px; flex-wrap: wrap; gap: 16px;">
                    <div>
                        <h1 style="font-size: 32px; font-family: 'Outfit'; font-weight: 700; margin-bottom: 4px;">Gestión de Asistencias</h1>
                        <p style="color: var(--text-secondary);">Bandeja general de trámites, demandas y seguimiento territorial</p>
                    </div>
                    <div style="display: flex; gap: 12px; align-items: center;">
                        <div style="display: flex; border: 1px solid var(--border-color); border-radius: var(--radius-sm); overflow: hidden; background: var(--bg-surface);">
                            <button id="btn-view-table" class="btn" style="padding: 8px 12px; font-size: 12px; border-radius: 0; background: var(--primary-soft); color: var(--primary); border: none; cursor: pointer;">
                                <i data-lucide="list" style="width: 14px; height: 14px; margin-right: 4px; display: inline-block; vertical-align: middle;"></i>
                                <span style="vertical-align: middle;">Lista</span>
                            </button>
                            <button id="btn-view-kanban" class="btn" style="padding: 8px 12px; font-size: 12px; border-radius: 0; background: none; color: var(--text-secondary); border: none; cursor: pointer;">
                                <i data-lucide="kanban" style="width: 14px; height: 14px; margin-right: 4px; display: inline-block; vertical-align: middle;"></i>
                                <span style="vertical-align: middle;">Tablero</span>
                            </button>
                        </div>
                        <button id="btn-nueva-gestion" class="btn btn-primary">
                            <i data-lucide="plus-circle"></i>
                            <span>Nueva Gestión</span>
                        </button>
                    </div>
                </header>

                <!-- Summary KPI Strip (clickable status filter) -->
                <div class="gestiones-kpi-strip" id="gestiones-kpi-strip">
                    <button type="button" class="gestiones-kpi-pill active" data-kpi-status="">
                        <div>
                            <div style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Total Trámites</div>
                            <div id="kpi-g-total" style="font-family: 'Outfit'; font-size: 24px; font-weight: 700; color: var(--text-primary); line-height: 1.1;">0</div>
                        </div>
                        <div class="kpi-icon" style="width: 42px; height: 42px; background: var(--primary-soft); color: var(--primary);">
                            <i data-lucide="layers" style="width: 19px; height: 19px;"></i>
                        </div>
                    </button>
                    <button type="button" class="gestiones-kpi-pill" data-kpi-status="1">
                        <div>
                            <div style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Pendientes</div>
                            <div id="kpi-g-pendientes" style="font-family: 'Outfit'; font-size: 24px; font-weight: 700; color: var(--danger); line-height: 1.1;">0</div>
                        </div>
                        <div class="kpi-icon" style="width: 42px; height: 42px; background: var(--danger-soft); color: var(--danger);">
                            <i data-lucide="clock" style="width: 19px; height: 19px;"></i>
                        </div>
                    </button>
                    <button type="button" class="gestiones-kpi-pill" data-kpi-status="2">
                        <div>
                            <div style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">En Proceso</div>
                            <div id="kpi-g-proceso" style="font-family: 'Outfit'; font-size: 24px; font-weight: 700; color: var(--warning); line-height: 1.1;">0</div>
                        </div>
                        <div class="kpi-icon" style="width: 42px; height: 42px; background: var(--warning-soft); color: var(--warning);">
                            <i data-lucide="play-circle" style="width: 19px; height: 19px;"></i>
                        </div>
                    </button>
                    <button type="button" class="gestiones-kpi-pill" data-kpi-status="3">
                        <div>
                            <div style="font-size: 11px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px;">Resueltos</div>
                            <div style="display: flex; align-items: baseline; gap: 6px; line-height: 1.1;">
                                <span id="kpi-g-resueltos" style="font-family: 'Outfit'; font-size: 24px; font-weight: 700; color: var(--success);">0</span>
                                <span id="kpi-g-resueltos-pct" style="font-size: 12px; font-weight: 600; color: var(--text-muted);"></span>
                            </div>
                        </div>
                        <div class="kpi-icon" style="width: 42px; height: 42px; background: var(--success-soft); color: var(--success);">
                            <i data-lucide="check-circle-2" style="width: 19px; height: 19px;"></i>
                        </div>
                    </button>
                </div>

                <!-- Filters -->
                <div class="glass-card gestiones-filter-card" style="margin-bottom: 24px; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; align-items: end; padding: 18px 20px;">
                    <div class="form-group" style="margin:0;">
                        <label class="form-label" style="margin-bottom: 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em;">Buscar Ciudadano o Detalle</label>
                        <div class="input-container">
                            <input type="text" id="gestion-search" class="form-input" placeholder="Nombre, apellido, DNI o demanda..." style="margin: 0; height: 42px;">
                            <span class="input-icon"><i data-lucide="search" style="width: 16px; height: 16px;"></i></span>
                        </div>
                    </div>
                    <div class="form-group" style="margin:0;" id="form-group-filter-estado">
                        <label class="form-label" style="margin-bottom: 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em;">Estado</label>
                        <select id="filter-estado" class="form-input" style="background: var(--bg-surface); border: 1px solid var(--border-color); color: var(--text-primary); cursor: pointer; height: 42px; margin:0; padding-left: 14px;">
                            <option value="">Todos los Estados</option>
                            <option value="1">Pendiente</option>
                            <option value="2">En Proceso</option>
                            <option value="3">Resuelto</option>
                        </select>
                    </div>
                    <div class="form-group" style="margin:0; position: relative;" id="filter-tipo-wrapper">
                        <label class="form-label" style="margin-bottom: 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em;">Tipo de Gestión</label>
                        <div class="input-container">
                            <input type="text" id="filter-tipo-search" class="form-input" placeholder="Escribí para buscar tipo..." autocomplete="off" style="margin: 0; height: 42px; padding-right: 36px;">
                            <span class="input-icon"><i data-lucide="tag" style="width: 16px; height: 16px;"></i></span>
                            <span id="filter-tipo-chevron" style="position: absolute; right: 12px; color: var(--text-muted); pointer-events: none; display: flex;"><i data-lucide="chevron-down" style="width: 16px; height: 16px;"></i></span>
                            <button type="button" id="filter-tipo-clear" title="Limpiar filtro" style="display: none; position: absolute; right: 10px; background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 18px; line-height: 1; padding: 4px;">&times;</button>
                        </div>
                        <input type="hidden" id="filter-tipo" value="">
                        <div id="filter-tipo-dropdown" class="crm-combo-dropdown" style="display: none;"></div>
                    </div>
                </div>

                <!-- Table View Wrapper -->
                <div id="wrapper-table-view" class="glass-card" style="padding: 0; overflow: hidden;">
                    <table class="table-premium" style="width: 100%; border-collapse: collapse; text-align: left;">
                        <thead>
                            <tr style="border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 12px; text-transform: uppercase; background: rgba(0,0,0,0.12);">
                                <th style="padding: 16px;">Ciudadano / DNI</th>
                                <th style="padding: 16px;">Tipo</th>
                                <th style="padding: 16px;">Detalle / Demanda</th>
                                <th style="padding: 16px; text-align: center;">Estado</th>
                                <th style="padding: 16px; text-align: right;">Fecha & Operador</th>
                                <th style="padding: 16px; text-align: center; width: 200px;">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="gestiones-table-body" style="font-size: 14px;">
                            <!-- Injected -->
                        </tbody>
                    </table>
                    <div id="gestiones-pagination"></div>
                </div>

                <!-- Kanban View Wrapper -->
                <div id="wrapper-kanban-view" style="display: none; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; align-items: start;">
                    <div class="glass-card kanban-column" id="kanban-col-1" data-status="1" style="display: flex; flex-direction: column; gap: 16px; min-height: 480px; padding: 20px; border-top: 4px solid var(--danger);">
                        <h3 style="font-family: 'Outfit'; font-size: 16px; margin: 0; display: flex; align-items: center; justify-content: space-between;">
                            <span>Pendientes</span>
                            <span class="badge-status status-pendiente" id="count-col-1" style="font-size: 11px;">0</span>
                        </h3>
                        <div class="kanban-cards-container" id="cards-col-1" style="display: flex; flex-direction: column; gap: 12px; flex-grow: 1; min-height: 400px; padding: 4px; border-radius: var(--radius-sm); transition: background 0.2s;"></div>
                    </div>

                    <div class="glass-card kanban-column" id="kanban-col-2" data-status="2" style="display: flex; flex-direction: column; gap: 16px; min-height: 480px; padding: 20px; border-top: 4px solid var(--warning);">
                        <h3 style="font-family: 'Outfit'; font-size: 16px; margin: 0; display: flex; align-items: center; justify-content: space-between;">
                            <span>En Proceso</span>
                            <span class="badge-status status-proceso" id="count-col-2" style="font-size: 11px;">0</span>
                        </h3>
                        <div class="kanban-cards-container" id="cards-col-2" style="display: flex; flex-direction: column; gap: 12px; flex-grow: 1; min-height: 400px; padding: 4px; border-radius: var(--radius-sm); transition: background 0.2s;"></div>
                    </div>

                    <div class="glass-card kanban-column" id="kanban-col-3" data-status="3" style="display: flex; flex-direction: column; gap: 16px; min-height: 480px; padding: 20px; border-top: 4px solid var(--success);">
                        <h3 style="font-family: 'Outfit'; font-size: 16px; margin: 0; display: flex; align-items: center; justify-content: space-between;">
                            <span>Resueltos</span>
                            <span class="badge-status status-resuelto" id="count-col-3" style="font-size: 11px;">0</span>
                        </h3>
                        <div class="kanban-cards-container" id="cards-col-3" style="display: flex; flex-direction: column; gap: 12px; flex-grow: 1; min-height: 400px; padding: 4px; border-radius: var(--radius-sm); transition: background 0.2s;"></div>
                    </div>
                </div>
            </main>
        </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    // State
    let allGestiones = [];
    let allTiposGestion = [];
    let currentViewMode = 'table';
    const gestionesPagination = new Pagination({
        containerId: 'gestiones-pagination',
        onChange: () => applyFilters(false)
    });

    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('btn-nueva-gestion').addEventListener('click', () => handleNuevaGestionModal(allTiposGestion, loadData));

    // View toggle listeners
    const btnViewTable = document.getElementById('btn-view-table');
    const btnViewKanban = document.getElementById('btn-view-kanban');
    const wrapperTableView = document.getElementById('wrapper-table-view');
    const wrapperKanbanView = document.getElementById('wrapper-kanban-view');
    const filterEstadoGroup = document.getElementById('form-group-filter-estado');

    if (btnViewTable && btnViewKanban) {
        btnViewTable.addEventListener('click', () => {
            if (currentViewMode === 'table') return;
            currentViewMode = 'table';
            btnViewTable.style.background = 'var(--primary-soft)';
            btnViewTable.style.color = 'var(--primary)';
            btnViewKanban.style.background = 'none';
            btnViewKanban.style.color = 'var(--text-secondary)';
            wrapperTableView.style.display = 'block';
            wrapperKanbanView.style.display = 'none';
            if (filterEstadoGroup) filterEstadoGroup.style.display = 'block';
            applyFilters();
        });

        btnViewKanban.addEventListener('click', () => {
            if (currentViewMode === 'kanban') return;
            currentViewMode = 'kanban';
            btnViewKanban.style.background = 'var(--primary-soft)';
            btnViewKanban.style.color = 'var(--primary)';
            btnViewTable.style.background = 'none';
            btnViewTable.style.color = 'var(--text-secondary)';
            wrapperTableView.style.display = 'none';
            wrapperKanbanView.style.display = 'grid';
            if (filterEstadoGroup) filterEstadoGroup.style.display = 'none';
            applyFilters();
        });
    }

    // KPI status card click
    document.querySelectorAll('#gestiones-kpi-strip .gestiones-kpi-pill').forEach(btn => {
        btn.addEventListener('click', () => {
            const status = btn.getAttribute('data-kpi-status') || '';
            const selectEstado = document.getElementById('filter-estado');
            if (selectEstado) selectEstado.value = status;
            syncActiveKpiPill(status);
            applyFilters();
        });
    });

    function syncActiveKpiPill(statusValue) {
        document.querySelectorAll('#gestiones-kpi-strip .gestiones-kpi-pill').forEach(pill => {
            const s = pill.getAttribute('data-kpi-status') || '';
            pill.classList.toggle('active', s === String(statusValue));
        });
    }

    function updateKpiStrip() {
        const total = allGestiones.length;
        const pendientes = allGestiones.filter(g => parseInt(g.estado_id, 10) === 1).length;
        const proceso = allGestiones.filter(g => parseInt(g.estado_id, 10) === 2).length;
        const resueltos = allGestiones.filter(g => parseInt(g.estado_id, 10) === 3).length;
        const pct = total > 0 ? Math.round((resueltos / total) * 100) : 0;

        document.getElementById('kpi-g-total').textContent = total;
        document.getElementById('kpi-g-pendientes').textContent = pendientes;
        document.getElementById('kpi-g-proceso').textContent = proceso;
        document.getElementById('kpi-g-resueltos').textContent = resueltos;
        document.getElementById('kpi-g-resueltos-pct').textContent = total > 0 ? `(${pct}%)` : '';
    }

    async function loadData() {
        try {
            const res = await fetch(`${apiBase}/social/gestiones`);
            const json = await res.json();
            if (json.success && json.data) {
                allGestiones = json.data;
                updateKpiStrip();
                applyFilters();
            } else {
                toast.error('Error', 'No se pudieron cargar las gestiones de la organización.');
            }
        } catch (err) {
            console.error(err);
            toast.error('Error de red', 'No pudimos conectarnos con el servidor.');
        }
    }

    function applyFilters(resetPage = true) {
        const rawQuery = document.getElementById('gestion-search').value;
        const normalizedQuery = normalizeText(rawQuery);
        const queryWords = normalizedQuery ? normalizedQuery.split(' ') : [];
        const stateFilter = currentViewMode === 'kanban' ? '' : (document.getElementById('filter-estado')?.value || '');
        const typeIdFilter = document.getElementById('filter-tipo').value;
        const typeTextFilter = normalizeText(document.getElementById('filter-tipo-search')?.value || '');

        const filtered = allGestiones.filter(g => {
            let matchQuery = true;
            if (queryWords.length > 0) {
                const combinedInfo = normalizeText(`${g.persona_nombre} ${g.persona_apellido} ${g.persona_dni} ${g.descripcion}`);
                matchQuery = queryWords.every(word => combinedInfo.includes(word));
            }

            const matchState = !stateFilter || parseInt(g.estado_id, 10) === parseInt(stateFilter, 10);
            let matchType = true;
            if (typeIdFilter) {
                matchType = parseInt(g.tipo_gestion_id, 10) === parseInt(typeIdFilter, 10);
            } else if (typeTextFilter) {
                matchType = normalizeText(g.tipo_nombre).includes(typeTextFilter);
            }

            return matchQuery && matchState && matchType;
        });

        if (currentViewMode === 'kanban') {
            renderKanban(filtered);
        } else {
            if (resetPage && gestionesPagination) {
                gestionesPagination.reset();
            }
            renderTable(filtered);
        }
    }

    function renderTable(list) {
        const tbody = document.getElementById('gestiones-table-body');
        tbody.innerHTML = '';

        if (list.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="padding: 40px; text-align: center; color: var(--text-muted);">
                        No se encontraron gestiones registradas que coincidan con los filtros.
                    </td>
                </tr>
            `;
            const paginationContainer = document.getElementById('gestiones-pagination');
            if (paginationContainer) paginationContainer.innerHTML = '';
            return;
        }

        gestionesPagination.setTotalItems(list.length);
        const paginated = gestionesPagination.getCurrentPageData(list);

        paginated.forEach(g => {
            const statusName = (g.estado_nombre || '').toLowerCase();
            let badgeClass = 'status-pendiente';
            let iconMarkup = '<i data-lucide="clock" style="width: 12px; height: 12px;"></i>';
            if (statusName.includes('proceso') || statusName.includes('trámite')) {
                badgeClass = 'status-proceso';
                iconMarkup = '<i data-lucide="play-circle" style="width: 12px; height: 12px;"></i>';
            } else if (statusName.includes('resuelto') || statusName.includes('finalizado')) {
                badgeClass = 'status-resuelto';
                iconMarkup = '<i data-lucide="check-circle" style="width: 12px; height: 12px;"></i>';
            }

            const waUrl = buildWhatsAppLink(g);
            const waBtn = waUrl ? `
                <a href="${waUrl}" target="_blank" class="gestiones-action-btn" style="background: rgba(37, 211, 102, 0.12); border-color: rgba(37, 211, 102, 0.35); color: #16a34a;" title="Notificar por WhatsApp">
                    <i data-lucide="message-square" style="width: 14px; height: 14px;"></i>
                </a>
            ` : '';

            const initials = getInitials(g.persona_nombre, g.persona_apellido);

            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--border-color)';
            tr.className = 'row-hover';
            tr.innerHTML = `
                <td style="padding: 14px 16px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span class="crm-avatar-circle">${escapeHtml(initials)}</span>
                        <div>
                            <div style="font-weight: 600; color: var(--text-primary);">${escapeHtml(g.persona_apellido)}, ${escapeHtml(g.persona_nombre)}</div>
                            <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">DNI ${escapeHtml(g.persona_dni)}</div>
                        </div>
                    </div>
                </td>
                <td style="padding: 14px 16px;">
                    <span class="gestiones-tipo-pill">
                        <i data-lucide="tag" style="width: 12px; height: 12px;"></i>
                        <span>${escapeHtml(g.tipo_nombre)}</span>
                    </span>
                </td>
                <td style="padding: 14px 16px; color: var(--text-secondary); max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(g.descripcion)}">
                    ${escapeHtml(g.descripcion)}
                </td>
                <td style="padding: 14px 16px; text-align: center;">
                    <span class="badge-status ${badgeClass}">
                        ${iconMarkup}
                        <span>${escapeHtml(g.estado_nombre)}</span>
                    </span>
                </td>
                <td style="padding: 14px 16px; text-align: right; color: var(--text-secondary); font-size: 12px;">
                    <div style="font-weight: 500;">${formatDate(g.fecha_gestion.split(' ')[0])}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">${escapeHtml(g.usuario_nombre || 'Sistema')}</div>
                </td>
                <td style="padding: 14px 16px;">
                    <div style="display: flex; gap: 6px; justify-content: center; align-items: center;">
                        ${waBtn}
                        <button type="button" class="gestiones-action-btn btn-estado" data-id="${g.id}" data-current="${g.estado_id}" title="Cambiar Estado">
                            <i data-lucide="edit-3" style="width: 13px; height: 13px;"></i>
                            <span>Estado</span>
                        </button>
                        <button type="button" class="gestiones-action-btn btn-detalle" data-id="${g.id}" style="background: var(--primary-soft); color: var(--primary); border-color: rgba(99,102,241,0.25);" title="Ver Seguimiento de Gestión">
                            <i data-lucide="file-text" style="width: 13px; height: 13px;"></i>
                        </button>
                        <a href="/personas" data-link class="gestiones-action-btn btn-ficha" data-persona-id="${g.persona_id}" title="Ver Ficha del Ciudadano">
                            <i data-lucide="user" style="width: 13px; height: 13px;"></i>
                        </a>
                    </div>
                </td>
            `;

            tr.addEventListener('click', (e) => {
                if (e.target.closest('a, button')) return;
                window.router.navigate('/gestion-detalle?id=' + g.id);
            });

            tr.querySelector('.btn-estado').addEventListener('click', () => handleStateChange(g.id, g.estado_id, `${g.persona_apellido}, ${g.persona_nombre}`));
            tr.querySelector('.btn-detalle').addEventListener('click', () => window.router.navigate('/gestion-detalle?id=' + g.id));
            tr.querySelector('.btn-ficha').addEventListener('click', () => {
                window.pendingDetailPersonaId = g.persona_id;
            });

            tbody.appendChild(tr);
        });

        if (window.lucide) window.lucide.createIcons();
        gestionesPagination.render(list.length);
    }

    function renderKanban(list) {
        const col1 = document.getElementById('cards-col-1');
        const col2 = document.getElementById('cards-col-2');
        const col3 = document.getElementById('cards-col-3');
        if (!col1 || !col2 || !col3) return;

        col1.innerHTML = '';
        col2.innerHTML = '';
        col3.innerHTML = '';

        let count1 = 0;
        let count2 = 0;
        let count3 = 0;

        list.forEach(g => {
            const card = document.createElement('div');
            card.className = 'glass-card kanban-card';
            card.style.cssText = 'padding: 16px; border: 1px solid var(--border-color); border-radius: var(--radius-sm); cursor: grab; background: rgba(255, 255, 255, 0.03); transition: transform 0.2s, box-shadow 0.2s; margin-bottom: 8px;';
            card.setAttribute('draggable', 'true');
            card.setAttribute('data-id', g.id);

            const waUrl = buildWhatsAppLink(g);
            const waBtn = waUrl ? `
                <a href="${waUrl}" target="_blank" class="gestiones-action-btn" style="background: rgba(37, 211, 102, 0.12); border-color: rgba(37, 211, 102, 0.35); color: #16a34a; border-radius: 50%; width: 30px; height: 30px; padding: 0;" title="Notificar por WhatsApp">
                    <i data-lucide="message-square" style="width: 13px; height: 13px;"></i>
                </a>
            ` : '';

            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                    <span class="gestiones-tipo-pill" style="font-size: 11px; padding: 2px 8px;">${escapeHtml(g.tipo_nombre)}</span>
                    <span style="font-size: 10px; color: var(--text-muted);">${formatDate(g.fecha_gestion.split(' ')[0])}</span>
                </div>
                <h4 style="margin: 0 0 6px 0; font-family: 'Outfit'; font-size: 14px; font-weight: 600; color: var(--text-primary);">${escapeHtml(g.persona_apellido)}, ${escapeHtml(g.persona_nombre)}</h4>
                <p style="margin: 0 0 12px 0; font-size: 12px; color: var(--text-secondary); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.4;" title="${escapeHtml(g.descripcion)}">
                    ${escapeHtml(g.descripcion)}
                </p>
                <div style="display: flex; align-items: center; border-top: 1px dashed var(--border-color); padding-top: 10px; margin-top: 4px; gap: 8px;">
                    <div style="font-size: 11px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex-grow: 1;">
                        Operador: ${escapeHtml(g.usuario_nombre || 'N/C')}
                    </div>
                    <div style="display: flex; gap: 6px; align-items: center; flex-shrink: 0;">
                        ${waBtn}
                        <button type="button" class="gestiones-action-btn btn-estado-kanban" data-id="${g.id}" style="width: 30px; height: 30px; padding: 0; border-radius: 50%;" title="Cambiar Estado">
                            <i data-lucide="edit-3" style="width: 13px; height: 13px;"></i>
                        </button>
                        <a href="/personas" data-link class="gestiones-action-btn btn-ficha-kanban" data-persona-id="${g.persona_id}" style="width: 30px; height: 30px; padding: 0; border-radius: 50%;" title="Ver Ficha">
                            <i data-lucide="user" style="width: 13px; height: 13px;"></i>
                        </a>
                    </div>
                </div>
            `;

            card.addEventListener('dragstart', (e) => {
                card.style.opacity = '0.5';
                card.style.transform = 'scale(0.98)';
                e.dataTransfer.setData('text/plain', g.id);
                e.dataTransfer.effectAllowed = 'move';
            });
            card.addEventListener('dragend', () => {
                card.style.opacity = '1';
                card.style.transform = 'none';
            });
            card.addEventListener('click', (e) => {
                if (e.target.closest('a, button')) return;
                window.router.navigate('/gestion-detalle?id=' + g.id);
            });
            card.querySelector('.btn-estado-kanban').addEventListener('click', () => handleStateChange(g.id, g.estado_id, `${g.persona_apellido}, ${g.persona_nombre}`));
            card.querySelector('.btn-ficha-kanban').addEventListener('click', () => {
                window.pendingDetailPersonaId = g.persona_id;
            });

            const stateId = parseInt(g.estado_id, 10);
            if (stateId === 1) { col1.appendChild(card); count1++; }
            else if (stateId === 2) { col2.appendChild(card); count2++; }
            else if (stateId === 3) { col3.appendChild(card); count3++; }
        });

        document.getElementById('count-col-1').textContent = count1;
        document.getElementById('count-col-2').textContent = count2;
        document.getElementById('count-col-3').textContent = count3;

        [col1, col2, col3].forEach(colContainer => {
            colContainer.ondragover = (e) => {
                e.preventDefault();
                colContainer.style.background = 'rgba(255, 255, 255, 0.05)';
            };
            colContainer.ondragleave = () => {
                colContainer.style.background = 'transparent';
            };
            colContainer.ondrop = async (e) => {
                e.preventDefault();
                colContainer.style.background = 'transparent';
                const id = e.dataTransfer.getData('text/plain');
                const newStatusId = parseInt(colContainer.parentElement.getAttribute('data-status'), 10);
                if (!id) return;

                const item = allGestiones.find(x => parseInt(x.id, 10) === parseInt(id, 10));
                if (item && parseInt(item.estado_id, 10) !== newStatusId) {
                    try {
                        const params = new URLSearchParams();
                        params.append('estado_id', String(newStatusId));
                        const res = await fetch(`${apiBase}/social/gestiones/${id}/estado`, {
                            method: 'PUT',
                            headers: {
                                'Content-Type': 'application/x-www-form-urlencoded',
                                'X-Requested-With': 'XMLHttpRequest'
                            },
                            body: params
                        });
                        const json = await res.json();
                        if (json.success) {
                            toast.success('Estado Actualizado', 'La gestión fue trasladada con éxito.');
                            await loadData();
                        } else {
                            toast.error('Error', json.error || 'No se pudo actualizar el estado.');
                        }
                    } catch (err) {
                        console.error(err);
                        toast.error('Error de red', 'Fallo de conexión al trasladar la gestión.');
                    }
                }
            };
        });

        if (window.lucide) window.lucide.createIcons();
    }

    async function handleStateChange(id, currentStatusId, name) {
        if (!window.Swal) return;

        let chosenEstado = String(currentStatusId);
        const states = [
            { id: '1', label: 'Pendiente', desc: 'Solicitud ingresada, esperando atención', icon: 'clock', color: 'var(--danger)' },
            { id: '2', label: 'En Proceso', desc: 'Gestión iniciada o en seguimiento activo', icon: 'play-circle', color: 'var(--warning)' },
            { id: '3', label: 'Resuelto', desc: 'Asistencia entregada o trámite cerrado', icon: 'check-circle-2', color: 'var(--success)' }
        ];

        window.Swal.fire({
            width: '480px',
            showCloseButton: true,
            reverseButtons: true,
            customClass: {
                popup: 'crm-modal-popup',
                confirmButton: 'crm-modal-confirm',
                cancelButton: 'crm-modal-cancel'
            },
            buttonsStyling: false,
            html: `
                <div class="crm-modal-header">
                    <div class="crm-modal-badge">
                        <i data-lucide="refresh-cw" style="width: 22px; height: 22px;"></i>
                    </div>
                    <div>
                        <h3 style="margin: 0; font-family: 'Outfit'; font-size: 20px;">Cambiar Estado</h3>
                        <p style="margin: 2px 0 0 0; font-size: 13px; color: var(--text-secondary);">${escapeHtml(name)}</p>
                    </div>
                </div>
                <div class="crm-state-cards" id="modal-state-cards">
                    ${states.map(s => `
                        <button type="button" class="crm-state-card ${String(currentStatusId) === s.id ? 'selected' : ''}" data-state-id="${s.id}">
                            <span style="width: 36px; height: 36px; border-radius: 10px; background: rgba(255,255,255,0.04); display: inline-flex; align-items: center; justify-content: center; color: ${s.color}; flex-shrink: 0;">
                                <i data-lucide="${s.icon}" style="width: 18px; height: 18px;"></i>
                            </span>
                            <div>
                                <div style="font-family: 'Outfit'; font-weight: 600; font-size: 14px; color: var(--text-primary);">${s.label}</div>
                                <div style="font-size: 12px; color: var(--text-muted);">${s.desc}</div>
                            </div>
                        </button>
                    `).join('')}
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Guardar Estado',
            cancelButtonText: 'Cancelar',
            didOpen: () => {
                if (window.lucide) window.lucide.createIcons();
                const cards = document.querySelectorAll('#modal-state-cards .crm-state-card');
                cards.forEach(card => {
                    card.addEventListener('click', () => {
                        cards.forEach(c => c.classList.remove('selected'));
                        card.classList.add('selected');
                        chosenEstado = card.getAttribute('data-state-id');
                    });
                });
            },
            preConfirm: () => chosenEstado
        }).then(async (result) => {
            if (!result.isConfirmed) return;
            try {
                const params = new URLSearchParams();
                params.append('estado_id', result.value);
                const res = await fetch(`${apiBase}/social/gestiones/${id}/estado`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: params
                });
                const json = await res.json();
                if (json.success) {
                    toast.success('Estado Actualizado', 'El trámite se actualizó correctamente.');
                    loadData();
                } else {
                    toast.error('Error', json.error || 'No se pudo actualizar.');
                }
            } catch (err) {
                console.error(err);
                toast.error('Error de red', 'Fallo en la comunicación con el servidor.');
            }
        });
    }

    function setupFilterTipoCombobox() {
        const input = document.getElementById('filter-tipo-search');
        const hidden = document.getElementById('filter-tipo');
        const dropdown = document.getElementById('filter-tipo-dropdown');
        const clearBtn = document.getElementById('filter-tipo-clear');
        const chevron = document.getElementById('filter-tipo-chevron');
        const wrapper = document.getElementById('filter-tipo-wrapper');
        if (!input || !hidden || !dropdown) return;

        function updateIconsVisibility() {
            const hasVal = Boolean(hidden.value || input.value.trim());
            clearBtn.style.display = hasVal ? 'block' : 'none';
            if (chevron) chevron.style.display = hasVal ? 'none' : 'flex';
        }

        function renderOptions(queryText = '') {
            const q = normalizeText(queryText);
            const matches = allTiposGestion.filter(t => !q || normalizeText(t.nombre).includes(q));
            if (matches.length === 0) {
                dropdown.innerHTML = `<div style="padding: 10px 12px; font-size: 12.5px; color: var(--text-muted);">Sin coincidencias</div>`;
            } else {
                dropdown.innerHTML = `
                    <div class="crm-combo-item" data-id="">
                        <span style="color: var(--text-secondary); font-weight: 500;">Todos los Tipos</span>
                    </div>
                    ${matches.map(t => `
                        <div class="crm-combo-item ${String(hidden.value) === String(t.id) ? 'active' : ''}" data-id="${t.id}" data-nombre="${escapeHtml(t.nombre)}">
                            <span style="font-weight: 500; color: var(--text-primary);">${escapeHtml(t.nombre)}</span>
                            <i data-lucide="chevron-right" style="width: 13px; height: 13px; color: var(--text-muted);"></i>
                        </div>
                    `).join('')}
                `;
            }
            dropdown.style.display = 'block';
            if (window.lucide) window.lucide.createIcons({ node: dropdown });

            dropdown.querySelectorAll('.crm-combo-item').forEach(item => {
                item.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    const id = item.getAttribute('data-id') || '';
                    const nombre = item.getAttribute('data-nombre') || '';
                    hidden.value = id;
                    input.value = nombre;
                    updateIconsVisibility();
                    dropdown.style.display = 'none';
                    applyFilters();
                });
            });
        }

        input.addEventListener('focus', () => renderOptions(hidden.value ? '' : input.value));
        input.addEventListener('input', () => {
            hidden.value = '';
            updateIconsVisibility();
            renderOptions(input.value);
            applyFilters();
        });
        clearBtn.addEventListener('click', () => {
            hidden.value = '';
            input.value = '';
            updateIconsVisibility();
            dropdown.style.display = 'none';
            applyFilters();
        });
        document.addEventListener('mousedown', (e) => {
            if (!wrapper.contains(e.target)) {
                dropdown.style.display = 'none';
            }
        });
    }

    async function loadFilterTypes() {
        try {
            const res = await fetch(`${apiBase}/social/tipos-gestion`);
            const json = await res.json();
            if (json.success && json.data) {
                allTiposGestion = json.data;
            }
        } catch (err) {
            console.error('Error loading filter types:', err);
        }
    }

    document.getElementById('gestion-search').addEventListener('input', () => applyFilters());
    document.getElementById('filter-estado').addEventListener('change', (e) => {
        syncActiveKpiPill(e.target.value);
        applyFilters();
    });

    await loadFilterTypes();
    setupFilterTipoCombobox();
    await loadData();
}

/**
 * Modal for creating a new gestion with searchable citizen & tipo-gestion pickers.
 */
async function handleNuevaGestionModal(cachedTipos, onSuccess) {
    if (!window.Swal) return;

    let tipos = Array.isArray(cachedTipos) && cachedTipos.length > 0 ? cachedTipos : [];
    if (tipos.length === 0) {
        try {
            const res = await fetch(`${apiBase}/social/tipos-gestion`);
            const json = await res.json();
            if (json.success && json.data) {
                tipos = json.data;
            }
        } catch (e) { /* ignore */ }
    }

    const quickTipos = tipos.slice(0, 6);

    window.Swal.fire({
        width: '560px',
        showCloseButton: true,
        customClass: {
            popup: 'crm-modal-popup',
            confirmButton: 'crm-modal-confirm',
            cancelButton: 'crm-modal-cancel'
        },
        buttonsStyling: false,
        html: `
            <div class="crm-modal-header">
                <div class="crm-modal-badge">
                    <i data-lucide="file-plus-2" style="width: 21px; height: 21px;"></i>
                </div>
                <div>
                    <h3 style="margin: 0; font-family: 'Outfit'; font-size: 20px; font-weight: 700;">Nueva Gestión</h3>
                    <p style="margin: 2px 0 0 0; font-size: 13px; color: var(--text-secondary);">Registrá una asistencia o demanda ciudadana</p>
                </div>
            </div>

            <div style="text-align: left; display: flex; flex-direction: column; gap: 16px;">
                <!-- 1. Ciudadano -->
                <div class="form-group" style="margin: 0; position: relative;" id="ng-persona-group">
                    <label class="form-label">Ciudadano *</label>
                    <div class="input-container" id="ng-persona-input-wrap">
                        <input type="text" id="ng-persona-search" class="form-input" style="height: 42px;" placeholder="Escribí nombre, apellido o DNI..." autocomplete="off">
                        <span class="input-icon"><i data-lucide="search" style="width: 16px; height: 16px;"></i></span>
                    </div>
                    <div id="ng-suggestions" class="crm-combo-dropdown" style="display: none;"></div>
                    <input type="hidden" id="ng-persona-id">
                    <div id="ng-persona-selected" style="display: none;"></div>
                </div>

                <!-- 2. Tipo de Gestión (buscable escribiendo + chips) -->
                <div class="form-group" style="margin: 0; position: relative;" id="ng-tipo-group">
                    <label class="form-label">Tipo de Gestión *</label>
                    <div class="input-container" id="ng-tipo-input-wrap">
                        <input type="text" id="ng-tipo-search" class="form-input" style="height: 42px; padding-right: 34px;" placeholder="Escribí para buscar (ej: Medicamentos, Vivienda...)" autocomplete="off">
                        <span class="input-icon"><i data-lucide="tag" style="width: 16px; height: 16px;"></i></span>
                        <span style="position: absolute; right: 12px; color: var(--text-muted); pointer-events: none; display: flex;"><i data-lucide="chevron-down" style="width: 16px; height: 16px;"></i></span>
                    </div>
                    <div id="ng-tipo-suggestions" class="crm-combo-dropdown" style="display: none;"></div>
                    <input type="hidden" id="ng-tipo-id">
                    <div id="ng-tipo-selected" style="display: none;"></div>
                    ${quickTipos.length > 0 ? `
                        <div class="crm-quick-chips" id="ng-tipo-quick-chips">
                            ${quickTipos.map(t => `<button type="button" class="crm-quick-chip" data-id="${t.id}" data-nombre="${escapeHtml(t.nombre)}">${escapeHtml(t.nombre)}</button>`).join('')}
                        </div>
                    ` : ''}
                </div>

                <!-- 3. Descripción -->
                <div class="form-group" style="margin: 0;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <label class="form-label" style="margin: 0;">Detalle / Demanda *</label>
                        <span id="ng-desc-counter" style="font-size: 11px; color: var(--text-muted);">0 caracteres</span>
                    </div>
                    <textarea id="ng-descripcion" class="form-input" style="height: 92px; resize: vertical; padding: 11px 14px;" placeholder="Describí brevemente qué solicita el ciudadano, urgencia o notas útiles..."></textarea>
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Registrar Gestión',
        cancelButtonText: 'Cancelar',
        reverseButtons: true,
        didOpen: () => {
            if (window.lucide) window.lucide.createIcons();

            // --- Citizen picker ---
            const searchInput = document.getElementById('ng-persona-search');
            const inputWrap = document.getElementById('ng-persona-input-wrap');
            const suggestionsBox = document.getElementById('ng-suggestions');
            const personaIdInput = document.getElementById('ng-persona-id');
            const selectedDiv = document.getElementById('ng-persona-selected');

            function selectPersona(p) {
                personaIdInput.value = p.id;
                const initials = getInitials(p.nombre, p.apellido);
                const barrioText = p.barrio_nombre ? ` · ${escapeHtml(p.barrio_nombre)}` : '';
                selectedDiv.className = 'crm-selected-chip';
                selectedDiv.style.display = 'flex';
                selectedDiv.innerHTML = `
                    <span class="crm-avatar-circle">${escapeHtml(initials)}</span>
                    <div style="flex-grow: 1; min-width: 0;">
                        <div style="font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(p.apellido)}, ${escapeHtml(p.nombre)}</div>
                        <div style="font-size: 11px; color: var(--text-secondary);">DNI ${escapeHtml(p.dni)}${barrioText}</div>
                    </div>
                    <button type="button" id="ng-clear-persona" class="crm-chip-change-btn">Cambiar</button>
                `;
                inputWrap.style.display = 'none';
                suggestionsBox.style.display = 'none';

                document.getElementById('ng-clear-persona').addEventListener('click', () => {
                    personaIdInput.value = '';
                    selectedDiv.style.display = 'none';
                    selectedDiv.innerHTML = '';
                    inputWrap.style.display = 'flex';
                    searchInput.value = '';
                    searchInput.focus();
                });
            }

            let debounce = null;
            searchInput.addEventListener('input', () => {
                const q = searchInput.value.trim();
                personaIdInput.value = '';
                clearTimeout(debounce);
                if (q.length < 2) {
                    suggestionsBox.style.display = 'none';
                    return;
                }
                suggestionsBox.innerHTML = `<div style="padding: 12px 14px; color: var(--text-muted); font-size: 12px;">Buscando ciudadanos...</div>`;
                suggestionsBox.style.display = 'block';

                debounce = setTimeout(async () => {
                    try {
                        const res = await fetch(`${apiBase}/social/personas?search=${encodeURIComponent(q)}`);
                        const json = await res.json();
                        suggestionsBox.innerHTML = '';
                        if (json.success && json.data && json.data.length > 0) {
                            json.data.slice(0, 8).forEach(p => {
                                const div = document.createElement('div');
                                div.className = 'crm-combo-item';
                                const initials = getInitials(p.nombre, p.apellido);
                                const barrio = p.barrio_nombre ? ` · ${escapeHtml(p.barrio_nombre)}` : '';
                                div.innerHTML = `
                                    <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                                        <span class="crm-avatar-circle" style="width: 28px; height: 28px; font-size: 11px;">${escapeHtml(initials)}</span>
                                        <div style="min-width: 0;">
                                            <div style="font-weight: 600; color: var(--text-primary); font-size: 13px;">${escapeHtml(p.apellido)}, ${escapeHtml(p.nombre)}</div>
                                            <div style="font-size: 11px; color: var(--text-muted);">DNI ${escapeHtml(p.dni)}${barrio}</div>
                                        </div>
                                    </div>
                                    <i data-lucide="chevron-right" style="width: 14px; height: 14px; color: var(--text-muted); flex-shrink: 0;"></i>
                                `;
                                div.addEventListener('mousedown', (e) => {
                                    e.preventDefault();
                                    selectPersona(p);
                                });
                                suggestionsBox.appendChild(div);
                            });
                            suggestionsBox.style.display = 'block';
                            if (window.lucide) window.lucide.createIcons({ node: suggestionsBox });
                        } else {
                            suggestionsBox.innerHTML = '<div style="padding: 12px 14px; color: var(--text-muted); font-size: 13px;">No se encontraron ciudadanos con ese criterio.</div>';
                            suggestionsBox.style.display = 'block';
                        }
                    } catch (e) { console.error(e); }
                }, 250);
            });

            // --- Searchable Tipo de Gestión picker ---
            const tipoInput = document.getElementById('ng-tipo-search');
            const tipoWrap = document.getElementById('ng-tipo-input-wrap');
            const tipoSuggestions = document.getElementById('ng-tipo-suggestions');
            const tipoIdInput = document.getElementById('ng-tipo-id');
            const tipoSelectedDiv = document.getElementById('ng-tipo-selected');
            const quickChipsBox = document.getElementById('ng-tipo-quick-chips');

            function selectTipo(t) {
                tipoIdInput.value = t.id;
                tipoSelectedDiv.className = 'crm-selected-chip';
                tipoSelectedDiv.style.display = 'flex';
                tipoSelectedDiv.innerHTML = `
                    <span style="width: 32px; height: 32px; border-radius: 10px; background: rgba(99, 102, 241, 0.2); color: var(--primary); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;">
                        <i data-lucide="tag" style="width: 16px; height: 16px;"></i>
                    </span>
                    <div style="flex-grow: 1; min-width: 0;">
                        <div style="font-weight: 600;">${escapeHtml(t.nombre)}</div>
                        ${t.descripcion ? `<div style="font-size: 11px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(t.descripcion)}</div>` : ''}
                    </div>
                    <button type="button" id="ng-clear-tipo" class="crm-chip-change-btn">Cambiar</button>
                `;
                tipoWrap.style.display = 'none';
                tipoSuggestions.style.display = 'none';
                if (quickChipsBox) quickChipsBox.style.display = 'none';
                if (window.lucide) window.lucide.createIcons({ node: tipoSelectedDiv });

                document.getElementById('ng-clear-tipo').addEventListener('click', () => {
                    tipoIdInput.value = '';
                    tipoSelectedDiv.style.display = 'none';
                    tipoSelectedDiv.innerHTML = '';
                    tipoWrap.style.display = 'flex';
                    if (quickChipsBox) quickChipsBox.style.display = 'flex';
                    tipoInput.value = '';
                    tipoInput.focus();
                });
            }

            function renderTipoSuggestions(queryText = '') {
                const q = normalizeText(queryText);
                const matches = tipos.filter(t => !q || normalizeText(t.nombre).includes(q) || normalizeText(t.descripcion || '').includes(q));
                tipoSuggestions.innerHTML = '';
                if (matches.length === 0) {
                    tipoSuggestions.innerHTML = `<div style="padding: 12px 14px; color: var(--text-muted); font-size: 13px;">No hay tipos que coincidan con "${escapeHtml(queryText)}".</div>`;
                } else {
                    matches.forEach(t => {
                        const div = document.createElement('div');
                        div.className = 'crm-combo-item';
                        div.innerHTML = `
                            <div style="min-width: 0;">
                                <div style="font-weight: 600; color: var(--text-primary); font-size: 13px;">${escapeHtml(t.nombre)}</div>
                                ${t.descripcion ? `<div style="font-size: 11px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(t.descripcion)}</div>` : ''}
                            </div>
                            <i data-lucide="chevron-right" style="width: 14px; height: 14px; color: var(--text-muted); flex-shrink: 0;"></i>
                        `;
                        div.addEventListener('mousedown', (e) => {
                            e.preventDefault();
                            selectTipo(t);
                        });
                        tipoSuggestions.appendChild(div);
                    });
                }
                tipoSuggestions.style.display = 'block';
                if (window.lucide) window.lucide.createIcons({ node: tipoSuggestions });
            }

            tipoInput.addEventListener('focus', () => renderTipoSuggestions(tipoInput.value));
            tipoInput.addEventListener('input', () => {
                tipoIdInput.value = '';
                renderTipoSuggestions(tipoInput.value);
            });
            tipoInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const q = normalizeText(tipoInput.value);
                    const firstMatch = tipos.find(t => !q || normalizeText(t.nombre).includes(q));
                    if (firstMatch) selectTipo(firstMatch);
                }
            });

            if (quickChipsBox) {
                quickChipsBox.querySelectorAll('.crm-quick-chip').forEach(chip => {
                    chip.addEventListener('click', () => {
                        const id = chip.getAttribute('data-id');
                        const found = tipos.find(t => String(t.id) === String(id));
                        if (found) selectTipo(found);
                    });
                });
            }

            // Description counter
            const descInput = document.getElementById('ng-descripcion');
            const descCounter = document.getElementById('ng-desc-counter');
            descInput.addEventListener('input', () => {
                descCounter.textContent = `${descInput.value.length} caracteres`;
            });

            // Hide dropdowns on outside click
            const personaGroup = document.getElementById('ng-persona-group');
            const tipoGroup = document.getElementById('ng-tipo-group');
            const modalOutsideClick = (e) => {
                if (!document.body.contains(personaGroup)) {
                    document.removeEventListener('mousedown', modalOutsideClick);
                    return;
                }
                if (!personaGroup.contains(e.target)) suggestionsBox.style.display = 'none';
                if (!tipoGroup.contains(e.target)) tipoSuggestions.style.display = 'none';
            };
            document.addEventListener('mousedown', modalOutsideClick);
        },
        preConfirm: () => {
            const personaId = document.getElementById('ng-persona-id').value;
            const tipoId = document.getElementById('ng-tipo-id').value;
            const descripcion = document.getElementById('ng-descripcion').value.trim();

            if (!personaId) {
                window.Swal.showValidationMessage('Buscá y seleccioná un ciudadano de la lista.');
                return false;
            }
            if (!tipoId) {
                window.Swal.showValidationMessage('Escribí o elegí un tipo de gestión.');
                return false;
            }
            if (!descripcion) {
                window.Swal.showValidationMessage('Ingresá un breve detalle de la demanda.');
                return false;
            }
            return { personaId, tipoId, descripcion };
        }
    }).then(async (result) => {
        if (!result.isConfirmed) return;
        const { personaId, tipoId, descripcion } = result.value;
        try {
            const params = new URLSearchParams();
            params.append('tipo_gestion_id', tipoId);
            params.append('descripcion', descripcion);

            const res = await fetch(`${apiBase}/social/personas/${personaId}/gestiones`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: params
            });
            const json = await res.json();
            if (json.success) {
                toast.success('¡Gestión registrada!', 'El trámite fue creado correctamente.');
                if (onSuccess) onSuccess();
            } else {
                toast.error('Error', json.error || 'No se pudo registrar la gestión.');
            }
        } catch (err) {
            console.error(err);
            toast.error('Error de red', 'No se pudo conectar con el servidor.');
        }
    });
}

async function handleLogout() {
    try {
        const response = await fetch(`${apiBase}/auth/logout`, {
            method: 'POST',
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        });

        const data = await response.json();

        if (data.success) {
            toast.success('Sesión Cerrada', 'Hasta luego.');
            store.clearUser();
        } else {
            toast.error('Error', 'Ocurrió un error al cerrar la sesión.');
        }
    } catch (error) {
        console.error('Logout error:', error);
        toast.error('Error', 'No pudimos conectarnos al servidor.');
    }
}

function formatDate(sqlDate) {
    const parts = sqlDate.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return sqlDate;
}
